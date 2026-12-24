import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

// Load the real remote against two isolated DSH peer stubs. No installed DSH required.
async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "free-remote-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  await fs.cp(new URL("../lib/", import.meta.url), path.join(dir, "lib"), { recursive: true });
  await fs.writeFile(path.join(dir, "package.json"), JSON.stringify({ type: "module" }));
  for (const [name, code] of Object.entries({
    "dsh-session": "export const SessionId = id => id;",
    "dsh-typert-protocol": "export class TypertRemoteService { constructor(ctx) { this.ctx = ctx; } } export const Remote = () => () => {};",
  })) {
    const root = path.join(dir, "node_modules", "@deepseek-ai", name);
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module", main: "index.js" }));
    await fs.writeFile(path.join(root, "index.js"), code);
  }
  const { default: Remote } = await import(pathToFileURL(path.join(dir, "lib", "remote.js")));
  const web = { async search() { throw Error("paste should never search"); }, fetch: async ({ url }) => page(url) };
  const host = new Remote({
    agents: { get: id => id }, workingDirectory: { ensure: id => path.join(dir, id) },
    web, typert: { register: config => assert.ok(config.invocations.some(x => x.method === "startImport")) },
  });
  return { host, web };
}

const url = "https://books.example/one";
const page = url => ({ url, statusCode: 200, body: { kind: "html", content: "<title>示例书</title>" } });

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test("import job is session-owned, cancels the actual probe and rejects late results", { timeout: 15000 }, async t => {
  const { host, web } = await setup(t);
  const started = deferred(), response = deferred();
  web.fetch = async (_, signal) => {
    started.resolve(signal);
    return response.promise;
  };
  const { jobId } = await host.startImport("a", { urls: [url] });
  const signal = await started.promise;
  await assert.rejects(host.cancelSearch("b", { jobId }), /无权/);
  await assert.rejects(host.searchStatus("b", { jobId }), /无权/);
  assert.equal(signal.aborted, false);
  const { job } = await host.cancelSearch("a", { jobId });
  assert.equal(job.status, "canceled");
  assert.equal(signal.aborted, true);
  response.resolve(page(url));
  await new Promise(resolve => setImmediate(resolve));
  const after = (await host.searchStatus("a", { jobId })).job;
  assert.equal(after.status, "canceled");
  assert.equal(after.result, null);
  assert.equal(after.partial, null);
  assert.deepEqual((await host.history("a", { action: "list" })).history, []);
});

test("cancel during the final save does not report a false cancellation", { timeout: 15000 }, async t => {
  const { host } = await setup(t);
  const service = await host.service("a");
  const saving = deferred(), commit = deferred(), done = deferred();
  const save = service.store.saveSearch.bind(service.store);
  service.store.saveSearch = async record => {
    saving.resolve();
    await commit.promise;
    return save(record);
  };
  const run = service.importUrls.bind(service);
  service.importUrls = options => run(options).finally(done.resolve);
  host.service = async () => service;
  const { jobId } = await host.startImport("a", { urls: [url] });
  await saving.promise;
  const { job } = await host.cancelSearch("a", { jobId });
  assert.equal(job.phase, "saving");
  assert.equal(job.status, "running");
  commit.resolve();
  await done.promise;
  await new Promise(resolve => setImmediate(resolve));
  const after = (await host.searchStatus("a", { jobId })).job;
  assert.equal(after.status, "succeeded");
  assert.equal(after.result.groups.length, 1);
  assert.equal((await host.history("a", { action: "list" })).history.length, 1);
});

test("reference actions use only the caller's workspace and its own saved searches", async t => {
  const { host } = await setup(t);
  const result = await host.importUrls("a", { urls: [url], showUnknown: true });
  const { groupId, representative } = result.groups[0];
  const params = {
    searchId: result.searchId, selection: [{ id: groupId, url: representative.finalUrl }],
    revision: 0, action: "add", name: "参考", note: "独立工作区备注",
  };
  const saved = await host.references("a", params);
  assert.equal(saved.items.length, 1);
  assert.equal(saved.items[0].source.url, url);
  assert.ok(!("path" in saved.items[0]));
  const input = {
    action: "preview", revision: saved.revision, includeNotes: true,
    selection: [{ id: saved.items[0].id, url }],
  };
  assert.match((await host.references("a", input)).text, /独立工作区备注/);
  await assert.rejects(host.references("b", params), /找不到这次搜索记录/);
  await assert.rejects(host.references("b", { ...params, action: "preview" }), /找不到这次搜索记录/);
  await assert.rejects(host.references("b", { ...input, revision: 0 }), /来源已变化/);
  const other = await host.references("b", { action: "list" });
  assert.deepEqual([other.revision, other.lists, other.items], [0, [], []]);
});
