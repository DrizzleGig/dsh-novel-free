/**
 * dsh-novel-free Host half.
 *
 * Model-facing tools for "找书 / 链接整理". All persistence lives under
 * `<workspace>/.dsh-novel-free/`; this plugin never stores chapter text.
 */
import path from "node:path";
import { access } from "node:fs/promises";
import { FreeService } from "./lib/search.mjs";
import { FreeStore } from "./lib/store.mjs";
import { TOOL_INJECT } from "./lib/inject.mjs";

export const name = "novel-free";
export const inject = TOOL_INJECT;

let hostCtx = null;

const output = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [
    { type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) },
  ],
};

const dirParam = {
  type: "string",
  description: "工作区根目录（绝对路径）。插件只在这个目录下的 .dsh-novel-free/ 读写。",
};

function fail(code, message, details) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  throw error;
}

async function requireDir(args, exec) {
  const raw = args?.dir ?? exec?.cwd;
  if (typeof raw !== "string" || !raw.trim()) fail("BAD_ARGS", "dir 不能为空（传工作区绝对路径）。");
  const dir = path.resolve(raw);
  try {
    await access(dir);
  } catch {
    fail("BAD_ARGS", `dir 不存在：${dir}`);
  }
  return dir;
}

async function serviceFor(dir) {
  const store = new FreeStore(dir);
  await store.init();
  return new FreeService({
    store,
    web: hostCtx?.web,
    settings: await store.settings(),
  });
}

function guarded(fn) {
  return async (args, exec) => {
    try {
      return await fn(args ?? {}, exec);
    } catch (error) {
      return {
        ok: false,
        code: error?.code ?? "FREE_FAILED",
        message: error instanceof Error ? error.message : String(error),
        ...(error?.details ? { details: error.details } : {}),
      };
    }
  };
}

const tools = [
  {
    name: "free_search_links",
    description: "搜索小说公开链接，按最终平台去重，过滤死链和无关结果。只给作者或主角时先返回候选作品，请用户选定书名后再查链接。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        title: { type: "string", description: "书名、作者、主角名至少给一个。" },
        author: { type: "string", description: "作者，可单独用于查找候选作品。" },
        protagonist: { type: "string", description: "主角名（可选；只给主角名时先返回候选作品）。" },
        maxResults: { type: "number", description: "最多收集多少条搜索结果，默认 30，范围 5–100。" },
        maxProbe: { type: "number", description: "最多解析/探测多少条，默认 40，范围 5–120。" },
        officialFirst: { type: "boolean", description: "结果里官方平台是否优先，默认 true。" },
        showMetadata: { type: "boolean", description: "是否把百科/问答/豆瓣等资料站也放进结果；默认 false。" },
        showMedia: { type: "boolean", description: "是否把动漫/漫画/视频/听书等媒体站也放进结果；默认 false。" },
        showUnknown: { type: "boolean", description: "是否显示无法确认的页面；默认 false。" },
        showUnverified: { type: "boolean", description: "探测失败（403/超时）的页面是否显示为“未验证”；默认 true。" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.searchLinks({ ...args, signal: exec?.signal });
    }),
  },
  {
    name: "free_import_urls",
    description: "检查一批粘贴的 URL：解析跳转/平台/状态，按平台去重，生成同样的找书结果；不抓正文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        urls: {
          type: "array",
          description: "http/https 链接列表，最多 100 条。",
          items: { type: "string" },
        },
        title: { type: "string", description: "这批链接对应的书名（可选，默认“粘贴链接”）。" },
        maxProbe: { type: "number", description: "最多探测多少条，默认 40，范围 5–120。" },
        showMetadata: { type: "boolean", description: "是否显示资料站；默认 false。" },
        showMedia: { type: "boolean", description: "是否显示媒体站；默认 false。" },
        showUnknown: { type: "boolean", description: "是否显示未知页；默认 false。" },
        showUnverified: { type: "boolean", description: "探测失败（403/超时）的页面是否显示为“未验证”；默认 true。" },
      },
      required: ["dir", "urls"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.importUrls({ ...args, signal: exec?.signal });
    }),
  },
  {
    name: "free_recheck",
    description: "重查一组链接：跳过缓存，重新解析跳转/状态，并更新这次搜索记录。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        searchId: { type: "string", description: "搜索记录 id。" },
        groupId: { type: "string", description: "结果组 id。" },
      },
      required: ["dir", "searchId", "groupId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.recheckRecord(String(args.searchId), String(args.groupId));
    }),
  },
  {
    name: "free_blocklist",
    description: "管理平台/域名/结果组黑名单；拉黑后不再搜索、探测或展示对应入口。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        action: { type: "string", enum: ["list", "add", "remove", "clear"], description: "操作。" },
        target: {
          type: "object",
          description: "add/remove 时使用：{ type: 'platform'|'domain'|'group', value: string }。",
          properties: {
            type: { type: "string", enum: ["platform", "domain", "group"] },
            value: { type: "string" },
          },
          additionalProperties: false,
        },
      },
      required: ["dir", "action"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.blocklist(String(args.action), args.target);
    }),
  },
  {
    name: "free_history",
    description: "查看/读取/删除找书历史；历史只存链接元数据，不存正文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        action: { type: "string", enum: ["list", "get", "remove"], description: "操作。" },
        searchId: { type: "string", description: "get/remove 时使用。" },
      },
      required: ["dir", "action"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.history(String(args.action), args.searchId ? String(args.searchId) : "");
    }),
  },
  {
    name: "free_export_links",
    description: "把一次找书结果导出为 Markdown/JSON 链接清单，写到 .dsh-novel-free/exports/。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        searchId: { type: "string", description: "搜索记录 id。" },
        format: { type: "string", enum: ["md", "json"], description: "导出格式，默认 md。" },
      },
      required: ["dir", "searchId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.exportLinks(String(args.searchId), args.format === "json" ? "json" : "md");
    }),
  },
  {
    name: "free_settings",
    description: "读取或保存找书设置（结果数、探测数、并发、超时、缓存 TTL、官方优先、侧栏底色等）。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        action: { type: "string", enum: ["get", "save"], description: "操作。" },
        patch: { type: "object", description: "save 时要合并的设置对象。", additionalProperties: true },
      },
      required: ["dir", "action"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.settingsAction(String(args.action), args.patch);
    }),
  },
  {
    name: "free_platforms",
    description: "列出/添加/删除自定义平台标签，或给已有平台补充域名别名；别名会参与后续平台识别与勾选屏蔽。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        action: { type: "string", enum: ["list", "add", "alias", "remove"], description: "操作。" },
        name: { type: "string", description: "add 时的平台显示名。" },
        domains: { type: "array", description: "add/alias 时的域名列表，如 example.com。", items: { type: "string" } },
        platformId: { type: "string", description: "alias/remove 时的平台 id。" },
      },
      required: ["dir", "action"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir);
      return service.platformsAction(String(args.action), args);
    }),
  },
];

export function apply(ctx) {
  hostCtx = ctx;
  for (const definition of tools) {
    if (typeof ctx.tools?.register !== "function") continue;
    ctx.effect(() => ctx.tools.register(definition));
  }
}

export { tools };
