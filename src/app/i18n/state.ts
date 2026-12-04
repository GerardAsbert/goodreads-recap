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

/*
  Each language's home page has its own address so search engines can find it: English is "/",
  the others "/es", "/ca"… (The recap pages keep one address and use the language picked before.)
*/
export const homePath = (lang: Lang) => (lang === "en" ? "/" : `/${lang}`);
/** The language a home-page address is for: "/" is English, "/es" Spanish; null for any other page. */
export function langFromPath(path: string): Lang | null {
  if (path === "/") return "en";
  const m = path.match(/^\/([a-z]{2})\/?$/);
  return m && m[1] !== "en" && (LANGS as string[]).includes(m[1]) ? (m[1] as Lang) : null;
}
