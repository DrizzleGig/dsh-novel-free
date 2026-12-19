window.__ModuleLoader__.load({
  id: "dsh-novel-free",
  factory(require) {
    const React = require("react");
    const h = React.createElement;

    /* ---- Typert remote contract (mirrors lib/remote-contract.js) ---- */
    const scalar = (validate) => ({
      parse(value) { validate(value); return value; },
      safeParse(value) {
        try { validate(value); return { success: true, data: value }; }
        catch (error) { return { success: false, error }; }
      },
    });
    const sid = scalar((value) => {
      if (typeof value !== "string" || !value) throw new Error("bad sessionId");
    });
    const obj = scalar((value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("bad options");
    });
    const res = scalar((value) => {
      if (!value || typeof value !== "object") throw new Error("bad result");
    });
    const codec = (type, schema) => ({ mode: "strict", typeSymbol: type, create: () => schema });
    const param = (name, schema) => ({ name, wire: name, source: "json", codec: codec(name, schema) });
    const invoke = (method, params = []) => ({
      id: `dsh-novel-free#freePanel/${method}`,
      namespace: "freePanel",
      service: "freePanel",
      method,
      invocation: { kind: "direct" },
      parameters: [param("sessionId", sid), ...params],
      result: codec("FreeResult", res),
    });
    const REMOTE = {
      package: "dsh-novel-free",
      descriptors: [
        invoke("bootstrap"),
        invoke("search", [param("options", obj)]),
        invoke("startSearch", [param("options", obj)]),
        invoke("startImport", [param("options", obj)]),
        invoke("searchStatus", [param("options", obj)]),
        invoke("cancelSearch", [param("options", obj)]),
        invoke("importUrls", [param("options", obj)]),
        invoke("platforms", [param("options", obj)]),
        invoke("recheck", [param("options", obj)]),
        invoke("blocklist", [param("options", obj)]),
        invoke("history", [param("options", obj)]),
        invoke("exportLinks", [param("options", obj)]),
        invoke("saveSettings", [param("options", obj)]),
      ],
    };

    const TAB_ID = "free";
    const TAB_KIND = "novel-free";

    const FALLBACK_PLATFORMS = [
      { platformId: "qidian", name: "起点中文网", kind: "official" },
      { platformId: "jjwxc", name: "晋江文学城", kind: "official" },
      { platformId: "fanqie", name: "番茄小说", kind: "official" },
      { platformId: "qimao", name: "七猫小说", kind: "official" },
      { platformId: "qqread", name: "QQ阅读", kind: "official" },
      { platformId: "weread", name: "微信读书", kind: "official" },
      { platformId: "zongheng", name: "纵横中文网", kind: "official" },
      { platformId: "17k", name: "17K小说网", kind: "official" },
      { platformId: "ciweimao", name: "刺猬猫", kind: "official" },
      { platformId: "sfacg", name: "SF轻小说", kind: "official" },
    ];

    const DEFAULT_BACKGROUND = "#f7f6f2";
    const BACKGROUND_COLORS = [
      { name: "暖白", value: "#f7f6f2" },
      { name: "奶油", value: "#fbf3e4" },
      { name: "杏色", value: "#f8efe6" },
      { name: "蜜桃", value: "#f7e9e5" },
      { name: "樱粉", value: "#f9ecef" },
      { name: "丁香", value: "#f3e9f5" },
      { name: "薰衣草", value: "#ece8f7" },
      { name: "雾蓝", value: "#e8edf8" },
      { name: "天空", value: "#e6f1f7" },
      { name: "薄荷", value: "#e5f3f2" },
      { name: "青瓷", value: "#e7f3ea" },
      { name: "嫩芽", value: "#edf4e3" },
      { name: "香槟", value: "#f4f1e2" },
      { name: "燕麦", value: "#f3efe7" },
      { name: "灰蓝", value: "#eef0f3" },
      { name: "石灰", value: "#e9ecef" },
      { name: "米灰", value: "#f2f0ea" },
      { name: "焦糖", value: "#f8f0e3" },
      { name: "陶土", value: "#f0eae3" },
      { name: "冰川", value: "#e8f0f5" },
      { name: "藕荷", value: "#f4eef2" },
      { name: "鼠尾草", value: "#eff3ee" },
      { name: "雾紫", value: "#f5f2f7" },
      { name: "湖蓝", value: "#eef3f7" },
    ];

    const KIND = {
      official: { label: "官方", color: "#2f7d5b", bg: "rgba(47,125,91,.12)" },
      aggregator: { label: "中转", color: "#3f6f9f", bg: "rgba(63,111,159,.12)" },
      "third-party": { label: "第三方", color: "#7a6a54", bg: "rgba(122,106,84,.12)" },
      metadata: { label: "资料", color: "#6f5f8a", bg: "rgba(111,95,138,.12)" },
      media: { label: "媒体", color: "#8a5f7a", bg: "rgba(138,95,122,.12)" },
      "external-storage": { label: "网盘", color: "#4f7d8a", bg: "rgba(79,125,138,.12)" },
    };

    const STATUS = {
      openable: { label: "可打开", color: "#2f7d5b", hint: "页面可正常访问" },
      "login-wall": { label: "登录墙", color: "#a97820", hint: "页面要求登录；不是死链" },
      restricted: { label: "访问受限", color: "#a97820", hint: "401/403 访问受限；不代表链接失效" },
      paywall: { label: "付费", color: "#b26032", hint: "页面提示付费；本工具不绕过付费" },
      "rate-limited": { label: "限流", color: "#8a8f8a", hint: "站点限流；可稍后重查" },
      external: { label: "外部", color: "#4f7d8a", hint: "外部网盘/资源入口" },
      unknown: { label: "未知", color: "#8a8f8a", hint: "页面信息不足，未分类" },
      dead: { label: "死链", color: "#b34a3f", hint: "404/410 或页面明确不存在" },
      error: { label: "未验证", color: "#b34a3f", hint: "探测失败/超时/反爬；浏览器可能能打开，不代表死链" },
    };

    const REASON = {
      mismatch: "书名不符",
      dead: "死链",
      error: "请求失败",
      unknown: "无法确认",
      metadata: "资料/百科",
      media: "动漫/媒体",
      "third-party": "第三方被关闭",
      blocked: "黑名单",
    };

    const S = {
      root: {
        height: "100%", overflow: "auto", padding: "12px 12px 24px",
        color: "var(--dsw-alias-label-primary, #292f2b)",
        background: "var(--dsw-alias-bg-l0, #faf9f6)",
        fontSize: 12, lineHeight: 1.55,
      },
      head: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 10 },
      title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.2 },
      subtitle: { fontSize: 10.5, color: "var(--dsw-alias-label-tertiary, #8d928b)" },
      card: {
        border: "1px solid var(--dsw-alias-border-l1, #e5e4de)",
        background: "var(--dsw-alias-bg-l1, #fff)",
        borderRadius: 10, padding: 10, marginBottom: 9,
      },
      row: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
      input: {
        width: "100%", boxSizing: "border-box", padding: "7px 9px", fontSize: 12,
        border: "1px solid var(--dsw-alias-border-l1, #dedcd5)", borderRadius: 7,
        background: "var(--dsw-alias-bg-l1, #fff)",
        color: "var(--dsw-alias-label-primary, #292f2b)", outline: "none",
      },
      smallInput: {
        width: 64, padding: "4px 6px", fontSize: 11,
        border: "1px solid var(--dsw-alias-border-l1, #dedcd5)", borderRadius: 6,
        background: "var(--dsw-alias-bg-l1, #fff)",
        color: "var(--dsw-alias-label-primary, #292f2b)",
      },
      select: {
        width: 112, padding: "4px 5px", fontSize: 10.5,
        border: "1px solid var(--dsw-alias-border-l1, #dedcd5)", borderRadius: 6,
        background: "var(--dsw-alias-bg-l1, #fff)",
        color: "var(--dsw-alias-label-primary, #292f2b)",
      },
      colorGrid: {
        display: "grid", gridTemplateColumns: "repeat(8, minmax(0, 1fr))",
        gap: 4, marginBottom: 4,
      },
      swatch: {
        width: "100%", height: 18, padding: 0, borderRadius: 5, cursor: "pointer",
        border: "1px solid rgba(0,0,0,.12)",
      },
      swatchOn: {
        outline: "2px solid #2f7d5b", outlineOffset: 1,
      },
      colorInput: {
        width: 34, height: 24, padding: 0, border: "1px solid var(--dsw-alias-border-l1, #dedcd5)",
        borderRadius: 5, background: "transparent", cursor: "pointer",
      },
      textarea: {
        width: "100%", boxSizing: "border-box", minHeight: 68, resize: "vertical",
        padding: "6px 8px", fontSize: 11, lineHeight: 1.5,
        border: "1px solid var(--dsw-alias-border-l1, #dedcd5)", borderRadius: 7,
        background: "var(--dsw-alias-bg-l1, #fff)",
        color: "var(--dsw-alias-label-primary, #292f2b)", outline: "none",
      },
      primary: {
        border: "1px solid rgba(47,125,91,.35)", background: "rgba(47,125,91,.12)",
        color: "#2f7d5b", borderRadius: 7, padding: "6px 11px", fontSize: 11.5,
        fontWeight: 600, cursor: "pointer",
      },
      ghost: {
        border: "1px solid var(--dsw-alias-border-l1, #e0ded7)", background: "transparent",
        color: "var(--dsw-alias-label-secondary, #5f665f)", borderRadius: 6,
        padding: "3px 7px", fontSize: 10.5, cursor: "pointer",
      },
      danger: {
        border: "1px solid rgba(179,74,63,.3)", background: "rgba(179,74,63,.08)",
        color: "#b34a3f", borderRadius: 6, padding: "3px 7px", fontSize: 10.5, cursor: "pointer",
      },
      tab: {
        border: "1px solid var(--dsw-alias-border-l1, #e0ded7)", background: "transparent",
        color: "var(--dsw-alias-label-secondary, #5f665f)", borderRadius: 999,
        padding: "2px 8px", fontSize: 10.5, cursor: "pointer",
      },
      tabOn: {
        border: "1px solid rgba(47,125,91,.35)", background: "rgba(47,125,91,.12)",
        color: "#2f7d5b", borderRadius: 999, padding: "2px 8px",
        fontSize: 10.5, fontWeight: 600, cursor: "pointer",
      },
      badge: {
        display: "inline-flex", alignItems: "center", borderRadius: 999,
        padding: "1px 6px", fontSize: 10, fontWeight: 600, lineHeight: 1.7,
      },
      group: {
        border: "1px solid var(--dsw-alias-border-l1, #e5e4de)",
        background: "var(--dsw-alias-bg-l1, #fff)", borderRadius: 10,
        padding: 9, marginBottom: 8,
      },
      groupHead: { display: "flex", alignItems: "center", gap: 5, flexWrap: "nowrap", marginBottom: 2 },
      groupTitle: { flex: 1, minWidth: 0, fontSize: 12, fontWeight: 650, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
      groupMeta: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 5, minWidth: 0, marginTop: 1 },
      platformMini: {
        maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        fontSize: 9.5, color: "var(--dsw-alias-label-tertiary, #8d928b)",
        background: "rgba(122,106,84,.08)", borderRadius: 999, padding: "0 5px",
      },
      linkBtn: {
        border: 0, background: "transparent", color: "#3f6f9f", cursor: "pointer",
        padding: 0, fontSize: 10, whiteSpace: "nowrap",
      },
      details: { marginLeft: "auto" },
      detailsSummary: {
        cursor: "pointer", fontSize: 10.5, color: "var(--dsw-alias-label-tertiary, #8d928b)",
        listStyle: "none",
      },
      filteredBar: {
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6,
        padding: "5px 8px", marginTop: 3, borderRadius: 7,
        background: "rgba(122,106,84,.07)", border: "1px dashed var(--dsw-alias-border-l1, #e5e4de)",
      },
      domain: { fontSize: 10.5, color: "var(--dsw-alias-label-tertiary, #8d928b)" },
      url: { fontSize: 10, color: "var(--dsw-alias-label-tertiary, #8d928b)", wordBreak: "break-all" },
      provenance: {
        fontSize: 9.5, color: "var(--dsw-alias-label-tertiary, #8d928b)",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        wordBreak: "break-all", lineHeight: 1.45,
      },
      muted: { fontSize: 10.5, color: "var(--dsw-alias-label-tertiary, #8d928b)" },
      notice: {
        position: "sticky", top: 0, zIndex: 3, marginBottom: 8, padding: "5px 8px",
        borderRadius: 7, background: "rgba(47,125,91,.12)", color: "#2f7d5b", fontSize: 11,
      },
      error: {
        marginBottom: 8, padding: "6px 8px", borderRadius: 7,
        background: "rgba(179,74,63,.09)", color: "#a33f34", fontSize: 11,
      },
      chip: {
        display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 6px",
        borderRadius: 999, background: "rgba(122,106,84,.10)", color: "#6f6252", fontSize: 10.5,
      },
      chipX: { border: 0, background: "transparent", color: "#8a7b66", cursor: "pointer", padding: 0, fontSize: 11 },
      grid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "3px 8px" },
      platformGrid: { display: "flex", flexWrap: "wrap", gap: 3 },
      platformStrip: {
        border: "1px solid var(--dsw-alias-border-l1, #e5e4de)",
        background: "var(--dsw-alias-bg-l1, #fff)",
        borderRadius: 10, padding: "6px 8px", marginBottom: 8,
      },
      stripTitle: { fontSize: 10.5, fontWeight: 650 },
      sectionLabel: { fontSize: 10.5, fontWeight: 650, marginBottom: 4 },
      platformTag: {
        display: "inline-flex", alignItems: "center", gap: 3, minWidth: 0,
        border: "1px solid var(--dsw-alias-border-l1, #e0ded7)", borderRadius: 999,
        padding: "1px 5px", fontSize: 9.5, lineHeight: 1.6, cursor: "pointer",
        color: "var(--dsw-alias-label-secondary, #5f665f)",
      },
      platformTagBlocked: {
        borderColor: "rgba(179,74,63,.35)", background: "rgba(179,74,63,.08)", color: "#a33f34",
      },
      check: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5, color: "var(--dsw-alias-label-secondary, #5f665f)" },
      empty: { padding: "18px 10px", textAlign: "center", color: "var(--dsw-alias-label-tertiary, #8d928b)", fontSize: 11.5 },
      hr: { border: 0, borderTop: "1px dashed var(--dsw-alias-border-l1, #e5e4de)", margin: "8px 0" },
      progressTrack: {
        height: 5, borderRadius: 999, background: "rgba(47,125,91,.12)", overflow: "hidden", marginTop: 7,
      },
      progressBar: {
        height: "100%", borderRadius: 999, background: "#2f7d5b", transition: "width .25s ease",
      },
    };

    function unwrap(result) {
      if (result === null || typeof result !== "object" || !("ok" in result)) return result;
      if (result.ok !== true) {
        const error = result.error;
        throw new Error(error?.message || error?.code || result.message || result.code || "调用失败");
      }
      return result.value;
    }

    function openExternal(url) {
      const href = String(url ?? "");
      if (!/^https?:\/\//i.test(href)) return;
      window.open(href, "_blank", "noopener,noreferrer");
    }

    function platformName(platformId, platforms) {
      return (platforms || []).find((item) => item.platformId === platformId)?.name || platformId;
    }

    function statText(stats) {
      if (!stats) return "没有统计信息";
      return [
        `搜到 ${stats.candidates ?? 0} 条`,
        `可展示 ${stats.groups ?? 0}`,
        stats.duplicates ? `合并重复 ${stats.duplicates}` : "",
        stats.irrelevant ? `不相关 ${stats.irrelevant}` : "",
        stats.dead ? `死链 ${stats.dead}` : "",
        stats.error ? `请求失败 ${stats.error}` : "",
        stats.unverified ? `未验证 ${stats.unverified}` : "",
        stats.metadata ? `资料 ${stats.metadata}` : "",
        stats.media ? `媒体 ${stats.media}` : "",
        stats.unknown ? `未知 ${stats.unknown}` : "",
        stats.blocked ? `黑名单 ${stats.blocked}` : "",
      ].filter(Boolean).join(" · ");
    }

    function jobLabel(job) {
      if (!job || job.status !== "running") return "";
      const progress = job.progress || {};
      if (job.phase === "searching") return `搜索中 ${progress.queriesDone ?? 0}/${progress.totalQueries ?? "?"}`;
      if (job.phase === "probing") return `解析中 ${progress.probed ?? 0}/${progress.totalProbe ?? "?"}`;
      if (job.phase === "grouping") return "去重与排序中";
      if (job.phase === "saving") return "保存结果中";
      return "准备中";
    }

    function jobPercent(job) {
      if (!job || job.status !== "running") return 0;
      const progress = job.progress || {};
      if (job.phase === "searching") {
        return progress.totalQueries ? (progress.queriesDone / progress.totalQueries) * 25 : 5;
      }
      if (job.phase === "probing") {
        return 25 + (progress.totalProbe ? (progress.probed / progress.totalProbe) * 70 : 0);
      }
      if (job.phase === "grouping") return 97;
      if (job.phase === "saving") return 99;
      return 2;
    }

    function isDarkBackground(hex) {
      const match = /^#([0-9a-f]{6})$/i.exec(String(hex ?? ""));
      if (!match) return false;
      const value = match[1];
      const red = parseInt(value.slice(0, 2), 16);
      const green = parseInt(value.slice(2, 4), 16);
      const blue = parseInt(value.slice(4, 6), 16);
      return (0.299 * red + 0.587 * green + 0.114 * blue) < 145;
    }

    function Badge({ kind }) {
      const meta = KIND[kind] || KIND["third-party"];
      return h("span", { style: { ...S.badge, color: meta.color, background: meta.bg } }, meta.label);
    }

    function StatusText({ status }) {
      const meta = STATUS[status] || STATUS.error;
      return h("span", { style: { fontSize: 10, color: meta.color, fontWeight: 600 }, title: meta.hint }, meta.label);
    }

    function GroupCard({ group, work, expanded, onToggle, onOpen, onRecheck, onBlockPlatform, onBlockDomain, onBlockGroup }) {
      const [revealed, setRevealed] = React.useState(false);
      const isNetdisk = group.kind === "external-storage";
      const rep = group.representative || {};
      const url = rep.finalUrl || "";
      const duplicates = group.duplicates || [];
      const mergedCount = Number(group.sourceCount) || (1 + duplicates.length);
      const meta = [
        group.domain,
        !isNetdisk && url.includes("#") ? url.slice(url.indexOf("#"), url.indexOf("#") + 64) : "",
        mergedCount > 1 ? `合并 ${mergedCount} 条` : "",
        rep.searchPage ? "搜索页" : "",
      ].filter(Boolean).join(" · ");
      return h("div", { style: S.group },
        h("div", { style: S.groupHead },
          h(Badge, { kind: group.kind }),
          h("span", { style: S.groupTitle }, group.title || work?.title || "未命名入口"),
          h("span", { style: S.platformMini }, group.platformName || group.domain || ""),
          h(StatusText, { status: rep.status }),
        ),
        h("div", { style: S.groupMeta },
          h("span", { style: { ...S.muted, overflowWrap: "anywhere" } }, meta),
          duplicates.length > 0
            ? h("button", { style: S.linkBtn, onClick: () => onToggle(group.groupId) },
                expanded ? `收起 ${duplicates.length} 个镜像` : `${duplicates.length} 个镜像`,
              )
            : null,
        ),
        h("div", { style: { ...S.row, marginTop: 5 } },
          isNetdisk
            ? h("button", { style: S.ghost, onClick: () => setRevealed((value) => !value) }, revealed ? "收起链接" : "显示链接")
            : h("button", { style: S.primary, onClick: () => onOpen(url) }, "打开"),
          h("details", { style: S.details },
            h("summary", { style: S.detailsSummary }, "更多"),
            h("div", { style: { marginTop: 3 } },
              h("div", { style: S.provenance }, `最终：${url}`),
              rep.inputUrl && rep.inputUrl !== url
                ? h("div", { style: S.provenance }, `原始：${rep.inputUrl}`)
                : null,
              Array.isArray(group.sources) && group.sources.length > 1
                ? h("div", { style: S.provenance }, `合并来源：${group.sources.slice(0, 3).join(" · ")}${group.sources.length > 3 ? ` 等 ${group.sources.length} 个` : ""}`)
                : null,
            ),
            h("div", { style: { ...S.row, marginTop: 4 } },
              !isNetdisk ? h("button", { style: S.ghost, onClick: () => onRecheck(group.groupId) }, "重查") : null,
              group.platformId ? h("button", { style: S.ghost, onClick: () => onBlockPlatform(group.platformId) }, "屏蔽平台") : null,
              group.domain ? h("button", { style: S.ghost, onClick: () => onBlockDomain(group.domain) }, "屏蔽此站") : null,
              group.groupKey ? h("button", { style: S.ghost, onClick: () => onBlockGroup(group.groupKey) }, "屏蔽入口") : null,
            ),
          ),
        ),
        isNetdisk && revealed
          ? h("div", { style: { ...S.muted, marginTop: 4 } },
              h("div", null, "外部网盘，注意文件安全与版权。"),
              h("div", { style: S.url }, url),
              h("button", { style: { ...S.primary, marginTop: 5 }, onClick: () => onOpen(url) }, "打开链接"),
            )
          : null,
        expanded
          ? h("div", { style: { marginTop: 4 } },
              duplicates.map((item, index) => h("div", { key: `${item.finalUrl}-${index}`, style: { padding: "3px 0", borderTop: "1px dashed var(--dsw-alias-border-l1, #eee)" } },
                h("div", { style: S.url }, item.finalUrl),
                h("div", { style: S.muted }, `${STATUS[item.status]?.label || item.status}${item.via ? ` · ${item.via}` : ""}`),
              )),
            )
          : null,
      );
    }

    function FilteredList({ items, onOpen, onBlockDomain }) {
      if (!items.length) return h("div", { style: S.empty }, "没有已过滤项。");
      return h("div", null,
        h("div", { style: { ...S.muted, marginBottom: 6 } }, "这些是本次搜索被过滤的页面；可以直接打开，或屏蔽域名。"),
        items.map((item, index) => h("div", { key: `${item.url}-${index}`, style: S.group },
          h("div", { style: S.groupHead },
            h("span", { style: { ...S.badge, color: "#7a6a54", background: "rgba(122,106,84,.12)" } }, REASON[item.reason] || item.reason),
            h("span", { style: S.groupTitle }, item.title || item.domain || "未命名"),
            h(StatusText, { status: item.status }),
            h("span", { style: S.domain }, item.domain),
          ),
          h("div", { style: S.url }, item.url),
          item.via ? h("div", { style: S.muted }, item.via) : null,
          h("div", { style: { ...S.row, marginTop: 5 } },
            h("button", { style: S.ghost, onClick: () => onOpen(item.url) }, "打开"),
            item.domain ? h("button", { style: S.ghost, onClick: () => onBlockDomain(item.domain) }, "屏蔽此站") : null,
          ),
        )),
      );
    }

    function PlatformChips({ platforms, blocklist, onToggle }) {
      const official = (platforms || []).filter((item) => item && item.kind === "official");
      const blocked = new Set(blocklist.blockedPlatforms || []);
      return h("div", { style: S.platformStrip },
        h("div", { style: { ...S.row, justifyContent: "space-between" } },
          h("span", { style: S.stripTitle }, "屏蔽平台"),
          h("span", { style: S.muted }, "勾选 = 屏蔽"),
        ),
        h("div", { style: S.platformGrid },
          official.map((item) => {
            const active = blocked.has(item.platformId);
            return h("label", {
              key: item.platformId,
              title: `域名：${(item.domains || []).join(", ")}`,
              style: { ...S.platformTag, ...(active ? S.platformTagBlocked : {}) },
            },
              h("input", {
                type: "checkbox",
                checked: active,
                onChange: (event) => onToggle(item.platformId, event.target.checked),
              }),
              h("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, item.name),
            );
          }),
        ),
      );
    }

    function PlatformAdmin({ platforms, onAdd, onRemove, onAlias }) {
      const [customName, setCustomName] = React.useState("");
      const [customDomain, setCustomDomain] = React.useState("");
      const [aliasTarget, setAliasTarget] = React.useState("");
      const [aliasDomain, setAliasDomain] = React.useState("");
      const official = (platforms || []).filter((item) => item && item.kind === "official");
      const custom = official.filter((item) => String(item.platformId).startsWith("custom-"));
      const target = aliasTarget || official[0]?.platformId || "";
      const add = async () => {
        const ok = await onAdd(customName, customDomain);
        if (ok) {
          setCustomName("");
          setCustomDomain("");
        }
      };
      const addAlias = async () => {
        const ok = await onAlias(target, aliasDomain);
        if (ok) setAliasDomain("");
      };
      return h("div", null,
        h("div", { style: S.sectionLabel }, "自定义平台"),
        h("div", { style: S.row },
          h("input", {
            style: { ...S.input, flex: "1 1 90px" },
            placeholder: "平台名",
            value: customName,
            onChange: (event) => setCustomName(event.target.value),
          }),
          h("input", {
            style: { ...S.input, flex: "1 1 90px" },
            placeholder: "域名",
            value: customDomain,
            onChange: (event) => setCustomDomain(event.target.value),
            onKeyDown: (event) => { if (event.key === "Enter") add(); },
          }),
          h("button", { style: S.ghost, onClick: add }, "添加"),
        ),
        custom.length
          ? h("div", { style: { ...S.row, marginTop: 4 } },
              custom.map((item) => h("span", { key: item.platformId, style: S.chip },
                item.name,
                h("button", {
                  type: "button",
                  style: S.chipX,
                  onClick: (event) => { event.preventDefault(); onRemove(item.platformId); },
                }, "×"),
              )),
            )
          : h("div", { style: S.muted }, "还没有自定义平台。"),
        h("div", { style: { ...S.sectionLabel, marginTop: 7 } }, "给已有平台补域名"),
        h("div", { style: S.row },
          h("select", {
            style: S.select,
            value: target,
            onChange: (event) => setAliasTarget(event.target.value),
            title: "选择平台",
          },
            official.map((item) => h("option", { key: item.platformId, value: item.platformId }, item.name)),
          ),
          h("input", {
            style: { ...S.input, flex: "1 1 90px" },
            placeholder: "如 m.example.com",
            value: aliasDomain,
            onChange: (event) => setAliasDomain(event.target.value),
            onKeyDown: (event) => { if (event.key === "Enter") addAlias(); },
          }),
          h("button", { style: S.ghost, onClick: addAlias }, "补域名"),
        ),
      );
    }

    function SettingsPanel(props) {
      const {
        settings, setSettings, officialFirst, setOfficialFirst,
        showMetadata, setShowMetadata, showMedia, setShowMedia, showUnknown, setShowUnknown, showUnverified, setShowUnverified,
        platforms, onAddCustom, onRemoveCustom, onAlias,
        uiBackground, onBackground,
        domainInput, setDomainInput, onAddDomain,
        pasteText, setPasteText, onImport, busy,
      } = props;
      const background = uiBackground || DEFAULT_BACKGROUND;
      return h("div", { style: S.card },
        h("div", { style: { fontWeight: 650, marginBottom: 6 } }, "检索设置"),
        h("div", { style: S.sectionLabel }, "侧栏底色"),
        h("div", { style: S.colorGrid },
          BACKGROUND_COLORS.map((color) => h("button", {
            key: color.value,
            type: "button",
            title: color.name,
            "aria-label": color.name,
            style: {
              ...S.swatch,
              background: color.value,
              ...(String(background).toLowerCase() === color.value.toLowerCase() ? S.swatchOn : {}),
            },
            onClick: () => onBackground(color.value),
          })),
        ),
        h("div", { style: { ...S.row, marginTop: 4 } },
          h("input", {
            type: "color",
            style: S.colorInput,
            value: background,
            title: "自定义底色",
            onChange: (event) => onBackground(event.target.value),
          }),
          h("span", { style: S.muted }, "自定义颜色"),
          h("button", { style: S.ghost, onClick: () => onBackground(DEFAULT_BACKGROUND) }, "恢复默认"),
        ),
        h("div", { style: S.hr }),
        h("div", { style: S.row },
          h("span", { style: S.muted }, "结果数"),
          h("input", { style: S.smallInput, type: "number", min: 5, max: 100, value: settings.maxResults, onChange: (event) => setSettings({ ...settings, maxResults: Number(event.target.value) }) }),
          h("span", { style: S.muted }, "探测数"),
          h("input", { style: S.smallInput, type: "number", min: 5, max: 120, value: settings.maxProbe, onChange: (event) => setSettings({ ...settings, maxProbe: Number(event.target.value) }) }),
          h("label", { style: S.check },
            h("input", { type: "checkbox", checked: officialFirst, onChange: (event) => setOfficialFirst(event.target.checked) }),
            "官方优先",
          ),
        ),
        h("div", { style: { ...S.row, marginTop: 4 } },
          h("label", { style: S.check }, h("input", { type: "checkbox", checked: showMetadata, onChange: (event) => setShowMetadata(event.target.checked) }), "显示资料/百科"),
          h("label", { style: S.check }, h("input", { type: "checkbox", checked: showMedia, onChange: (event) => setShowMedia(event.target.checked) }), "显示动漫/媒体"),
          h("label", { style: S.check }, h("input", { type: "checkbox", checked: showUnknown, onChange: (event) => setShowUnknown(event.target.checked) }), "显示未知页"),
          h("label", { style: S.check }, h("input", { type: "checkbox", checked: showUnverified, onChange: (event) => setShowUnverified(event.target.checked) }), "显示未验证页"),
        ),
        h("div", { style: S.muted }, "切换后点「找书」生效。"),
        h("div", { style: S.hr }),
        h(PlatformAdmin, {
          platforms,
          onAdd: onAddCustom,
          onRemove: onRemoveCustom,
          onAlias,
        }),
        h("div", { style: S.hr }),
        h("div", { style: { ...S.row, marginTop: 6 } },
          h("input", { style: { ...S.input, flex: 1 }, placeholder: "补充要屏蔽的域名，如 example.com", value: domainInput, onChange: (event) => setDomainInput(event.target.value) }),
          h("button", { style: S.ghost, onClick: onAddDomain }, "屏蔽域名"),
        ),
        h("div", { style: S.hr }),
        h("div", { style: { fontWeight: 650, marginBottom: 5 } }, "粘贴 URL 批量检查"),
        h("textarea", {
          style: S.textarea,
          placeholder: "每行一个 http/https 链接；最多 100 条。",
          value: pasteText,
          onChange: (event) => setPasteText(event.target.value),
        }),
        h("div", { style: { ...S.row, marginTop: 5 } },
          h("button", { style: S.primary, disabled: busy, onClick: onImport }, busy ? "检查中…" : "检查粘贴链接"),
          h("span", { style: S.muted }, "只解析跳转/平台/状态，不抓正文。"),
        ),
      );
    }

    function Panel(props) {
      return h(SessionPanel, { ...props, key: props.sessionId });
    }

    function SessionPanel({ sessionId, remote }) {
      const [phase, setPhase] = React.useState("loading");
      const [error, setError] = React.useState("");
      const [notice, setNotice] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [settings, setSettings] = React.useState({ maxResults: 30, maxProbe: 40, officialFirst: true, showMetadata: false, showMedia: false, showUnknown: false, showUnverified: true, uiBackground: DEFAULT_BACKGROUND });
      const [blocklist, setBlocklist] = React.useState({ blockedPlatforms: [], blockedDomains: [], blockedGroups: [] });
      const [history, setHistory] = React.useState([]);
      const [platforms, setPlatforms] = React.useState([]);
      const [title, setTitle] = React.useState("");
      const [author, setAuthor] = React.useState("");
      const [protagonist, setProtagonist] = React.useState("");
      const [officialFirst, setOfficialFirst] = React.useState(true);
      const [showMetadata, setShowMetadata] = React.useState(false);
      const [showMedia, setShowMedia] = React.useState(false);
      const [showUnknown, setShowUnknown] = React.useState(false);
      const [showUnverified, setShowUnverified] = React.useState(true);
      const [result, setResult] = React.useState(null);
      const [job, setJob] = React.useState(null);
      const jobSeqRef = React.useRef(0);
      const activeJob = React.useRef(null);
      const loadSeqRef = React.useRef(0);
      const blockQueue = React.useRef(Promise.resolve());
      const rulesChanged = React.useRef(false);
      const pollTimerRef = React.useRef(null);
      const clearPollTimer = () => {
        if (pollTimerRef.current) {
          clearTimeout(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      };
      const [expanded, setExpanded] = React.useState({});
      const [filter, setFilter] = React.useState("all");
      const [showHistory, setShowHistory] = React.useState(false);
      const [showSettings, setShowSettings] = React.useState(false);
      const [showAdvanced, setShowAdvanced] = React.useState(false);
      const [domainInput, setDomainInput] = React.useState("");
      const [pasteText, setPasteText] = React.useState("");

      const flash = (message) => {
        setNotice(message);
        setTimeout(() => setNotice(""), 2400);
      };

      const load = async () => {
        if (!remote) {
          setPhase("error");
          setError("侧栏 remote 未连接；请重新打开插件。");
          return;
        }
        const seq = ++loadSeqRef.current;
        try {
          const data = unwrap(await remote.bootstrap(sessionId));
          if (seq !== loadSeqRef.current) return;
          const next = data.settings || {};
          setSettings({ maxResults: 30, maxProbe: 40, officialFirst: true, showMetadata: false, showMedia: false, showUnknown: false, showUnverified: true, uiBackground: DEFAULT_BACKGROUND, ...next });
          setOfficialFirst(next.officialFirst !== false);
          setShowMetadata(next.showMetadata === true);
          setShowMedia(next.showMedia === true);
          setShowUnknown(next.showUnknown === true);
          setShowUnverified(next.showUnverified !== false);
          setBlocklist(data.blocklist || { blockedPlatforms: [], blockedDomains: [], blockedGroups: [] });
          setHistory(data.history || []);
          let platformList = Array.isArray(data.platforms) ? data.platforms : [];
          if (!platformList.some((item) => item && item.kind === "official")) {
            try {
              const platformValue = unwrap(await remote.platforms(sessionId, { action: "list" }));
              platformList = platformValue.platforms || [];
            } catch { /* fallback below */ }
          }
          if (seq !== loadSeqRef.current) return;
          if (!Array.isArray(platformList) || !platformList.some((item) => item && item.kind === "official")) {
            platformList = FALLBACK_PLATFORMS;
          }
          setPlatforms(platformList);
          setPhase("ready");
        } catch (reason) {
          if (seq !== loadSeqRef.current) return;
          setError(String(reason?.message ?? reason));
          setPhase("error");
        }
      };

      React.useEffect(() => {
        clearPollTimer();
        jobSeqRef.current += 1;
        setPhase("loading");
        setResult(null);
        setJob(null);
        setBusy(false);
        setError("");
        setNotice("");
        load();
      }, [sessionId]);

      React.useEffect(() => () => {
        clearPollTimer();
        jobSeqRef.current += 1;
        const jobId = activeJob.current;
        if (jobId) remote.cancelSearch(sessionId, { jobId }).catch(() => {});
      }, [remote, sessionId]);

      const refreshHistory = async () => {
        try {
          const value = unwrap(await remote.history(sessionId, { action: "list" }));
          setHistory(value.history || []);
        } catch { /* history is non-critical */ }
      };

      const saveSettings = async (patch) => {
        const value = unwrap(await remote.saveSettings(sessionId, { patch }));
        setSettings(value.settings || { ...settings, ...patch });
        return value.settings;
      };

      const changeBackground = async (value) => {
        const next = /^#[0-9a-f]{6}$/i.test(String(value ?? "")) ? String(value).toLowerCase() : DEFAULT_BACKGROUND;
        setSettings((current) => ({ ...current, uiBackground: next }));
        try {
          const saved = unwrap(await remote.saveSettings(sessionId, { patch: { uiBackground: next } }));
          if (saved?.settings) setSettings((current) => ({ ...current, ...saved.settings }));
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        }
      };

      const pollJob = async (jobId, seq) => {
        try {
          const value = unwrap(await remote.searchStatus(sessionId, { jobId }));
          if (seq !== jobSeqRef.current) return;
          const next = value.job;
          if (next.status !== "running") activeJob.current = null;
          setJob(next);
          if (next.status === "running" && !rulesChanged.current && next.partial?.groups?.length) {
            const request = next.request || {};
            setResult({
              work: {
                title: request.title || title,
                author: request.author || author,
                workKey: "",
                protagonists: request.protagonist ? [request.protagonist] : [],
              },
              groups: next.partial.groups,
              filtered: next.partial.filtered || {},
              filteredItems: [],
              stats: {
                candidates: next.progress?.probed ?? 0,
                groups: next.partial.groups.length,
                duplicates: 0,
                partial: true,
              },
              partial: true,
            });
          }
          if (next.status === "succeeded") {
            clearPollTimer();
            const record = await currentView(next.result);
            if (seq !== jobSeqRef.current) return;
            setResult(record);
            setFilter("all");
            setExpanded({});
            setBusy(false);
            setJob(null);
            await refreshHistory();
            if (record?.needsWork) flash("先确认是哪一本作品");
            else if (next.kind === "import") flash(`已检查 ${record.stats?.probed ?? 0} 条链接`);
            else if ((record?.groups || []).length === 0) flash("没有可展示入口，已保留诊断");
            return;
          }
          if (next.status === "failed") {
            clearPollTimer();
            setError(next.error?.message || "搜索失败。");
            setBusy(false);
            return;
          }
          if (next.status === "canceled") {
            clearPollTimer();
            setResult(current => current?.partial ? null : current);
            setJob(null);
            setBusy(false);
            flash("已取消");
            return;
          }
          clearPollTimer();
          pollTimerRef.current = setTimeout(() => pollJob(jobId, seq), 500);
        } catch (reason) {
          if (seq !== jobSeqRef.current) return;
          clearPollTimer();
          setError(String(reason?.message ?? reason));
          setBusy(false);
        }
      };

      const cancelRunning = async () => {
        if (!job?.jobId || job.status !== "running") return;
        const seq = ++jobSeqRef.current;
        clearPollTimer();
        try {
          const value = unwrap(await remote.cancelSearch(sessionId, { jobId: job.jobId }));
          if (seq !== jobSeqRef.current) return;
          if (value.job?.status !== "canceled") {
            // It may already be saving or finished. Never report a false cancellation.
            pollJob(job.jobId, seq);
            return;
          }
          activeJob.current = null;
          setJob(null);
          setResult(current => current?.partial ? null : current);
          setBusy(false);
          flash("已取消");
        } catch (reason) {
          if (seq !== jobSeqRef.current) return;
          setError(String(reason?.message ?? reason));
          pollJob(job.jobId, seq);
        }
      };

      const currentView = async record => {
        if (!rulesChanged.current || !record?.searchId) return record;
        await blockQueue.current;
        return unwrap(await remote.history(sessionId, { action: "get", searchId: record.searchId })).search;
      };

      const startJob = async (kind, input) => {
        if (busy) return;
        const seq = ++jobSeqRef.current;
        rulesChanged.current = false;
        clearPollTimer();
        setJob(null);
        setBusy(true);
        setError("");
        setResult(null);
        setFilter("all");
        setExpanded({});
        try {
          const previous = activeJob.current;
          if (previous) {
            await remote.cancelSearch(sessionId, { jobId: previous }).catch(() => {});
            activeJob.current = null;
          }
          const flags = {
            maxResults: Number(settings.maxResults) || 30,
            maxProbe: Number(settings.maxProbe) || 40,
            officialFirst, showMetadata, showMedia, showUnknown, showUnverified,
          };
          if (kind === "search") {
            try { await saveSettings(flags); } catch { /* use the supplied flags */ }
          }
          if (seq !== jobSeqRef.current) return;
          const options = { ...input, ...flags };
          const started = unwrap(kind === "import"
            ? await remote.startImport(sessionId, options)
            : await remote.startSearch(sessionId, options));
          if (seq !== jobSeqRef.current) {
            await remote.cancelSearch(sessionId, { jobId: started.jobId }).catch(() => {});
            return;
          }
          activeJob.current = started.jobId;
          setJob(started.job);
          pollJob(started.jobId, seq);
        } catch (reason) {
          if (seq !== jobSeqRef.current) return;
          setError(String(reason?.message ?? reason));
          setBusy(false);
        }
      };

      const runSearch = (overrideTitle) => {
        const nextTitle = String(overrideTitle ?? title).trim();
        if (!nextTitle && !author.trim() && !protagonist.trim()) {
          setError("请给出书名、作者或主角名。");
          return;
        }
        return startJob("search", { title: nextTitle, author, protagonist });
      };

      const chooseWork = (candidate) => {
        setTitle(candidate.title);
        runSearch(candidate.title);
      };

      const runImport = () => {
        const urls = pasteText.split(/[\s,，]+/).filter(Boolean);
        if (!urls.length) {
          setError("先粘贴至少一个 URL。");
          return;
        }
        return startJob("import", { urls, title: title.trim() || "粘贴链接" });
      };

      const refreshView = async () => {
        rulesChanged.current = true;
        setResult(current => current?.partial ? null : current);
        if (result?.searchId) {
          const { search } = unwrap(await remote.history(sessionId, { action: "get", searchId: result.searchId }));
          setResult(current => current?.searchId === search.searchId ? search : current);
        } else if (result?.needsWork) {
          setResult(current => current === result ? null : current);
        }
        await refreshHistory();
      };

      // Serialize quick checkbox clicks, including the post-write history reads.
      const changeBlock = (action, target) => {
        rulesChanged.current = true;
        blockQueue.current = blockQueue.current.then(async () => {
          const value = unwrap(await remote.blocklist(sessionId, { action, target }));
          setBlocklist(value.blocklist);
          await refreshView();
          flash(action === "add" ? "已屏蔽" : "已恢复；重新搜索可补齐先前跳过的入口");
        }).catch(reason => setError(String(reason?.message ?? reason)));
        return blockQueue.current;
      };
      const addBlock = target => changeBlock("add", target);
      const removeBlock = target => changeBlock("remove", target);

      const togglePlatform = async (platformId, checked) => {
        if (checked) await addBlock({ type: "platform", value: platformId });
        else await removeBlock({ type: "platform", value: platformId });
      };

      const addDomain = async () => {
        const value = domainInput.trim().replace(/^https?:\/\//i, "").split("/")[0];
        if (!value) return;
        await addBlock({ type: "domain", value });
        setDomainInput("");
      };

      const addCustomPlatform = async (name, domain) => {
        const platformName = String(name ?? "").trim();
        const platformDomain = String(domain ?? "").trim().replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, "");
        if (!platformName || !platformDomain) {
          setError("自定义平台需要名称和域名。");
          return false;
        }
        try {
          const value = unwrap(await remote.platforms(sessionId, {
            action: "add",
            name: platformName,
            domains: [platformDomain],
          }));
          setPlatforms(value.platforms || platforms);
          await refreshView();
          flash("已添加自定义平台标签");
          return true;
        } catch (reason) {
          setError(String(reason?.message ?? reason));
          return false;
        }
      };

      const removeCustomPlatform = async (platformId) => {
        try {
          const value = unwrap(await remote.platforms(sessionId, { action: "remove", platformId }));
          setPlatforms(value.platforms || platforms);
          if ((blocklist.blockedPlatforms || []).includes(platformId)) {
            const blocked = unwrap(await remote.blocklist(sessionId, {
              action: "remove",
              target: { type: "platform", value: platformId },
            }));
            setBlocklist(blocked.blocklist || blocklist);
          }
          await refreshView();
          flash("已删除自定义平台");
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        }
      };

      const addPlatformAlias = async (platformId, domain) => {
        const aliasDomain = String(domain ?? "").trim().replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, "");
        if (!platformId || !aliasDomain) {
          setError("补域名需要选择平台和域名。");
          return false;
        }
        try {
          const value = unwrap(await remote.platforms(sessionId, {
            action: "alias",
            platformId,
            domains: [aliasDomain],
          }));
          setPlatforms(value.platforms || platforms);
          await refreshView();
          flash("已补充平台域名");
          return true;
        } catch (reason) {
          setError(String(reason?.message ?? reason));
          return false;
        }
      };

      const recheckGroup = async (groupId) => {
        if (!result?.searchId || busy) return;
        setBusy(true);
        setError("");
        try {
          const value = unwrap(await remote.recheck(sessionId, { searchId: result.searchId, groupId }));
          const search = value.search ?? unwrap(await remote.history(sessionId, {
            action: "get", searchId: result.searchId,
          })).search;
          const updated = await currentView(search);
          setResult(current => current?.searchId === updated.searchId ? updated : current);
          setFilter("all");
          setExpanded({});
          await refreshHistory();
          flash("重查完成");
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        } finally {
          setBusy(false);
        }
      };

      const exportResult = async () => {
        if (!result?.searchId) return;
        try {
          const value = unwrap(await remote.exportLinks(sessionId, { searchId: result.searchId, format: "md" }));
          flash(`已导出：${value.path}`);
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        }
      };

      const loadHistoryItem = async (searchId) => {
        if (busy) return;
        clearPollTimer();
        jobSeqRef.current += 1;
        setJob(null);
        try {
          const value = unwrap(await remote.history(sessionId, { action: "get", searchId }));
          setResult(value.search);
          setTitle(value.search?.work?.title || "");
          setAuthor(value.search?.work?.author || "");
          setProtagonist(value.search?.work?.protagonists?.[0] || "");
          setFilter("all");
          setShowHistory(false);
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        }
      };

      if (phase === "loading") return h("div", { style: S.root }, "加载找书面板…");
      if (phase === "error") {
        return h("div", { style: S.root },
          h("div", { style: S.card }, error || "加载失败"),
          h("button", { style: S.primary, onClick: load }, "重试"),
        );
      }

      const blockedChips = [
        ...(blocklist.blockedDomains || []).map((value) => ({ type: "domain", value, label: value })),
        ...(blocklist.blockedGroups || []).map((value) => ({ type: "group", value, label: `入口 ${String(value).slice(0, 6)}` })),
      ];

      const groups = result?.groups || [];
      const filteredItems = result?.filteredItems || [];
      const stats = result?.stats || null;
      const tabs = [
        { id: "all", label: "全部", count: groups.length },
        { id: "official", label: "官方", count: groups.filter((group) => group.kind === "official").length },
        { id: "third-party", label: "第三方", count: groups.filter((group) => group.kind === "third-party").length },
        { id: "unverified", label: "未验证", count: groups.filter((group) => group.representative?.status === "error").length },
      ];
      if (groups.some((group) => group.kind === "metadata")) tabs.push({ id: "metadata", label: "资料", count: groups.filter((group) => group.kind === "metadata").length });
      if (groups.some((group) => group.kind === "media")) tabs.push({ id: "media", label: "媒体", count: groups.filter((group) => group.kind === "media").length });
      if (groups.some((group) => group.kind === "external-storage")) tabs.push({ id: "external", label: "网盘", count: groups.filter((group) => group.kind === "external-storage").length });
      tabs.push({ id: "filtered", label: "已过滤", count: filteredItems.length });

      const visibleGroups = groups.filter((group) => {
        if (filter === "all" || filter === "filtered") return true;
        if (filter === "official") return group.kind === "official";
        if (filter === "third-party") return group.kind === "third-party";
        if (filter === "unverified") return group.representative?.status === "error";
        if (filter === "metadata") return group.kind === "metadata";
        if (filter === "media") return group.kind === "media";
        if (filter === "external") return group.kind === "external-storage";
        return true;
      });

      const background = settings.uiBackground || DEFAULT_BACKGROUND;
      const darkBackground = isDarkBackground(background);
      const headStyle = darkBackground ? { color: "#f7f4ec" } : {};
      const titleStyle = darkBackground ? { ...S.title, color: "#f7f4ec" } : S.title;
      const subtitleStyle = darkBackground ? { ...S.subtitle, color: "rgba(247,244,236,.72)" } : S.subtitle;

      return h("div", { style: { ...S.root, background } },
        h("div", { style: { ...S.head, ...headStyle } },
          h("div", null,
            h("div", { style: titleStyle }, "找书"),
            h("div", { style: subtitleStyle }, "按最终平台去重；动漫/漫画/视频/百科默认过滤"),
          ),
          h("div", { style: S.row },
            result?.searchId ? h("button", { style: S.ghost, onClick: exportResult }, "导出") : null,
            h("button", { style: S.ghost, onClick: () => setShowSettings(true) }, "底色"),
            h("button", { style: S.ghost, disabled: busy, onClick: () => setShowHistory((value) => !value) }, showHistory ? "收起历史" : "历史"),
          ),
        ),
        notice ? h("div", { style: S.notice }, notice) : null,
        error ? h("div", { style: S.error }, error) : null,

        h("div", { style: S.card },
          h("input", {
            style: S.input,
            placeholder: "书名（按作者或主角找书请点「高级」）",
            value: title,
            onChange: (event) => setTitle(event.target.value),
            onKeyDown: (event) => { if (event.key === "Enter") runSearch(); },
          }),
          h("div", { style: { ...S.row, marginTop: 6 } },
            h("button", { style: S.primary, disabled: busy, onClick: () => runSearch() }, busy ? "检索中…" : "找书"),
            h("button", { style: S.ghost, onClick: () => setShowAdvanced((value) => !value) }, showAdvanced ? "收起高级" : "高级"),
            h("button", { style: S.ghost, onClick: () => setShowSettings((value) => !value) }, showSettings ? "收起管理" : "筛选/管理"),
            busy && job?.status === "running" && job.phase !== "saving"
              ? h("button", { style: S.danger, onClick: cancelRunning }, "取消") : null,
          ),
          showAdvanced
            ? h("div", { style: { ...S.row, marginTop: 5 } },
                h("input", { style: { ...S.input, flex: 1 }, placeholder: "作者（可选）", value: author, onChange: (event) => setAuthor(event.target.value) }),
                h("input", { style: { ...S.input, flex: 1 }, placeholder: "主角名（可选）", value: protagonist, onChange: (event) => setProtagonist(event.target.value) }),
              )
            : null,
          busy
            ? h("div", { style: { ...S.row, marginTop: 4 } },
                h("span", { style: S.muted }, jobLabel(job) || "准备中…"),
              )
            : null,
          busy
            ? h("div", { style: S.progressTrack },
                h("div", { style: { ...S.progressBar, width: `${Math.max(3, Math.min(99, jobPercent(job)))}%` } }),
              )
            : null,
        ),

        h(PlatformChips, {
          platforms,
          blocklist,
          onToggle: togglePlatform,
        }),

        blockedChips.length > 0
          ? h("div", { style: { ...S.row, marginBottom: 8 } },
              h("span", { style: S.muted }, "已屏蔽："),
              blockedChips.map((item) => h("span", { key: `${item.type}:${item.value}`, style: S.chip },
                item.label,
                h("button", { style: S.chipX, title: "撤销", onClick: () => removeBlock({ type: item.type, value: item.value }) }, "×"),
              )),
            )
          : null,

        showSettings
          ? h(SettingsPanel, {
              settings, setSettings, officialFirst, setOfficialFirst,
              showMetadata, setShowMetadata, showMedia, setShowMedia, showUnknown, setShowUnknown, showUnverified, setShowUnverified,
              platforms,
              onAddCustom: addCustomPlatform,
              onRemoveCustom: removeCustomPlatform,
              onAlias: addPlatformAlias,
              uiBackground: settings.uiBackground,
              onBackground: changeBackground,
              domainInput, setDomainInput, onAddDomain: addDomain,
              pasteText, setPasteText, onImport: runImport, busy,
            })
          : null,

        showHistory && history.length > 0
          ? h("div", { style: S.card },
              h("div", { style: { ...S.muted, marginBottom: 5 } }, "最近搜索"),
              history.slice(0, 8).map((item) => h("button", {
                key: item.searchId,
                style: { ...S.ghost, display: "block", width: "100%", textAlign: "left", marginBottom: 3 },
                onClick: () => loadHistoryItem(item.searchId),
              }, `${item.title || "(未命名)"} · ${item.groupCount} 个入口 · ${String(item.createdAt).slice(0, 16).replace("T", " ")}`)),
            )
          : null,

        result?.needsWork
          ? h("div", { style: S.card },
              h("div", { style: { fontWeight: 650, marginBottom: 4 } }, "先确认是哪一本"),
              h("div", { style: { ...S.muted, marginBottom: 6 } }, `按「${[result.query?.author, result.query?.protagonist].filter(Boolean).join("、")}」找到这些候选，点一本再整理链接。`),
              (result.workCandidates || []).map((candidate) => h("div", { key: candidate.title, style: { padding: "5px 0", borderTop: "1px dashed var(--dsw-alias-border-l1, #eee)" } },
                h("div", { style: { fontWeight: 600 } }, candidate.title),
                candidate.snippet ? h("div", { style: S.muted }, candidate.snippet) : null,
                h("button", { style: { ...S.primary, marginTop: 4 }, onClick: () => chooseWork(candidate) }, "用这本"),
              )),
            )
          : null,

        result && !result.needsWork
          ? h("div", null,
              h("div", { style: { ...S.muted, marginBottom: 6 } }, statText(stats)),
              result.partial
                ? h("div", { style: { ...S.muted, marginBottom: 6, color: "#a97820" } }, "解析中，结果会随探测逐步补齐；完成后会重新排序。")
                : null,
              h("div", { style: { ...S.row, marginBottom: 7 } },
                tabs.map((tab) => h("button", {
                  key: tab.id,
                  style: tab.id === filter ? S.tabOn : S.tab,
                  onClick: () => setFilter(tab.id),
                }, `${tab.label}${tab.count ? ` ${tab.count}` : ""}`)),
              ),
              groups.length === 0 && filter !== "filtered"
                ? h("div", { style: S.card },
                    h("div", { style: { fontWeight: 650, marginBottom: 4 } }, "这次没有可展示的书源入口。"),
                    h("div", { style: S.muted }, statText(stats)),
                    h("div", { style: { ...S.muted, marginTop: 4 } },
                      stats?.irrelevant
                        ? "搜到的结果大多与这本书不相关；换作者、加主角名，或直接粘贴可用链接。"
                        : (stats?.dead || stats?.error)
                          ? "失败/死链较多，可能是站点反爬或链接失效；可重试或查看已过滤。"
                          : "可以换书名/作者，或查看已过滤里的资料/媒体/未知页。",
                    ),
                    h("div", { style: { ...S.row, marginTop: 8 } },
                      h("button", { style: S.primary, onClick: () => setFilter("filtered") }, "查看已过滤"),
                      h("button", { style: S.ghost, onClick: () => runSearch() }, "重试"),
                      h("button", { style: S.ghost, onClick: () => setShowSettings(true) }, "检查设置/黑名单"),
                    ),
                  )
                : filter === "filtered"
                  ? h(FilteredList, {
                      items: filteredItems,
                      onOpen: openExternal,
                      onBlockDomain: (value) => addBlock({ type: "domain", value }),
                    })
                  : visibleGroups.length === 0
                    ? h("div", { style: S.empty }, "这个筛选下没有入口；点「全部」或「已过滤」看看。")
                    : h("div", null,
                        visibleGroups.map((group) => h(GroupCard, {
                          key: group.groupId,
                          group,
                          work: result.work,
                          expanded: Boolean(expanded[group.groupId]),
                          onToggle: (id) => setExpanded((current) => ({ ...current, [id]: !current[id] })),
                          onOpen: openExternal,
                          onRecheck: recheckGroup,
                          onBlockPlatform: (value) => addBlock({ type: "platform", value }),
                          onBlockDomain: (value) => addBlock({ type: "domain", value }),
                          onBlockGroup: (value) => addBlock({ type: "group", value }),
                        })),
                        filteredItems.length > 0
                          ? h("div", { style: S.filteredBar },
                              h("span", { style: S.muted },
                                `已过滤 ${filteredItems.length} 条` +
                                (stats?.dead ? ` · 死链 ${stats.dead}` : "") +
                                (stats?.metadata ? ` · 资料 ${stats.metadata}` : "") +
                                (stats?.media ? ` · 媒体 ${stats.media}` : "") +
                                (stats?.unknown ? ` · 未知 ${stats.unknown}` : ""),
                              ),
                              h("button", { style: S.linkBtn, onClick: () => setFilter("filtered") }, "查看"),
                            )
                          : null,
                      ),
            )
          : null,

        !result && !busy
          ? h("div", { style: S.empty },
              h("div", null, "输入书名、作者或主角名，开始整理链接。"),
              h("div", { style: { marginTop: 4 } }, "只整理公开搜索结果，不抓正文；动漫/漫画/视频/百科默认过滤。"),
            )
          : null,
      );
    }

    function OpenButton({ open }) {
      return h("button", {
        style: {
          border: "1px solid var(--dsw-alias-border-l1, #e8e7e0)",
          background: "var(--dsw-alias-bg-l1, #fff)",
          color: "var(--dsw-alias-label-primary, #292f2b)",
          borderRadius: 8, padding: "3px 9px", cursor: "pointer", fontSize: 12,
        },
        onClick: open,
      }, "找书");
    }

    return {
      inject: ["slots", "remote"],
      async apply(ctx) {
        let remote = null;
        try {
          const dispose = await ctx.remote.$mount(REMOTE);
          remote = ctx.get("remote.freePanel") ?? null;
          if (typeof dispose === "function") ctx.effect(() => () => { try { dispose(); } catch { /* gone */ } });
          if (!remote) console.error("[novel-free] remote.freePanel 未注册");
        } catch (error) {
          console.error("[novel-free] remote mount 失败", error);
        }

        const seat = ctx.inject(["sidebarRightTabs", "sidebarRight"], (scoped) => {
          const tabs = scoped.get("sidebarRightTabs");
          const right = scoped.get("sidebarRight");
          if (!tabs || !right) return;
          scoped.effect(() => tabs.register({
            id: TAB_ID, kind: TAB_KIND, priority: "extension", keepMounted: true, title: () => "找书",
            guide: [{ id: TAB_ID, order: 26, title: () => "找书", description: () => "按最终平台去重的小说搜索链接整理" }],
          }), "novel-free: tab type");
          scoped.effect(() => scoped.slots.inject("sidebar.right.pane.tab", () => scoped.slots.register(
            { name: "sidebar.right.pane.tab", key: TAB_ID, inject: (sessionId) => ({ sessionId, remote }) }, Panel,
          )), "novel-free: tab body");
          scoped.effect(() => scoped.slots.inject("conversation.session.header.utilities", () => scoped.slots.register(
            { name: "conversation.session.header.utilities", id: "dsh-novel-free-open", order: 39,
              inject: () => ({ open: () => { try { right.openTab(TAB_KIND); } catch (error) { console.error("[novel-free] openTab", error); } } }) }, OpenButton,
          )), "novel-free: header button");
        });
        ctx.effect(() => () => { try { seat?.(); } catch { /* gone */ } });
      },
    };
  },
});
