import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FreeStore } from "../lib/store.mjs";
import { FreeService } from "../lib/search.mjs";

const HTML = {
  qidianBook: `<!doctype html><html><head><title>示例书_起点中文网</title><link rel="canonical" href="https://book.qidian.com/info/1"></head><body><h1>示例书</h1></body></html>`,
  qidianChapter: `<!doctype html><html><head><title>示例书_第2章_起点中文网</title><link rel="canonical" href="https://book.qidian.com/info/1"></head><body>第2章</body></html>`,
  qqread: `<!doctype html><html><head><title>示例书-QQ阅读</title><link rel="canonical" href="https://ubook.reader.qq.com/book/1"></head><body>示例书</body></html>`,
  third: `<!doctype html><html><head><title>示例书 - 第三方书站</title></head><body>示例书 第一章</body></html>`,
  dead: `<!doctype html><html><head><title>404</title></head><body>页面不存在</body></html>`,
  netdisk: `<!doctype html><html><head><title>百度网盘</title></head><body>文件分享</body></html>`,
  jianlai: `<!doctype html><html><head><title>剑来_起点中文网</title></head><body>剑来</body></html>`,
};

function makeSearchResults() {
  return {
    sources: [
      { url: "https://book.qidian.com/info/1", title: "示例书_起点中文网", snippet: "起点" },
      { url: "https://book.qidian.com/chapter/1/2", title: "示例书_第2章", snippet: "章节" },
      { url: "https://ubook.reader.qq.com/book/1", title: "示例书-QQ阅读", snippet: "QQ阅读" },
      { url: "https://example.com/go", title: "示例书 - 跳转站", snippet: "跳转" },
      { url: "https://example.com/book/9", title: "示例书 - 第三方书站", snippet: "第三方" },
      { url: "https://example.com/dead", title: "示例书 - 已下架", snippet: "404" },
      { url: "https://pan.baidu.com/s/1", title: "示例书 网盘", snippet: "网盘" },
    ],
  };
}

class FakeWeb {
  constructor() {
    this.searchCalls = 0;
    this.fetchCalls = 0;
    this.pages = new Map([
      ["https://book.qidian.com/info/1", { url: "https://book.qidian.com/info/1", statusCode: 200, body: { kind: "html", content: HTML.qidianBook } }],
      ["https://book.qidian.com/chapter/1/2", { url: "https://book.qidian.com/chapter/1/2", statusCode: 200, body: { kind: "html", content: HTML.qidianChapter } }],
      ["https://ubook.reader.qq.com/book/1", { url: "https://ubook.reader.qq.com/book/1", statusCode: 200, body: { kind: "html", content: HTML.qqread } }],
      ["https://example.com/go", { url: "https://book.qidian.com/info/1", statusCode: 200, body: { kind: "html", content: HTML.qidianBook } }],
      ["https://example.com/book/9", { url: "https://example.com/book/9", statusCode: 200, body: { kind: "html", content: HTML.third } }],
      ["https://example.com/dead", { url: "https://example.com/dead", statusCode: 404, body: { kind: "html", content: HTML.dead } }],
      ["https://pan.baidu.com/s/1", { url: "https://pan.baidu.com/s/1", statusCode: 200, body: { kind: "html", content: HTML.netdisk } }],
      ["https://example.com/jianlai", { url: "https://example.com/jianlai", statusCode: 200, body: { kind: "html", content: HTML.jianlai } }],
    ]);
  }

  async search() {
    this.searchCalls += 1;
    return makeSearchResults();
  }

  async fetch({ url }) {
    this.fetchCalls += 1;
    return this.pages.get(url) ?? {
      url,
      statusCode: 200,
      body: { kind: "html", content: `<html><head><title>${url}</title></head><body></body></html>` },
    };
  }
}

async function setup(options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dsh-novel-free-"));
  const store = new FreeStore(dir);
  await store.init();
  if (options.blocklist) await store.saveBlocklist(options.blocklist);
  const web = options.web ?? new FakeWeb();
  const service = new FreeService({ store, web, settings: options.settings });
  return { dir, store, web, service };
}

