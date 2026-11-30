import {
  normalizeUrl,
  isHttpUrl,
  isSearchPage,
  isHomepage,
  hostOf,
  registrableDomain,
  normalizeTitle,
  normalizeAuthor,
} from "./core/url.mjs";
import { matchPlatform, matchPlatformByName, isNetdisk, allPlatforms } from "./core/platforms.mjs";
import { parseHead, sampleText } from "./core/html.mjs";
import { pageStatus } from "./core/status.mjs";
import { buildGroups } from "./core/group.mjs";
import { shortHash } from "./core/hash.mjs";
import {
  addBlock,
  clearBlocklist,
  normalizeBlocklist,
  removeBlock,
} from "./core/blocklist.mjs";
import { DEFAULT_SETTINGS } from "./store.mjs";

export class FreeError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = "FreeError";
    this.code = code;
    this.details = details;
  }
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw new FreeError("CANCELLED", "搜索已取消。");
}

function clean(value) {
  return String(value ?? "").trim();
}

function unique(values) {
  return [...new Set(values.map((value) => String(value)).filter(Boolean))];
}

async function mapLimit(items, limit, fn) {
  const list = Array.isArray(items) ? items : [];
  const out = new Array(list.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, list.length)) }, async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= list.length) return;
      try {
        out[index] = await fn(list[index], index);
      } catch {
        out[index] = null;
      }
    }
  });
  await Promise.all(workers);
  return out.filter(Boolean);
}

function candidateTitleFromResult(title) {
  const text = clean(title);
  if (!text) return "";
  const bracket = text.match(/《([^》]{2,60})》/);
  if (bracket) return bracket[1].trim();
  let value = text.split(/[_|｜—–-]/)[0].trim();
  value = value
    .replace(/[（(][^）)]{0,20}[）)]/g, "")
    .replace(/(最新章节|全文阅读|无弹窗|笔趣阁|小说阅读|小说网|小说)$/g, "")
    .trim();
  return value.length >= 2 && value.length <= 60 ? value : "";
}

function detectEmbeddedPlatform(html, baseUrl, custom) {
  const tags = String(html ?? "").match(/<iframe\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const match = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const raw = match ? match[1] ?? match[2] ?? match[3] ?? "" : "";
    if (!raw) continue;
    try {
      const url = new URL(raw, baseUrl).toString();
      const platform = matchPlatform(url, custom);
      if (platform) return platform;
    } catch {
      // ignore bad iframe URL
    }
  }
  return null;
}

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

function statusCounts(targets) {
  const out = { openable: 0, dead: 0, "login-wall": 0, restricted: 0, paywall: 0, "rate-limited": 0, error: 0, external: 0, unknown: 0 };
  for (const target of targets) {
    if (out[target.status] !== undefined) out[target.status] += 1;
  }
  return out;
}

export class FreeService {
  constructor({ store, web, settings }) {
    this.store = store;
    this.web = web;
    this.settings = { ...DEFAULT_SETTINGS, ...(settings && typeof settings === "object" ? settings : {}) };
  }

  assertWeb() {
    if (!this.web || typeof this.web.search !== "function" || typeof this.web.fetch !== "function") {
      throw new FreeError("WEB_UNAVAILABLE", "联网检索不可用：宿主没有提供 ctx.web。");
    }
  }

  async customPlatforms() {
    try {
      return await this.store.customPlatforms();
    } catch {
      return [];
    }
  }

