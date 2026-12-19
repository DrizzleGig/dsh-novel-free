import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FreeService } from "../lib/search.mjs";
import { FreeStore } from "../lib/store.mjs";

const title = "示例作品";
const site = "https://books.example/1";
const official = "https://book.qidian.com/info/1";
const page = (url, statusCode = 200, extra = "") => ({
  url, statusCode, body: { kind: "html", content: "<title>" + title + "</title>" + extra },
});
const jump = (url) => '<meta http-equiv="refresh" content="0;url=' + url + '">';

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "free-stability-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const calls = [];
  const web = {
    urls: [site],
    reply: (url) => page(url),
    async search() { return { sources: this.urls.map((url) => ({ url, title })) }; },
    async fetch({ url }) { calls.push(url); return this.reply(url); },
  };
  const store = new FreeStore(dir);
  await store.init();
  const service = new FreeService({ store, web });
  const peer = () => new FreeService({ store: new FreeStore(dir), web });
  return { calls, web, store, service, peer };
}

test("cold blocklist runs before search/import budgets, cache writes and explicit redirects", async (t) => {
  const { service, web, calls, store } = await fixture(t);
  await service.blocklist("add", { type: "platform", value: "qidian" });
  await service.blocklist("add", { type: "domain", value: "blocked.example" });
  const mid = "https://jump.example/go";
  web.urls = [official, ...Array.from({ length: 5 }, (_, i) => "https://a.blocked.example/" + i), mid, site];
  web.reply = (url) => page(url, 200, url === mid ? jump(official) : "");
  for (const result of [await service.searchLinks({ title, maxResults: 5, maxProbe: 5 }),
    await service.importUrls({ urls: web.urls, maxProbe: 5 })]) {
    assert.deepEqual(result.groups.map(g => g.representative.finalUrl), [site]);
    assert.equal(result.stats.blocked, 7);
  }
  assert.ok(calls.includes(mid));
  assert.ok(calls.every(url => url === site || url === mid));
  assert.equal(await store.getProbe(official), null);
  const picks = await service.searchLinks({ protagonist: "角色甲" });
  assert.ok(picks.workCandidates.every(item => item.url !== official && !item.url.includes("blocked.example")));
});

test("blocked HTTP destination stops the next hop, and a cached redirect cannot reappear", async (t) => {
  const { service, web, calls } = await fixture(t);
  web.reply = () => page(official);
  await service.importUrls({ urls: [site] });
  await service.blocklist("add", { type: "platform", value: "qidian" });
  web.reply = () => page(official, 200, jump("https://other.example/"));
  assert.equal((await service.importUrls({ urls: [site, site + "2"] })).groups.length, 0);
  assert.deepEqual(calls, [site, site + "2"]);
});

test("cache, history, list, recheck and exports respect current aliases and blocks", async (t) => {
  const { service, calls } = await fixture(t);
  const result = await service.searchLinks({ title });
  await service.platformsAction("alias", { platformId: "qidian", domains: ["books.example"] });
  const cached = await service.searchLinks({ title });
  assert.equal(cached.groups[0].platformId, "qidian");
  assert.equal(cached.groups[0].kind, "third-party");
  await service.blocklist("add", { type: "platform", value: "qidian" });
  assert.equal((await service.searchLinks({ title })).groups.length, 0);
  assert.equal((await service.history("get", result.searchId)).search.groups.length, 0);
  assert.ok((await service.history("list")).history.every(item => item.groupCount === 0));
  for (const format of ["md", "json"]) {
    const { path: file } = await service.exportLinks(result.searchId, format);
    assert.ok(!(await fs.readFile(file, "utf8")).includes(site));
  }
  await assert.rejects(service.recheck(result.searchId, result.groups[0].groupId), { code: "NOT_FOUND" });
  assert.deepEqual(calls, [site]);
  await service.blocklist("clear");
  assert.equal((await service.history("get", result.searchId)).search.groups.length, 1);
});

test("work-specific group blocks skip probes only for this work", async (t) => {
  const { service, web, calls } = await fixture(t);
  const r = await service.searchLinks({ title });
  await service.blocklist("add", { type: "group", value: r.groups[0].groupKey });
  web.urls = [site + "2"];
  const hidden = await service.searchLinks({ title });
  assert.equal(hidden.groups.length, 0);
  assert.deepEqual(calls, [site]);
  web.search = async () => ({ sources: [{ title: "另一部作品", url: site + "2" }] });
  assert.equal((await service.searchLinks({ title: "另一部作品" })).groups.length, 1);
});

