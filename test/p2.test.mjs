import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FreeStore } from "../lib/store.mjs";
import { FreeService } from "../lib/search.mjs";
import { normalizeUrl, isHomepage, isSearchPage } from "../lib/core/url.mjs";
import { tools, apply } from "../index.js";

const first = "https://book.qidian.com/info/1";
const second = "https://books.example/b";
const title = "青山旧事";
const author = "林某某";
const page = (url, name = title) => ({ url, statusCode: 200, body: { kind: "html", content: "<title>" + name + "</title>" } });

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "free-p2-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = new FreeStore(dir);
  await store.init();
  const calls = [], queries = [];
  const web = {
    sources: [{ title, url: first }],
    async search({ query }) { queries.push(query); return { sources: this.sources }; },
    async fetch({ url }, signal) { calls.push(url); return this.reply(url, signal); },
    reply: url => page(url),
  };
  return { dir, web, calls, queries, store, service: new FreeService({ store, web }) };
}

test("same author, same protagonist and mentions in recommendations cannot override a different book", async t => {
  const { web, service, calls } = await setup(t);
  web.sources = [
    { title: "海上旧闻 - 林某某", snippet: "小林", url: first },
    { title: "《海上旧闻》_林某某", snippet: "另著《青山旧事》", url: second },
    { title: "《青山旧事续集》- 林某某", url: second + "2" },
    { title: "青山旧事续集 - 林某某", url: second + "3" },
    { title: "《青山旧事》最新章节", url: first + "2" },
  ];
  const r = await service.searchLinks({ title, author, protagonist: "小林" });
  assert.deepEqual(calls, [first + "2"]);
  assert.equal(r.stats.irrelevant, 4);
  assert.equal(r.groups.length, 1);
});

test("a later matching citation can rescue a duplicate URL, including normalized book marks", async t => {
  const { web, service } = await setup(t);
  web.sources = [{ url: first, title: "书架" }, { url: first, title: "青山旧事_全文阅读" }];
  const r = await service.searchLinks({ title: "《青山旧事》" });
  assert.equal(r.groups.length, 1);
  assert.equal(r.stats.candidates, 1);
});

test("wrong landing work is filtered across cache/history but not for user-pasted links", async t => {
  const { service, web, calls } = await setup(t);
  web.reply = url => page(url, "《海上旧闻》- 林某某");
  const r = await service.searchLinks({ title, author, showUnknown: true });
  assert.equal(r.groups.length, 0);
  assert.equal(r.filteredItems[0].reason, "mismatch");
  const view = (await service.history("get", r.searchId)).search;
  assert.equal(view.groups.length, 0);
  assert.equal(view.stats.irrelevant, 1);
  web.sources = [{ title: "海上旧闻", url: first }];
  assert.equal((await service.searchLinks({ title: "海上旧闻", author })).groups.length, 1);
  assert.equal((await service.importUrls({ urls: [first], title })).groups.length, 1);
  assert.equal(calls.length, 1);
});

test("author-only discovery returns a deduplicated choice before probing or saving history", async t => {
  const { service, web, calls, queries, store } = await setup(t);
  await service.blocklist("add", { type: "domain", value: "skip.example" });
  web.sources = [
    { url: "https://skip.example/1", title: "《不展示》-林某某" },
    { url: first, title: "林某某的全部作品", snippet: "代表作《青山旧事》《海上旧闻》" },
    { url: second, title: "《青山旧事》-林某某" },
    { url: second + "2", title: "另一本小说 - 其他作家" },
    { url: second + "3", title: "云中客 - 林某某" },
  ];
  const r = await service.searchLinks({ author });
  assert.equal(r.needsWork, true);
  assert.equal(r.query.author, author);
  assert.deepEqual(r.workCandidates.map(x => x.title), [title, "海上旧闻", "云中客"]);
  assert.match(queries[0], /林某某/);
  assert.deepEqual(calls, []);
  assert.deepEqual(await store.listSearches(), []);
  const selected = await service.searchLinks({ author, title: r.workCandidates[0].title });
  assert.equal(selected.work.author, author);
  assert.equal(selected.work.title, title);
  assert.ok(calls.includes(second));
});

test("empty author lookup reports NO_RESULTS instead of inventing a book", async t => {
  const { service, web } = await setup(t);
  web.sources = [{ url: first, title: "林某某的全部作品" }];
  await assert.rejects(service.searchLinks({ author }), { code: "NO_RESULTS" });
  await assert.rejects(service.searchLinks({}), { code: "BAD_ARGS" });
});

test("hash routes retain identity while plain anchors still deduplicate", () => {
  const home = "https://reader.example/";
  assert.equal(normalizeUrl(home + "#contents"), home);
  assert.equal(normalizeUrl(home + "#access_token=discard"), home);
  for (const hash of ["#/book/1?part=2", "#!/book/2", "#book/3", "#id=4"]) {
    assert.equal(normalizeUrl(home + hash), home + hash);
    assert.equal(isHomepage(home + hash), false);
  }
  assert.ok(isSearchPage(home + "#/search?q=abc"));
});

