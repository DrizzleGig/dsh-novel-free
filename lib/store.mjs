import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { shortHash } from "./core/hash.mjs";
import { normalizeBlocklist } from "./core/blocklist.mjs";

const ROOT_NAME = ".dsh-novel-free";

export const DEFAULT_SETTINGS = Object.freeze({
  maxResults: 30,
  maxProbe: 40,
  concurrency: 4,
  timeoutMs: 4000,
  cacheTtlHours: 6,
  officialFirst: true,
  showThirdParty: true,
  showMetadata: false,
  showMedia: false,
  showUnknown: false,
  showUnverified: true,
  queryCount: 4,
  uiBackground: "#f7f6f2",
});

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function normalizeHexColor(value, fallback) {
  const text = String(value ?? "").trim();
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : fallback;
}

function normalizeSettings(input) {
  const source = input && typeof input === "object" ? input : {};
  return {
    maxResults: clampInt(source.maxResults, 5, 100, DEFAULT_SETTINGS.maxResults),
    maxProbe: clampInt(source.maxProbe, 5, 120, DEFAULT_SETTINGS.maxProbe),
    concurrency: clampInt(source.concurrency, 1, 8, DEFAULT_SETTINGS.concurrency),
    timeoutMs: clampInt(source.timeoutMs, 1000, 15000, DEFAULT_SETTINGS.timeoutMs),
    cacheTtlHours: clampInt(source.cacheTtlHours, 1, 168, DEFAULT_SETTINGS.cacheTtlHours),
    officialFirst: source.officialFirst !== false,
    showThirdParty: source.showThirdParty !== false,
    showMetadata: source.showMetadata === true,
    showMedia: source.showMedia === true,
    showUnknown: source.showUnknown === true,
    showUnverified: source.showUnverified !== false,
    queryCount: clampInt(source.queryCount, 1, 4, DEFAULT_SETTINGS.queryCount),
    uiBackground: normalizeHexColor(source.uiBackground, DEFAULT_SETTINGS.uiBackground),
  };
}

function assertId(value) {
  const id = String(value ?? "");
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id)) throw new Error(`非法 id：${id}`);
  return id;
}

// Distinct panel/tool calls create different stores for the same workspace.
const pending = new Map();

export class FreeStore {
  constructor(workspaceDir) {
    if (typeof workspaceDir !== "string" || !workspaceDir.trim()) {
      throw new Error("工作区目录不能为空。");
    }
    this.workspace = path.resolve(workspaceDir);
    this.root = path.join(this.workspace, ROOT_NAME);
  }

  dir(relative = "") {
    return relative ? this.resolveInside(relative) : this.root;
  }

  resolveInside(relative) {
    const full = path.resolve(this.root, relative);
    if (full !== this.root && !full.startsWith(`${this.root}${path.sep}`)) {
      throw new Error(`路径越界：${relative}`);
    }
    return full;
  }

  async init() {
    await fs.mkdir(this.root, { recursive: true });
    for (const name of ["cache/search", "cache/probe", "history", "exports", "logs", "trash"]) {
      await fs.mkdir(this.dir(name), { recursive: true });
    }
  }

  async exclusive(relative, task) {
    const file = this.dir(relative);
    const key = process.platform === "win32" ? file.toLowerCase() : file;
    const previous = pending.get(key) ?? Promise.resolve();
    const current = previous.catch(() => {}).then(task);
    pending.set(key, current);
    try {
      return await current;
    } finally {
      if (pending.get(key) === current) pending.delete(key);
    }
  }

  async readJson(relative, fallback) {
    try {
      const text = await fs.readFile(this.dir(relative), "utf8");
      return JSON.parse(text);
    } catch (error) {
      if (error.code === "ENOENT") return fallback;
      throw error;
    }
  }

  async writeJson(relative, value) {
    await this.writeText(relative, JSON.stringify(value, null, 2) + "\n");
  }

  async writeText(relative, text) {
    const full = this.dir(relative);
    await fs.mkdir(path.dirname(full), { recursive: true });
    const tmp = full + ".tmp-" + randomUUID();
    try {
      await fs.writeFile(tmp, String(text), { encoding: "utf8", flag: "wx" });
      await fs.rename(tmp, full);
    } catch (error) {
      await fs.rm(tmp, { force: true }).catch(() => {});
      throw error;
    }
  }

  async settings() {
    return normalizeSettings(await this.readJson("settings.json", {}));
  }