  async searchLinks(input = {}) {
    this.assertWeb();
    const title = clean(input.title);
    const author = clean(input.author);
    const protagonist = clean(input.protagonist);
    const settings = await this.store.settings();
    const maxResults = clamp(input.maxResults, 5, 100, settings.maxResults);
    const maxProbe = clamp(input.maxProbe, 5, 120, settings.maxProbe);
    const officialFirst = input.officialFirst === undefined ? settings.officialFirst : input.officialFirst !== false;
    const showMetadata = input.showMetadata === undefined ? settings.showMetadata : input.showMetadata === true;
    const showMedia = input.showMedia === undefined ? settings.showMedia : input.showMedia === true;
    const showUnknown = input.showUnknown === undefined ? settings.showUnknown : input.showUnknown === true;
    const showUnverified = input.showUnverified === undefined ? settings.showUnverified : input.showUnverified !== false;
    const custom = await this.customPlatforms();
    const signal = input.signal;
    const onProgress = typeof input.onProgress === "function" ? input.onProgress : null;
    throwIfAborted(signal);

    if (!title) {
      if (!protagonist) throw new FreeError("BAD_ARGS", "至少给书名或主角名。");
      const workCandidates = await this.resolveWorkByProtagonist(protagonist, signal);
      if (workCandidates.length === 0) {
        throw new FreeError("NO_RESULTS", `没有从「${protagonist}」找到可确认的作品；请补书名或作者。`);
      }
      return {
        needsWork: true,
        workCandidates,
        query: { protagonist },
        settings,
      };
    }

    const work = {
      title,
      author,
      workKey: `${normalizeTitle(title)}|${normalizeAuthor(author)}`,
      protagonists: protagonist ? [protagonist] : [],
    };
    const queries = this.buildQueries(work, settings.queryCount);
    const collected = await this.collectCandidates(queries, maxResults, work, { signal, onProgress });
    throwIfAborted(signal);
    const candidates = collected.candidates;
    if (candidates.length === 0) {
      if (collected.dropped > 0) {
        const emptyBuilt = buildGroups([], {
          workKey: work.workKey,
          workTitle: title,
          blocklist: await this.store.blocklist(),
          officialFirst,
          showThirdParty: settings.showThirdParty,
          showMetadata,
          showMedia,
          showUnknown,
          showUnverified,
        });
        const searchId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const record = this.makeRecord({
          searchId,
          work,
          queries,
          candidates: [],
          resolved: [],
          built: emptyBuilt,
          candidateCount: collected.total,
          irrelevant: collected.dropped,
        });
        await this.store.saveSearch(record);
        return record;
      }
      throw new FreeError("NO_RESULTS", `没有搜到「${title}」的可用结果。`);
    }

    const blocklist = await this.store.blocklist();
    const groupOptions = {
      workKey: work.workKey,
      workTitle: title,
      blocklist,
      officialFirst,
      showThirdParty: settings.showThirdParty,
      showMetadata,
      showMedia,
      showUnknown,
      showUnverified,
    };
    const probeTotal = Math.min(candidates.length, maxProbe);
    onProgress?.({ phase: "probing", probed: 0, totalProbe: probeTotal });
    let probed = 0;
    let lastPreview = 0;
    const partialTargets = [];
    const emitPartial = () => {
      const partial = buildGroups(partialTargets, groupOptions);
      onProgress?.({
        phase: "probing",
        probed,
        totalProbe: probeTotal,
        partial: {
          groups: partial.groups.slice(0, 8).map((group) => ({ ...group, duplicates: [], duplicateCount: 0 })),
          filtered: partial.filtered,
        },
      });
    };
    const resolved = await mapLimit(
      candidates.slice(0, maxProbe),
      settings.concurrency,
      async (candidate) => {
        throwIfAborted(signal);
        const target = await this.resolveOne(candidate, { work, timeoutMs: settings.timeoutMs, custom, signal });
        probed += 1;
        partialTargets.push(target);
        onProgress?.({ phase: "probing", probed, totalProbe: probeTotal });
        if (probed === probeTotal || probed - lastPreview >= 3) {
          lastPreview = probed;
          emitPartial();
        }
        return target;
      },
    );
    throwIfAborted(signal);
    onProgress?.({ phase: "grouping" });
    const built = buildGroups(resolved, groupOptions);

    const searchId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const record = this.makeRecord({
      searchId,
      work,
      queries,
      candidates,
      resolved,
      built,
      candidateCount: collected.total,
      irrelevant: collected.dropped,
    });
    await this.store.saveSearch(record);
    return record;
  }

  makeRecord({ searchId, work, queries, candidates, resolved, built, candidateCount, irrelevant = 0 }) {
    const total = Number.isFinite(candidateCount) ? candidateCount : candidates.length;
    const stats = {
      queries: queries.length,
      candidates: total,
      probed: resolved.length,
      skipped: Math.max(0, total - resolved.length),
      irrelevant,
      resolved: resolved.length,
      groups: built.groups.length,
      duplicates: built.filtered.duplicate,
      dead: built.filtered.dead,
      error: built.filtered.error,
      metadata: built.filtered.metadata,
      media: built.filtered.media,
      unknown: built.filtered.unknown,
      blocked: built.filtered.blocked,
      thirdParty: built.filtered.thirdParty,
      unverified: built.groups.filter((group) => group.representative?.status === "error").length,
      filteredItems: built.filteredItems.length,
      statuses: statusCounts(resolved),
    };
    return {
      searchId,
      work,
      queries,
      groups: built.groups,
      filtered: built.filtered,
      filteredItems: built.filteredItems,
      stats,
      createdAt: new Date().toISOString(),
    };
  }

