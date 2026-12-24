import { randomUUID } from "node:crypto";
import { normalizeUrl, isHttpUrl, normalizeTitle, normalizeAuthor } from "./core/url.mjs";
import { matchPlatformByName, isNetdisk, allPlatforms } from "./core/platforms.mjs";
import { candidateTitles, matchesWork, mentionsProtagonist } from "./core/work.mjs";
import { blockedUrl, blockedTarget, classifyTarget, historyTargets } from "./core/targets.mjs";
import { parseHead, sampleText } from "./core/html.mjs";
import { pageStatus } from "./core/status.mjs";
import { buildGroups } from "./core/group.mjs";
import { shortHash } from "./core/hash.mjs";
import {
  addBlock,
  clearBlocklist,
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

// Some providers ignore AbortSignal. Stop waiting locally and discard late responses.
async function fetchWithSignal(web, url, signal) {
  signal.throwIfAborted();
  let onAbort;
  const aborted = new Promise((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([web.fetch({ url }, signal), aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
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
      out[index] = await fn(list[index], index);
    }
  });
  await Promise.all(workers);
  return out.filter(Boolean);
}

function statusCounts(targets) {
  const out = { openable: 0, dead: 0, "login-wall": 0, restricted: 0, paywall: 0, "rate-limited": 0, error: 0, external: 0, unknown: 0 };
  for (const target of targets) {
    if (out[target.status] !== undefined) out[target.status] += 1;
  }
  return out;
}

function legacyOptions(record) {
  const groups = record.groups ?? [];
  return {
    showMetadata: groups.some(g => g.kind === "metadata"),
    showMedia: groups.some(g => g.kind === "media"),
    showUnknown: groups.some(g => g.representative?.status === "unknown"),
    showThirdParty: !record.filtered?.thirdParty,
    showUnverified: !record.filtered?.error,
  };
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

  async policy(work) {
    const [blocklist, custom] = await Promise.all([this.store.blocklist(), this.store.customPlatforms()]);
    return { blocklist, custom, work };
  }

  async searchLinks(input = {}) {
    this.assertWeb();
    const title = clean(input.title);
    const author = clean(input.author);
    const protagonist = clean(input.protagonist);
    const settings = await this.store.settings();
    const maxResults = clamp(input.maxResults, 5, 100, settings.maxResults);
    const maxProbe = clamp(input.maxProbe, 5, 120, settings.maxProbe);
    const signal = input.signal;
    const onProgress = typeof input.onProgress === "function" ? input.onProgress : null;
    throwIfAborted(signal);

    if (!title) {
      if (!author && !protagonist) throw new FreeError("BAD_ARGS", "请给出书名、作者或主角名。");
      const query = { ...(author && { author }), ...(protagonist && { protagonist }) };
      const workCandidates = await this.resolveWorks(query, signal);
      if (!workCandidates.length) {
        throw new FreeError("NO_RESULTS", "没有找到可确认的候选作品，请补充书名或调整搜索条件。");
      }
      return { needsWork: true, workCandidates, query, settings };
    }

    const work = {
      title,
      author,
      workKey: `${normalizeTitle(title)}|${normalizeAuthor(author)}`,
      protagonists: protagonist ? [protagonist] : [],
    };
    const queries = this.buildQueries(work, settings.queryCount);
    const collected = await this.collectCandidates(queries, work, { signal, onProgress });
    throwIfAborted(signal);
    if (!collected.candidates.length && !collected.dropped) {
      throw new FreeError("NO_RESULTS", `没有搜到「${title}」的可用结果。`);
    }
    return this.runCandidates({
      input, settings, work, queries, candidates: collected.candidates,
      maxResults, maxProbe, candidateCount: collected.total, irrelevant: collected.dropped,
    });
  }

  async runCandidates({ input, settings, work, queries, candidates, maxResults, maxProbe, candidateCount, irrelevant = 0 }) {
    const { signal } = input;
    const onProgress = typeof input.onProgress === "function" ? input.onProgress : null;
    const policy = await this.policy(work);
    const options = {
      officialFirst: (input.officialFirst ?? settings.officialFirst) !== false,
      showThirdParty: settings.showThirdParty,
      showMetadata: (input.showMetadata ?? settings.showMetadata) === true,
      showMedia: (input.showMedia ?? settings.showMedia) === true,
      showUnknown: (input.showUnknown ?? settings.showUnknown) === true,
      showUnverified: (input.showUnverified ?? settings.showUnverified) !== false,
    };
    const eligible = candidates.filter(item => !blockedUrl(item.url, policy));
    const batch = eligible.slice(0, Math.min(maxResults, maxProbe));
    let skippedBlocked = candidates.length - eligible.length;
    let probed = 0;
    const partialTargets = [];
    onProgress?.({ phase: "probing", probed, totalProbe: batch.length });
    const resolved = await mapLimit(batch, settings.concurrency, async candidate => {
      throwIfAborted(signal);
      const target = await this.resolveOne(candidate, { ...policy, timeoutMs: settings.timeoutMs, signal });
      throwIfAborted(signal);
      if (!target) skippedBlocked++;
      probed++;
      if (onProgress) {
        if (target) partialTargets.push(target);
        const progress = { phase: "probing", probed, totalProbe: batch.length };
        if (probed === batch.length || probed % 3 === 0) {
          const latest = await this.policy(work);
          const partial = buildGroups(partialTargets.filter(item => !blockedTarget(item, latest))
            .map(item => classifyTarget(item, latest)), {
            ...options, workKey: work.workKey, workTitle: work.title, blocklist: latest.blocklist,
          });
          progress.partial = {
            groups: partial.groups.slice(0, 8).map(group => ({ ...group, duplicates: [], duplicateCount: 0 })),
            filtered: partial.filtered,
          };
        }
        throwIfAborted(signal);
        onProgress(progress);
      }
      return target;
    });
    throwIfAborted(signal);
    onProgress?.({ phase: "grouping" });
    const record = {
      searchId: `s_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(), work, queries,
      stats: { candidates: candidateCount, irrelevant },
      _targets: resolved, _options: options, _blocked: skippedBlocked,
    };
    const latest = await this.policy(work);
    throwIfAborted(signal);
    onProgress?.({ phase: "saving" });
    throwIfAborted(signal);
    return this.saveRecord(record, latest);
  }

  // Keep individual sources on disk. Only the current filtered view goes to tools, panel and exports.
  project(record, policy) {
    const targets = historyTargets(record);
    const visible = targets.filter(target => !blockedTarget(target, policy))
      .map(target => classifyTarget(target, policy));
    const { work, searchId, queries = [], createdAt, updatedAt } = record;
    const built = buildGroups(visible, {
      ...(record._options ?? legacyOptions(record)), workKey: work.workKey, workTitle: work.title,
      blocklist: policy.blocklist,
    });
    const blocked = (record._blocked ?? record.stats?.blocked ?? 0) + targets.length - visible.length;
    built.filtered.blocked += blocked;
    built.filtered.total += blocked;
    const result = this.makeRecord({
      searchId, work, queries, candidates: targets, resolved: visible, built,
      candidateCount: record.stats?.candidates,
      irrelevant: Math.max(0, (record.stats?.irrelevant ?? 0) - (record.filtered?.mismatch ?? 0)),
    });
    return { ...result, createdAt, ...(updatedAt ? { updatedAt } : {}) };
  }

  async saveRecord(record, policy) {
    const view = this.project(record, policy);
    await this.store.saveSearch({ ...record, ...view });
    return view;
  }

  makeRecord({ searchId, work, queries, candidates, resolved, built, candidateCount, irrelevant = 0 }) {
    const total = Number.isFinite(candidateCount) ? candidateCount : candidates.length;
    const stats = {
      queries: queries.length,
      candidates: total,
      probed: resolved.length,
      skipped: Math.max(0, total - resolved.length),
      irrelevant: irrelevant + built.filtered.mismatch,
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

  async resolveWorks({ author, protagonist }, signal) {
    this.assertWeb();
    throwIfAborted(signal);
    let result;
    try {
      const names = [author, protagonist].filter(Boolean).map(name => '"' + name + '"').join(" ");
      const query = names + (author ? " 小说 作品" : " 小说");
      result = await this.web.search({ query, maxResults: 10 }, signal);
      throwIfAborted(signal);
    } catch (error) {
      if (signal?.aborted) throw new FreeError("CANCELLED", "搜索已取消。");
      throw new FreeError("WEB_UNAVAILABLE", `检索失败：${error instanceof Error ? error.message : String(error)}`);
    }
    const policy = await this.policy();
    throwIfAborted(signal);
    const sources = Array.isArray(result) ? result : result?.sources ?? [];
    // Rank direct mentions before deduplication and the five-choice cutoff.
    const ranked = protagonist && !author
      ? [...sources].sort((a, b) => Number(mentionsProtagonist(b, protagonist)) - Number(mentionsProtagonist(a, protagonist)))
      : sources;
    const seen = new Set();
    const out = [];
    for (const source of ranked) {
      const url = normalizeUrl(source?.url);
      if (!url || blockedUrl(url, policy)) continue;
      for (const title of candidateTitles(source, author, protagonist)) {
        const key = normalizeTitle(title);
        if (!key || key === normalizeTitle(author) || key === normalizeTitle(protagonist) || seen.has(key)) continue;
        seen.add(key);
        out.push({
          title, url, snippet: clean(source.snippet ?? source.summary).slice(0, 160),
          ...(protagonist && { mentionsProtagonist: mentionsProtagonist(source, protagonist) }),
        });
        if (out.length === 5) return out;
      }
    }
    return out;
  }

  async collectCandidates(queries, work, options = {}) {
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
        if (!url) continue;
        const existing = deduped.get(url);
        if (existing && matchesWork(existing, work)) continue;
        deduped.set(url, {
          url,
          title: clean(source?.title).slice(0, 200),
          snippet: clean(source?.snippet ?? source?.summary).slice(0, 240),
          query: "",
          rank: existing?.rank ?? deduped.size,
        });
      }
    }
    if (deduped.size === 0 && failures === queries.length) {
      throw new FreeError("WEB_UNAVAILABLE", "所有检索请求都失败了；请检查 DSH 的 web 搜索提供方。");
    }
    const relevant = [];
    let dropped = 0;
    for (const candidate of deduped.values()) {
      if (matchesWork(candidate, work)) relevant.push(candidate);
      else dropped += 1;
    }
    return { candidates: relevant, dropped, total: deduped.size };
  }

  async resolveOne(candidate, options = {}) {
    const inputUrl = normalizeUrl(candidate?.url);
    let policy = options.blocklist ? options : await this.policy(options.work);
    if (!inputUrl || blockedUrl(inputUrl, policy)) return null;
    const timeoutMs = clamp(options.timeoutMs, 1000, 15000, this.settings.timeoutMs);
    const { signal } = options;
    const describe = (facts, cached) => classifyTarget({
      ...facts,
      title: facts.pageTitle || clean(candidate.title).slice(0, 200),
      searchTitle: clean(candidate.searchTitle ?? candidate.title).slice(0, 200),
      rank: candidate.rank ?? 999,
      snippet: candidate.snippet ?? "",
      query: candidate.query ?? "",
      cached,
    }, policy);

    if (!options.force) {
      const cached = await this.store.getProbe(inputUrl, this.settings.cacheTtlHours);
      if (cached) return blockedTarget(cached, policy) ? null : describe(cached, true);
    }

    let finalUrl = inputUrl;
    const seen = new Set();
    const hops = [];
    const facts = (status, head = {}, failure) => ({
      inputUrl, finalUrl, hops, status, pageStatus: status,
      pageTitle: clean(head.title).slice(0, 200),
      canonicalUrl: normalizeUrl(head.canonicalUrl) || "",
      checkedAt: new Date().toISOString(),
      ...(failure ? { failure } : {}),
    });
    const save = async (status, head) => {
      const target = facts(status, head);
      await this.store.putProbe(inputUrl, target);
      return describe(target, false);
    };
    const failed = message => describe(facts("error", {}, message), false);

    for (;;) {
      // Another panel or tool may block a destination while this batch is running.
      policy = await this.policy(options.work);
      throwIfAborted(signal);
      if (blockedUrl(inputUrl, policy) || blockedUrl(finalUrl, policy)) return null;
      if (isNetdisk(finalUrl, policy.custom)) return save("external");
      if (seen.has(finalUrl)) return failed("跳转循环");
      seen.add(finalUrl);
      const requestUrl = finalUrl.split("#", 1)[0];
      const route = finalUrl.slice(requestUrl.length);
      let response;
      try {
        const timeout = AbortSignal.timeout(timeoutMs);
        const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
        response = await fetchWithSignal(this.web, requestUrl, combined);
        combined.throwIfAborted();
      } catch (error) {
        throwIfAborted(signal);
        return failed(`请求失败：${error instanceof Error ? error.message : String(error)}`);
      }
      // The provider may follow HTTP redirects internally. Check its actual
      // destination before inspecting HTML or making another plugin request.
      const landing = String(response?.url || requestUrl);
      finalUrl = normalizeUrl(landing.includes("#") ? landing : landing + route) || finalUrl;
      if (blockedUrl(finalUrl, policy)) return null;
      if (isNetdisk(finalUrl, policy.custom)) return save("external");
      seen.add(finalUrl);
      const statusCode = Number(response?.statusCode) || 0;
      const body = typeof response?.body === "string" ? response.body : response?.body?.content ?? "";
      const head = parseHead(body, finalUrl);
      const next = normalizeUrl(head.redirectUrl);
      if (!next || statusCode < 200 || statusCode >= 300) {
        const status = pageStatus({ statusCode, text: sampleText(body) });
        return save(status, head);
      }
      if (next.includes("#") && next.split("#")[0] === finalUrl.split("#")[0]) {
        // The server returns the same document for every route. A default route
        // embedded in that document must not replace an explicit deep link.
        if (!finalUrl.includes("#")) finalUrl = next;
        if (blockedUrl(finalUrl, policy)) return null;
        return save(pageStatus({ statusCode, text: sampleText(body) }), head);
      }
      if (blockedUrl(next, policy)) return null;
      if (hops.length >= 2) return failed("超过跳转上限");
      hops.push(next);
      finalUrl = next;
    }
  }

  // Keep the single-group service API for callers that don't consume the full view.
  async recheck(searchId, groupId) {
    return (await this.recheckRecord(searchId, groupId)).group;
  }

  async recheckRecord(searchId, groupId) {
    return this.store.withSearch(searchId, async () => {
      const record = await this.store.getSearch(searchId);
      const policy = await this.policy(record.work);
      const current = this.project(record, policy);
      const group = current.groups.find(item => item.groupId === groupId || item.groupKey === groupId);
      if (!group) throw new FreeError("NOT_FOUND", "找不到这一组结果。");
      const sources = new Set(group.sources);
      const targets = historyTargets(record);
      const settings = await this.store.settings();
      const refreshed = await mapLimit(targets.filter(t => sources.has(t.inputUrl)), settings.concurrency,
        candidate => this.resolveOne({ ...candidate, url: candidate.inputUrl }, {
          ...policy, timeoutMs: settings.timeoutMs, force: true,
        }));
      const search = await this.saveRecord({
        ...record,
        _options: record._options ?? legacyOptions(record),
        _targets: [...targets.filter(t => !sources.has(t.inputUrl)), ...refreshed],
        _blocked: (record._blocked ?? record.stats?.blocked ?? 0) + sources.size - refreshed.length,
        updatedAt: new Date().toISOString(),
      }, await this.policy(record.work));
      return { search, group: search.groups.find(g => g.sources.some(url => sources.has(url))) ?? null };
    });
  }

  async blocklist(action, target) {
    if (action === "list") return { blocklist: await this.store.blocklist() };
    let normalizedTarget = target;
    if (target?.type === "platform") {
      const id = String(target.value ?? "");
      const custom = await this.store.customPlatforms();
      const platform = allPlatforms(custom).find(item => item.platformId === id) ?? matchPlatformByName(id, custom);
      if (platform) normalizedTarget = { ...target, value: platform.platformId };
    }
    return this.store.exclusive("blocklist.json", async () => {
      const current = await this.store.blocklist();
      let next;
      if (action === "add") next = addBlock(current, normalizedTarget);
      else if (action === "remove") next = removeBlock(current, normalizedTarget);
      else if (action === "clear") next = clearBlocklist();
      else throw new FreeError("BAD_ARGS", "blocklist action 只支持 list/add/remove/clear。");
      return { blocklist: await this.store.saveBlocklist(next) };
    });
  }

  async historyList() {
    const policy = await this.policy();
    return this.store.listSearches(20, record => this.project(record, { ...policy, work: record.work }));
  }

  async history(action, searchId) {
    if (action === "get") {
      const record = await this.store.getSearch(searchId);
      return { search: this.project(record, await this.policy(record.work)) };
    }
    if (action === "remove") {
      await this.store.removeSearch(searchId);
      return { ok: true };
    }
    if (action === "list" || !action) return { history: await this.historyList() };
    throw new FreeError("BAD_ARGS", "history action 只支持 list/get/remove。");
  }

  async settingsAction(action, patch) {
    if (action === "save") return { settings: await this.store.saveSettings(patch) };
    return { settings: await this.store.settings() };
  }

  async exportLinks(searchId, format = "md") {
    const { search: record } = await this.history("get", searchId);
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
    throwIfAborted(input.signal);
    this.assertWeb();
    const urls = [...new Set(
      (Array.isArray(input.urls) ? input.urls : [])
        .map((url) => normalizeUrl(url))
        .filter((url) => url && isHttpUrl(url)),
    )].slice(0, 100);
    if (urls.length === 0) throw new FreeError("BAD_ARGS", "没有可检查的 http/https 链接。");
    const settings = await this.store.settings();
    const work = {
      title: clean(input.title) || "粘贴链接",
      author: "",
      workKey: `paste|${shortHash(urls.join("|"), 16)}`,
      protagonists: [],
    };
    const candidates = urls.map((url, rank) => ({ url, title: "", snippet: "", rank }));
    return this.runCandidates({
      input, settings, work, queries: [], candidates, maxResults: urls.length,
      maxProbe: clamp(input.maxProbe, 5, 120, settings.maxProbe), candidateCount: urls.length,
    });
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
    if (!action || action === "list") {
      return { platforms: this.officialPlatformList(await this.store.customPlatforms()) };
    }
    return this.store.exclusive("platforms.json", () => this.updatePlatforms(action, options));
  }

  async updatePlatforms(action, options) {
    const custom = await this.store.customPlatforms();
    const platformId = String(options.platformId ?? "").trim();
    const domains = this.platformDomains(options.domains);
    if (action === "add") {
      const name = clean(options.name);
      if (!name || domains.length === 0) throw new FreeError("BAD_ARGS", "自定义平台需要名称和至少一个域名。");
      const entry = {
        platformId: `custom-${randomUUID()}`,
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
    const target = await this.resolveOne(
      { url: normalized, title: "", snippet: "", rank: 0 },
      { timeoutMs: settings.timeoutMs, force: true },
    );
    if (!target) throw new FreeError("BLOCKED", "链接已屏蔽。");
    return target;
  }
}
