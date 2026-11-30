/** URL normalization and domain helpers. No network, no browser globals. */

const TRACKING_KEY = /^(utm_|spm$|from$|source$|ref$|referrer$|fbclid$|gclid$|share_token$|sharefrom$|share_source$|_t$)/i;

export function isHttpUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeUrl(value) {
  try {
    const url = new URL(String(value).trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    if ((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443")) {
      url.port = "";
    }
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_KEY.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    let pathname = url.pathname || "/";
    if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
    url.pathname = pathname;
    return url.toString();
  } catch {
    return "";
  }
}

export function hostOf(value) {
  try {
    return new URL(String(value)).hostname.toLowerCase();
  } catch {
    return "";
  }
}

const MULTI_SUFFIX = new Set([
  "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "ac.cn",
  "co.uk", "org.uk", "co.jp", "ne.jp", "com.au", "net.au",
  "co.nz", "com.br", "com.tw", "com.hk", "com.sg", "co.kr",
]);

export function registrableDomain(value) {
  const host = hostOf(value);
  if (!host) return "";
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return host;
  const parts = host.split(".").filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join(".");
  if (MULTI_SUFFIX.has(lastTwo)) return parts.slice(-3).join(".");
  return lastTwo;
}

export function sameSite(a, b) {
  const da = registrableDomain(a);
  const db = registrableDomain(b);
  return Boolean(da) && da === db;
}

export function displayHost(value) {
  return hostOf(value).replace(/^www\./, "");
}

/** Heuristic: prefer a book/detail page over a chapter/read/download page. */
export function isSearchPage(value) {
  try {
    const pathname = new URL(String(value)).pathname.toLowerCase();
    return /(^|\/)(search|sousuo|so|query|find|searchresult)(\/|$)/.test(pathname);
  } catch {
    return false;
  }
}

export function isHomepage(value) {
  try {
    const url = new URL(String(value));
    return url.pathname === "/" || url.pathname === "";
  } catch {
    return false;
  }
}

export function isBookLikeUrl(value) {
  try {
    const url = new URL(String(value));
    const pathname = url.pathname.toLowerCase();
    if (isSearchPage(value)) return false;
    if (/(chapter|read|reader|txt|down|download|play)/.test(pathname)) return false;
    if (/(book|novel|xiaoshuo|info|detail|subject)/.test(pathname)) return true;
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      const labels = url.hostname.split(".").filter(Boolean);
      return labels.length > 2 && !["www", "m", "book", "wap"].includes(labels[0]);
    }
    return segments.length <= 2;
  } catch {
    return false;
  }
}

export function normalizeTitle(value) {
  return String(value ?? "")
    .replace(/[《》〈〉]/g, "")
    .replace(/[\u3000\s]+/g, " ")
    .replace(/[（(]\s*(全本|完结|免费阅读|无弹窗|最新章节)\s*[）)]/gi, "")
    .replace(/(最新章节|全文阅读|无弹窗|免费阅读|笔趣阁|小说)$/g, "")
    .trim()
    .toLowerCase();
}

export function normalizeAuthor(value) {
  return String(value ?? "")
    .replace(/[（(]\s*(著|作品|小说)\s*[）)]/g, "")
    .replace(/(著|作品|小说)$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
