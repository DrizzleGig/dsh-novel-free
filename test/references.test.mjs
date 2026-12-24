import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FreeStore } from "../lib/store.mjs";
import { FreeService } from "../lib/search.mjs";
import { references } from "../lib/references.mjs";
import { workEvidence } from "../lib/core/work.mjs";

async function fixture(t, custom) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "free-reference-"));
  t.after(() => fs.rm(root, { force: true, recursive: true, maxRetries: 3 }));
  const store = new FreeStore(root);
  await store.init();
  const sources = custom || [
    { url: "https://book.qidian.com/info/11", title: "《归港》 作者：舟白", snippet: "主角：叶青" },
    { url: "https://book.qidian.com/info/12", title: "《归港》 作者：江照", snippet: "主角：许晴" },
    { url: "https://books.example/13", title: "《归港》 作者：舟白", snippet: "主角：叶青" },
    { url: "https://other.example/14", title: "《归港》最新章节" },
  ];
  const web = {
    async search() { return { sources }; },
    async fetch({ url }) {
      return { url, statusCode: 200, body: "<title>" + sources.find(i => i.url === url)?.title + "</title>" };
    },
  };
  const service = new FreeService({ web, store });
  const record = await service.searchLinks({ title: "归港", author: "舟白", protagonist: "叶青" });
  const select = record.groups.map(g => ({ id: g.groupId, url: g.representative.finalUrl }));
  const input = { searchId: record.searchId, selection: select };
  const action = args => references(service, args);
  const add = { ...input, revision: 0, action: "add", name: "同类作品", note: "悬念的揭晓时点" };
  return { service, store, record, input, select, action, add, root, web };
}

test("same title on one platform retains both authors, protagonist evidence and missing metadata", async t => {
  const { service, record } = await fixture(t);
  const groups = record.groups;
  assert.equal(groups.length, 4);
  const [a, b] = groups.filter(g => g.platformId === "qidian");
  assert.notEqual(a.groupId, b.groupId);
  assert.deepEqual(a.representative.evidence.authors, ["舟白"]);
  assert.deepEqual(a.representative.evidence.leadNames, ["叶青"]);
  assert.deepEqual(b.representative.evidence.conflicts, ["与检索作者不同", "主角名需核对"]);
  assert.deepEqual(groups.find(g => g.domain === "other.example").representative.evidence.authors, []);
  await service.blocklist("add", {type: "group", value: b.groupKey});
  const refreshed = (await service.history("get", record.searchId)).search;
  assert.equal(refreshed.groups.length, 3);
  assert.ok(!JSON.stringify(refreshed).includes("/info/12"));
  await service.blocklist("add", {type: "group", value: "platform:qidian:" + record.work.workKey});
  assert.equal((await service.history("get", record.searchId)).search.groups.length, 2);
});

test("page and result bylines are evidence, not the user's terms", () => {
  const clue = workEvidence({ pageTitle: "《归港》作者：舟白", searchTitle: "《归港》作者：江照" }, {});
  assert.deepEqual(clue.authors, ["舟白","江照"]);
  assert.deepEqual(clue.conflicts, ["署名不一致"]);
  assert.equal(workEvidence({ title: "《归港》 - 许舟" }, {}).bylineHint, true);
  assert.deepEqual(workEvidence({ title:"归港 - 舟白" }, { title:"归港" }).authors, ["舟白"]);
  for (const title of ["归港_第2章", "归港_第一百零三回", "归港 - 跳转站", "归港 - 第三方书站"]) {
    assert.deepEqual(workEvidence({ title }, { title:"归港" }).authors, []);
  }
  assert.deepEqual(workEvidence({ title:"归港", snippet:"主角：叶青山" }, { protagonists:["叶青"] }).conflicts, ["主角名需核对"]);
  assert.deepEqual(workEvidence({ title: "《归港》 - 起点中文网" }, {author:"许舟"}).authors, []);
});