test("only a built-in final domain earns official status, including failures", async (t) => {
  const { service, web } = await fixture(t);
  for (const extra of ['<link rel="canonical" href="' + official + '">',
    '<meta property="og:site_name" content="起点中文网">', '<iframe src="' + official + '"></iframe>']) {
    web.reply = url => page(url, 200, extra);
    const target = await service.resolveUrl(site);
    assert.equal(target.kind, "third-party");
    assert.equal(target.platformId, "");
    assert.equal(target.finalUrl, site);
  }
  web.reply = () => page(official);
  assert.equal((await service.resolveUrl(site)).kind, "official");
  web.search = async () => ({ sources: [{ title: title + " 起点中文网", url: site + "2" }] });
  web.reply = () => { throw Error("timeout"); };
  assert.equal((await service.searchLinks({ title })).groups[0].kind, "third-party");
});

test("meta and JS hops use final status and handle timeouts, loops and hop limits", async (t) => {
  const { service, web } = await fixture(t);
  for (const [code, status] of [[200, "openable"], [404, "dead"], [410, "dead"], [403, "restricted"],
    [429, "rate-limited"], [503, "error"]]) {
    web.reply = url => url === site ? page(url, 200, jump("/mid"))
      : url.endsWith("/mid") ? page(url, 200, '<script>location.href="/end"</script>') : page(url, code);
    const target = await service.resolveUrl(site);
    assert.equal(target.finalUrl, "https://books.example/end");
    assert.equal(target.status, status);
  }
  web.reply = url => url === site ? page(url, 200, jump("/mid")) : Promise.reject(Error("timeout"));
  assert.equal((await service.resolveUrl(site)).status, "error");
  web.reply = url => page(url, 200, jump(url === site ? "/mid" : site));
  assert.equal((await service.resolveUrl(site)).status, "error");
  web.reply = url => page(url, 200, jump(url + "2"));
  assert.equal((await service.resolveUrl(site)).status, "error");
});

test("all dead after recheck updates the record, counts, history and export", async (t) => {
  const { service, web, store } = await fixture(t);
  const r = await service.importUrls({ urls: [site] });
  web.reply = url => page(url, 404);
  await service.recheck(r.searchId, r.groups[0].groupId);
  const updated = await store.getSearch(r.searchId);
  assert.equal(updated.groups.length, 0);
  assert.equal(updated.stats.dead, 1);
  assert.equal(updated.stats.statuses.openable, 0);
  assert.equal(updated.filteredItems[0].reason, "dead");
  const exported = await service.exportLinks(r.searchId, "json");
  assert.deepEqual(JSON.parse(await fs.readFile(exported.path, "utf8")), (await service.history("get", r.searchId)).search);
});

test("recheck splits merged sources from legacy history, then merges with untouched group", async (t) => {
  const { service, web, store, calls } = await fixture(t);
  web.reply = () => page(site);
  const r = await service.importUrls({ urls: [site, site + "2"] });
  assert.equal(r.groups[0].duplicates.length, 0);
  const { searchId, work, groups, queries, stats, filtered, filteredItems, createdAt } = r;
  await store.saveSearch({ searchId, work, groups, queries, stats, filtered, filteredItems, createdAt });
  web.reply = url => page(url === site ? official : url);
  await service.recheck(searchId, groups[0].groupId);
  const split = await store.getSearch(searchId);
  assert.equal(split.groups.length, 2);
  assert.equal(split.stats.duplicates, 0);
  calls.length = 0;
  web.reply = () => page(official);
  await service.recheck(searchId, split.groups.find(g => !g.platformId).groupId);
  const merged = await store.getSearch(searchId);
  assert.deepEqual(calls, [site + "2"]);
  assert.equal(merged.groups.length, 1);
  assert.equal(merged.stats.duplicates, 1);
  assert.deepEqual(merged.groups[0].sources.sort(), [site, site + "2"]);
});

