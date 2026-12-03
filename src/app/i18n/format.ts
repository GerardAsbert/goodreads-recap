// Locale-aware formatting of numbers and names, for the current language.
import { current, LOCALES } from "./state";

const nf = new Map<string, Intl.NumberFormat>();

/** 11845 -> "11,845" (en) / "11.845" (ca, es). */
export function num(n: number | null | undefined, digits = 0): string {
  if (n == null || Number.isNaN(n)) return "–";
  const key = `${current.lang}:${digits}`;
  if (!nf.has(key)) {
    const opts = { minimumFractionDigits: digits, maximumFractionDigits: digits };
    let f: Intl.NumberFormat;
    try {
      // "always": Spanish and Catalan otherwise write 4-digit numbers without a separator.
      f = new Intl.NumberFormat(LOCALES[current.lang], { ...opts, useGrouping: "always" } as unknown as Intl.NumberFormatOptions);
    } catch {
      f = new Intl.NumberFormat(LOCALES[current.lang], opts);
    }
    nf.set(key, f);
  }
  return nf.get(key)!.format(n);
}

/** 0.39 -> "39%" (en) / "39 %" (ca, es, with a non-breaking space). */
const pf = new Map<string, Intl.NumberFormat>();
export const pct = (x: number | null | undefined) => {
  if (x == null) return "–";
  if (!pf.has(current.lang)) pf.set(current.lang, new Intl.NumberFormat(LOCALES[current.lang], { style: "percent", maximumFractionDigits: 0 }));
  // Drop the invisible direction marks Arabic adds, they confuse text in SVG.
  return pf.get(current.lang)!.format(x).replace(/[\u200e\u200f\u061c]/g, "");
};

/**
 * A star rating. Without `digits` (a reader's own rating) it shows only the decimals it has: 4★, 3,75★.
 * With `digits` (an average) it always shows that many: 3,00★.
 */
export const stars = (r: number | null | undefined, digits?: number) => {
  if (r == null) return "–";
  if (digits != null) return `${num(r, digits)}★`;
  const d = Math.round(r * 100) % 100 === 0 ? 0 : Math.round(r * 100) % 10 === 0 ? 1 : 2;
  return `${num(r, d)}★`;
};

const cap = (s: string) => s.charAt(0).toLocaleUpperCase(LOCALES[current.lang]) + s.slice(1);

/** English language names as Goodreads and Wikidata write them -> ISO 639 codes. */
const LANGUAGE_CODES: Record<string, string> = {
  English: "en", Spanish: "es", Catalan: "ca", French: "fr", German: "de", Italian: "it", Portuguese: "pt", Polish: "pl",
  Russian: "ru", Japanese: "ja", Chinese: "zh", Dutch: "nl", Swedish: "sv", Norwegian: "no", "Norwegian Bokmål": "nb",
  Danish: "da", Finnish: "fi", Czech: "cs", Hungarian: "hu", Romanian: "ro", Greek: "el", "Modern Greek": "el",
  "Ancient Greek": "grc", Turkish: "tr", Arabic: "ar", Hebrew: "he", Korean: "ko", Galician: "gl", Basque: "eu",
  Ukrainian: "uk", Latin: "la", Irish: "ga", Welsh: "cy", Icelandic: "is", Persian: "fa", Hindi: "hi", Bengali: "bn",
  Serbian: "sr", Croatian: "hr", "Serbo-Croatian": "sh", Slovak: "sk", Slovene: "sl", Slovenian: "sl", Bulgarian: "bg",
  Lithuanian: "lt", Latvian: "lv", Estonian: "et", Esperanto: "eo", Occitan: "oc", Indonesian: "id", Vietnamese: "vi",
  Thai: "th", Yiddish: "yi", Afrikaans: "af", Albanian: "sq", Armenian: "hy", Georgian: "ka", Urdu: "ur", Tamil: "ta",
  "Mandarin Chinese": "zh", "Standard Chinese": "zh", "Brazilian Portuguese": "pt-BR", "American English": "en-US",
  "British English": "en-GB", Castilian: "es", "Spanish; Castilian": "es", "Catalan; Valencian": "ca", Valencian: "ca",
};

/** "Spanish" -> "Castellano" in Spanish, "Espanyol" in Catalan. Unknown names pass through. */
export function languageName(english: string): string {
  const code = LANGUAGE_CODES[english];
  if (!code || current.lang === "en") return english;
  try {
    const name = new Intl.DisplayNames([LOCALES[current.lang]], { type: "language" }).of(code);
    return name && name !== code ? cap(name) : english;
  } catch {
    return english;
  }
}

/** A language in its own name: "Spanish" -> "Español", "Catalan" -> "Català". Falls back to languageName. */
export function endonym(english: string): string {
  const code = LANGUAGE_CODES[english];
  if (!code) return languageName(english);
  try {
    const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
    return name && name !== code ? name.charAt(0).toLocaleUpperCase(code) + name.slice(1) : languageName(english);
  } catch {
    return languageName(english);
  }
}

let englishRegions: Map<string, string> | null = null;
/** English country name -> ISO alpha-2, built from the browser's own list of regions. */
function regionCode(english: string): string | null {
  if (!englishRegions) {
    englishRegions = new Map();
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      for (let a = 65; a <= 90; a++)
        for (let b = 65; b <= 90; b++) {
          const code = String.fromCharCode(a, b);
          const name = dn.of(code);
          if (name && name !== code) englishRegions.set(name.toLowerCase(), code);
        }
    } catch {
      /* very old browser: names stay in English */
    }
    for (const [k, v] of Object.entries({ england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB", "united states of america": "US", usa: "US", "czech republic": "CZ", "soviet union": "RU", "russian empire": "RU", "the netherlands": "NL", holland: "NL", burma: "MM", "ivory coast": "CI", "south korea": "KR", "north korea": "KP", "kingdom of great britain": "GB", "kingdom of italy": "IT" }))
      englishRegions.set(k, v);
  }
  return englishRegions.get(english.trim().toLowerCase()) ?? null;
}

/** Country name in the current language, from its ISO alpha-2 code or its English name. */
export function countryName(english: string, alpha2?: string | null): string {
  if (current.lang === "en" && !alpha2) return english;
  const code = alpha2 ?? regionCode(english);
  if (!code) return english;
  try {
    return new Intl.DisplayNames([LOCALES[current.lang]], { type: "region" }).of(code) ?? english;
  } catch {
    return english;
  }
}
