/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb color. */
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const channel = (v) => Math.max(0, Math.min(255, Math.round(v + amount * (amount > 0 ? 255 - v : v))));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => channel(v).toString(16).padStart(2, '0')).join('')}`;
}