  async saveSettings(patch) {
    return this.exclusive("settings.json", async () => {
      const current = await this.settings();
      const next = normalizeSettings({ ...current, ...(patch && typeof patch === "object" ? patch : {}) });
      await this.writeJson("settings.json", next);
      return next;
    });
  }

  async blocklist() {
    const value = await this.readJson("blocklist.json", {});
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        ["blockedDomains", "blockedPlatforms", "blockedGroups"].some(key =>
          key in value && (!Array.isArray(value[key]) || value[key].some(item => typeof item !== "string")))) {
      throw new Error("黑名单格式错误，请检查 blocklist.json。");
    }
    return normalizeBlocklist(value);
  }

  async saveBlocklist(value) {
    const next = normalizeBlocklist(value);
    await this.writeJson("blocklist.json", next);
    return next;
  }

  async customPlatforms() {
    const value = await this.readJson("platforms.json", { custom: [] });
    return Array.isArray(value?.custom) ? value.custom : [];
  }

  async saveCustomPlatforms(custom) {
    const list = Array.isArray(custom) ? custom : [];
    await this.writeJson("platforms.json", { custom: list });
    return list;
  }

  async getProbe(url, ttlHours = DEFAULT_SETTINGS.cacheTtlHours) {
    const key = shortHash(String(url), 16);
    const value = await this.readJson(`cache/probe/${key}.json`, null).catch(error => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    // Older probes could carry the first hop's status or a platform inferred from HTML.
    if (value?.version !== 2 || !value.at || value.target?.inputUrl !== url) return null;
    const age = Date.now() - Date.parse(value.at);
    if (!Number.isFinite(age) || age > ttlHours * 3600_000) return null;
    return value.target;
  }

  async putProbe(url, target) {
    const key = shortHash(String(url), 16);
    await this.writeJson(`cache/probe/${key}.json`, { version: 2, at: new Date().toISOString(), target });
    return target;
  }

  async withSearch(searchId, task) {
    return this.exclusive(`history/${assertId(searchId)}.json`, task);
  }

  async saveSearch(record) {
    const searchId = assertId(record.searchId);
    await this.writeJson(`history/${searchId}.json`, record);
    await this.pruneHistory();
    return record;
  }

  async getSearch(searchId) {
    const id = assertId(searchId);
    const value = await this.readJson(`history/${id}.json`, null);
    if (!value) throw new Error("找不到这次搜索记录。");
    return value;
  }

  async listSearches(limit = 20, project = value => value) {
    const entries = await fs.readdir(this.dir("history"), { withFileTypes: true }).catch(() => []);
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".json")).map((entry) => entry.name);
    const records = [];
    for (const file of files) {
      const stored = await this.readJson(`history/${file}`, null).catch(error => {
        if (error instanceof SyntaxError) return null;
        throw error;
      });
      if (!stored?.searchId) continue;
      const value = project(stored);
      records.push({
        searchId: value.searchId,
        title: value.work?.title ?? value.title ?? "",
        author: value.work?.author ?? "",
        createdAt: value.createdAt ?? "",
        groupCount: Array.isArray(value.groups) ? value.groups.length : 0,
        candidateCount: value.stats?.candidates ?? 0,
      });
    }
    records.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return records.slice(0, Math.max(1, Math.min(50, Number(limit) || 20)));
  }

  async removeSearch(searchId) {
    const id = assertId(searchId);
    await this.withSearch(id, () => fs.rm(this.dir(`history/${id}.json`), { force: true }));
  }

  async pruneHistory(max = 30) {
    const entries = await fs.readdir(this.dir("history"), { withFileTypes: true }).catch(() => []);
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".json")).map((entry) => entry.name);
    if (files.length <= max) return;
    const rows = [];
    for (const file of files) {
      const full = this.dir(`history/${file}`);
      const stat = await fs.stat(full).catch(() => null);
      rows.push({ file, mtime: stat?.mtimeMs ?? 0 });
    }
    rows.sort((a, b) => b.mtime - a.mtime);
    for (const row of rows.slice(max)) {
      await fs.rm(this.dir(`history/${row.file}`), { force: true });
    }
  }

  async exportSearch(searchId, format, content) {
    const id = assertId(searchId);
    const ext = format === "json" ? "json" : "md";
    const relative = `exports/${id}.${ext}`;
    await this.writeText(relative, content);
    return this.dir(relative);
  }
}
