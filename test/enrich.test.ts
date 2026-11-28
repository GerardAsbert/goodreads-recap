import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBookPage } from "../src/worker/bookpage";
import { parseProfilePage } from "../src/worker/profile";
import { lookupAuthors, nameVariants } from "../src/worker/wikidata";
import { parseShelfList } from "../src/worker/parse";

const fixture = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

describe("parseBookPage", () => {
  it("reads genres, language, places, awards from __NEXT_DATA__", () => {
    const d = parseBookPage(fixture("book-page.html"), "220772913");
    expect(d.language).toBe("English");
    expect(d.genres).toEqual(["Fantasy", "Science Fiction", "LitRPG"]);
    expect(d.authorId).toBe("999015");
    expect(d.originalTitle).toBe("The Butcher's Masquerade");
    expect(d.places).toEqual([{ name: "Dungeon", country: null }, { name: "London, England", country: "United Kingdom" }]);
    expect(d.awards).toEqual([
      { name: "Goodreads Choice Award", category: "Science Fiction", year: 2023, won: false },
      { name: "Hugo Award", category: "Best Novel", year: 2024, won: true },
    ]);
    expect(d.firstPublished).toBe(1646035200000);
  });

  it("falls back to JSON-LD", () => {
    const html = '<script type="application/ld+json">{"inLanguage":"Spanish","awards":"Premio Nadal (1945), Hugo Award Nominee for Best Novel (2010)"}</script>';
    const d = parseBookPage(html, "1");
    expect(d.language).toBe("Spanish");
    expect(d.awards).toEqual([
      { name: "Premio Nadal", category: null, year: 1945, won: true },
      { name: "Hugo Award", category: "Best Novel", year: 2010, won: false },
    ]);
  });
});

describe("parseProfilePage", () => {
  it("reads the reading challenge", () => {
    const p = parseProfilePage(fixture("profile.html"), "156549304", 2026);
    expect(p.name).toBe("Gerard Asbert");
    expect(p.challenge).toEqual({ year: 2026, read: 38, goal: 50 });
    expect(parseProfilePage(fixture("profile.html"), "1", 2025).challenge).toBeNull();
  });
});

describe("parseShelfList", () => {
  it("reads custom shelves", () => {
    const html = `<div id="paginatedShelfList" class="stacked"><div class="userShelf"><a title="x" class="actionLinkLite" href="/review/list/1?ref=nav&amp;shelf=to-read">Want to Read &lrm;(145)</a></div><div class="userShelf"><a title="y" class="actionLinkLite" href="/review/list/1?ref=nav&amp;tag=preferits">preferits &lrm;(13)</a></div></div>\n  </div>`;
    expect(parseShelfList(html)).toEqual([
      { slug: "to-read", name: "Want to Read", count: 145 },
      { slug: "preferits", name: "preferits", count: 13 },
    ]);
  });
});

describe("lookupAuthors", () => {
  it("matches by Goodreads ID, then by name, then reads details", async () => {
    const queries: string[] = [];
    const fake = async (_url: string, init?: RequestInit) => {
      const q = new URLSearchParams(String(init!.body)).get("query")!;
      queries.push(q);
      let bindings: any[] = [];
      if (q.includes("wdt:P2963")) bindings = [{ gr: { value: "999015" }, item: { value: "http://www.wikidata.org/entity/Q1" } }];
      else if (q.includes("rdfs:label ?name")) bindings = [
        { key: { value: "name:H.G. Wells" }, item: { value: "http://www.wikidata.org/entity/Q42511" }, sl: { value: "150" } },
        { key: { value: "name:H.G. Wells" }, item: { value: "http://www.wikidata.org/entity/Q999" }, sl: { value: "2" } },
      ];
      else bindings = [
        { item: { value: "http://www.wikidata.org/entity/Q1" }, label: { value: "Matt Dinniman" }, gender: { value: "http://www.wikidata.org/entity/Q6581097" }, birth: { value: "1975-01-01T00:00:00Z" }, countries: { value: "United States@840" }, wlangs: { value: "English" }, slangs: { value: "English" } },
        { item: { value: "http://www.wikidata.org/entity/Q42511" }, label: { value: "H. G. Wells" }, gender: { value: "http://www.wikidata.org/entity/Q6581097" }, birth: { value: "1866-09-21T00:00:00Z" }, death: { value: "1946-08-13T00:00:00Z" }, countries: { value: "United Kingdom@826" }, wlangs: { value: "" }, slangs: { value: "English" } },
      ];
      return new Response(JSON.stringify({ results: { bindings } }));
    };
    const out = await lookupAuthors(
      [{ goodreadsId: "999015", name: "Matt Dinniman" }, { goodreadsId: null, name: "H.G. Wells" }, { goodreadsId: "5", name: "Nobody Known" }],
      fake as any
    );
    expect(queries).toHaveLength(3);
    expect(out[0]).toMatchObject({ key: "999015", matchedBy: "goodreads-id", gender: "male", birthYear: 1975, countries: [{ name: "United States", iso: "840" }] });
    expect(out[1]).toMatchObject({ key: "name:H.G. Wells", matchedBy: "name", wikidataId: "Q42511", birthYear: 1866, deathYear: 1946, languages: ["English"] });
    expect(out[2]).toMatchObject({ key: "5", matchedBy: null, gender: null });
  });

  it("builds name variants for initials", () => {
    expect(nameVariants("H.G. Wells")).toEqual(["H.G. Wells", "H. G. Wells"]);
    expect(nameVariants("C. S. Lewis")).toContain("C.S. Lewis");
  });
});
