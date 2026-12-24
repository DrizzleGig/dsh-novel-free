/** Use the actual destination for trust. User aliases still control grouping and blocking. */
import { hostOf, registrableDomain, isHomepage, isSearchPage, normalizeTitle } from "./url.mjs";
import { matchPlatform } from "./platforms.mjs";
import { conflictsWithWork, workEvidence } from "./work.mjs";
import { targetGroupKey } from "./group.mjs";
import { isDomainBlocked, isGroupBlocked, isPlatformBlocked } from "./blocklist.mjs";

const MEDIA_HINT = /动漫|动画|漫画|视频|在线观看|全集|第\d+集|PV|预告|游戏|手游|攻略|电视剧|电影|广播剧|听书|评书|有声/;
const NOVEL_HINT = /小说|原著|全文|章节|目录|作者|阅读|txt|书页/;
const META_HINT = /百科|词条|问答|知道|知乎|豆瓣|人物介绍|设定集/;
const MEDIA_HOST = /(^|\.)(animation|anime|comic|manga|manhua|dongman|acg|video|movie|film|game|music|audio|podcast)\./i;
const META_HOST = /(^|\.)(baike|zhidao|wiki|wikipedia|zhihu|douban)\./i;

function classifyTextKind(title, snippet, url = "") {
  const host = hostOf(url);
  if (MEDIA_HOST.test(host)) return "media";
  if (META_HOST.test(host)) return "metadata";
  const text = `${title ?? ""} ${snippet ?? ""}`;
  if (MEDIA_HINT.test(text) && !NOVEL_HINT.test(text)) return "media";
  if (META_HINT.test(text) && !NOVEL_HINT.test(text)) return "metadata";
  return "";
}

function destination(url, custom) {
  const builtin = matchPlatform(url);
  const platform = builtin || matchPlatform(url, custom);
  return {
    domain: registrableDomain(url),
    platformId: platform?.platformId ?? "",
    platformName: platform?.name ?? "",
    kind: builtin?.kind ?? "third-party",
  };
}

export function blockedUrl(url, { blocklist, custom, work }) {
  if (!url || !blocklist) return false;
  if (isDomainBlocked(url, blocklist)) return true;
  const target = { ...destination(url, custom), finalUrl: url };
  return isPlatformBlocked(target.platformId, blocklist) ||
    (work?.workKey && isGroupBlocked(targetGroupKey(target, work.workKey), blocklist));
}

export function blockedTarget(target, policy) {
  return [target.inputUrl, ...(target.hops ?? []), target.finalUrl].some(url => blockedUrl(url, policy));
}

// Reapply mutable platform rules and work-specific heuristics on cache and history reads.
export function classifyTarget(target, policy) {
  const { custom, work } = policy;
  const { finalUrl, inputUrl } = target;
  const platform = destination(finalUrl, custom);
  const searchPage = isSearchPage(finalUrl);
  let status = target.pageStatus ?? target.status;
  const workTitle = normalizeTitle(work?.title);
  const pageTitle = normalizeTitle(target.pageTitle ?? target.title);
  if (platform.kind === "external-storage") status = "external";
  else if (status === "openable" && workTitle) {
    if (searchPage || (!platform.platformId && !finalUrl.includes("#") && (!pageTitle ||
        (!pageTitle.includes(workTitle) && isHomepage(finalUrl))))) status = "unknown";
  }
  if (platform.kind === "third-party") {
    platform.kind = classifyTextKind(target.title, target.snippet, finalUrl) || "third-party";
  }
  const via = [];
  if (finalUrl !== inputUrl) via.push("跳转");
  if (target.hops?.length) via.push("meta/JS");
  if (searchPage) via.push("搜索页");
  if (platform.platformName) via.push("→" + platform.platformName);
  if (status === "error" && target.failure) via.push(target.failure);
  return {
    ...target, ...platform, status, searchPage, via: via.join(" · "),
    evidence: workEvidence(target, work),
    workMismatch: status === "openable" && conflictsWithWork(target.pageTitle ?? target.title, work),
    canonicalUrl: blockedUrl(target.canonicalUrl, policy) ? "" : target.canonicalUrl ?? "",
    confidence: platform.platformId ? 0.9 : 0.5,
  };
}

// Pre-0.3.5 histories only retained one representative per final URL. Preserve
// every recorded input so a later recheck can split formerly identical mirrors.
export function historyTargets(record) {
  if (Array.isArray(record._targets)) return record._targets;
  const all = new Map();
  for (const group of record.groups ?? []) {
    for (const target of [group.representative, ...(group.duplicates ?? [])]) {
      if (target?.finalUrl) all.set(target.inputUrl || target.finalUrl, target);
    }
    for (const inputUrl of group.sources ?? []) {
      if (!all.has(inputUrl) && group.representative) {
        all.set(inputUrl, { ...group.representative, inputUrl });
      }
    }
  }
  for (const item of record.filteredItems ?? []) {
    const { url, reason, ...rest } = item;
    if (url) all.set(item.inputUrl || url, { ...rest, finalUrl: url });
  }
  return [...all.values()];
}
