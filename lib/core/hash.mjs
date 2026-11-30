/** Stable short hash for cache keys and group ids. */
export function shortHash(text, length = 12) {
  const value = String(text ?? "");
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).padStart(7, "0").slice(0, Math.max(6, length));
}