test("shelf survives history deletion, deduplicates per list and preserves notes", async t => {
  const { service, action, add, store, record, web, root } = await fixture(t);
  const one = await action(add);
  assert.equal(one.added, 4);
  const two = await action({ ...add, revision: one.revision, listId: one.listId, note: "不可覆盖" });
  assert.equal(two.skipped, 4);
  assert.equal(two.items[0].note, add.note);
  await service.history("remove", record.searchId);
  const peer = new FreeService({ store: new FreeStore(root), web });
  const opened = await references(peer);
  assert.equal(opened.items.length, 4);
  assert.deepEqual(opened.items[0].source, two.items[0].source);
  const raw = await store.readJson("references.json");
  assert.ok(!JSON.stringify(raw).includes('"snippet"'));
  const list = await action({ revision: two.revision, action: "create", name: "设定考据" });
  const moved = await action({ revision: list.revision, action:"edit", itemId: opened.items[0].id, listId:list.listId, note:"复核地名" });
  assert.equal(moved.items[0].listId, list.listId);
  assert.equal(moved.items[0].note, "复核地名");
  const other = await action({ action:"rename", listId:list.listId, revision:moved.revision, name:"古代港口" });
  assert.equal(other.lists[1].name, "古代港口");
  await assert.rejects(action({ action:"delete", listId:list.listId, revision:other.revision }), /空书单/);
  const removed = await action({ action:"remove", itemId: opened.items[0].id, revision:other.revision });
  assert.equal(removed.items.length,3);
  assert.equal((await action({ action:"delete", listId:list.listId, revision:removed.revision })).lists.length,1);
});

test("preview is explicit, numbered, ordered, does not include other sources or private notes by default", async t => {
  const { action, add, input, select } = await fixture(t);
  const direct = await action({ ...input, action:"preview", selection:[select[1],select[0],select[1]], question:"是否同名？" });
  assert.equal(direct.count,2);
  assert.equal(direct.duplicates,1);
  assert.match(direct.text, /是否同名？/);
  assert.match(direct.text, /\[1\] .*江照[\s\S]*\[2\] .*舟白/);
  assert.doesNotMatch(direct.text,/other\.example/);
  const shelf = await action(add);
  const saved = shelf.items[0];
  const args = { revision:shelf.revision, action:"preview", selection:[{id:saved.id,url:saved.source.url}], task:"research" };
  const preview = await action(args);
  assert.match(preview.text,/设定考据/);
  assert.ok(!preview.text.includes(add.note));
  assert.ok((await action({ ...args, includeNotes:true })).text.includes(add.note));
  await assert.rejects(action({ ...input, action:"preview", selection:[] }), /勾选/);
});

test("blocked, stale and forged URLs cannot enter a new shelf or a preview", async t => {
  const { service, action, add, select } = await fixture(t);
  await assert.rejects(action({ ...add, selection:[{...select[0],url:"https://unrelated.example/"}] }), /重选/);
  assert.equal((await action()).lists.length,0);
  const saved = await action(add);
  const ref = saved.items.find(i => i.source.url === select[0].url);
  await service.blocklist("add", {type:"platform",value:"qidian"});
  const after = await action();
  assert.equal(after.hidden,2);
  assert.ok(!JSON.stringify(after).includes("qidian"));
  await assert.rejects(action({ ...add, action:"preview" }), /重选/);
  await assert.rejects(action({ action:"preview",revision:saved.revision,selection:[{ id:ref.id,url:ref.source.url }] }), /重选/);
  await service.blocklist("remove", {type:"platform",value:"qidian"});
  assert.equal((await action()).items.length,4);
});

test("reject unsafe references and external storage even when invoked without the UI", async t => {
  for (const url of ["https://pan.baidu.com/s/test","https://books.example/12?token=private"]) {
    const { action, add } = await fixture(t, [{url,title:"《归港》"}]);
    await assert.rejects(action(add), /网盘|私密/);
    assert.equal((await action()).lists.length,0);
  }
});

test("stale writers fail without overwriting and malformed files are not replaced", async t => {
  const { action, add, root, store } = await fixture(t);
  const second = new FreeService({ store:new FreeStore(root) });
  const attempts = await Promise.allSettled([action(add), references(second, { ...add, name:"另一份" })]);
  assert.equal(attempts.filter(i => i.status === "fulfilled").length,1);
  assert.match(attempts.find(i => i.status === "rejected").reason.message,/刷新/);
  await store.writeJson("references.json", { version:99, unrecognized:true });
  await assert.rejects(action(add), /书单数据格式异常/);
  assert.equal((await store.readJson("references.json")).version,99);
});
