import test from "node:test";
import assert from "node:assert/strict";
import { matchPlatform, matchPlatformByName, isNetdisk } from "../lib/core/platforms.mjs";
import { parseHead, sampleText } from "../lib/core/html.mjs";
import { pageStatus } from "../lib/core/status.mjs";
import { addBlock, isDomainBlocked, isPlatformBlocked, removeBlock } from "../lib/core/blocklist.mjs";
import { buildGroups, targetGroupKey } from "../lib/core/group.mjs";

test("platform matching covers subdomains and QQ Reading aliases", () => {
  assert.equal(matchPlatform("https://book.qidian.com/info/1")?.platformId, "qidian");
  assert.equal(matchPlatform("https://m.qidian.com/book/1")?.platformId, "qidian");
  assert.equal(matchPlatform("https://ubook.reader.qq.com/book/1")?.platformId, "qqread");
  assert.equal(matchPlatform("https://book.qq.com/x")?.platformId, "qqread");
  assert.equal(matchPlatform("https://example.com/book/1"), null);
  assert.equal(matchPlatformByName("起点中文网 - 示例")?.platformId, "qidian");
});

test("netdisk matching", () => {
  assert.equal(isNetdisk("https://pan.baidu.com/s/1")?.platformId, "baidu-pan");
  assert.equal(isNetdisk("https://example.com/s/1"), null);
});

test("parseHead extracts title, canonical, meta refresh and site name", () => {
  const html = `
    <html><head>
      <title>示例书_起点中文网</title>
      <link rel="canonical" href="/info/1">
      <meta property="og:site_name" content="起点中文网">
      <meta http-equiv="refresh" content="0; url=/info/2">
    </head><body>正文</body></html>`;
  const head = parseHead(html, "https://book.qidian.com/book/1");
  assert.equal(head.title, "示例书_起点中文网");
  assert.equal(head.canonicalUrl, "https://book.qidian.com/info/1");
  assert.equal(head.redirectUrl, "https://book.qidian.com/info/2");
  assert.equal(head.siteName, "起点中文网");
  assert.match(sampleText("<p>正文</p><script>x</script>"), /正文/);
});

test("pageStatus distinguishes dead, login wall and openable", () => {
  assert.equal(pageStatus({ statusCode: 200, text: "页面不存在" }), "dead");
  assert.equal(pageStatus({ statusCode: 200, text: "请先登录后阅读" }), "login-wall");
  assert.equal(pageStatus({ statusCode: 200, text: "购买本章" }), "paywall");
  assert.equal(pageStatus({ statusCode: 200, text: "示例书 第一章" }), "openable");
  assert.equal(pageStatus({ statusCode: 404, text: "" }), "dead");
  assert.equal(pageStatus({ statusCode: 403, text: "" }), "restricted");
  assert.equal(pageStatus({ statusCode: 401, text: "" }), "restricted");
  assert.equal(pageStatus({ statusCode: 429, text: "" }), "rate-limited");
});

test("blocklist add/remove and matching", () => {
  let blocklist = addBlock({}, { type: "platform", value: "qqread" });
  blocklist = addBlock(blocklist, { type: "domain", value: "https://example.com/a" });
  assert.equal(isPlatformBlocked("qqread", blocklist), true);
  assert.equal(isDomainBlocked("https://sub.example.com/x", blocklist), true);
  assert.equal(isDomainBlocked("https://qidian.com/x", blocklist), false);
  blocklist = removeBlock(blocklist, { type: "platform", value: "qqread" });
  assert.equal(isPlatformBlocked("qqread", blocklist), false);
});

test("verified third-party sorts before unverified official", () => {
  const targets = [
    target({
      inputUrl: "https://book.qidian.com/info/2",
      finalUrl: "https://book.qidian.com/info/2",
      status: "error",
      title: "示例书_起点中文网",
      rank: 0,
    }),
    target({
      inputUrl: "https://example.com/book/2",
      finalUrl: "https://example.com/book/2",
      domain: "example.com",
      platformId: "",
      platformName: "",
      kind: "third-party",
      status: "openable",
      title: "示例书 - 第三方",
      rank: 1,
    }),
  ];
  const built = buildGroups(targets, { workKey: "示例书|作者", workTitle: "示例书", officialFirst: true });
  assert.equal(built.groups[0].kind, "third-party");
  assert.equal(built.groups[1].kind, "official");
});

