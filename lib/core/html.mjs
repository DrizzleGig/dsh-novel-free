/** Small HTML head parser. We never keep page bodies; only title/canonical/redirect/site name. */

const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text) {
  return String(text ?? "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const value = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return Number.isInteger(value) && value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "�";
    }
    return ENTITY[code.toLowerCase()] ?? match;
  });
}

export function stripTags(text) {
  return decodeEntities(String(text ?? "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag, name) {
  const match = String(tag).match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? match[1] ?? match[2] ?? match[3] ?? "" : "";
}

function absolute(value, baseUrl) {
  try {
    const url = new URL(String(value).trim().replace(/^['"]|['"]$/g, ""), baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function extractTitle(html) {
  const match = String(html ?? "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? stripTags(match[1]) : "";
}

export function extractCanonical(html, baseUrl) {
  const tags = String(html ?? "").match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (!/rel\s*=\s*["']?canonical/i.test(tag)) continue;
    const href = attr(tag, "href");
    const url = href ? absolute(href, baseUrl) : "";
    if (url) return url;
  }
  return "";
}

export function extractMetaRefresh(html, baseUrl) {
  const tags = String(html ?? "").match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (!/http-equiv\s*=\s*["']?refresh/i.test(tag)) continue;
    const content = attr(tag, "content");
    const match = content.match(/url\s*=\s*([^;]+)/i);
    const url = match ? absolute(match[1], baseUrl) : "";
    if (url) return url;
  }
  return "";
}

export function extractJsRedirect(html, baseUrl) {
  const text = String(html ?? "").slice(0, 20000);
  const patterns = [
    /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i,
    /location\.replace\(\s*["']([^"']+)["']\s*\)/i,
    /window\.location\.assign\(\s*["']([^"']+)["']\s*\)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const url = absolute(match[1], baseUrl);
    if (url) return url;
  }
  return "";
}

export function extractSiteName(html) {
  const tags = String(html ?? "").match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (!/property\s*=\s*["']?og:site_name/i.test(tag)) continue;
    const content = attr(tag, "content");
    if (content) return decodeEntities(content).trim();
  }
  return "";
}

export function parseHead(html, baseUrl) {
  const text = String(html ?? "").slice(0, 60000);
  return {
    title: extractTitle(text),
    canonicalUrl: extractCanonical(text, baseUrl),
    redirectUrl: extractMetaRefresh(text, baseUrl) || extractJsRedirect(text, baseUrl),
    siteName: extractSiteName(text),
  };
}

export function sampleText(html) {
  const text = String(html ?? "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ");
  return stripTags(text).slice(0, 20000);
}
