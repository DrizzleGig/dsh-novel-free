/** User blocklist: platforms, domains, individual groups. */
import { hostOf, registrableDomain } from "./url.mjs";

export const EMPTY_BLOCKLIST = Object.freeze({
  blockedPlatforms: [],
  blockedDomains: [],
  blockedGroups: [],
});

function uniqueStrings(value) {
  const set = new Set();
  for (const item of Array.isArray(value) ? value : []) {
    const text = String(item ?? "").trim();
    if (text) set.add(text);
  }
  return [...set];
}

export function normalizeBlocklist(input) {
  const source = input && typeof input === "object" ? input : {};
  return {
    blockedPlatforms: uniqueStrings(source.blockedPlatforms),
    blockedDomains: uniqueStrings(source.blockedDomains).map((value) =>
      value.replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, "").toLowerCase(),
    ),
    blockedGroups: uniqueStrings(source.blockedGroups),
  };
}

export function targetToBlock(target) {
  if (!target || typeof target !== "object") return null;
  const type = String(target.type ?? "");
  const raw = String(target.value ?? "").trim();
  if (!raw) return null;
  if (type === "platform") return { key: "blockedPlatforms", value: raw };
  if (type === "domain") {
    const value = raw.replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, "").toLowerCase();
    return value ? { key: "blockedDomains", value } : null;
  }
  if (type === "group") return { key: "blockedGroups", value: raw };
  return null;
}

export function addBlock(blocklist, target) {
  const current = normalizeBlocklist(blocklist);
  const block = targetToBlock(target);
  if (!block) return current;
  if (!current[block.key].includes(block.value)) current[block.key].push(block.value);
  return current;
}

export function removeBlock(blocklist, target) {
  const current = normalizeBlocklist(blocklist);
  const block = targetToBlock(target);
  if (!block) return current;
  current[block.key] = current[block.key].filter((value) => value !== block.value);
  return current;
}

export function clearBlocklist() {
  return { blockedPlatforms: [], blockedDomains: [], blockedGroups: [] };
}

export function isDomainBlocked(url, blocklist) {
  const host = hostOf(url);
  const root = registrableDomain(url);
  if (!host) return false;
  return normalizeBlocklist(blocklist).blockedDomains.some((domain) => {
    const value = domain.replace(/^www\./i, "").toLowerCase();
    return host === value || host.endsWith(`.${value}`) || root === value;
  });
}

export function isPlatformBlocked(platformId, blocklist) {
  if (!platformId) return false;
  return normalizeBlocklist(blocklist).blockedPlatforms.includes(String(platformId));
}

export function isGroupBlocked(groupKey, blocklist) {
  if (!groupKey) return false;
  return normalizeBlocklist(blocklist).blockedGroups.includes(String(groupKey));
}