test("concurrent settings, platform and block updates survive across store instances", async (t) => {
  const { store, peer } = await fixture(t);
  await Promise.all(Array.from({ length: 12 }, (_, i) => peer().blocklist("add", { type: "domain", value: i + ".example" })));
  assert.equal((await store.blocklist()).blockedDomains.length, 12);
  await Promise.all([peer().settingsAction("save", { maxProbe: 9 }), peer().settingsAction("save", { maxResults: 17 })]);
  assert.equal((await store.settings()).maxProbe, 9);
  assert.equal((await store.settings()).maxResults, 17);
  await Promise.all(["a", "b", "c"].map(name => peer().platformsAction("add", { name, domains: [name + ".example"] })));
  assert.equal(new Set((await store.customPlatforms()).map(x => x.platformId)).size, 3);
});

test("failed replacement keeps the original settings and cleans temporary files", async (t) => {
  const { store } = await fixture(t);
  await store.saveSettings({ maxResults: 37 });
  const original = await fs.readFile(store.dir("settings.json"));
  const rename = t.mock.method(fs, "rename", async () => { throw Error("rename failed"); });
  await assert.rejects(store.saveSettings({ maxProbe: 32 }), /rename failed/);
  rename.mock.restore();
  assert.deepEqual(await fs.readFile(store.dir("settings.json")), original);
  assert.ok(!(await fs.readdir(store.root)).some(file => file.includes(".tmp-")));
  await store.saveSettings({ maxProbe: 32 });
  assert.equal((await store.settings()).maxResults, 37);
});

test("corrupt blocklist fails closed and is not overwritten", async (t) => {
  const { service, store, calls } = await fixture(t);
  await fs.writeFile(store.dir("blocklist.json"), "{");
  await assert.rejects(service.searchLinks({ title }));
  await assert.rejects(service.blocklist("add", { type: "domain", value: "new.example" }));
  assert.deepEqual(calls, []);
  assert.equal(await fs.readFile(store.dir("blocklist.json"), "utf8"), "{");
});

test("new blocks during a batch stop queued probes, next hops and partial previews", async (t) => {
  const { service, peer, web, calls, store } = await fixture(t);
  await store.saveSettings({ concurrency: 1 });
  web.reply = async url => {
    if (url === site) {
      await peer().blocklist("add", { type: "platform", value: "qidian" });
      return page(url, 200, jump(official));
    }
    return page(url);
  };
  const previews = [];
  const result = await service.importUrls({
    urls: [site, official, "https://other.example/ok"],
    onProgress: event => { if (event.partial) previews.push(event.partial); },
  });
  assert.deepEqual(calls, [site, "https://other.example/ok"]);
  assert.equal(result.stats.blocked, 2);
  assert.equal(previews.length, 1);
  assert.deepEqual(previews[0].groups.map(g => g.domain), ["other.example"]);
});

test("two rechecks update the same history without losing the first result", async (t) => {
  const { peer, web, store, service } = await fixture(t);
  const original = await service.importUrls({ urls: [site, official] });
  web.reply = url => page(url, url === site ? 410 : 403);
  await Promise.all(original.groups.map(group => peer().recheck(original.searchId, group.groupId)));
  const record = await store.getSearch(original.searchId);
  assert.equal(record.stats.dead, 1);
  assert.equal(record.stats.statuses.restricted, 1);
  assert.equal(record.groups.length, 1);
});

test("legacy history corrects misleading badges and removes blocked metadata without rewriting disk", async (t) => {
  const { store, service } = await fixture(t);
  const r = await service.importUrls({ urls: [site] });
  const fake = { kind: "official", platformId: "qidian", platformName: "起点中文网" };
  Object.assign(r.groups[0], fake);
  Object.assign(r.groups[0].representative, fake, { canonicalUrl: official, via: "→起点中文网" });
  await store.saveSearch(r);
  await service.blocklist("add", { type: "platform", value: "qidian" });
  const { search } = await service.history("get", r.searchId);
  assert.equal(search.groups[0].kind, "third-party");
  assert.equal(search.groups[0].representative.canonicalUrl, "");
  assert.ok(!JSON.stringify(search).includes("起点中文网"));
  assert.deepEqual(await store.getSearch(r.searchId), r);
});

test("unusable title entities do not abort an entire probe batch", async (t) => {
  const { web, service } = await fixture(t);
  web.reply = url => page(url, 200, "&#1114112;");
  const r = await service.importUrls({ urls: [site, official] });
  assert.equal(r.groups.length, 2);
});