  buildQueries(work, queryCount = 4) {
    const title = work.title;
    const queries = [];
    if (work.author) queries.push(`"${title}" ${work.author}`);
    queries.push(`"${title}" 小说 在线阅读`);
    queries.push(`"${title}" 目录`);
    if (work.protagonists?.[0]) queries.push(`"${work.protagonists[0]}" "${title}"`);
    else queries.push(`"${title}" 小说 网站`);
    return unique(queries).slice(0, clamp(queryCount, 1, 4, 4));
  }

  async resolveWorkByProtagonist(name, signal) {
    this.assertWeb();
    throwIfAborted(signal);
    let result;
    try {
      result = await this.web.search({ query: `"${name}" 小说`, maxResults: 10 }, signal);
      throwIfAborted(signal);
    } catch (error) {
      if (signal?.aborted) throw new FreeError("CANCELLED", "搜索已取消。");
      throw new FreeError("WEB_UNAVAILABLE", `检索失败：${error instanceof Error ? error.message : String(error)}`);
    }
    const sources = Array.isArray(result) ? result : result?.sources ?? [];
    const seen = new Set();
    const out = [];
    for (const source of sources) {
      const url = normalizeUrl(source?.url);
      if (!url) continue;
      const title = candidateTitleFromResult(source?.title ?? "");
      if (!title) continue;
      const key = normalizeTitle(title);
      if (!key || key === normalizeTitle(name) || seen.has(key)) continue;
      seen.add(key);
      out.push({
        title,
        url,
        snippet: clean(source?.snippet ?? source?.summary ?? "").slice(0, 160),
      });
      if (out.length >= 5) break;
    }
    return out;
  }

  isRelevantCandidate(candidate, work) {
    const title = String(work?.title ?? "").trim();
    if (!title) return true;
    let decoded = String(candidate.url ?? "");
    try { decoded = decodeURIComponent(decoded); } catch { /* keep raw */ }
    const hay = `${candidate.title ?? ""} ${candidate.snippet ?? ""} ${decoded}`.toLowerCase();
    if (hay.includes(title.toLowerCase())) return true;
    if (work?.author && hay.includes(String(work.author).toLowerCase())) return true;
    const protagonist = work?.protagonists?.[0];
    if (protagonist && hay.includes(String(protagonist).toLowerCase())) return true;
    return false;
  }

  async collectCandidates(queries, maxResults, work, options = {}) {
    const { signal, onProgress } = options;
    let queriesDone = 0;
    const settled = await Promise.allSettled(
      queries.map(async (query) => {
        try {
          return await this.web.search({ query, maxResults: 10 }, signal);
        } finally {
          queriesDone += 1;
          onProgress?.({ phase: "searching", queriesDone, totalQueries: queries.length });
        }
      }),
    );
    throwIfAborted(signal);
    const deduped = new Map();
    let failures = 0;
    for (const result of settled) {
      if (result.status === "rejected") {
        failures += 1;
        continue;
      }
      const sources = Array.isArray(result.value) ? result.value : result.value?.sources ?? [];
      for (const source of sources) {
        const url = normalizeUrl(source?.url);
        if (!url || !isHttpUrl(url) || deduped.has(url)) continue;
        deduped.set(url, {
          url,
          title: clean(source?.title ?? "").slice(0, 200),
          snippet: clean(source?.snippet ?? source?.summary ?? "").slice(0, 240),
          query: "",
          rank: deduped.size,
        });
      }
    }
    if (deduped.size === 0 && failures === queries.length) {
      throw new FreeError("WEB_UNAVAILABLE", "所有检索请求都失败了；请检查 DSH 的 web 搜索提供方。");
    }
    const relevant = [];
    let dropped = 0;
    for (const candidate of deduped.values()) {
      if (this.isRelevantCandidate(candidate, work)) relevant.push(candidate);
      else dropped += 1;
    }
    return { candidates: relevant.slice(0, maxResults), dropped, total: deduped.size };
  }

