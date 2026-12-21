// Translation lookup shared by the main process (via require) and the page (via import).

/**
 * Returns t(key, params) for one language.
 * Messages are nested objects addressed by dotted keys ("timers.title"). A leaf is a string with
 * {placeholders}, an array, or plural forms ({ one, other, … }) picked by Intl.PluralRules from params.count.
 * Keys missing in `messages` come from `fallback`; unknown keys come back as the key itself.
 */
export function createTranslator(language, messages, fallback = {}) {
  const plurals = new Intl.PluralRules(language);
  const lookup = (tree, key) => key.split('.').reduce((node, part) => node?.[part], tree);
  const isPlural = (entry) => entry && typeof entry === 'object' && !Array.isArray(entry) && typeof entry.other === 'string';

  return function t(key, params = {}) {
    let entry = lookup(messages, key) ?? lookup(fallback, key);
    if (entry == null) return key;
    if (isPlural(entry)) entry = entry[plurals.select(params.count ?? 0)] ?? entry.other;
    if (typeof entry !== 'string') return entry;
    return entry.replace(/\{(\w+)\}/g, (match, name) => (params[name] ?? match));
  };
}
