/** Link status classification. We only look at a bounded text sample. */

const SOFT_404 = [
  /404\s*(页面|错误|not\s*found)/i,
  /页面不存在/, /页面未找到/, /网页不存在/, /内容不存在/, /已下架/, /已删除/,
  /章节不存在/, /本书已删除/, /not\s*found/i, /page\s*not\s*found/i,
];
const LOGIN_WALL = [
  /登录后阅读/, /登录后查看/, /请先登录/, /请登录后/, /登录才能/, /登录即可阅读/,
];
const PAYWALL = [
  /购买本章/, /付费阅读/, /付费章节/, /VIP章节/, /vip章节/, /订阅本章/, /购买后阅读/, /本章为付费/, /充值后阅读/,
];

export function statusRank(status) {
  switch (status) {
    case "openable": return 0;
    case "login-wall": return 1;
    case "restricted": return 1;
    case "paywall": return 2;
    case "rate-limited": return 3;
    case "external": return 4;
    case "unknown": return 7;
    case "dead": return 8;
    default: return 9;
  }
}

export function detectSoft404(text) {
  const value = String(text ?? "");
  return SOFT_404.some((pattern) => pattern.test(value));
}

export function detectLoginWall(text) {
  const value = String(text ?? "");
  return LOGIN_WALL.some((pattern) => pattern.test(value));
}

export function detectPaywall(text) {
  const value = String(text ?? "");
  return PAYWALL.some((pattern) => pattern.test(value));
}

export function pageStatus({ statusCode, text }) {
  const code = Number(statusCode) || 0;
  if (code >= 200 && code < 300) {
    if (detectSoft404(text)) return "dead";
    if (detectLoginWall(text)) return "login-wall";
    if (detectPaywall(text)) return "paywall";
    return "openable";
  }
  if (code === 404 || code === 410) return "dead";
  if (code === 401 || code === 403) return "restricted";
  if (code === 429) return "rate-limited";
  if (code >= 500) return "error";
  return "error";
}
