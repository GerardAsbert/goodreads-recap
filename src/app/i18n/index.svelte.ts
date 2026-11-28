// Language switch. `t()` returns the dictionary for the current language; the
// recap re-renders entirely when the language changes (see {#key} in App.svelte).
import { en, type Dict } from "./en";
import { ca } from "./ca";
import { es } from "./es";
import { current, LANGS, type Lang } from "./state";

export { LANGS, type Lang };
export { num, pct, stars, languageName, countryName } from "./format";

const DICTS: Record<Lang, Dict> = { en, ca, es };
const KEY = "year-in-books:lang";

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && (LANGS as string[]).includes(saved)) return saved as Lang;
  } catch {}
  const nav = (typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : []).map((l) => l.toLowerCase());
  for (const l of nav) {
    if (l.startsWith("ca")) return "ca";
    if (l.startsWith("es") || l.startsWith("gl") || l.startsWith("eu")) return "es";
    if (l.startsWith("en")) return "en";
  }
  return "en";
}

export const i18n = $state({ lang: initial() });
current.lang = i18n.lang;
if (typeof document !== "undefined") document.documentElement.lang = i18n.lang;

export function setLang(lang: Lang) {
  current.lang = lang;
  i18n.lang = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {}
}

/** The dictionary for the current language. */
export function t(): Dict {
  return DICTS[i18n.lang];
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
