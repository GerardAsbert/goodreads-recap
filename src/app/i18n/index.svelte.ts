// Language switch. `t()` returns the dictionary for the current language; the
// recap re-renders entirely when the language changes (see {#key} in App.svelte).
import { en, type Dict } from "./en";
import { current, LANGS, LANG_NAMES, RTL, langFromPath, type Lang } from "./state";

export { LANGS, LANG_NAMES, type Lang };
export { num, pct, stars, languageName, countryName, endonym } from "./format";

// English is always there; the others are loaded the first time they're picked.
const DICTS: Partial<Record<Lang, Dict>> = { en };
const LOADERS: Record<Exclude<Lang, "en">, () => Promise<Dict>> = {
  ca: () => import("./ca").then((m) => m.ca),
  es: () => import("./es").then((m) => m.es),
  pt: () => import("./pt").then((m) => m.pt),
  fr: () => import("./fr").then((m) => m.fr),
  de: () => import("./de").then((m) => m.de),
  it: () => import("./it").then((m) => m.it),
  nl: () => import("./nl").then((m) => m.nl),
  pl: () => import("./pl").then((m) => m.pl),
  cs: () => import("./cs").then((m) => m.cs),
  uk: () => import("./uk").then((m) => m.uk),
  ro: () => import("./ro").then((m) => m.ro),
  el: () => import("./el").then((m) => m.el),
  tr: () => import("./tr").then((m) => m.tr),
  id: () => import("./id").then((m) => m.id),
  gl: () => import("./gl").then((m) => m.gl),
  eu: () => import("./eu").then((m) => m.eu),
  ar: () => import("./ar").then((m) => m.ar),
};
export async function loadLang(lang: Lang): Promise<void> {
  if (!DICTS[lang]) DICTS[lang] = await LOADERS[lang as Exclude<Lang, "en">]();
}
const KEY = "year-in-books:lang";

function initial(): Lang {
  // A language's own home page ("/es") shows that language; "/" and the recap pages use the saved one.
  const fromPath = typeof location === "undefined" ? null : langFromPath(location.pathname);
  if (fromPath && fromPath !== "en") return fromPath;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  } catch {}
  const nav = (typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : []).map((l) => l.toLowerCase());
  for (const l of nav) {
    const base = l.split("-")[0] as Lang;
    if ((LANGS as string[]).includes(base)) return base;
    if (base === ("va" as Lang)) return "ca";
  }
  return "en";
}

/** Starts as English; main.ts loads the reader's language before the app mounts. */
export const i18n = $state({ lang: "en" as Lang });

function apply(lang: Lang) {
  current.lang = lang;
  i18n.lang = lang;
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL.has(lang) ? "rtl" : "ltr";
  }
}

/** Loads the language picked before (or the browser's), falling back to English. */
export async function initLang(): Promise<void> {
  const lang = initial();
  try {
    await loadLang(lang);
    apply(lang);
  } catch {
    apply("en");
  }
}

/** Switches language. `remember` keeps it for next time (a choice in the menu, not an address). */
export async function setLang(lang: Lang, remember = true) {
  try {
    await loadLang(lang);
  } catch {
    return;
  }
  apply(lang);
  if (!remember) return;
  try {
    localStorage.setItem(KEY, lang);
  } catch {}
}

/** For build-time rendering: shows `lang` without touching the page or storage. */
export async function useLangForRender(lang: Lang) {
  await loadLang(lang);
  current.lang = lang;
  i18n.lang = lang;
}

/** The dictionary for the current language. */
export function t(): Dict {
  return DICTS[i18n.lang] ?? en;
}

/** Genre names come from Goodreads in English. */
export function genreName(english: string): string {
  return t().genreNames[english] ?? english;
}

/**
 * Sentences with bold bits are arrays: even indexes plain, odd indexes bold.
 * This joins several of them into one, keeping that rule.
 */
export function joinParts(...arrays: string[][]): string[] {
  const out: string[] = [];
  for (const arr of arrays) {
    arr.forEach((part, i) => {
      if (i === 0 && out.length % 2 === 1) out[out.length - 1] += part;
      else if (i === 0 && out.length % 2 === 0 && out.length > 0) out.push(part);
      else out.push(part);
    });
  }
  return out;
}
