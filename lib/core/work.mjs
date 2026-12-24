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
