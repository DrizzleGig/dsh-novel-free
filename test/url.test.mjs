import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl, registrableDomain, isBookLikeUrl, normalizeTitle } from "../lib/core/url.mjs";

test("normalizeUrl removes tracking params and trailing slash", () => {
  const value = normalizeUrl("https://www.qidian.com/book/123/?utm_source=x&spm=y&id=9#abc");
  assert.equal(value, "https://www.qidian.com/book/123?id=9");
});

test("normalizeUrl rejects non-http schemes", () => {
  assert.equal(normalizeUrl("javascript:alert(1)"), "");
  assert.equal(normalizeUrl("file:///C:/a.txt"), "");
});

test("registrableDomain handles normal and multi-part suffixes", () => {
  assert.equal(registrableDomain("https://book.qidian.com/info/1"), "qidian.com");
  assert.equal(registrableDomain("https://a.b.com.cn/x"), "b.com.cn");
  assert.equal(registrableDomain("https://example.com/x"), "example.com");
});

test("isBookLikeUrl prefers detail pages over chapter pages", () => {
  assert.equal(isBookLikeUrl("https://book.qidian.com/info/123"), true);
  assert.equal(isBookLikeUrl("https://book.qidian.com/chapter/123/456"), false);
  assert.equal(isBookLikeUrl("https://www.wpingshu.com/"), false);
  assert.equal(isBookLikeUrl("https://hongloumeng.5000yan.com/"), true);
  assert.equal(isBookLikeUrl("https://example.com/search"), false);
});

test("normalizeTitle removes book marks and marketing suffixes", () => {
  assert.equal(normalizeTitle("《示例书》最新章节"), "示例书");
});