  async resolveOne(candidate, options = {}) {
    const inputUrl = normalizeUrl(candidate?.url);
    if (!inputUrl) return null;
    const custom = Array.isArray(options.custom) ? options.custom : [];
    const timeoutMs = clamp(options.timeoutMs, 1000, 15000, this.settings.timeoutMs);
    const force = Boolean(options.force);

    const earlyNetdisk = isNetdisk(inputUrl, custom);
    if (earlyNetdisk) {
      const target = {
        inputUrl,
        finalUrl: inputUrl,
        domain: registrableDomain(inputUrl) || "",
        platformId: earlyNetdisk.platformId,
        platformName: earlyNetdisk.name,
        kind: "external-storage",
        status: "external",
        title: clean(candidate?.title ?? "").slice(0, 200),
        canonicalUrl: "",
        via: "网盘",
        searchPage: false,
        confidence: 1,
        rank: candidate?.rank ?? 999,
        snippet: candidate?.snippet ?? "",
        query: candidate?.query ?? "",
        checkedAt: new Date().toISOString(),
        cached: false,
      };
      await this.store.putProbe(inputUrl, target);
      return target;
    }

    if (!force) {
      const cached = await this.store.getProbe(inputUrl, this.settings.cacheTtlHours);
      if (cached) {
        return {
          ...cached,
          rank: candidate.rank ?? cached.rank ?? 999,
          snippet: candidate.snippet ?? cached.snippet ?? "",
          cached: true,
        };
      }
    }

    let result;
    try {
      throwIfAborted(options.signal);
      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const signal = options.signal ? AbortSignal.any([timeoutSignal, options.signal]) : timeoutSignal;
      result = await this.web.fetch({ url: inputUrl }, signal);
      throwIfAborted(options.signal);
    } catch (error) {
      if (options.signal?.aborted) throw new FreeError("CANCELLED", "搜索已取消。");
      return this.errorTarget(candidate, inputUrl, `请求失败：${error instanceof Error ? error.message : String(error)}`, custom);
    }

    const statusCode = Number(result?.statusCode) || 0;
    let finalUrl = normalizeUrl(result?.url) || inputUrl;
    let body = typeof result?.body === "string" ? result.body : result?.body?.content ?? "";
    let head = parseHead(body, finalUrl);
    let hops = 0;

    while (head.redirectUrl && hops < 2) {
      const next = normalizeUrl(head.redirectUrl);
      if (!next || next === finalUrl || !isHttpUrl(next)) break;
      if (isNetdisk(next, custom)) {
        finalUrl = next;
        body = "";
        head = { title: "", canonicalUrl: "", redirectUrl: "", siteName: "" };
        break;
      }
      try {
        const timeoutSignal = AbortSignal.timeout(timeoutMs);
        const signal = options.signal ? AbortSignal.any([timeoutSignal, options.signal]) : timeoutSignal;
        const nextResult = await this.web.fetch({ url: next }, signal);
        throwIfAborted(options.signal);
        finalUrl = normalizeUrl(nextResult?.url) || next;
        body = typeof nextResult?.body === "string" ? nextResult.body : nextResult?.body?.content ?? "";
        head = parseHead(body, finalUrl);
        hops += 1;
      } catch (error) {
        if (options.signal?.aborted) throw new FreeError("CANCELLED", "搜索已取消。");
        break;
      }
    }

    let platform =
      matchPlatform(finalUrl, custom) ||
      (head.canonicalUrl ? matchPlatform(head.canonicalUrl, custom) : null) ||
      matchPlatformByName(head.siteName, custom);
    let embedded = false;
    if (!platform) {
      const embeddedPlatform = detectEmbeddedPlatform(body, finalUrl, custom);
      if (embeddedPlatform) {
        platform = embeddedPlatform;
        embedded = true;
      }
    }

    const netdisk = isNetdisk(finalUrl, custom) || (head.canonicalUrl ? isNetdisk(head.canonicalUrl, custom) : null);
    const text = sampleText(body);
    const searchPage = isSearchPage(finalUrl);
    let status = netdisk ? "external" : pageStatus({ statusCode, text });
    if (!netdisk && status === "error" && statusCode === 0 && body) status = "openable";

    const workTitle = normalizeTitle(options.work?.title ?? "");
    const pageTitle = normalizeTitle(head.title);
    if (!netdisk && status === "openable" && workTitle) {
      if (searchPage) status = "unknown";
      else if (!platform && !pageTitle) status = "unknown";
      else if (!platform && pageTitle && !pageTitle.includes(workTitle) && isHomepage(finalUrl)) status = "unknown";
    }
    let kind = "third-party";
    if (netdisk) kind = "external-storage";
    else if (platform?.kind === "official") kind = "official";
    else if (platform?.kind === "metadata") kind = "metadata";
    else if (platform?.kind === "media") kind = "media";
    else if (platform?.kind === "external-storage") kind = "external-storage";
    else if (platform?.kind === "aggregator") kind = "aggregator";
    if (kind === "third-party") {
      const textKind = classifyTextKind(head.title || candidate?.title, candidate?.snippet, finalUrl);
      if (textKind) kind = textKind;
    }

    const via = [];
    if (finalUrl !== inputUrl) via.push("跳转");
    if (hops > 0) via.push("meta/JS");
    if (embedded) via.push("iframe");
    if (searchPage) via.push("搜索页");
    if (platform) via.push(`→${platform.name}`);
    else if (finalUrl !== inputUrl) via.push("未知落点");

    const target = {
      inputUrl,
      finalUrl,
      domain: registrableDomain(finalUrl) || "",
      platformId: platform?.platformId ?? "",
      platformName: platform?.name ?? "",
      kind,
      status,
      title: clean(head.title || candidate?.title || "").slice(0, 200),
      canonicalUrl: normalizeUrl(head.canonicalUrl) || "",
      via: via.join(" · "),
      searchPage,
      confidence: platform ? (embedded ? 0.65 : 0.9) : netdisk ? 1 : 0.5,
      rank: candidate?.rank ?? 999,
      snippet: candidate?.snippet ?? "",
      query: candidate?.query ?? "",
      checkedAt: new Date().toISOString(),
      cached: false,
    };
    await this.store.putProbe(inputUrl, target);
    return target;
  }

