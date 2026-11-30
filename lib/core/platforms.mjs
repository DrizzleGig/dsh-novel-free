/** Built-in reading-platform registry and domain matching. */
import { hostOf } from "./url.mjs";

export const BUILTIN_PLATFORMS = [
  {
    platformId: "qidian",
    name: "起点中文网",
    kind: "official",
    domains: ["qidian.com", "book.qidian.com", "m.qidian.com"],
    aliases: ["起点", "起点中文网"],
    parent: "yuewen",
  },
  {
    platformId: "jjwxc",
    name: "晋江文学城",
    kind: "official",
    domains: ["jjwxc.net", "m.jjwxc.net"],
    aliases: ["晋江", "晋江文学城"],
    parent: null,
  },
  {
    platformId: "fanqie",
    name: "番茄小说",
    kind: "official",
    domains: ["fanqienovel.com"],
    aliases: ["番茄", "番茄小说"],
    parent: "bytedance",
  },
  {
    platformId: "qimao",
    name: "七猫小说",
    kind: "official",
    domains: ["qimao.com"],
    aliases: ["七猫", "七猫小说"],
    parent: null,
  },
  {
    platformId: "qqread",
    name: "QQ阅读",
    kind: "official",
    domains: ["book.qq.com", "ubook.reader.qq.com", "ubook.qq.com", "ebook.3g.qq.com"],
    aliases: ["QQ阅读", "QQ 阅读"],
    parent: "yuewen",
  },
  {
    platformId: "weread",
    name: "微信读书",
    kind: "official",
    domains: ["weread.qq.com"],
    aliases: ["微信读书"],
    parent: "tencent",
  },
  {
    platformId: "zongheng",
    name: "纵横中文网",
    kind: "official",
    domains: ["zongheng.com"],
    aliases: ["纵横", "纵横中文网"],
    parent: null,
  },
  {
    platformId: "17k",
    name: "17K小说网",
    kind: "official",
    domains: ["17k.com"],
    aliases: ["17K", "17k", "17K小说网"],
    parent: null,
  },
  {
    platformId: "ciweimao",
    name: "刺猬猫",
    kind: "official",
    domains: ["ciweimao.com"],
    aliases: ["刺猬猫"],
    parent: null,
  },
  {
    platformId: "sfacg",
    name: "SF轻小说",
    kind: "official",
    domains: ["sfacg.com"],
    aliases: ["SF", "SF轻小说"],
    parent: null,
  },
  {
    platformId: "douban",
    name: "豆瓣读书",
    kind: "metadata",
    domains: ["book.douban.com", "douban.com"],
    aliases: ["豆瓣", "豆瓣读书"],
    parent: null,
  },
  { platformId: "baidu-baike", name: "百度百科", kind: "metadata", domains: ["baike.baidu.com"], aliases: ["百度百科"], parent: null },
  { platformId: "baidu-zhidao", name: "百度知道", kind: "metadata", domains: ["zhidao.baidu.com"], aliases: ["百度知道"], parent: null },
  { platformId: "sogou-baike", name: "搜狗百科", kind: "metadata", domains: ["baike.sogou.com"], aliases: ["搜狗百科"], parent: null },
  { platformId: "moegirl", name: "萌娘百科", kind: "metadata", domains: ["moegirl.org.cn"], aliases: ["萌娘百科"], parent: null },
  { platformId: "zhihu", name: "知乎", kind: "metadata", domains: ["zhihu.com"], aliases: ["知乎"], parent: null },
  { platformId: "wikipedia", name: "维基百科", kind: "metadata", domains: ["wikipedia.org"], aliases: ["维基百科"], parent: null },
  { platformId: "baike", name: "百科", kind: "metadata", domains: ["baike.com"], aliases: ["互动百科"], parent: null },
  { platformId: "bilibili", name: "哔哩哔哩", kind: "media", domains: ["bilibili.com"], aliases: ["B站", "哔哩哔哩"], parent: null },
  { platformId: "tencent-video", name: "腾讯视频", kind: "media", domains: ["v.qq.com"], aliases: ["腾讯视频"], parent: null },
  { platformId: "iqiyi", name: "爱奇艺", kind: "media", domains: ["iqiyi.com"], aliases: ["爱奇艺"], parent: null },
  { platformId: "youku", name: "优酷", kind: "media", domains: ["youku.com"], aliases: ["优酷"], parent: null },
  { platformId: "mgtv", name: "芒果TV", kind: "media", domains: ["mgtv.com"], aliases: ["芒果TV"], parent: null },
  { platformId: "acfun", name: "AcFun", kind: "media", domains: ["acfun.cn"], aliases: ["A站", "AcFun"], parent: null },
  { platformId: "douyin", name: "抖音", kind: "media", domains: ["douyin.com"], aliases: ["抖音"], parent: null },
  { platformId: "ixigua", name: "西瓜视频", kind: "media", domains: ["ixigua.com"], aliases: ["西瓜视频"], parent: null },
  { platformId: "haokan", name: "好看视频", kind: "media", domains: ["haokan.baidu.com"], aliases: ["好看视频"], parent: null },
  { platformId: "pptv", name: "PP视频", kind: "media", domains: ["pptv.com"], aliases: ["PP视频"], parent: null },
  { platformId: "letv", name: "乐视视频", kind: "media", domains: ["le.com"], aliases: ["乐视"], parent: null },
  { platformId: "sohu-tv", name: "搜狐视频", kind: "media", domains: ["tv.sohu.com"], aliases: ["搜狐视频"], parent: null },
  { platformId: "dmzj", name: "动漫之家", kind: "media", domains: ["dmzj.com"], aliases: ["动漫之家"], parent: null },
  { platformId: "manhuadb", name: "漫画DB", kind: "media", domains: ["manhuadb.com"], aliases: ["漫画DB"], parent: null },
  { platformId: "kuaikan", name: "快看漫画", kind: "media", domains: ["kuaikanmanhua.com"], aliases: ["快看漫画"], parent: null },
  { platformId: "netease-manhua", name: "网易漫画", kind: "media", domains: ["manhua.163.com"], aliases: ["网易漫画"], parent: null },
  { platformId: "copymanga", name: "拷贝漫画", kind: "media", domains: ["copymanga.com", "copymanga.tv"], aliases: ["拷贝漫画"], parent: null },
  { platformId: "baidu-pan", name: "百度网盘", kind: "external-storage", domains: ["pan.baidu.com"], aliases: ["百度网盘"], parent: null },
  { platformId: "aliyun-pan", name: "阿里云盘", kind: "external-storage", domains: ["aliyundrive.com", "alipan.com"], aliases: ["阿里云盘"], parent: null },
  { platformId: "quark-pan", name: "夸克网盘", kind: "external-storage", domains: ["quark.cn"], aliases: ["夸克网盘"], parent: null },
  { platformId: "115-pan", name: "115网盘", kind: "external-storage", domains: ["115.com"], aliases: ["115网盘"], parent: null },
  { platformId: "123-pan", name: "123云盘", kind: "external-storage", domains: ["123pan.com"], aliases: ["123云盘"], parent: null },
  {
    platformId: "lanzou",
    name: "蓝奏云",
    kind: "external-storage",
    domains: ["lanzou.com", "lanzoux.com", "lanzoui.com", "lanzouw.com", "lanzouy.com"],
    aliases: ["蓝奏云"],
    parent: null,
  },
];

