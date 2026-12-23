import { createTranslator } from '../../../shared/translate.mjs';

/**
 * The page's current language. The dictionaries live in src/locales/ and come from the main process
 * ({ language, languages, messages, fallback }), so dialogs, exports and the page always agree.
 */
let current = null;

export function setLanguage({ language, languages, messages, fallback }) {
  current = { language, languages, t: createTranslator(language, messages, fallback) };
  document.documentElement.lang = language;
}

/** Translated text for `key`, with {placeholders} filled from `params` (params.count picks plural forms). */
export const t = (key, params) => (current ? current.t(key, params) : key);

/** False until the dictionary has arrived from the main process. */
export const isLoaded = () => current !== null;

export const currentLanguage = () => current?.language ?? 'en';

/** [{ code, name }] of every language the app ships with. */
export const availableLanguages = () => current?.languages ?? [];

/** "3 sessions", "1 type"… for kind = sessions | types | timers | tasks. */
export const countOf = (kind, count) => t(`common.count.${kind}`, { count });

/** "a, b and c", for two or more items */
export const andList = (...items) => t('common.andList', { list: items.slice(0, -1).join(', '), last: items.at(-1) });
