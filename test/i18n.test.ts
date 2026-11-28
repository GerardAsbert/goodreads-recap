import { describe, expect, it } from "vitest";
import { en } from "../src/app/i18n/en";
import { ca } from "../src/app/i18n/ca";
import { es } from "../src/app/i18n/es";
import { current } from "../src/app/i18n/state";
import { countryName, languageName, num, pct } from "../src/app/i18n/format";

function keys(o: unknown, prefix = ""): string[] {
  if (!o || typeof o !== "object" || Array.isArray(o)) return [prefix];
  return Object.entries(o).flatMap(([k, v]) => (k === "genreNames" ? [] : keys(v, `${prefix}.${k}`)));
}

describe("dictionaries", () => {
  it("Catalan and Spanish have every English key", () => {
    expect(keys(ca).sort()).toEqual(keys(en).sort());
    expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it("every persona and award has a name in each language", () => {
    for (const d of [en, ca, es]) {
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