test("searchLinks groups by final platform, removes duplicates and dead links", async () => {
  const { service } = await setup();
  const result = await service.searchLinks({ title: "示例书", author: "作者" });

  assert.equal(result.needsWork, undefined);
  assert.equal(result.groups.length, 4);
  assert.ok(result.groups.some((group) => group.platformId === "qidian"));
  assert.ok(result.groups.some((group) => group.platformId === "qqread"));
  assert.ok(result.groups.some((group) => group.kind === "third-party"));
  assert.ok(result.groups.some((group) => group.kind === "external-storage"));

  const qidian = result.groups.find((group) => group.platformId === "qidian");
  assert.equal(qidian.duplicateCount, 2);
  assert.equal(qidian.representative.finalUrl, "https://book.qidian.com/info/1");
  assert.equal(result.stats.dead, 1);
  assert.equal(result.stats.duplicates, 2);
});

test("restricted pages are counted in status statistics", async () => {
  const web = {
    async search() {
      return { sources: [{ url: "https://example.com/restricted", title: "示例书 - 访问受限", snippet: "403" }] };
    },
    async fetch() {
      return { url: "https://example.com/restricted", statusCode: 403, body: { kind: "html", content: "<html><head><title>示例书</title></head></html>" } };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ title: "示例书" });
  assert.equal(result.stats.statuses.restricted, 1);
  assert.equal(result.groups[0].representative.status, "restricted");
});

test("blocking a platform hides it and its redirect targets", async () => {
  const { service } = await setup();
  const first = await service.searchLinks({ title: "示例书", author: "作者" });
  assert.ok(first.groups.some((group) => group.platformId === "qqread"));

  await service.blocklist("add", { type: "platform", value: "qqread" });
  const second = await service.searchLinks({ title: "示例书", author: "作者" });
  assert.equal(second.groups.some((group) => group.platformId === "qqread"), false);
  assert.ok(second.stats.blocked >= 1);
});

test("platform blocklist accepts display names", async () => {
  const { service } = await setup();
  const value = await service.blocklist("add", { type: "platform", value: "QQ阅读" });
  assert.deepEqual(value.blocklist.blockedPlatforms, ["qqread"]);
});

test("blocking a domain removes the site and its redirects", async () => {
  const { service } = await setup();
  const first = await service.searchLinks({ title: "示例书", author: "作者" });
  assert.ok(first.groups.some((group) => group.domain === "example.com"));

  await service.blocklist("add", { type: "domain", value: "example.com" });
  const second = await service.searchLinks({ title: "示例书", author: "作者" });
  assert.equal(second.groups.some((group) => group.domain === "example.com"), false);
});

test("history and markdown export are written without chapter text", async () => {
  const { service, store } = await setup();
  const result = await service.searchLinks({ title: "示例书", author: "作者" });
  const history = await service.history("list");
  assert.ok(history.history.length >= 1);
  assert.equal(history.history[0].title, "示例书");

  const exported = await service.exportLinks(result.searchId, "md");
  assert.equal(exported.format, "md");
  const text = await fs.readFile(exported.path, "utf8");
  assert.match(text, /示例书/);
  assert.equal(text.includes("第2章"), false);

  const jsonPath = await service.exportLinks(result.searchId, "json");
  const jsonText = await fs.readFile(jsonPath.path, "utf8");
  assert.equal(JSON.parse(jsonText).searchId, result.searchId);

  const record = await store.getSearch(result.searchId);
  assert.equal(record.groups.length, 4);
});

test("protagonist-only search returns work candidates before link search", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://example.com/jianlai", title: "《剑来》最新章节_起点中文网", snippet: "陈平安" },
          { url: "https://example.com/other", title: "另一本小说", snippet: "" },
        ],
      };
    },
    async fetch({ url }) {
      return { url, statusCode: 200, body: { kind: "html", content: HTML.jianlai } };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ protagonist: "陈平安" });
  assert.equal(result.needsWork, true);
  assert.equal(result.workCandidates[0].title, "剑来");
});

test("search pages and unrelated homepages are classified unknown and hidden", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://example.com/search", title: "红楼梦_站内全文搜索" },
          { url: "https://www.wpingshu.com/", title: "红楼梦评书大全免费全部在线收听" },
        ],
      };
    },
    async fetch({ url }) {
      return {
        url,
        statusCode: 200,
        body: {
          kind: "html",
          content: url.endsWith("/search")
            ? "<html><head><title>红楼梦_站内全文搜索</title></head><body>搜索</body></html>"
            : "<html><head><title>红楼梦评书大全免费全部在线收听</title></head><body>评书</body></html>",
        },
      };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ title: "红楼梦", author: "曹雪芹" });
  assert.equal(result.groups.length, 0);
  assert.equal(result.stats.unknown, 1);
  assert.equal(result.stats.media, 1);
  assert.ok(result.filteredItems.length >= 2);
});

