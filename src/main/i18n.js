'use strict';
const { createTranslator } = require('../shared/translate.mjs');

/** Every language the app ships with. Add a language by adding its file in src/locales/ and a line here. */
const LOCALES = {
  en: require('../locales/en.json'),
  'pt-BR': require('../locales/pt-BR.json'),
};
const FALLBACK = 'en';

let language = FALLBACK;
let translate = createTranslator(FALLBACK, LOCALES[FALLBACK]);

/** The closest language we have for a system locale such as "pt-BR", "pt-PT" or "en-US". */
function matchLanguage(locale) {
  if (LOCALES[locale]) return locale;
  const base = String(locale || '').split('-')[0].toLowerCase();
  return Object.keys(LOCALES).find((code) => code.split('-')[0].toLowerCase() === base) || FALLBACK;
}

function setLanguage(code) {
  language = LOCALES[code] ? code : FALLBACK;
  translate = createTranslator(language, LOCALES[language], LOCALES[FALLBACK]);
}

/** What the page needs to translate itself. */
const describe = () => ({
  language,
  languages: Object.entries(LOCALES).map(([code, messages]) => ({ code, name: messages.languageName })),
  messages: LOCALES[language],
  fallback: LOCALES[FALLBACK],
});

const t = (key, params) => translate(key, params);

module.exports = { t, setLanguage, matchLanguage, describe, getLanguage: () => language };
