// The current language as a plain value, readable from non-component code
// (number formatting, dictionaries). The reactive copy lives in index.svelte.ts.
export type Lang = "en" | "ca" | "es" | "pt" | "fr" | "de" | "it" | "nl" | "pl" | "tr" | "id" | "gl" | "eu" | "ar" | "uk" | "ro" | "el" | "cs";
export const LANGS: Lang[] = ["en", "ca", "es", "gl", "eu", "pt", "fr", "it", "de", "nl", "pl", "cs", "uk", "ro", "el", "tr", "id", "ar"];
export const current: { lang: Lang } = { lang: "en" };
export const LOCALES: Record<Lang, string> = {
  en: "en-GB", ca: "ca-ES", es: "es-ES", pt: "pt-BR", fr: "fr-FR", de: "de-DE", it: "it-IT", nl: "nl-NL",
  pl: "pl-PL", tr: "tr-TR", id: "id-ID", gl: "gl-ES", eu: "eu-ES", ar: "ar-u-nu-latn",
  uk: "uk-UA", ro: "ro-RO", el: "el-GR", cs: "cs-CZ",
};
/** Each language in its own name, for the language menu (no need to load the dictionary). */
export const LANG_NAMES: Record<Lang, string> = {
  en: "English", ca: "Català", es: "Español", pt: "Português", fr: "Français", de: "Deutsch", it: "Italiano", nl: "Nederlands",
  pl: "Polski", tr: "Türkçe", id: "Bahasa Indonesia", gl: "Galego", eu: "Euskara", ar: "العربية",
  uk: "Українська", ro: "Română", el: "Ελληνικά", cs: "Čeština",
};
/** Languages written right to left. */
export const RTL = new Set<Lang>(["ar"]);
