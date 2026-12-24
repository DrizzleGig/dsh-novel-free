/**
 * Host half of the free sidebar. Every UI call goes through the same
 * FreeService as the agent tools, so panel and tools never disagree.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { SessionId } from "@deepseek-ai/dsh-session";
import { DESCRIPTORS } from "./remote-contract.js";
import { bindRemoteMethods, runRemoteInitializers } from "./typert-bind.js";
import { FreeStore } from "./store.mjs";
import { references } from "./references.mjs";
import { FreeService } from "./search.mjs";
import { REMOTE_INJECT } from "./inject.mjs";

const fail = (message) => {
  throw new Error(message);
};

class FreePanelRemote extends TypertRemoteService {
  static inject = REMOTE_INJECT;

  constructor(ctx) {
    super(ctx, "freePanel");
    this.jobs = new Map();
    runRemoteInitializers(this);
    ctx.typert.register({
      package: "dsh-novel-free",
      face: "host",
      schemas: [],
      model: { services: [], events: [], objects: [] },
      invocations: DESCRIPTORS,
    });
    if (typeof ctx.effect === "function") {
      ctx.effect(() => () => {
        for (const job of this.jobs.values()) {
          try { job.controller.abort(); } catch { /* gone */ }
        }
        this.jobs.clear();
      });
    }
  }

  publicJob(job) {
    const { controller, ...value } = job;
    return value;
  }

  agent(id) {
    const agent = this.ctx.agents.get(SessionId(id));
    if (!agent) fail("会话尚未加载或已关闭，请重新打开会话后重试。");
    return agent;
  }

  async dirFor(id) {
    const agent = this.agent(id);
    const dir = await this.ctx.workingDirectory.ensure(agent);
    if (!dir) fail("拿不到当前工作区。");
    await fs.mkdir(path.join(dir, ".dsh-novel-free"), { recursive: true }).catch(() => undefined);
    return dir;
  }

  async service(id) {
    const dir = await this.dirFor(id);
    const store = new FreeStore(dir);
    await store.init();
    return new FreeService({ store, web: this.ctx.web, settings: await store.settings() });
  }

  async bootstrap(id) {
    const service = await this.service(id);
    let platforms = [];
    try {
      platforms = (await service.platformsAction("list")).platforms;
    } catch { /* client falls back to built-ins */ }
    return {
      settings: await service.store.settings(),
      blocklist: await service.store.blocklist(),
      history: await service.historyList(),
      platforms,
    };
  }

  async platforms(id, options = {}) {
    const service = await this.service(id);
    return service.platformsAction(String(options.action ?? "list"), options);
  }

  async search(id, options = {}) {
    const service = await this.service(id);
    return service.searchLinks(options);
  }

  async startSearch(id, options = {}) {
    return this.startJob(id, options, "search");
  }

  async startImport(id, options = {}) {
    return this.startJob(id, options, "import");
  }

  async startJob(id, options, kind) {
    const service = await this.service(id);
    if (this.jobs.size >= 24) {
      const terminal = [...this.jobs.entries()].find(([, job]) => job.status !== "running");
      if (terminal) this.jobs.delete(terminal[0]);
      else fail("同时进行的搜索过多，请稍后或先取消一个。");
    }
    const jobId = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const controller = new AbortController();
    const job = {
      jobId,
      kind,
      sessionId: String(id),
      status: "running",
      phase: "starting",
      progress: {},
      partial: null,
      request: {
        title: String(options.title ?? ""),
        author: String(options.author ?? ""),
        protagonist: String(options.protagonist ?? ""),
      },
      result: null,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      controller,
    };
    this.jobs.set(jobId, job);
    for (const [key, value] of this.jobs) {
      if (this.jobs.size <= 12) break;
      if (value.status !== "running") this.jobs.delete(key);
    }
    const run = kind === "import" ? service.importUrls.bind(service) : service.searchLinks.bind(service);
    run({
      ...options,
      signal: controller.signal,
      onProgress: (progress) => {
        if (job.status !== "running") return;
        job.phase = progress?.phase ?? job.phase;
        const { partial, ...rest } = progress ?? {};
        if (partial) job.partial = partial;
        job.progress = rest;
        job.updatedAt = new Date().toISOString();
      },
    }).then((result) => {
      if (job.status === "canceled") return;
      job.status = "succeeded";
      job.phase = "done";
      job.result = result;
      job.partial = null;
      job.updatedAt = new Date().toISOString();
    }).catch((error) => {
      if (job.status === "canceled" || controller.signal.aborted) {
        job.status = "canceled";
      } else {
        job.status = "failed";
        job.error = {
          code: error?.code ?? "FREE_FAILED",
          message: error instanceof Error ? error.message : String(error),
        };
      }
      job.updatedAt = new Date().toISOString();
    });
    return { jobId, job: this.publicJob(job) };
  }

  async searchStatus(id, options = {}) {
    const job = this.jobs.get(String(options.jobId ?? ""));
    if (!job) fail("找不到搜索任务；可能已过期，请重新搜索。");
    if (String(job.sessionId) !== String(id)) fail("无权访问该搜索任务。");
    return { job: this.publicJob(job) };
  }

  async cancelSearch(id, options = {}) {
    const job = this.jobs.get(String(options.jobId ?? ""));
    if (!job) fail("找不到搜索任务；可能已过期，请重新搜索。");
    if (String(job.sessionId) !== String(id)) fail("无权访问该搜索任务。");
    // Once the record commit starts, the caller must observe its actual outcome.
    if (job.status === "running" && job.phase !== "saving") {
      job.status = "canceled";
      job.partial = null;
      job.updatedAt = new Date().toISOString();
      try { job.controller.abort(); } catch { /* gone */ }
    }
    return { job: this.publicJob(job) };
  }

  async importUrls(id, options = {}) {
    const service = await this.service(id);
    return service.importUrls(options);
  }

  async recheck(id, options = {}) {
    const service = await this.service(id);
    return service.recheckRecord(String(options.searchId ?? ""), String(options.groupId ?? ""));
  }

  async blocklist(id, options = {}) {
    const service = await this.service(id);
    return service.blocklist(String(options.action ?? "list"), options.target);
  }

  async history(id, options = {}) {
    const service = await this.service(id);
    return service.history(String(options.action ?? "list"), options.searchId ? String(options.searchId) : "");
  }

  async references(id, options = {}) {
    return references(await this.service(id), options);
  }

  async exportLinks(id, options = {}) {
    const service = await this.service(id);
    return service.exportLinks(String(options.searchId ?? ""), options.format === "json" ? "json" : "md");
  }

  async saveSettings(id, options = {}) {
    const service = await this.service(id);
    return service.settingsAction("save", options.patch ?? options);
  }
}

bindRemoteMethods(
  FreePanelRemote,
  Object.fromEntries(DESCRIPTORS.map((descriptor) => [descriptor.method, "FreeResult"])),
  (method, name) => Remote(name),
);

export default FreePanelRemote;
