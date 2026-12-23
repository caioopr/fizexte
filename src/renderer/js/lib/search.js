/** Lower-case text without accents, so "sessao" finds "Sessão". */
const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** True when `text` contains every word of `query`, in any order (an empty query matches everything). */
export function matchesQuery(text, query) {
  const haystack = normalize(text);
  return normalize(query).split(/\s+/).every((word) => haystack.includes(word));
}
