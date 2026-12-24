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
      official: { label: "官方" },
      aggregator: { label: "中转" },
      "third-party": { label: "第三方" },
      metadata: { label: "资料" },
      media: { label: "媒体" },
      "external-storage": { label: "网盘" },
    };

    const STATUS = {
      openable: { label: "可打开", hint: "页面可正常访问" },
      "login-wall": { label: "登录墙", hint: "页面要求登录；不是死链" },
      restricted: { label: "访问受限", hint: "401/403 访问受限；不代表链接失效" },
      paywall: { label: "付费", hint: "页面提示付费；本工具不绕过付费" },
      "rate-limited": { label: "限流", hint: "站点限流；可稍后重查" },
      external: { label: "外部", hint: "外部网盘/资源入口" },
      unknown: { label: "未知", hint: "页面信息不足，未分类" },
      dead: { label: "死链", hint: "404/410 或页面明确不存在" },
      error: { label: "未验证", hint: "探测失败/超时/反爬；浏览器可能能打开，不代表死链" },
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

    // Keep styling within the plugin. The user's background is independent of the host theme.
    const palette = dark => dark ? {
      "--nf-ink": "#f3f6f5", "--nf-dim": "#b7c5c2", "--nf-line": "#43514e",
      "--nf-paper": "#202b2a", "--nf-soft": "#293634", "--nf-accent": "#86ddbf",
      "--nf-tint": "#203f36", "--nf-warn": "#ffc486", "--nf-red": "#ffaba5",
    } : {
      "--nf-ink": "#20312e", "--nf-dim": "#566963", "--nf-line": "#d8dfdc",
      "--nf-paper": "#ffffff", "--nf-soft": "#f3f6f4", "--nf-accent": "#12634f",
      "--nf-tint": "#e3f3ec", "--nf-warn": "#8c5011", "--nf-red": "#ab3930",
    };
    const sheet = `
      .nf-panel *, .nf-panel { box-sizing: border-box; }
      .nf-panel button, .nf-panel input, .nf-panel textarea, .nf-panel select {
        font: inherit; min-width: 0; max-width: 100%; line-height: 1.45; accent-color: #146d58;
      }
      .nf-panel button { transition: box-shadow .14s, filter .14s; }
      .nf-panel button:not(:disabled):hover {
        box-shadow: inset 0 0 0 1px var(--nf-accent); filter: brightness(.96);
      }
      .nf-panel button:not(:disabled):active { filter: brightness(.88); }
      .nf-panel button:disabled { cursor: default !important; opacity: .55; }
      .nf-panel :is(input,textarea,select,button):focus-visible {
        outline: 2px solid var(--nf-accent); outline-offset: 1px;
      }
      .nf-panel :is(input,textarea)::placeholder { color: var(--nf-dim); opacity: .88; }
      .nf-panel input[type=checkbox] { width:15px; height:15px; margin:0; flex:none; }
      .nf-panel label:has(input[type=checkbox]) { cursor:pointer; min-height:30px; }
      .nf-panel label:has(input[type=checkbox]):hover { color:var(--nf-accent); }
      .nf-panel svg { flex:none; }
    `;
    const line = "1px solid var(--nf-line)";
    const row = { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" };
    const card = { border: line, background: "var(--nf-paper)", borderRadius: 12, padding: 12, marginBottom: 10 };
    const input = {
      width: "100%", padding: "8px 10px", border: line, borderRadius: 8,
      background: "var(--nf-paper)", color: "var(--nf-ink)", fontSize: 13,
    };
    const ghost = {
      ...row, display: "inline-flex", flexWrap: "nowrap", justifyContent: "center", minHeight: 31,
      background: "var(--nf-paper)", border: line, color: "var(--nf-ink)", padding: "5px 9px",
      borderRadius: 7, fontSize: 12, cursor: "pointer", fontWeight: 500,
    };
    const active = { ...ghost, color: "var(--nf-accent)", background: "var(--nf-tint)", border: "1px solid var(--nf-accent)" };
    const muted = { fontSize: 12, color: "var(--nf-dim)" };
    const S = {
      root: {
        height: "100%", minHeight: 0, minWidth: 0, overflow: "auto", padding: "12px 12px 24px",
        font: '13px/1.55 system-ui, "Microsoft YaHei", sans-serif', color: "var(--nf-ink)",
        overflowWrap: "anywhere", overscrollBehavior: "contain", scrollPadding: "42px 0 12px",
      },
      head: { ...row, justifyContent: "space-between", marginBottom: 12 },
      title: { ...row, fontSize: 16, fontWeight: 700 },
      card, row, input, ghost, muted, active,
      smallInput: { ...input, width: 72, padding: "5px 6px" },
      select: { ...input, width: "auto", padding: "5px 6px", fontSize: 12 },
      colorGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(27px, 1fr))", gap: 6, marginBottom: 9 },
      swatch: { height: 27, borderRadius: 7, cursor: "pointer", border: "1px solid #0002" },
      swatchOn: { boxShadow: "0 0 0 2px var(--nf-accent)" },
      colorInput: { width: 38, height: 30, padding: 1, border: line, borderRadius: 5, cursor: "pointer" },
      textarea: { ...input, minHeight: 105, resize: "vertical", fontSize: 12 },
      primary: { ...ghost, background: "#106753", border: "1px solid #106753", color: "#fff", fontWeight: 600 },
      danger: { ...ghost, color: "var(--nf-red)" },
      tab: { ...ghost, borderRadius: 16, padding: "4px 9px" },
      tabOn: { ...active, borderRadius: 16, padding: "4px 9px" },
      badge: { display: "inline-flex", borderRadius: 5, padding: "1px 6px", fontSize: 11.5, fontWeight: 600 },
      group: { ...card, padding: "11px 12px 9px" },
      groupHead: { ...row, marginBottom: 5 },
      groupTitle: { fontSize: 14, fontWeight: 650, lineHeight: 1.45 },
      groupMeta: { ...row, ...muted, justifyContent: "space-between", marginTop: 2 },
      linkBtn: { ...ghost, background: "transparent", border: "1px solid transparent", color: "var(--nf-accent)", padding: "4px 6px" },
      url: { ...muted, wordBreak: "break-all", userSelect: "text" },
      provenance: { ...muted, wordBreak: "break-all", userSelect: "text", marginBottom: 4 },
      notice: {
        position: "absolute", right: 0, maxWidth: "100%", top: 3, padding: "7px 10px", boxShadow: "0 1px 8px #001a1220",
        background: "var(--nf-tint)", color: "var(--nf-accent)", borderRadius: 7, fontSize: 12, pointerEvents: "none",
      },
      error: { ...card, color: "var(--nf-red)", border: "1px solid currentColor", padding: "8px 10px" },
      chip: { ...row, display: "inline-flex", maxWidth: "100%", padding: "2px 7px", borderRadius: 8, background: "var(--nf-soft)", fontSize: 12 },
      chipX: { ...ghost, background: "transparent", color: "var(--nf-red)", border: 0, padding: "2px 5px", minHeight: 27 },
      hr: { borderTop: line, margin: "12px 0" },
      sectionLabel: { fontSize: 13, fontWeight: 650, marginBottom: 6 },
      platformGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(111px,1fr))", gap: 6 },
      platformTag: { ...row, flexWrap: "nowrap", border: line, borderRadius: 7, padding: "5px 7px", fontSize: 12 },
      platformTagBlocked: { border: "1px solid var(--nf-red)", color: "var(--nf-red)" },
      check: { ...row, gap: 5, fontSize: 12 },
      empty: { ...card, ...muted, padding: "16px", textAlign: "center" },
      progressTrack: { height: 5, borderRadius: 8, background: "var(--nf-line)", overflow: "hidden", marginTop: 6 },
      progressBar: { height: "100%", background: "var(--nf-accent)", transition: "width .25s ease" },
    };

    const paths = {
      book: "M12 6Q7 3 2 5v14q5-2 10 1 2-1 4-1M12 6q5-3 10-1v4M12 6v14 M21 14a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M20 17l3 3",
      search: "M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5",
      history: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2",
      settings: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
      link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
      open: "M14 4h6v6m0-6L10 14M10 5H5q-1 0-1 1v13q0 1 1 1h13q1 0 1-1v-5",
      copy: "M8 9h12v12H8zM4 15V4h11",
      down: "m6 9 6 6 6-6",
      up: "m6 15 6-6 6 6",
      close: "M6 6l12 12M6 18 18 6",
    };
    function icon(name, size = 15) {
      return h("svg", { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor",
        strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
        h("path", { d: paths[name] }));
    }

    function Books() {
      return h("svg", { width: 92, height: 74, viewBox: "0 0 92 74", fill: "none", "aria-hidden": true,
        style: { float: "right", marginLeft: 8 } },
        h("circle", { cx: 46, cy: 36, r: 32, fill: "var(--nf-tint)" }),
        h("path", { d: "M10 62H84", stroke: "var(--nf-accent)", strokeWidth: 2, strokeLinecap: "round" }),
        h("rect", { x: 18, y: 20, width: 13, height: 41, rx: 2, fill: "#347967" }),
        h("rect", { x: 33, y: 12, width: 14, height: 49, rx: 2, fill: "#164c42" }),
        h("path", { d: "M21 26h7m-7 4h7m-7 24h7m9-34h6m-6 32h6m-6 3h6", stroke: "#bce7d8", strokeWidth: 1.5 }),
        h("g", { transform: "rotate(-17 65 60)" },
          h("rect", { x: 59, y: 19, width: 13, height: 42, rx: 2, fill: "#d89a50" }),
          h("path", { d: "M62 24h7m-7 5h7m-7 25h7", stroke: "#fff4d7", strokeWidth: 1.5 })),
        h("circle", { cx: 60, cy: 39, r: 12, fill: "#effaf8", fillOpacity: .85, stroke: "#285e54", strokeWidth: 3 }),
        h("path", { d: "M69 48l11 11", stroke: "#285e54", strokeWidth: 5, strokeLinecap: "round" }),
        h("path", { d: "M54 38q0-4 5-5", stroke: "#8cb7ae", strokeWidth: 2, strokeLinecap: "round" }),
      );
    }

    function submitOnEnter(action) {
      return event => {
        if (event.key !== "Enter" || event.nativeEvent?.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) action();
      };
    }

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
      const official = kind === "official";
      return h("span", { style: { ...S.badge, color: official ? "var(--nf-accent)" : "var(--nf-dim)",
        background: official ? "var(--nf-tint)" : "var(--nf-soft)" } }, (KIND[kind] || KIND["third-party"]).label);
    }

    function StatusText({ status }) {
      const meta = STATUS[status] || STATUS.error;
      const color = status === "openable" ? "var(--nf-accent)" : status === "dead" ? "var(--nf-red)" : "var(--nf-warn)";
      return h("span", { style: { fontSize: 12, color, fontWeight: 600, marginLeft: "auto" }, title: meta.hint }, meta.label);
    }

    function GroupCard({ group, work, expanded, onToggle, onOpen, onRecheck, onBlockPlatform, onBlockDomain, onBlockGroup, busy, onCopy }) {
      const [details, setDetails] = React.useState(false);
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
      const shown = !isNetdisk || revealed;
      return h("article", { style: S.group },
        h("div", { style: S.groupHead },
          h(Badge, { kind: group.kind }),
          group.platformName && h("strong", { style: { fontSize: 12 } }, group.platformName),
          h(StatusText, { status: rep.status }),
        ),
        h("div", { style: S.groupTitle }, group.title || work?.title || "未命名入口"),
        h("div", { style: S.groupMeta },
          h("span", null, meta),
          shown && duplicates.length > 0 && h("button", {
            style: S.linkBtn, "aria-expanded": expanded, onClick: () => onToggle(group.groupId),
          }, `${expanded ? "收起" : "查看"} ${duplicates.length} 个镜像`),
        ),
        shown && expanded && duplicates.map((item, index) => h("div", {
          key: `${item.finalUrl}-${index}`, style: { padding: "5px 0", borderTop: line },
        },
          h("div", { style: S.url }, item.finalUrl),
          h("div", { style: S.row }, h(StatusText, { status: item.status }),
            h("button", { style: S.linkBtn, onClick: () => onOpen(item.finalUrl) }, "打开镜像")),
        )),
        isNetdisk && revealed && h("div", { style: S.url }, "外部网盘，请注意文件安全与版权。", h("div", null, url)),
        h("div", { style: { ...row, marginTop: 8 } },
          isNetdisk && h("button", { style: S.ghost, "aria-expanded": revealed, onClick: () => setRevealed(v => !v) },
            revealed ? "收起链接" : "显示链接"),
          shown && h("button", { style: S.primary, onClick: () => onOpen(url) }, icon("open"), "打开"),
          !isNetdisk && h("button", { style: S.ghost, title: "复制书名、来源、网址和访问状态，可粘贴给 AI 核对",
            onClick: () => onCopy(group) }, icon("copy"), "复制线索"),
          shown && h("button", { style: { ...S.linkBtn, marginLeft: "auto" }, "aria-expanded": details,
            onClick: () => setDetails(value => !value) }, "更多", icon(details ? "up" : "down", 13)),
        ),
        shown && details && h("div", { style: { marginTop: 8, borderTop: line, paddingTop: 8 } },
          h("div", { style: S.provenance }, `最终：${url}`),
          rep.inputUrl && rep.inputUrl !== url && h("div", { style: S.provenance }, `原始：${rep.inputUrl}`),
          group.sources?.length > 1 && h("div", { style: S.provenance },
            `合并来源：${group.sources.slice(0, 3).join(" · ")}${group.sources.length > 3 ? ` 等 ${group.sources.length} 个` : ""}`),
          h("div", { style: { ...row, marginTop: 6 } },
            !isNetdisk && h("button", { style: S.ghost, disabled: busy, onClick: () => onRecheck(group.groupId) }, "重查"),
            group.platformId && h("button", { style: S.ghost, onClick: () => onBlockPlatform(group.platformId) }, "屏蔽平台"),
            group.domain && h("button", { style: S.ghost, onClick: () => onBlockDomain(group.domain) }, "屏蔽此站"),
            group.groupKey && h("button", { style: S.ghost, onClick: () => onBlockGroup(group.groupKey) }, "屏蔽入口"),
          ),
        ),
      );
    }

    function FilteredList({ items, onOpen, onBlockDomain }) {
      if (!items.length) return h("div", { style: S.empty }, "没有已过滤项。");
      return h("div", null, items.map((item, index) => h("article", { key: `${item.url}-${index}`, style: S.group },
        h("div", { style: S.groupHead },
          h("strong", null, REASON[item.reason] || item.reason),
          h(StatusText, { status: item.status }),
        ),
        h("div", { style: S.groupTitle }, item.title || item.domain || "未命名"),
        h("div", { style: S.url }, item.url),
        item.via && h("div", { style: S.muted }, item.via),
        h("div", { style: { ...row, marginTop: 6 } },
          h("button", { style: S.ghost, onClick: () => onOpen(item.url) }, "打开"),
          item.domain && h("button", { style: S.ghost, onClick: () => onBlockDomain(item.domain) }, "屏蔽此站"),
        ),
      )));
    }

    function PlatformChips({ platforms, blocklist, onToggle }) {
      const blocked = new Set(blocklist.blockedPlatforms || []);
      return h("div", null,
        h("div", { style: S.sectionLabel }, "屏蔽平台"),
        h("p", { style: { ...muted, margin: "0 0 8px" } }, "勾选后隐藏该平台，取消勾选即可恢复。"),
        h("div", { style: S.platformGrid }, platforms.filter(item => item?.kind === "official").map(item => {
          const active = blocked.has(item.platformId);
          return h("label", { key: item.platformId, title: (item.domains || []).join(", "),
            style: { ...S.platformTag, ...(active ? S.platformTagBlocked : {}) } },
            h("input", { type: "checkbox", checked: active, onChange: event => onToggle(item.platformId, event.target.checked) }),
            item.name,
          );
        })),
      );
    }

    function PlatformAdmin({ platforms, onAdd, onRemove, onAlias }) {
      const [customName, setCustomName] = React.useState("");
      const [customDomain, setCustomDomain] = React.useState("");
      const [aliasTarget, setAliasTarget] = React.useState("");
      const [aliasDomain, setAliasDomain] = React.useState("");
      const official = (platforms || []).filter((item) => item && item.kind === "official");
      const custom = official.filter((item) => String(item.platformId).startsWith("custom-"));
      const target = official.some(item => item.platformId === aliasTarget) ? aliasTarget : official[0]?.platformId || "";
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
            onKeyDown: submitOnEnter(add),
          }),
          h("button", { style: S.ghost, onClick: add }, "添加"),
        ),
        custom.length
          ? h("div", { style: { ...S.row, marginTop: 4 } },
              custom.map((item) => h("span", { key: item.platformId, style: S.chip },
                item.name,
                h("button", {
                  type: "button",
                  style: S.chipX, "aria-label": "删除平台 " + item.name,
                  onClick: (event) => { event.preventDefault(); onRemove(item.platformId); },
                }, icon("close", 14)),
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
            onKeyDown: submitOnEnter(addAlias),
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
        blocklist, togglePlatform, blockedChips, removeBlock,
      } = props;
      const background = uiBackground || DEFAULT_BACKGROUND;
      return h("div", { style: S.card },
        h("div", { style: S.sectionLabel }, "检索设置"),
        h("div", { style: S.row },
          h("span", { style: S.muted }, "结果数"),
          h("input", { style: S.smallInput, type: "number", "aria-label": "结果数", min: 5, max: 100, value: settings.maxResults, onChange: (event) => setSettings({ ...settings, maxResults: Number(event.target.value) }) }),
          h("span", { style: S.muted }, "探测数"),
          h("input", { style: S.smallInput, type: "number", "aria-label": "探测数", min: 5, max: 120, value: settings.maxProbe, onChange: (event) => setSettings({ ...settings, maxProbe: Number(event.target.value) }) }),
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
        h("div", { style: S.muted }, "下一次搜索或检查链接时应用检索选项。屏蔽和底色立即保存。"),
        h("div", { style: S.hr }),
        h(PlatformChips, { platforms, blocklist, onToggle: togglePlatform }),
        blockedChips.length > 0 && h("div", { style: { ...row, marginTop: 8 } },
          blockedChips.map(item => h("span", { key: `${item.type}:${item.value}`, style: S.chip },
            item.label,
            h("button", { style: S.chipX, title: "恢复", "aria-label": "恢复 " + item.label,
              onClick: () => removeBlock({ type: item.type, value: item.value }) }, icon("close", 14)),
          )),
        ),
        h("div", { style: S.hr }),
        h(PlatformAdmin, {
          platforms,
          onAdd: onAddCustom,
          onRemove: onRemoveCustom,
          onAlias,
        }),
        h("div", { style: S.hr }),
        h("div", { style: { ...S.row, marginTop: 6 } },
          h("input", { style: { ...S.input, flex: 1 }, placeholder: "要屏蔽的域名", onKeyDown: submitOnEnter(onAddDomain), value: domainInput, onChange: (event) => setDomainInput(event.target.value) }),
          h("button", { style: S.ghost, onClick: onAddDomain }, "屏蔽域名"),
        ),
        h("div", { style: S.hr }),
        h("div", { style: S.sectionLabel }, "侧栏底色"),
        h("div", { style: S.colorGrid },
          BACKGROUND_COLORS.map((color) => h("button", {
            key: color.value,
            type: "button",
            title: color.name,
            "aria-label": color.name, "aria-pressed": background === color.value,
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
      );
    }

    function Panel({ sessionId, remote, resolveRemote }) {
      const [, retry] = React.useReducer(value => value + 1, 0);
      const api = remote || resolveRemote?.();
      if (!api) return h("div", { style: { ...S.root, ...palette(false) } },
        h("div", { style: S.card },
          h("p", { role: "alert" }, "找书服务尚未连接，请重试。若仍失败，请重新启用插件。"),
          h("button", { style: S.primary, onClick: retry }, "重试")));
      return h(SessionPanel, { sessionId, remote: api, key: sessionId });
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
      const [pane, setPane] = React.useState("");
      const [pendingText, setPendingText] = React.useState("准备中…");
      const [exporting, setExporting] = React.useState(false);
      const [exportPath, setExportPath] = React.useState("");
      const [platformIntent, setPlatformIntent] = React.useState({});
      const rootRef = React.useRef(null);
      const errorRef = React.useRef(null);
      const flashTimer = React.useRef(null);
      const historySeq = React.useRef(0);
      const colorQueue = React.useRef(Promise.resolve());
      const lastSavedColor = React.useRef(DEFAULT_BACKGROUND);
      React.useEffect(() => {
        if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
      }, [error]);
      React.useEffect(() => {
        setExporting(false);
        setExportPath("");
      }, [result?.searchId]);
      const [showAdvanced, setShowAdvanced] = React.useState(false);
      const [domainInput, setDomainInput] = React.useState("");
      const [pasteLabel, setPasteLabel] = React.useState("");
      const [pasteText, setPasteText] = React.useState("");

      const flash = (message) => {
        setNotice(message);
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setNotice(""), 2600);
      };

      const load = async () => {
        setPhase("loading");
        setError("");
        const seq = ++loadSeqRef.current;
        try {
          const data = unwrap(await remote.bootstrap(sessionId));
          if (seq !== loadSeqRef.current) return;
          const next = data.settings || {};
          lastSavedColor.current = next.uiBackground || DEFAULT_BACKGROUND;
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
        clearTimeout(flashTimer.current);
        loadSeqRef.current += 1;
        const jobId = activeJob.current;
        if (jobId) remote.cancelSearch(sessionId, { jobId }).catch(() => {});
      }, [remote, sessionId]);

      const refreshHistory = async (report = false) => {
        const seq = ++historySeq.current;
        try {
          const value = unwrap(await remote.history(sessionId, { action: "list" }));
          if (seq === historySeq.current) setHistory(value.history || []);
        } catch (reason) {
          if (report && seq === historySeq.current) setError(String(reason?.message ?? reason));
        }
      };

      const saveSettings = async (patch) => {
        const value = unwrap(await remote.saveSettings(sessionId, { patch }));
        if (value.settings) setSettings(current => ({ ...current, maxResults: value.settings.maxResults, maxProbe: value.settings.maxProbe }));
        return value.settings;
      };

      const changeBackground = async (value) => {
        const next = /^#[0-9a-f]{6}$/i.test(String(value ?? "")) ? String(value).toLowerCase() : DEFAULT_BACKGROUND;
        setSettings((current) => ({ ...current, uiBackground: next }));
        const saving = colorQueue.current.then(async () => {
          unwrap(await remote.saveSettings(sessionId, { patch: { uiBackground: next } }));
          lastSavedColor.current = next;
        }).catch(reason => {
          if (colorQueue.current !== saving) return;
          setSettings(current => ({ ...current, uiBackground: lastSavedColor.current }));
          setError(String(reason?.message ?? reason));
        });
        colorQueue.current = saving;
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
            if (seq !== jobSeqRef.current || record?.needsWork) return;
            if (next.kind === "import") flash(`已检查 ${record.stats?.probed ?? 0} 条链接`);
            else if ((record?.groups || []).length === 0) flash("没有可展示入口，已保留诊断");
            return;
          }
          if (next.status === "failed") {
            clearPollTimer();
            setResult(current => current?.partial ? null : current);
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
          setResult(current => current?.partial ? null : current);
          setJob(null);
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
        setNotice("");
        setPendingText(kind === "import" ? "正在检查链接…" : "准备检索…");
        setPane("");
        rootRef.current?.scrollTo(0, 0);
        rulesChanged.current = false;
        clearPollTimer();
        setJob(null);
        setBusy(true);
        setError("");
        setResult(null);
        setFilter("all");
        setExpanded({});
        try {
          await blockQueue.current;
          if (seq !== jobSeqRef.current) return;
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
          try { await saveSettings(flags); } catch { setError("检索选项未保存。本次仍使用已选条件。"); }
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
        const { author: by = "", protagonist: lead = "" } = result.query || {};
        setTitle(candidate.title);
        setAuthor(by);
        setProtagonist(lead);
        startJob("search", { title: candidate.title, author: by, protagonist: lead });
      };

      const runImport = () => {
        const urls = pasteText.split(/[\s,，]+/).filter(Boolean);
        if (!urls.length) {
          setError("先粘贴至少一个 URL。");
          return;
        }
        if (urls.length > 100) {
          setError("一次最多检查 100 条链接，请分批粘贴。");
          return;
        }
        return startJob("import", { urls, title: pasteLabel.trim() || "粘贴链接" });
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
      // Render the latest intent immediately. An older acknowledgement must not
      // roll back a second click while the serialized writes are in flight.
      const changeBlock = (action, target) => {
        rulesChanged.current = true;
        setError("");
        const platform = target.type === "platform";
        const intent = { checked: action === "add" };
        if (platform) setPlatformIntent(current => ({ ...current, [target.value]: intent }));
        const task = blockQueue.current.then(async () => {
          const value = unwrap(await remote.blocklist(sessionId, { action, target }));
          setBlocklist(value.blocklist);
          await refreshView();
          flash(action === "add" ? "已屏蔽" : "已恢复。此前跳过的入口需重新搜索");
          return true;
        }).catch(reason => {
          setError(String(reason?.message ?? reason));
          return false;
        }).finally(() => {
          if (platform) setPlatformIntent(current => {
            if (current[target.value] !== intent) return current;
            const next = { ...current };
            delete next[target.value];
            return next;
          });
        });
        blockQueue.current = task;
        return task;
      };
      const addBlock = target => changeBlock("add", target);
      const removeBlock = target => changeBlock("remove", target);

      const togglePlatform = async (platformId, checked) => {
        if (checked) await addBlock({ type: "platform", value: platformId });
        else await removeBlock({ type: "platform", value: platformId });
      };

      const addDomain = async () => {
        const value = domainInput.trim().replace(/^https?:\/\//i, "").split("/")[0];
        if (!value) return setError("请填写要屏蔽的域名。");
        if (await addBlock({ type: "domain", value })) setDomainInput("");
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
        setPendingText("正在重新检查入口…");
        setBusy(true);
        setError("");
        try {
          const value = unwrap(await remote.recheck(sessionId, { searchId: result.searchId, groupId }));
          const search = value.search ?? unwrap(await remote.history(sessionId, {
            action: "get", searchId: result.searchId,
          })).search;
          const updated = await currentView(search);
          setResult(current => current?.searchId === updated.searchId ? updated : current);
          setExpanded({});
          await refreshHistory();
          flash("重查完成");
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        } finally {
          setBusy(false);
        }
      };

      const exportResult = async format => {
        if (!result?.searchId) return;
        try {
          const seq = jobSeqRef.current;
          setExportPath("");
          await blockQueue.current;
          const value = unwrap(await remote.exportLinks(sessionId, { searchId: result.searchId, format }));
          if (seq === jobSeqRef.current) setExportPath("已导出：" + value.path);
        } catch (reason) {
          setError(String(reason?.message ?? reason));
        }
      };

      const loadHistoryItem = async (searchId) => {
        if (busy) return;
        clearPollTimer();
        const seq = ++jobSeqRef.current;
        setJob(null);
        setError("");
        setBusy(true);
        setPendingText("正在读取历史…");
        try {
          await blockQueue.current;
          const value = unwrap(await remote.history(sessionId, { action: "get", searchId }));
          if (seq !== jobSeqRef.current) return;
          const work = value.search.work;
          const pasted = work?.workKey?.startsWith("paste|");
          setResult(value.search);
          setExpanded({});
          setTitle(pasted ? "" : work?.title || "");
          setAuthor(work?.author || "");
          setProtagonist(work?.protagonists?.[0] || "");
          setShowAdvanced(Boolean(work?.author || work?.protagonists?.length));
          setFilter("all");
          setPane("");
          rootRef.current?.scrollTo(0, 0);
        } catch (reason) {
          if (seq === jobSeqRef.current) setError(String(reason?.message ?? reason));
        } finally {
          if (seq === jobSeqRef.current) setBusy(false);
        }
      };

      const copyClue = async group => {
        const rep = group.representative;
        const work = result.work;
        const pasted = work?.workKey?.startsWith("paste|");
        const text = [
          !pasted && work?.title && `检索书名：${work.title}`,
          !pasted && work?.author && `检索作者：${work.author}`,
          group.title && `页面标题：${group.title}`,
          `来源：${group.platformName || group.domain} · ${KIND[group.kind]?.label || "第三方"}`,
          `访问状态：${STATUS[rep.status]?.label || "未知"}`,
          `链接：${rep.finalUrl}`,
          "仅为检索线索，未核对正文或作品归属。",
        ].filter(Boolean).join("\n");
        try {
          await navigator.clipboard.writeText(text);
          setError("");
          flash("已复制这条线索，可粘贴到对话中");
        } catch {
          setError("无法写入剪贴板。可在「更多」中选中并复制链接。");
        }
      };

      const background = settings.uiBackground || DEFAULT_BACKGROUND;
      const dark = isDarkBackground(background);
      const rootStyle = { ...S.root, ...palette(dark), background, colorScheme: dark ? "dark" : "light" };
      if (phase !== "ready") return h("div", { className: "nf-panel", style: rootStyle },
        h("style", null, sheet),
        phase === "loading" ? h("div", { style: S.card, role: "status" }, "加载找书面板…") :
          h("div", { style: S.card },
            h("p", { role: "alert" }, error || "加载失败"),
            h("button", { style: S.primary, onClick: load }, "重试")),
      );

      const effectivePlatforms = new Set(blocklist.blockedPlatforms || []);
      for (const [id, intent] of Object.entries(platformIntent)) {
        if (intent.checked) effectivePlatforms.add(id);
        else effectivePlatforms.delete(id);
      }
      const effectiveBlocks = { ...blocklist, blockedPlatforms: [...effectivePlatforms] };
      const blockedChips = [
        ...effectiveBlocks.blockedPlatforms.map(value => ({ type: "platform", value, label: platformName(value, platforms) })),
        ...(blocklist.blockedDomains || []).map(value => ({ type: "domain", value, label: value })),
        ...(blocklist.blockedGroups || []).map(value => ({ type: "group", value, label: "入口 " + value.replace(/^[^:]+:/, "") })),
      ];
      const groups = result?.groups || [];
      const filteredItems = result?.filteredItems || [];
      const stats = result?.stats;
      const tabs = [
        { id: "all", label: "全部", items: groups },
        ...["official", "third-party", "aggregator", "metadata", "media", "external-storage"]
          .map(kind => ({ id: kind, label: KIND[kind].label, items: groups.filter(group => group.kind === kind) })),
        { id: "unverified", label: "未验证", items: groups.filter(group => group.representative?.status === "error") },
        { id: "filtered", label: "已过滤", items: filteredItems },
      ].filter(tab => tab.id === "all" || tab.items.length);
      const currentTab = tabs.find(tab => tab.id === filter) || tabs[0];
      const visibleGroups = currentTab.items;
      const imported = result?.work?.workKey?.startsWith("paste|");
      const togglePane = name => {
        setNotice("");
        setError("");
        setPane(pane === name ? "" : name);
        if (name === "history" && pane !== name) refreshHistory(true);
        rootRef.current?.scrollTo(0, 0);
      };
      const nav = (name, label, glyph) => h("button", {
        style: { ...(pane === name ? S.active : S.ghost), padding: "5px 7px", gap: 4 },
        disabled: busy, "aria-pressed": pane === name, onClick: () => togglePane(name),
      }, icon(glyph), label);
      const historyList = items => h("div", { style: S.card },
        h("div", { style: { ...row, justifyContent: "space-between", marginBottom: 5 } },
          h("strong", null, pane === "history" ? "搜索历史" : "最近查找"),
          pane !== "history" && history.length > items.length &&
            h("button", { style: S.linkBtn, onClick: () => togglePane("history") }, "查看全部"),
        ),
        items.length === 0 && h("p", { style: muted }, "暂无搜索历史。找书或检查链接后，可以在这里重新打开结果。"),
        items.map(item => h("button", { key: item.searchId, disabled: busy, style: {
          ...ghost, border: 0, borderTop: line, borderRadius: 0, textAlign: "left", width: "100%",
          justifyContent: "space-between", padding: "9px 2px", gap: 8,
        }, onClick: () => loadHistoryItem(item.searchId) },
          h("span", { style: { minWidth: 0 } },
            h("strong", { style: { fontSize: 13 } }, item.title || "未命名"),
            h("span", { style: { ...muted, display: "block" } }, [item.author,
              item.createdAt && new Date(item.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
            ].filter(Boolean).join(" · ")),
          ),
          h("span", { style: { ...muted, flexShrink: 0 } }, `${item.groupCount} 个入口`),
        )),
      );

      const searchField = (label, value, change, placeholder) => h("input", {
        style: { ...S.input, flex: "1 1 94px" }, "aria-label": label, placeholder,
        disabled: busy, value, onChange: event => change(event.target.value), onKeyDown: submitOnEnter(() => runSearch()),
      });
      return h("div", { className: "nf-panel", ref: rootRef, style: rootStyle },
        h("style", null, sheet),
        h("div", { style: S.head },
          h("div", { style: { ...S.title, color: dark ? "#fff" : "#183e33" } }, icon("book", 21), "找书"),
          h("div", { style: { ...row, gap: 4 } },
            nav("paste", "粘贴", "link"), nav("history", "历史", "history"), nav("settings", "设置", "settings"),
          ),
        ),
        notice && h("div", { style: { position: "sticky", height: 0, top: 0, zIndex: 3, pointerEvents: "none" } },
          h("div", { style: S.notice, role: "status" }, notice)),
        error && h("div", { style: S.error, role: "alert", ref: errorRef }, error),
        pane && h("button", { style: { ...ghost, width: "100%", marginBottom: 8 }, onClick: () => togglePane(pane) },
          result ? "返回搜索结果" : "返回找书"),
        pane === "paste" && h("div", { style: S.card },
          h("div", { style: S.sectionLabel }, "批量检查链接"),
          h("p", { style: muted }, "每行一个 http 或 https 链接，最多 100 条。仅检查平台、跳转和访问状态。"),
          h("input", { style: { ...input, marginBottom: 7 }, value: pasteLabel, "aria-label": "链接组名", placeholder: "链接组名（可选）", onChange: event => setPasteLabel(event.target.value) }),
          h("textarea", { style: S.textarea, "aria-label": "粘贴链接", placeholder: "https://example.com/book/…",
            value: pasteText, onChange: event => setPasteText(event.target.value) }),
          h("button", { style: { ...S.primary, marginTop: 7 }, disabled: busy, onClick: runImport }, "检查链接"),
        ),
        pane === "settings" && h(SettingsPanel, {
          settings, setSettings, officialFirst, setOfficialFirst,
          showMetadata, setShowMetadata, showMedia, setShowMedia, showUnknown, setShowUnknown, showUnverified, setShowUnverified,
          platforms, blocklist: effectiveBlocks, togglePlatform, blockedChips, removeBlock,
          onAddCustom: addCustomPlatform, onRemoveCustom: removeCustomPlatform, onAlias: addPlatformAlias,
          uiBackground: settings.uiBackground, onBackground: changeBackground,
          domainInput, setDomainInput, onAddDomain: addDomain,
        }),
        pane === "history" && historyList(history),
        !pane && h(React.Fragment, null,
          h("div", { style: S.card },
            h("div", { style: { ...row, flexWrap: "nowrap" } },
              searchField("书名", title, setTitle, "输入书名"),
              h("button", { style: { ...S.primary, minHeight: 37, padding: "7px 12px", flexShrink: 0 },
                disabled: busy, onClick: () => runSearch() }, icon("search", 16), "搜索"),
            ),
            h("div", { style: { ...row, marginTop: 5, justifyContent: "space-between" } },
              h("button", { style: S.linkBtn, "aria-expanded": showAdvanced, disabled: busy,
                onClick: () => setShowAdvanced(value => !value) },
                "作者 / 主角", icon(showAdvanced ? "up" : "down", 13)),
              (title || author || protagonist) && h("button", { style: S.linkBtn, disabled: busy, onClick: () => {
                setTitle(""); setAuthor(""); setProtagonist(""); setError(""); setResult(null);
                rootRef.current?.querySelector("input")?.focus();
              } }, "清空"),
              blockedChips.length > 0 && h("button", { style: { ...S.linkBtn, color: "var(--nf-warn)" }, disabled: busy,
                onClick: () => togglePane("settings") }, `已屏蔽 ${blockedChips.length} 项`),
            ),
            showAdvanced && h("div", null,
              h("div", { style: { ...row, marginTop: 5 } },
                searchField("作者", author, setAuthor, "作者名"), searchField("主角", protagonist, setProtagonist, "主角名")),
              h("div", { style: { ...muted, marginTop: 6 } }, "书名留空时，先选作品再查链接。"),
            ),
            !showAdvanced && (author || protagonist) && h("div", { style: muted },
              [author && `作者：${author}`, protagonist && `主角：${protagonist}`].filter(Boolean).join(" · ")),
            busy && h("div", { role: "status" },
              h("div", { style: { ...row, justifyContent: "space-between", marginTop: 6 } },
                h("span", { style: muted }, jobLabel(job) || pendingText),
                job?.status === "running" && job.phase !== "saving" &&
                  h("button", { style: S.danger, onClick: cancelRunning }, "取消")),
              h("div", { style: S.progressTrack },
                h("div", { style: { ...S.progressBar, width: `${Math.max(3, Math.min(99, jobPercent(job)))}%` } })),
            ),
          ),
          !result && !busy && (history.length ? historyList(history.slice(0, 3)) :
            h("div", { style: { ...S.empty, textAlign: "left", padding: "16px 14px" } },
              h(Books),
              h("strong", { style: { fontSize: 15, color: "var(--nf-ink)" } }, "只记得主角的名字？"),
              h("p", { style: { margin: "5px 0 9px" } }, "也可以从人名出发，在候选作品中找到你要的那本书。"),
              h("button", { style: S.active, onClick: () => {
                setShowAdvanced(true);
                requestAnimationFrame(() => rootRef.current?.querySelector('[aria-label="主角"]')?.focus());
              } }, "按主角找书"),
              h("div", { style: S.hr }),
              "通过 DSH 搜索公开链接，不抓取正文。",
            )),
          result?.needsWork && h("div", { style: S.card },
            h("div", { style: S.sectionLabel }, "先确认是哪一本"),
            h("div", { style: muted }, [result.query?.author, result.query?.protagonist].filter(Boolean).join(" · ")),
            (result.workCandidates || []).map(candidate => h("div", { key: candidate.title, style: { padding: "9px 0", borderTop: line } },
              h("div", { style: S.groupTitle }, candidate.title),
              h("div", { style: muted }, [
                candidate.url?.match(/^https?:\/\/([^/?#]+)/i)?.[1],
                result.query?.protagonist && (candidate.mentionsProtagonist ? "标题或摘要提及主角名" : "未见主角名，需核对"),
              ].filter(Boolean).join(" · ")),
              candidate.snippet && h("div", { style: muted }, candidate.snippet),
              h("button", { style: { ...S.primary, marginTop: 6 }, onClick: () => chooseWork(candidate) }, "用这本"),
            )),
          ),
          result && !result.needsWork && h("div", null,
            h("div", { style: { ...card, padding: 10 } },
              h("div", { style: { ...row, justifyContent: "space-between" } },
                h("strong", { style: { flex: "1 1 100px" } }, result.work?.title || "搜索结果"),
                result.searchId && h("button", { style: S.ghost, "aria-expanded": exporting, disabled: busy,
                  onClick: () => setExporting(value => !value) }, "导出", icon(exporting ? "up" : "down", 13)),
              ),
              exporting && result.searchId && h("div", { style: { ...row, margin: "6px 0" } },
                ["md", "json"].map(format => h("button", {
                  key: format, style: S.ghost, onClick: () => exportResult(format),
                }, format === "md" ? "Markdown" : "JSON")),
                exportPath && h("div", { style: S.url, role: "status" }, exportPath),
              ),
              h("div", { style: { ...muted, marginTop: 4 } }, statText(stats)),
              result.partial && h("div", { style: muted }, "正在补齐结果，完成后重新排序。"),
              tabs.length > 1 && h("div", { style: { ...row, marginTop: 9 } },
                tabs.map(tab => h("button", { key: tab.id, "aria-pressed": tab === currentTab,
                  style: tab === currentTab ? S.tabOn : S.tab, onClick: () => setFilter(tab.id),
                }, `${tab.label} ${tab.items.length}`))),
            ),
            currentTab.id === "filtered"
              ? h(FilteredList, { items: filteredItems, onOpen: openExternal,
                  onBlockDomain: value => addBlock({ type: "domain", value }) })
              : groups.length === 0
                ? h("div", { style: S.card },
                    h("div", { style: S.sectionLabel }, "没有可展示的入口"),
                    h("p", { style: muted }, stats?.blocked ? "有入口被屏蔽，可在设置中恢复。" :
                      stats?.irrelevant ? "有结果与书名不符，可补充作者或主角名。" : "请检查检索条件、访问状态或屏蔽设置。"),
                    h("div", { style: S.row },
                      filteredItems.length > 0 && h("button", { style: S.active, onClick: () => setFilter("filtered") }, "查看已过滤"),
                      imported ? h("button", { style: S.ghost, onClick: () => togglePane("paste") }, "粘贴检查") :
                        h("button", { style: S.ghost, onClick: () => runSearch(), disabled: busy }, "重试"),
                      h("button", { style: S.ghost, onClick: () => togglePane("settings") }, "检查设置")),
                  )
                : visibleGroups.map(group => h(GroupCard, {
                    key: `${result.searchId || "partial"}-${group.groupId}`, group, work: result.work,
                    expanded: Boolean(expanded[group.groupId]), busy: busy || !result.searchId,
                    onToggle: id => setExpanded(current => ({ ...current, [id]: !current[id] })),
                    onOpen: openExternal, onRecheck: recheckGroup, onCopy: copyClue,
                    onBlockPlatform: value => addBlock({ type: "platform", value }),
                    onBlockDomain: value => addBlock({ type: "domain", value }),
                    onBlockGroup: value => addBlock({ type: "group", value }),
                  })),
          ),
        ),
      );
    }

    function OpenButton({ open }) {
      const [failed, setFailed] = React.useState(false);
      const activate = async event => {
        event.preventDefault();
        event.stopPropagation();
        try {
          await open();
          setFailed(false);
        } catch {
          setFailed(true);
        }
      };
      return h("button", {
        type: "button", title: failed ? "打开失败，可从右侧边栏进入找书" : "打开找书面板",
        style: {
          display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, flexShrink: 0,
          border: "1px solid var(--dsw-alias-border-l1, #d7dfdc)", borderRadius: 8, padding: "4px 9px",
          minHeight: 29, cursor: "pointer", fontSize: 12, fontWeight: 550, whiteSpace: "nowrap",
          color: "var(--dsw-alias-label-primary, #164e40)", background: "var(--dsw-alias-bg-l1, #f3faf6)",
        },
        onClick: activate,
      }, icon("book", 16), failed ? "重试找书" : "找书");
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
            guide: [{ id: TAB_ID, order: 26, title: () => "找书", description: () => "按书名、作者或主角找书，检查并整理链接" }],
          }), "novel-free: tab type");
          scoped.effect(() => scoped.slots.inject("sidebar.right.pane.tab", () => scoped.slots.register(
            { name: "sidebar.right.pane.tab", key: TAB_ID, inject: (sessionId) => ({ sessionId, remote, resolveRemote: () => ctx.get("remote.freePanel") }) }, Panel,
          )), "novel-free: tab body");
          scoped.effect(() => scoped.slots.inject("conversation.session.header.utilities", () => scoped.slots.register(
            { name: "conversation.session.header.utilities", id: "dsh-novel-free-open", order: 39,
              inject: () => ({ open: () => right.openTab(TAB_KIND) }) }, OpenButton,
          )), "novel-free: header button");
        });
        ctx.effect(() => () => { try { seat?.(); } catch { /* gone */ } });
      },
    };
  },
});