function normalizeCustom(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const platformId = String(item.platformId ?? "").trim();
    const name = String(item.name ?? "").trim();
    const domains = Array.isArray(item.domains)
      ? item.domains.map((d) => String(d).trim().toLowerCase().replace(/^www\./, "")).filter(Boolean)
      : [];
    if (!platformId || !name || domains.length === 0) continue;
    out.push({
      platformId,
      name,
      kind: ["official", "metadata", "media", "external-storage", "aggregator"].includes(item.kind) ? item.kind : "official",
      domains,
      aliases: Array.isArray(item.aliases) ? item.aliases.map(String) : [],
      parent: item.parent ?? null,
    });
  }
  return out;
}

export function allPlatforms(custom = []) {
  return [...BUILTIN_PLATFORMS, ...normalizeCustom(custom)];
}

export function matchPlatform(value, custom = []) {
  const host = hostOf(value);
  if (!host) return null;
  let best = null;
  for (const platform of allPlatforms(custom)) {
    for (const raw of platform.domains) {
      const domain = String(raw).toLowerCase();
      if (host === domain || host.endsWith(`.${domain}`)) {
        if (!best || domain.length > best.domain.length) best = { ...platform, domain };
      }
    }
  }
  return best;
}

export function matchPlatformByName(name, custom = []) {
  const text = String(name ?? "").toLowerCase().trim();
  if (!text) return null;
  let best = null;
  for (const platform of allPlatforms(custom)) {
    for (const alias of [platform.name, ...(platform.aliases ?? [])]) {
      const value = String(alias ?? "").toLowerCase().trim();
      if (!value || !text.includes(value)) continue;
      if (!best || value.length > best.alias.length) best = { ...platform, alias: value };
    }
  }
  return best;
}

export function isNetdisk(value, custom = []) {
  const platform = matchPlatform(value, custom);
  return platform?.kind === "external-storage" ? platform : null;
}
