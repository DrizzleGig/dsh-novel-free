/** Group resolved links by final source/platform, then pick one representative per group. */
import { isBookLikeUrl, isHomepage, isSearchPage, normalizeTitle } from "./url.mjs";
import { shortHash } from "./hash.mjs";
import {
  isDomainBlocked,
  isGroupBlocked,
  isPlatformBlocked,
  normalizeBlocklist,
} from "./blocklist.mjs";
import { statusRank } from "./status.mjs";

const KIND_RANK = {
  official: 0,
  aggregator: 1,
  "third-party": 2,
  metadata: 3,
  "external-storage": 4,
  media: 5,
};

const FILTERED_LIMIT = 60;

export function targetGroupKey(target, workKey) {
  const base = platformKey(target, workKey);
  const evidence = target.evidence;
  if (target.kind === "external-storage" || !evidence) return base;
  const hasIdentity = evidence.authors.length || evidence.leadNames.length ||
    (workKey?.startsWith("paste|") && evidence.named);
  return hasIdentity ? base + ":source:" + shortHash(evidence.identity) : base;
}

function platformKey(target, workKey) {
  if (target.kind === "external-storage") return `netdisk:${target.domain}:${workKey}`;
  // A SPA can host distinct books behind a single HTTP document.
  if (target.finalUrl?.includes("#")) return `route:${target.finalUrl}:${workKey}`;
  if (target.platformId) return `platform:${target.platformId}:${workKey}`;
  return `domain:${target.domain}:${workKey}`;
}

function representativeScore(target, workTitle) {
  let score = 0;
  score += 100 - statusRank(target.status) * 10;
  score += 30 - (KIND_RANK[target.kind] ?? 3) * 5;
  if (isBookLikeUrl(target.finalUrl)) score += 20;
  if (isBookLikeUrl(target.inputUrl) && target.inputUrl !== target.finalUrl) score += 8;
  if (String(target.finalUrl).startsWith("https://")) score += 5;
  if (target.inputUrl === target.finalUrl) score += 10;
  score += Math.max(0, 40 - String(target.finalUrl).length / 20);
  score += Math.max(0, 20 - Number(target.rank ?? 99));

  const work = normalizeTitle(workTitle);
  const title = normalizeTitle(target.title);
  if (work && title) {
    if (title.includes(work)) score += 30;
    else if (work.includes(title) && title.length >= 2) score += 10;
    else score -= 12;
  } else if (work && !title) {
    score -= 8;
  }
  if (isSearchPage(target.finalUrl)) score -= 60;
  if (isHomepage(target.finalUrl) && !(work && title.includes(work))) score -= 25;
  return score;
}

function addFiltered(list, target, reason) {
  if (list.length >= FILTERED_LIMIT) return;
  list.push({
    url: target.finalUrl,
    inputUrl: target.inputUrl,
    domain: target.domain,
    title: target.title,
    kind: target.kind,
    status: target.status,
    platformId: target.platformId ?? "",
    platformName: target.platformName ?? "",
    via: target.via ?? "",
    reason,
    rank: target.rank ?? 999,
  });
}

export function buildGroups(targets, options) {
  const {
    workKey = "",
    workTitle = "",
    blocklist = {},
    officialFirst = true,
    showThirdParty = true,
    showMetadata = false,
    showMedia = false,
    showUnknown = false,
    showUnverified = true,
  } = options ?? {};
  const blocked = normalizeBlocklist(blocklist);
  const buckets = new Map();
  const filteredItems = [];
  const filtered = {
    dead: 0,
    mismatch: 0,
    error: 0,
    blocked: 0,
    thirdParty: 0,
    metadata: 0,
    media: 0,
    unknown: 0,
    duplicate: 0,
    total: Array.isArray(targets) ? targets.length : 0,
  };

  for (const target of Array.isArray(targets) ? targets : []) {
    if (!target?.finalUrl) continue;
    const groupKey = targetGroupKey(target, workKey);
    if (isGroupBlocked(groupKey, blocked) || isGroupBlocked(platformKey(target, workKey), blocked)) { filtered.blocked += 1; continue; }
    if (isPlatformBlocked(target.platformId, blocked)) { filtered.blocked += 1; continue; }
    if (isDomainBlocked(target.finalUrl, blocked) || isDomainBlocked(target.inputUrl, blocked)) {
      filtered.blocked += 1;
      continue;
    }

    if (target.workMismatch) {
      filtered.mismatch += 1;
      addFiltered(filteredItems, target, "mismatch");
      continue;
    }
    if (target.kind === "metadata" && !showMetadata) {
      filtered.metadata += 1;
      addFiltered(filteredItems, target, "metadata");
      continue;
    }
    if (target.kind === "media" && !showMedia) {
      filtered.media += 1;
      addFiltered(filteredItems, target, "media");
      continue;
    }
    if (!showThirdParty && target.kind === "third-party") {
      filtered.thirdParty += 1;
      addFiltered(filteredItems, target, "third-party");
      continue;
    }
    if (target.status === "dead") {
      filtered.dead += 1;
      addFiltered(filteredItems, target, "dead");
      continue;
    }
    if (target.status === "error" && !showUnverified) {
      filtered.error += 1;
      addFiltered(filteredItems, target, "error");
      continue;
    }
    if (target.status === "unknown" && !showUnknown) {
      filtered.unknown += 1;
      addFiltered(filteredItems, target, "unknown");
      continue;
    }

    const list = buckets.get(groupKey) ?? [];
    list.push(target);
    buckets.set(groupKey, list);
  }

  const groups = [];
  for (const [groupKey, list] of buckets) {
    const sorted = [...list].sort((a, b) => representativeScore(b, workTitle) - representativeScore(a, workTitle));
    const unique = [];
    const seenFinal = new Set();
    for (const item of sorted) {
      if (seenFinal.has(item.finalUrl)) continue;
      seenFinal.add(item.finalUrl);
      unique.push(item);
    }
    const representative = unique[0];
    const duplicates = unique.slice(1);
    filtered.duplicate += Math.max(0, list.length - 1);
    groups.push({
      groupId: shortHash(groupKey),
      groupKey,
      workKey,
      title: representative.title || workTitle,
      platformId: representative.platformId ?? "",
      platformName: representative.platformName ?? "",
      domain: representative.domain,
      kind: representative.kind,
      representative,
      duplicates,
      duplicateCount: Math.max(0, list.length - 1),
      sourceCount: list.length,
      sources: [...new Set(list.map((item) => item.inputUrl).filter(Boolean))],
      firstSeenRank: Math.min(...list.map((item) => Number(item.rank ?? 999))),
      blocked: false,
    });
  }

  groups.sort((a, b) => {
    if (a.kind === "external-storage" && b.kind !== "external-storage") return 1;
    if (b.kind === "external-storage" && a.kind !== "external-storage") return -1;
    const status = statusRank(a.representative.status) - statusRank(b.representative.status);
    if (status !== 0) return status;
    if (officialFirst) {
      const kind = (KIND_RANK[a.kind] ?? 3) - (KIND_RANK[b.kind] ?? 3);
      if (kind !== 0) return kind;
    }
    if (a.firstSeenRank !== b.firstSeenRank) return a.firstSeenRank - b.firstSeenRank;
    return a.groupId.localeCompare(b.groupId);
  });

  return { groups, filtered, filteredItems };
}