  errorTarget(candidate, inputUrl, message, custom = []) {
    const platform = matchPlatform(inputUrl, custom) || matchPlatformByName(candidate?.title ?? "", custom);
    let kind = "third-party";
    if (platform?.kind === "official") kind = "official";
    else if (platform?.kind === "metadata") kind = "metadata";
    else if (platform?.kind === "media") kind = "media";
    else if (platform?.kind === "external-storage") kind = "external-storage";
    else if (platform?.kind === "aggregator") kind = "aggregator";
    if (kind === "third-party") {
      const textKind = classifyTextKind(candidate?.title, candidate?.snippet, inputUrl);
      if (textKind) kind = textKind;
    }
    return {
      inputUrl,
      finalUrl: inputUrl,
      domain: registrableDomain(inputUrl) || "",
      platformId: platform?.platformId ?? "",
      platformName: platform?.name ?? "",
      kind,
      status: "error",
      title: clean(candidate?.title ?? "").slice(0, 200),
      canonicalUrl: "",
      via: message,
      searchPage: false,
      confidence: platform ? 0.4 : 0.2,
      rank: candidate?.rank ?? 999,
      snippet: candidate?.snippet ?? "",
      query: candidate?.query ?? "",
      checkedAt: new Date().toISOString(),
      cached: false,
    };
  }

  async recheck(searchId, groupId) {
    const record = await this.store.getSearch(searchId);
    const group = (record.groups ?? []).find((item) => item.groupId === groupId || item.groupKey === groupId);
    if (!group) throw new FreeError("NOT_FOUND", "找不到这一组结果。");
    const candidates = [group.representative, ...(group.duplicates ?? [])].filter(Boolean);
    const seenInputs = new Set(candidates.map((item) => normalizeUrl(item.inputUrl || item.finalUrl)).filter(Boolean));
    for (const sourceUrl of group.sources ?? []) {
      const inputUrl = normalizeUrl(sourceUrl);
      if (!inputUrl || seenInputs.has(inputUrl)) continue;
      seenInputs.add(inputUrl);
      candidates.push({
        ...group.representative,
        inputUrl,
        finalUrl: inputUrl,
        rank: group.firstSeenRank ?? group.representative?.rank ?? 999,
      });
    }
    const settings = await this.store.settings();
    const custom = await this.customPlatforms();
    const resolved = await mapLimit(candidates, settings.concurrency, (candidate) =>
      this.resolveOne({ ...candidate, url: candidate.inputUrl || candidate.finalUrl }, {
        work: record.work,
        timeoutMs: settings.timeoutMs,
        custom,
        force: true,
      }),
    );
    const built = buildGroups(resolved, {
      workKey: record.work.workKey,
      workTitle: record.work.title,
      blocklist: await this.store.blocklist(),
      officialFirst: settings.officialFirst,
      showThirdParty: settings.showThirdParty,
      showMetadata: settings.showMetadata,
      showMedia: settings.showMedia,
      showUnknown: settings.showUnknown,
      showUnverified: settings.showUnverified,
    });
    const next = built.groups[0];
    if (!next) throw new FreeError("NOT_FOUND", "重查后没有可展示的结果。");
    record.groups = (record.groups ?? []).map((item) => (item.groupId === group.groupId ? next : item));
    record.updatedAt = new Date().toISOString();
    await this.store.saveSearch(record);
    return next;
  }

