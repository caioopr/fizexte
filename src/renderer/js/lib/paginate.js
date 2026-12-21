/**
 * One page of `items`. `page` is 1-based and clamped to the valid range
 * (so Infinity means "the last page").
 */
export function paginate(items, page, size) {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * size;
  return {
    items: items.slice(start, start + size),
    page: current,
    pageCount,
    total: items.length,
    first: items.length ? start + 1 : 0,
    last: Math.min(start + size, items.length),
  };
}