test("same final URL merges once while different final URLs stay visible", () => {
  const targets = [
    target({
      inputUrl: "https://book.qidian.com/info/1?utm_source=a",
      finalUrl: "https://book.qidian.com/info/1",
      title: "示例书_起点中文网",
      rank: 1,
    }),
    target({
      inputUrl: "https://book.qidian.com/info/1?utm_source=b",
      finalUrl: "https://book.qidian.com/info/1",
      title: "示例书_起点中文网",
      rank: 2,
    }),
    target({
      inputUrl: "https://book.qidian.com/info/2",
      finalUrl: "https://book.qidian.com/info/2",
      title: "示例书_第二卷_起点中文网",
      rank: 3,
    }),
  ];
  const built = buildGroups(targets, { workKey: "示例书|作者", workTitle: "示例书", officialFirst: true });
  const qidian = built.groups.find((group) => group.platformId === "qidian");
  assert.equal(qidian.sourceCount, 3);
  assert.equal(qidian.duplicateCount, 2);
  assert.equal(qidian.duplicates.length, 1);
  assert.equal(qidian.duplicates[0].finalUrl, "https://book.qidian.com/info/2");
  assert.equal(built.filtered.duplicate, 2);
});

function target(overrides) {
  return {
    inputUrl: "https://book.qidian.com/info/1",
    finalUrl: "https://book.qidian.com/info/1",
    domain: "qidian.com",
    platformId: "qidian",
    platformName: "起点中文网",
    kind: "official",
    status: "openable",
    title: "示例书",
    rank: 0,
    ...overrides,
  };
}

test("buildGroups merges same platform and keeps different platforms separate", () => {
  const targets = [
    target({ inputUrl: "https://book.qidian.com/info/1", finalUrl: "https://book.qidian.com/info/1", rank: 0 }),
    target({ inputUrl: "https://book.qidian.com/chapter/1/2", finalUrl: "https://book.qidian.com/chapter/1/2", rank: 1 }),
    target({
      inputUrl: "https://ubook.reader.qq.com/book/1",
      finalUrl: "https://ubook.reader.qq.com/book/1",
      domain: "qq.com",
      platformId: "qqread",
      platformName: "QQ阅读",
      rank: 2,
    }),
    target({
      inputUrl: "https://example.com/book/1",
      finalUrl: "https://example.com/book/1",
      domain: "example.com",
      platformId: "",
      platformName: "",
      kind: "third-party",
      rank: 3,
    }),
    target({
      inputUrl: "https://example.com/dead",
      finalUrl: "https://example.com/dead",
      domain: "example.com",
      platformId: "",
      platformName: "",
      kind: "third-party",
      status: "dead",
      rank: 4,
    }),
    target({
      inputUrl: "https://pan.baidu.com/s/1",
      finalUrl: "https://pan.baidu.com/s/1",
      domain: "baidu.com",
      platformId: "baidu-pan",
      platformName: "百度网盘",
      kind: "external-storage",
      status: "external",
      rank: 5,
    }),
  ];
  const built = buildGroups(targets, { workKey: "示例书|作者", workTitle: "示例书", officialFirst: true });
  assert.equal(built.groups.length, 4);
  const qidian = built.groups.find((group) => group.platformId === "qidian");
  assert.equal(qidian.duplicateCount, 1);
  assert.equal(qidian.sourceCount, 2);
  assert.equal(qidian.representative.finalUrl, "https://book.qidian.com/info/1");
  assert.equal(built.filtered.dead, 1);
  assert.equal(targetGroupKey(targets[2], "示例书|作者").includes("qqread"), true);

  const blocked = buildGroups(targets, {
    workKey: "示例书|作者",
    blocklist: { blockedPlatforms: ["qqread"] },
  });
  assert.equal(blocked.groups.length, 3);
  assert.equal(blocked.filtered.blocked, 1);
});
