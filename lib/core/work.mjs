import { normalizeTitle } from "./url.mjs";

function folded(text) {
  return String(text ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function bookName(text) {
  return folded(normalizeTitle(text)) || folded(text);
}

function markedTitles(text) {
  return [...String(text ?? "").matchAll(/《([^《》\n]{1,60})》/g)].map(match => match[1].trim());
}

// Treat an explicit book name as stronger evidence than an author or a
// recommendation in a snippet. Generic headings can still use the excerpt.
export function conflictsWithWork(heading, work) {
  if (!work?.title || work.workKey?.startsWith("paste|")) return false;
  const expected = bookName(work.title);
  const marked = markedTitles(heading);
  if (marked.length) return !marked.some(name => bookName(name) === expected);
  const text = folded(heading);
  if (!text) return false;
  const author = folded(work.author);
  const parts = text.split(/[-_|—–]/);
  if (author && parts.length > 1 && parts.includes(author)) {
    const named = parts[0] === author ? parts[1] : parts[0];
    if (named.startsWith(expected) && /^(续集|续篇|外传|番外篇|第二部|第三部)$/.test(named.slice(expected.length))) return true;
  }
  return Boolean(!text.includes(expected) && author && text.includes(author) && parts.length > 1);
}

export function matchesWork(candidate, work) {
  if (!work?.title) return true;
  if (conflictsWithWork(candidate.title, work)) return false;
  let url = candidate.url ?? "";
  try { url = decodeURIComponent(url); } catch { /* keep raw URL */ }
  const expected = bookName(work.title);
  return [candidate.title, candidate.snippet, url].some(value => folded(value).includes(expected));
}

export function mentionsProtagonist(source, protagonist) {
  const name = folded(protagonist);
  return Boolean(name && folded(source?.title).includes(name) ||
    name && folded(source?.snippet ?? source?.summary).includes(name));
}

export function candidateTitles(source, author, protagonist) {
  const heading = String(source.title ?? "").trim();
  const snippet = String(source.snippet ?? source.summary ?? "");
  const by = folded(author);
  const text = folded(heading + " " + snippet);
  if (by && !text.includes(by)) return [];
  if (by && protagonist && !mentionsProtagonist(source, protagonist)) return [];
  const names = markedTitles(heading);
  if (names.length) return names;
  if (by) {
    const works = markedTitles(snippet);
    if (works.length && /作品|书单|代表作|小说集/.test(heading)) return works;
  }
  const parts = heading.split(/[_|｜—–-]/).map(part => part.trim());
  if (by && folded(parts[0]) === by) parts.shift();
  const title = (parts[0] ?? "")
    .replace(/[（(][^）)]{0,20}[）)]/g, "")
    .replace(/(最新章节|全文阅读|无弹窗|笔趣阁|小说阅读|小说网|小说)$/g, "")
    .trim();
  if (!title || title.length > 60 || /全部作品|作品集|作品列表|作者介绍|个人简介|小说排行榜/.test(title)) return [];
  if (by && (folded(title).includes(by) || /^(作品|作品目录|书单|小说集)$/.test(title))) return [];
  return title.length >= 2 ? [title] : [];
}

// Keep the user's search conditions separate from what a source actually says.
// Treat an unlabelled byline as a hint, never as a verified author.
const PERSON = String.raw`[\p{L}\p{N}·]{1,24}`;
const AUTHOR = new RegExp(`(?:作者|作家|著者)\\s*[:：]\\s*(${PERSON})`, "gu");
const LEAD = new RegExp(`(?:主角|男主角?|女主角?)\\s*[:：]\\s*(${PERSON})`, "gu");

function namesIn(text, pattern) {
  return [...text.matchAll(pattern)].map(m => m[1]).filter(name => !/^(未知|不详|未填|暂无)$/.test(name));
}

function distinct(values) {
  return [...new Map(values.map(value => [folded(value), value])).values()];
}

export function workEvidence(source, work) {
  const heading = String(source.pageTitle || source.title || "");
  const searchTitle = String(source.searchTitle || "");
  const snippet = String(source.snippet || "");
  const text = [heading, searchTitle, snippet].join("\n");
  const explicit = distinct(namesIn(text, AUTHOR));
  const leadNames = distinct(namesIn(text, LEAD));
  const requested = work?.protagonists?.[0];
  const hasName = Boolean(requested && [heading, searchTitle, snippet].some(s => folded(s).includes(folded(requested))));
  const authorHints = [heading, searchTitle].flatMap(value => {
    const parts = value.split(/[-_—|｜]/).map(s => s.trim());
    const title = parts[0];
    if (!/^《[^》]+》$/.test(title) && (!work?.title || bookName(title) !== bookName(work.title))) return [];
    const match = parts[1]?.match(/^([\p{L}\p{N}·]{2,16})$/u);
    if (!match || /第.{1,8}[章节回卷集部篇]|序章|番外|正文|后记|尾声|续集|外传|跳转|下架|书站|本站/.test(match[1])) return [];
    if (/阅读|章节|中文|书城|小说|作品|书网|全文|文库|起点|晋江|番茄|纵横|七猫|完结|连载|官网|目录|百度|百科|作家|书籍|有声|听书|论坛|下载|txt|动漫|漫画|游戏|作者/i.test(match[1])) return [];
    return [match[1]];
  });
  const authors = explicit.length ? explicit : distinct(authorHints);
  const conflicts = [];
  if (authors.length > 1) conflicts.push("署名不一致");
  if (work?.author && authors.length && !authors.some(a => folded(a) === folded(work.author))) conflicts.push("与检索作者不同");
  if (requested && leadNames.length && !leadNames.some(n => folded(n) === folded(requested))) conflicts.push("主角名需核对");
  const named = markedTitles(heading)[0] || markedTitles(searchTitle)[0] || "";
  return {
    authors, bylineHint: !explicit.length && authors.length > 0,
    leadNames, hasName, conflicts, named,
    identity: [bookName(named), ...[authors, leadNames].map(names => names.map(folded).sort().join(","))].join("|"),
  };
}