test("metadata and media are filtered by default and counted in diagnostics", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://book.qq.com/book-detail/1", title: "斗罗大陆_QQ阅读", snippet: "斗罗大陆 小说" },
          { url: "https://baike.baidu.com/item/斗罗大陆", title: "斗罗大陆_百度百科", snippet: "漫画 动画 作品" },
          { url: "https://v.qq.com/x/cover/a.html", title: "斗罗大陆 电视剧", snippet: "在线观看 全集" },
        ],
      };
    },
    async fetch({ url }) {
      const title = url.includes("baike")
        ? "斗罗大陆_百度百科"
        : url.includes("v.qq.com")
          ? "斗罗大陆 电视剧_腾讯视频"
          : "斗罗大陆_QQ阅读";
      return { url, statusCode: 200, body: { kind: "html", content: `<html><head><title>${title}</title></head><body>${title}</body></html>` } };
    },
  };
  const { service } = await setup({ web });
  const hidden = await service.searchLinks({ title: "斗罗大陆" });
  assert.equal(hidden.groups.length, 1);
  assert.equal(hidden.stats.metadata, 1);
  assert.equal(hidden.stats.media, 1);
  assert.equal(hidden.filteredItems.length, 2);
  assert.deepEqual(hidden.filteredItems.map((item) => item.reason).sort(), ["media", "metadata"]);

  const shown = await service.searchLinks({ title: "斗罗大陆", showMetadata: true, showMedia: true });
  assert.equal(shown.groups.length, 3);
  assert.equal(shown.stats.metadata, 0);
  assert.equal(shown.stats.media, 0);
});

test("a search with only noise returns zero groups but keeps filtered diagnostics", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://baike.baidu.com/item/斗罗大陆", title: "斗罗大陆_百度百科", snippet: "百科" },
          { url: "https://v.qq.com/x/cover/a.html", title: "斗罗大陆 动画", snippet: "在线观看" },
        ],
      };
    },
    async fetch({ url }) {
      return { url, statusCode: 200, body: { kind: "html", content: `<html><head><title>${url.includes("baike") ? "斗罗大陆_百度百科" : "斗罗大陆 动画"}</title></head><body>内容</body></html>` } };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ title: "斗罗大陆" });
  assert.equal(result.groups.length, 0);
  assert.ok(result.filteredItems.length >= 2);
  assert.ok(result.stats.metadata + result.stats.media >= 2);
});

test("importUrls dedupes pasted links and builds groups", async () => {
  const web = {
    async search() { return { sources: [] }; },
    async fetch({ url }) {
      const qidian = url.includes("qidian");
      return {
        url,
        statusCode: 200,
        body: { kind: "html", content: `<html><head><title>示例书_${qidian ? "起点中文网" : "QQ阅读"}</title></head><body>示例书</body></html>` },
      };
    },
  };
  const { service } = await setup({ web });
  const result = await service.importUrls({
    urls: [
      "https://book.qidian.com/info/1?utm_source=x",
      "https://book.qidian.com/info/1",
      "https://ubook.reader.qq.com/book/1",
      "not-a-url",
    ],
  });
  assert.equal(result.work.title, "粘贴链接");
  assert.equal(result.groups.length, 2);
  assert.equal(result.stats.candidates, 2);
});

test("probe failures stay visible as unverified instead of an empty result", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://www.qimao.com/shuku/1", title: "斗罗大陆-七猫", snippet: "小说" },
          { url: "https://www.hetushu.com/book/27/", title: "斗罗大陆-和图书", snippet: "小说" },
        ],
      };
    },
    async fetch() {
      throw new Error("HTTP 403");
    },
  };
  const { service } = await setup({ web });
  const shown = await service.searchLinks({ title: "斗罗大陆" });
  assert.equal(shown.groups.length, 2);
  assert.equal(shown.stats.unverified, 2);
  assert.ok(shown.groups.some((group) => group.platformId === "qimao"));
  assert.ok(shown.groups.every((group) => group.representative.status === "error"));

  const hidden = await service.searchLinks({ title: "斗罗大陆", showUnverified: false });
  assert.equal(hidden.groups.length, 0);
  assert.equal(hidden.stats.error, 2);
  assert.equal(hidden.filteredItems.length, 2);
});

