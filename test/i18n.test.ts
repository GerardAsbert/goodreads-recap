import { describe, expect, it } from "vitest";
import { en } from "../src/app/i18n/en";
import { ca } from "../src/app/i18n/ca";
import { es } from "../src/app/i18n/es";
import { pt } from "../src/app/i18n/pt";
import { fr } from "../src/app/i18n/fr";
import { de } from "../src/app/i18n/de";
import { it as itDict } from "../src/app/i18n/it";
import { nl } from "../src/app/i18n/nl";
import { pl } from "../src/app/i18n/pl";
import { tr } from "../src/app/i18n/tr";
import { id } from "../src/app/i18n/id";
import { gl } from "../src/app/i18n/gl";
import { eu } from "../src/app/i18n/eu";
import { ar } from "../src/app/i18n/ar";
import { uk } from "../src/app/i18n/uk";
import { ro } from "../src/app/i18n/ro";
import { el } from "../src/app/i18n/el";
import { cs } from "../src/app/i18n/cs";
import { LANGS } from "../src/app/i18n/state";
const ALL = { en, ca, es, pt, fr, de, it: itDict, nl, pl, tr, id, gl, eu, ar, uk, ro, el, cs };
import { current } from "../src/app/i18n/state";
import { countryName, languageName, num, pct } from "../src/app/i18n/format";

function keys(o: unknown, prefix = ""): string[] {
  if (!o || typeof o !== "object" || Array.isArray(o)) return [prefix];
  return Object.entries(o).flatMap(([k, v]) => (k === "genreNames" ? [] : keys(v, `${prefix}.${k}`)));
}

describe("dictionaries", () => {
  it("every language has every English key", () => {
    expect(Object.keys(ALL).sort()).toEqual([...LANGS].sort());
    for (const d of Object.values(ALL)) expect(keys(d).sort()).toEqual(keys(en).sort());
  });

  it("every persona and award has a name in each language", () => {
    for (const d of Object.values(ALL)) {
      expect(Object.keys(d.awards.personas)).toHaveLength(12);
      expect(Object.keys(d.awards.superlatives)).toHaveLength(7);
    }
  });
});

describe("formatting", () => {
  it("formats numbers per language", () => {
    current.lang = "en";
    expect(num(11845)).toBe("11,845");
    expect(pct(0.39)).toBe("39%");
    current.lang = "ca";
    expect(num(11845)).toBe("11.845");
    expect(num(3.31, 2)).toBe("3,31");
    expect(pct(0.39)).toBe("39 %");
    current.lang = "es";
    expect(num(1845)).toBe("1.845");
    current.lang = "en";
  });

  it("translates language and country names", () => {
    current.lang = "ca";
    expect(languageName("Spanish").toLowerCase()).toMatch(/espanyol|castellà/);
    expect(countryName("United States", "US")).toBe("Estats Units");
    expect(countryName("Spain")).toBe("Espanya");
    current.lang = "es";
    expect(languageName("Catalan")).toBe("Catalán");
    expect(countryName("United Kingdom")).toBe("Reino Unido");
    current.lang = "en";
    expect(countryName("Spain")).toBe("Spain");
  });
});

describe("sentences", () => {
  it("handles plurals", () => {
    current.lang = "ca";
    expect(ca.common.books(1)).toBe("1 llibre");
    expect(ca.common.books(38)).toBe("38 llibres");
    current.lang = "es";
    expect(es.common.pages(11845)).toBe("11.845 páginas");
    current.lang = "en";
    expect(en.glance.lead(38, 11845, 2026).join("")).toBe("You finished 38 books and turned 11,845 pages in 2026.");
  });
});

describe("plurals and suffixes", () => {
  it("uses the right word forms", () => {
    current.lang = "pl";
    expect(pl.common.books(1)).toBe("1 książka");
    expect(pl.common.books(3)).toBe("3 książki");
    expect(pl.common.books(5)).toBe("5 książek");
    expect(pl.common.books(22)).toBe("22 książki");
    current.lang = "ar";
    expect(ar.common.books(1)).toBe("كتاب واحد");
    expect(ar.common.books(2)).toBe("كتابان");
    expect(ar.common.books(5)).toBe("5 كتب");
    expect(ar.common.books(15)).toBe("15 كتابًا");
    current.lang = "tr";
    expect(tr.app.hero("Gerard")[0]).toBe("Gerard’ın");
    expect(tr.app.hero("Ayşe")[0]).toBe("Ayşe’nin");
    current.lang = "eu";
    expect(eu.app.noBooks(2026)).toMatch(/^2026an /);
    expect(eu.app.noBooks(2021)).toMatch(/^2021ean /);
    current.lang = "de";
    expect(de.app.hero("Gerard")[0]).toBe("Gerards");
    expect(de.app.hero("Hans")[0]).toBe("Hans’");
    current.lang = "fr";
    expect(fr.app.hero("Anna")[1]).toBe("d’Anna");
    current.lang = "en";
  });

  it("formats percentages the local way", () => {
    current.lang = "tr";
    expect(pct(0.39)).toBe("%39");
    current.lang = "de";
    expect(pct(0.39)).toBe("39\u00a0%");
    current.lang = "en";
  });
});

describe("new plural forms", () => {
  it("Ukrainian, Czech, Romanian and Greek pick the right form", () => {
    current.lang = "uk";
    expect([1, 3, 5, 21, 22, 25].map(uk.common.books)).toEqual(["1 книжка", "3 книжки", "5 книжок", "21 книжка", "22 книжки", "25 книжок"]);
    current.lang = "cs";
    expect([1, 3, 5].map(cs.common.books)).toEqual(["1 kniha", "3 knihy", "5 knih"]);
    current.lang = "ro";
    expect([1, 2, 19, 20, 101].map(ro.common.books)).toEqual(["1 carte", "2 cărți", "19 cărți", "20 de cărți", "101 cărți"]);
    current.lang = "el";
    expect([1, 2].map(el.common.books)).toEqual(["1 βιβλίο", "2 βιβλία"]);
    current.lang = "en";
  });
});

describe("language home pages", () => {
  it("map addresses to languages and back", async () => {
    const { homePath, langFromPath } = await import("../src/app/i18n/state");
    expect(langFromPath("/")).toBe("en");
    expect(langFromPath("/es")).toBe("es");
    expect(langFromPath("/ca/")).toBe("ca");
    expect(langFromPath("/en")).toBe(null);
    expect(langFromPath("/xx")).toBe(null);
    expect(langFromPath("/recap")).toBe(null);
    for (const l of LANGS) expect(langFromPath(homePath(l))).toBe(l);
  });

  it("index.html's early script knows every language", async () => {
    const { readFileSync } = await import("node:fs");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const list = html.match(/var langs = (\[[^\]]*\]);/)?.[1];
    expect(list && JSON.parse(list)).toEqual(LANGS);
  });

  it("every language has a search title, description and questions", () => {
    for (const [lang, d] of Object.entries(ALL)) {
      expect(d.seo.title.length, lang).toBeLessThanOrEqual(75);
      expect(d.seo.description.length, lang).toBeGreaterThan(80);
      expect(d.faq.items.length, lang).toBe(en.faq.items.length);
    }
  });
});
