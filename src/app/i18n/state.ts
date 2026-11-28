// The current language as a plain value, readable from non-component code
// (number formatting, dictionaries). The reactive copy lives in index.svelte.ts.
export type Lang = "en" | "ca" | "es";
export const LANGS: Lang[] = ["en", "ca", "es"];
export const current: { lang: Lang } = { lang: "en" };
export const LOCALES: Record<Lang, string> = { en: "en-GB", ca: "ca-ES", es: "es-ES" };