test("irrelevant search results are dropped before probing", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "https://www.hanyuguoxue.com/zidian/zi-26007", title: "斗（dǒu、dòu）- 斗的意思与解释", snippet: "多音字" },
          { url: "https://book.qq.com/book-detail/1", title: "斗罗大陆_QQ阅读", snippet: "唐家三少" },
        ],
      };
    },
    async fetch({ url }) {
      return { url, statusCode: 200, body: { kind: "html", content: `<html><head><title>斗罗大陆</title></head><body>斗罗大陆</body></html>` } };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ title: "斗罗大陆" });
  assert.equal(result.stats.candidates, 2);
  assert.equal(result.stats.irrelevant, 1);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].platformId, "qqread");
});

test("animation host names are treated as media even without media keywords", async () => {
  const web = {
    async search() {
      return {
        sources: [
          { url: "http://animation.china.com.cn/2024-03/20/content_1.html", title: "斗罗大陆", snippet: "斗罗大陆 2024" },
          { url: "https://book.qidian.com/info/1", title: "斗罗大陆_起点中文网", snippet: "小说" },
        ],
      };
    },
    async fetch({ url }) {
      return { url, statusCode: 200, body: { kind: "html", content: `<html><head><title>斗罗大陆</title></head><body>斗罗大陆</body></html>` } };
    },
  };
  const { service } = await setup({ web });
  const result = await service.searchLinks({ title: "斗罗大陆" });
  assert.equal(result.groups.length, 1);
  assert.equal(result.stats.media, 1);
  assert.equal(result.filteredItems.find((item) => item.reason === "media")?.domain, "china.com.cn");
});

test("custom platforms can be added, listed and removed", async () => {
  const { service } = await setup();
  const added = await service.platformsAction("add", { name: "某站", domains: ["https://www.example.com/path"] });
  assert.ok(added.platform.platformId.startsWith("custom-"));
  assert.ok(added.platforms.some((item) => item.name === "某站"));
  assert.deepEqual(added.platform.domains, ["example.com"]);

  const listed = await service.platformsAction("list");
  assert.ok(listed.platforms.some((item) => item.name === "某站"));

  const removed = await service.platformsAction("remove", { platformId: added.platform.platformId });
  assert.equal(removed.platforms.some((item) => item.name === "某站"), false);
});

test("existing platforms can receive extra domains as aliases", async () => {
  const { service } = await setup();
  const added = await service.platformsAction("alias", {
    platformId: "qidian",
    domains: ["m2.qidian.com"],
  });
  const qidian = added.platforms.filter((item) => item.platformId === "qidian");
  assert.equal(qidian.length, 1);
  assert.ok(qidian[0].domains.includes("m2.qidian.com"));
  const listed = await service.platformsAction("list");
  assert.equal(listed.platforms.filter((item) => item.platformId === "qidian").length, 1);
});

test("search reports progress phases and partial groups", async () => {
  const { service } = await setup();
  const events = [];
  await service.searchLinks({ title: "示例书", author: "作者", onProgress: (progress) => events.push(progress) });
  assert.ok(events.some((event) => event.phase === "searching"));
  assert.ok(events.some((event) => event.phase === "probing"));
  assert.ok(events.some((event) => event.phase === "grouping"));
  assert.ok(events.some((event) => (event.partial?.groups || []).length > 0));
});

test("search cancellation is reported as CANCELLED", async () => {
  const { service } = await setup();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    service.searchLinks({ title: "示例书", signal: controller.signal }),
    (error) => error?.code === "CANCELLED",
  );
});

test("settings are clamped and persisted", async () => {
  const { service, store } = await setup();
  const saved = await service.settingsAction("save", { maxResults: 500, maxProbe: -1, officialFirst: false });
  assert.equal(saved.settings.maxResults, 100);
  assert.equal(saved.settings.maxProbe, 5);
  assert.equal(saved.settings.officialFirst, false);
  const loaded = await store.settings();
  assert.equal(loaded.maxResults, 100);
});

test("sidebar background is persisted and invalid colors fall back", async () => {
  const { service } = await setup();
  const saved = await service.settingsAction("save", { uiBackground: "#EAF2F8" });
  assert.equal(saved.settings.uiBackground, "#eaf2f8");
  const loaded = await service.settingsAction("get");
  assert.equal(loaded.settings.uiBackground, "#eaf2f8");
  const bad = await service.settingsAction("save", { uiBackground: "not-a-color" });
  assert.equal(bad.settings.uiBackground, "#f7f6f2");
});

test("resolveUrl resolves a single URL without saving history", async () => {
  const { service } = await setup();
  const target = await service.resolveUrl("https://book.qidian.com/info/1");
  assert.equal(target.platformId, "qidian");
  assert.equal(target.status, "openable");
});