test("route addresses stay distinct in UI groups, recheck, blocking, history and export", async t => {
  const { service, web, calls } = await setup(t);
  const home = "https://reader.example/";
  const urls = [home + "#/book/101", home + "#/book/202"];
  web.reply = url => page(url, "阅读平台");
  const r = await service.importUrls({ urls: [...urls, urls[0]] });
  assert.equal(r.stats.candidates, 2);
  assert.equal(r.groups.length, 2);
  assert.deepEqual(r.groups.map(g => g.representative.finalUrl), urls);
  assert.ok(calls.length && calls.every(url => url === home));
  const rechecked = await service.recheckRecord(r.searchId, r.groups[0].groupId);
  assert.equal(rechecked.search.groups.length, 2);
  const { path: exportFile } = await service.exportLinks(r.searchId, "md");
  const text = await fs.readFile(exportFile, "utf8");
  for (const url of urls) assert.ok(text.includes(url));
  await service.blocklist("add", { type: "group", value: r.groups[0].groupKey });
  const visible = (await service.history("get", r.searchId)).search.groups;
  assert.deepEqual(visible.map(g => g.representative.finalUrl), [urls[1]]);
});

test("literal route redirect on the same document does not loop or trigger a second HTTP request", async t => {
  const { service, web, calls } = await setup(t);
  web.reply = url => page(url, '书页</title><script>location.href="#/book/9"</script><title>');
  const target = await service.resolveUrl(second);
  assert.equal(target.finalUrl, second + "#/book/9");
  assert.equal(target.status, "openable");
  assert.deepEqual(calls, [second]);
});

test("cancel during import stops queued work and suppresses later progress, cache and history", async t => {
  const { service, web, store, calls } = await setup(t);
  await store.saveSettings({ concurrency: 1 });
  const controller = new AbortController();
  const events = [];
  web.reply = (url, signal) => {
    controller.abort();
    assert.ok(signal.aborted);
    return page(url);
  };
  await assert.rejects(service.importUrls({
    urls: [first, second], signal: controller.signal, onProgress: e => events.push(e),
  }), { code: "CANCELLED" });
  assert.deepEqual(calls, [first]);
  assert.equal(await store.getProbe(first), null);
  assert.deepEqual(await store.listSearches(), []);
  assert.ok(!events.some(e => e.partial));
});

test("the host import tool honors an already aborted execution", async t => {
  const { dir, web, calls } = await setup(t);
  apply({ web });
  const result = await tools.find(x => x.name === "free_import_urls")
    .execute({ dir, urls: [first] }, { cwd: dir, signal: AbortSignal.abort() });
  assert.equal(result.code, "CANCELLED");
  assert.deepEqual(calls, []);
});

test("cancel settles even if the provider ignores abort, without saving a late response", { timeout: 5000 }, async t => {
  const { web, service, store } = await setup(t);
  const controller = new AbortController();
  let release, started;
  const ready = new Promise(resolve => { started = resolve; });
  web.reply = () => new Promise(resolve => { release = resolve; started(); });
  const task = service.importUrls({ urls: [first], signal: controller.signal });
  await ready;
  controller.abort();
  await assert.rejects(task, { code: "CANCELLED" });
  release(page(first));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await store.getProbe(first), null);
  assert.deepEqual(await store.listSearches(), []);
});

test("cancel at the last progress notification still prevents a history commit", async t => {
  const { service, store } = await setup(t);
  const controller = new AbortController();
  await assert.rejects(service.importUrls({
    urls: [first], signal: controller.signal,
    onProgress: event => { if (event.phase === "saving") controller.abort(); },
  }), { code: "CANCELLED" });
  assert.deepEqual(await store.listSearches(), []);
});

test("SPA defaults cannot overwrite requested routes, including the application slash", async t => {
  const { service, web, calls } = await setup(t);
  const base = "https://reader.example/app/";
  const urls = [base + "#/book/1", base + "#/book/2"];
  web.reply = url => page(url, '阅读</title><script>location.href="#/home"</script><title>');
  const r = await service.importUrls({ urls });
  assert.deepEqual(r.groups.map(g => g.representative.finalUrl), urls);
  assert.ok(calls.every(value => value === base));
});

test("author discovery requires supporting evidence and honors an explicit protagonist too", async t => {
  const { service, web } = await setup(t);
  web.sources = [
    { url: first, title: "《云中客》林某某" },
    { url: second, title: "《青山旧事》林某某", snippet: "主人公小林" },
  ];
  const r = await service.searchLinks({ author, protagonist: "小林" });
  assert.deepEqual(r.workCandidates.map(c => c.title), [title]);
});

test("protagonist mentions win before the five-book cutoff and duplicate titles keep better evidence", async t => {
  const { service, web, calls } = await setup(t);
  web.sources = [
    ...["归舟", "河畔", "山间", "雪原", "海风"].map((name, index) => ({
      title: "《" + name + "》", url: "https://books.example/" + index,
    })),
    { title: "《雾港来信》", url: first, snippet: "主角叶青" },
    { title: "《河畔》", url: second, summary: "叶青的故事" },
  ];
  const result = await service.searchLinks({ protagonist: "叶青" });
  assert.equal(result.workCandidates.length, 5);
  assert.deepEqual(result.workCandidates.slice(0, 2).map(c => c.url), [first, second]);
  assert.deepEqual(result.workCandidates.map(c => c.mentionsProtagonist), [true, true, false, false, false]);
  assert.equal(result.workCandidates.filter(c => c.title === "河畔").length, 1);
  assert.deepEqual(calls, []);
  assert.deepEqual(await service.historyList(), []);
});