  async blocklist(action, target) {
    const current = await this.store.blocklist();
    let normalizedTarget = target;
    if ((action === "add" || action === "remove") && target?.type === "platform") {
      const platform = matchPlatformByName(String(target.value ?? ""));
      if (platform) normalizedTarget = { ...target, value: platform.platformId };
    }
    let next = current;
    if (action === "add") next = addBlock(current, normalizedTarget);
    else if (action === "remove") next = removeBlock(current, normalizedTarget);
    else if (action === "clear") next = clearBlocklist();
    else if (action === "list") return { blocklist: normalizeBlocklist(current) };
    else throw new FreeError("BAD_ARGS", "blocklist action 只支持 list/add/remove/clear。");
    return { blocklist: await this.store.saveBlocklist(next) };
  }

  async history(action, searchId) {
    if (action === "get") return { search: await this.store.getSearch(searchId) };
    if (action === "remove") {
      await this.store.removeSearch(searchId);
      return { ok: true };
    }
    if (action === "list" || !action) {
      return { history: await this.store.listSearches(20) };
    }
    throw new FreeError("BAD_ARGS", "history action 只支持 list/get/remove。");
  }

  async settingsAction(action, patch) {
    if (action === "save") return { settings: await this.store.saveSettings(patch) };
    return { settings: await this.store.settings() };
  }

  async exportLinks(searchId, format = "md") {
    const record = await this.store.getSearch(searchId);
    const mode = format === "json" ? "json" : "md";
    const content = mode === "json"
      ? `${JSON.stringify(record, null, 2)}\n`
      : this.toMarkdown(record);
    const path = await this.store.exportSearch(searchId, mode, content);
    return { path, format: mode };
  }

  toMarkdown(record) {
    const lines = [];
    lines.push(`# 找书结果：${record.work?.title ?? ""}`);
    if (record.work?.author) lines.push(`作者：${record.work.author}`);
    lines.push(`时间：${record.createdAt ?? ""}`);
    lines.push("说明：只整理公开搜索结果的链接，不缓存正文；请自行判断第三方站点是否可访问。");
    lines.push("");
    for (const group of record.groups ?? []) {
      const name = group.platformName || group.domain || "第三方站点";
      const status = group.representative?.status ?? "";
      lines.push(`## ${name}${status ? `（${status}）` : ""}`);
      lines.push(`- [${group.title || record.work?.title || "打开"}](${group.representative?.finalUrl ?? ""})`);
      if (group.duplicateCount > 0) lines.push(`- 另有 ${group.duplicateCount} 个重复入口`);
      if (Array.isArray(group.sources) && group.sources.length > 1) {
        lines.push(`- 合并来源：${group.sources.join("、")}`);
      }
      lines.push("");
    }
    lines.push(`统计：${JSON.stringify(record.stats ?? {})}`);
    return `${lines.join("\n")}\n`;
  }

