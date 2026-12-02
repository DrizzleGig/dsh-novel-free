import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../client.js", import.meta.url), "utf8");
const match = source.match(/\n    function unwrap\(result\) \{[\s\S]*?\n    \}/);
assert.ok(match, "client.js 中应存在 unwrap 函数");
const unwrap = new Function(`${match[0]}\nreturn unwrap;`)();

test("unwrap extracts a successful RemoteResult envelope", () => {
  const value = { settings: { maxResults: 30 }, blocklist: { blockedPlatforms: [] } };
  assert.deepEqual(unwrap({ ok: true, value }), value);
});

test("unwrap throws the real message from a failed RemoteResult", () => {
  assert.throws(
    () => unwrap({ ok: false, error: { code: "NOT_FOUND", message: "找不到搜索任务" } }),
    /找不到搜索任务/,
  );
});

test("unwrap remains compatible with legacy bare values and failures", () => {
  const bare = { settings: { maxResults: 30 } };
  assert.equal(unwrap(bare), bare);
  assert.throws(() => unwrap({ ok: false, message: "旧错误" }), /旧错误/);
});