  async importUrls(input = {}) {
    this.assertWeb();
    const urls = [...new Set(
      (Array.isArray(input.urls) ? input.urls : [])
        .map((url) => normalizeUrl(url))
        .filter((url) => url && isHttpUrl(url)),
    )].slice(0, 100);
    if (urls.length === 0) throw new FreeError("BAD_ARGS", "没有可检查的 http/https 链接。");
    const settings = await this.store.settings();
    const custom = await this.customPlatforms();
    const title = clean(input.title) || "粘贴链接";
    const maxProbe = clamp(input.maxProbe, 5, 120, settings.maxProbe);
    const showMetadata = input.showMetadata === undefined ? settings.showMetadata : input.showMetadata === true;
    const showMedia = input.showMedia === undefined ? settings.showMedia : input.showMedia === true;
    const showUnknown = input.showUnknown === undefined ? settings.showUnknown : input.showUnknown === true;
    const showUnverified = input.showUnverified === undefined ? settings.showUnverified : input.showUnverified !== false;
    const work = {
      title,
      author: "",
      workKey: `paste|${shortHash(urls.join("|"), 16)}`,
      protagonists: [],
    };
    const candidates = urls.map((url, index) => ({ url, title: "", snippet: "", rank: index }));
    const resolved = await mapLimit(candidates.slice(0, maxProbe), settings.concurrency, (candidate) =>
      this.resolveOne(candidate, { work, timeoutMs: settings.timeoutMs, custom }),
    );
    const built = buildGroups(resolved, {
      workKey: work.workKey,
      workTitle: title,
      blocklist: await this.store.blocklist(),
      officialFirst: settings.officialFirst,
      showThirdParty: settings.showThirdParty,
      showMetadata,
      showMedia,
      showUnknown,
      showUnverified,
    });
    const searchId = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const record = this.makeRecord({ searchId, work, queries: [], candidates, resolved, built });
    await this.store.saveSearch(record);
    return record;
  }

  platformDomains(values) {
    return [...new Set((Array.isArray(values) ? values : [])
      .map((value) => String(value ?? "").trim().toLowerCase().replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, ""))
      .filter(Boolean))];
  }

  officialPlatformList(custom) {
    const merged = new Map();
    for (const platform of allPlatforms(custom)) {
      if (platform.kind !== "official") continue;
      const current = merged.get(platform.platformId);
      if (!current) {
        merged.set(platform.platformId, {
          ...platform,
          domains: [...(platform.domains || [])],
          aliases: [...(platform.aliases || [])],
        });
        continue;
      }
      current.domains = [...new Set([...current.domains, ...(platform.domains || [])])];
      current.aliases = [...new Set([...current.aliases, ...(platform.aliases || [])])];
    }
    return [...merged.values()];
  }

  async platformsAction(action, options = {}) {
    const custom = await this.store.customPlatforms();
    const platformId = String(options.platformId ?? "").trim();
    const domains = this.platformDomains(options.domains);
    if (action === "list" || !action) {
      return { platforms: this.officialPlatformList(custom) };
    }
    if (action === "add") {
      const name = clean(options.name);
      if (!name || domains.length === 0) throw new FreeError("BAD_ARGS", "自定义平台需要名称和至少一个域名。");
      const entry = {
        platformId: `custom-${Date.now().toString(36)}`,
        name,
        kind: "official",
        domains,
        aliases: [],
        parent: null,
      };
      const next = [...custom, entry];
      await this.store.saveCustomPlatforms(next);
      return { platform: entry, platforms: this.officialPlatformList(next) };
    }
    if (action === "alias") {
      if (!platformId || domains.length === 0) throw new FreeError("BAD_ARGS", "补充别名需要平台 id 和域名。");
      const base = this.officialPlatformList(custom).find((platform) => platform.platformId === platformId);
      if (!base) throw new FreeError("BAD_ARGS", "找不到要补充域名的平台。");
      const entry = {
        platformId: base.platformId,
        name: base.name,
        kind: "official",
        domains,
        aliases: [],
        parent: base.parent ?? null,
      };
      const next = [...custom, entry];
      await this.store.saveCustomPlatforms(next);
      return { platform: entry, platforms: this.officialPlatformList(next) };
    }
    if (action === "remove") {
      if (!platformId.startsWith("custom-")) throw new FreeError("BAD_ARGS", "只能删除自定义平台。");
      const next = custom.filter((platform) => platform.platformId !== platformId);
      await this.store.saveCustomPlatforms(next);
      return { platforms: this.officialPlatformList(next) };
    }
    throw new FreeError("BAD_ARGS", "platforms action 只支持 list/add/alias/remove。");
  }

  async resolveUrl(url) {
    const normalized = normalizeUrl(url);
    if (!normalized) throw new FreeError("BAD_ARGS", "链接不是合法的 http/https 地址。");
    const settings = await this.store.settings();
    const custom = await this.customPlatforms();
    return this.resolveOne(
      { url: normalized, title: "", snippet: "", rank: 0 },
      { work: { title: "", workKey: "" }, timeoutMs: settings.timeoutMs, custom, force: true },
    );
  }
}
