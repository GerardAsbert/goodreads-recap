import { describe, expect, it } from "vitest";
import type { AuthorInfo, Book, BookDetails } from "../src/shared/types";
import type { RecapData } from "../src/app/api";
import { placeCountry } from "../src/app/lib/countries";
import { genres, stackHeight, authorsChapter, bookLanguages, compare, critic, glance, perYear, prediction, rhythm, theBooks, toRead } from "../src/app/stats";

let n = 0;
function book(p: Partial<Book> & { finished?: string; started?: string }): Book {
  n++;
  return {
    bookId: String(n), reviewId: String(1000 + n), title: p.title ?? `Book ${n}`, fullTitle: p.title ?? `Book ${n}`, series: p.series ?? null,
    url: "", author: p.author ?? "Ann Author", authorId: p.authorId ?? "1", cover: null, rating: p.rating ?? null, avgRating: p.avgRating ?? null,
    numRatings: p.numRatings ?? 1000, pages: p.pages ?? 300, published: null, publishedYear: p.publishedYear ?? 2000, format: p.format ?? "Paperback",
    readCount: 1, dateAdded: p.dateAdded ?? null, sessions: [{ started: p.started ?? null, finished: p.finished ?? null }], shelf: "read", shelves: ["read"], review: p.review ?? null,
  };
}
function data(books: Book[], extra: Partial<RecapData> = {}): RecapData {
  return {
    user: { name: "Test Reader" }, year: 2026, shelves: [], readAll: books,
    books: books.filter((b) => b.sessions.some((s) => s.finished?.startsWith("2026"))), toReadAdded: [], dnf: null,
    details: {}, authors: {}, enrichment: { books: "ok", authors: "ok" }, ...extra,
  };
}

describe("stats", () => {
  it("glance totals pages and compares with last year", () => {
    const d = data([book({ finished: "2026-03-01", pages: 100 }), book({ finished: "2026-04-01", pages: 200 }), book({ finished: "2025-04-01", pages: 50 })]);
    const g = glance(d);
    expect(g.books).toBe(2);
    expect(g.pages).toBe(300);
    expect(g.lastYear).toEqual({ books: 1, pages: 50 });
  });

  it("rhythm finds the longest gap, speed and juggling", () => {
    const d = data([
      book({ title: "A", started: "2026-01-01", finished: "2026-01-05", pages: 500 }),
      book({ title: "B", started: "2026-01-03", finished: "2026-01-04", pages: 100 }),
      book({ title: "C", started: "2026-03-01", finished: "2026-03-10", pages: 90 }),
    ]);
    const r = rhythm(d);
    expect(r.gap?.days).toBe(64);
    expect(r.fastest?.book.title).toBe("A"); // 100 pages/day vs 50 and 9
    expect(r.juggle?.count).toBe(2);
    expect(r.perMonth[0].books).toBe(2);
  });

  it("critic compares with the crowd", () => {
    const d = data([
      book({ finished: "2026-01-01", rating: 2, avgRating: 4 }),
      book({ finished: "2026-01-02", rating: 5, avgRating: 3.5, numRatings: 40 }),
      book({ finished: "2026-01-03", rating: 3.75, avgRating: 3.75 }),
    ]);
    const c = critic(d);
    expect(c.gap).toBeCloseTo((-2 + 1.5 + 0) / 3);
    expect(c.lovedLess?.book.rating).toBe(2);
    expect(c.lovedMore?.book.rating).toBe(5);
    expect(c.gem?.numRatings).toBe(40);
    expect(c.bins.find((b) => b.value === 4)?.count).toBe(1); // 3.75 rounds into the 4★ bin
  });

  it("authors: gender, countries and age when written", () => {
    const books = [
      book({ finished: "2026-01-01", author: "Old Writer", authorId: "10", publishedYear: 1950, rating: 5 }),
      book({ finished: "2026-02-01", author: "Young Writer", authorId: "11", publishedYear: 2020, rating: 2 }),
      book({ finished: "2026-02-01", author: "Ghost", authorId: "12", publishedYear: 1990 }),
    ];
    const info = (gender: AuthorInfo["gender"], birthYear: number, deathYear: number | null, country: string, iso: string | null): AuthorInfo => ({
      key: "", wikidataId: "Q", label: null, gender, birthYear, deathYear, countries: [{ name: country, iso }], languages: ["English"], matchedBy: "goodreads-id",
    });
    const d = data(books, { authors: { "old writer": info("female", 1880, 1960, "Kingdom of Italy", null), "young writer": info("male", 1994, null, "Spain", "724"), ghost: info("male", 1900, 1980, "Spain", "724") } });
    const a = authorsChapter(d);
    expect(a.genderCounts).toMatchObject({ female: 1, male: 2 });
    expect(a.countries.map((c) => [c.iso, c.authors.length])).toEqual([["724", 2], ["380", 1]]);
    expect(a.ages.map((x) => x.age).sort()).toEqual([26, 70]); // the posthumous book is left out
    expect(a.ageBuckets.find((b) => b.lo === 70)?.avgRating).toBe(5);
  });

  it("detects translations from the author's languages", () => {
    const b = book({ title: "El marciano", author: "Andy Weir" });
    const d: BookDetails = { bookId: b.bookId, language: "Spanish", originalTitle: "The Martian", genres: [], places: [], awards: [], firstPublished: null, authorId: null };
    const a = { languages: ["English"] } as AuthorInfo;
    expect(bookLanguages(b, d, a)).toEqual({ read: "Spanish", original: "English", translated: true });
    expect(bookLanguages(b, { ...d, language: "English" }, a)).toEqual({ read: "English", original: "English", translated: false });
  });

  it("books: lengths and series progress", () => {
    const d = data([
      book({ finished: "2026-01-01", pages: 150, series: { name: "Saga", number: "2" } }),
      book({ finished: "2026-01-02", pages: 650, series: { name: "Saga", number: "3" } }),
      book({ finished: "2024-01-02", pages: 300, series: { name: "Saga", number: "1" } }),
    ]);
    const b = theBooks(d);
    expect(b.lengths.map((l) => l.count)).toEqual([1, 0, 0, 1]);
    expect(b.series[0]).toMatchObject({ name: "Saga", highest: 3 });
    expect(b.series[0].thisYear).toHaveLength(2);
  });

  it("to-read: how long books waited", () => {
    const d = data([book({ dateAdded: "2020-01-01", started: "2026-01-01", finished: "2026-01-02" })], { toReadAdded: [book({}), book({})] });
    const t = toRead(d);
    expect(t.waits[0].days).toBe(2192);
    expect(t.net).toBe(1);
  });

  it("compare matches the same book across editions", () => {
    const mine = [book({ title: "Solaris", author: "Stanisław Lem", rating: 4 }), book({ title: "Dune", author: "Frank Herbert", rating: 5 })];
    const theirs = [book({ title: "Solaris (Spanish Edition)", author: "Stanislaw Lem", rating: 2 }), book({ title: "Emma", author: "Jane Austen", rating: 5 })];
    const c = compare(mine, theirs);
    expect(c.shared).toHaveLength(1);
    expect(c.agreement).toBe(2);
    expect(c.forMe.map((b) => b.title)).toEqual(["Emma"]);
    expect(c.forThem.map((b) => b.title)).toEqual(["Dune"]);
  });

  it("the all-years recap counts every read book and groups by year", () => {
    const books = [
      book({ finished: "2024-03-01", pages: 100, rating: 4 }),
      book({ finished: "2026-04-01", pages: 200, rating: 2 }),
      book({ finished: "2026-05-01", pages: 300 }),
      book({ pages: 50 }), // no date read
    ];
    const d = data(books, { all: true, books });
    const g = glance(d);
    expect(g.books).toBe(4);
    expect(g.pages).toBe(650);
    expect(g.undated).toBe(1);
    expect(perYear(d)).toEqual([
      { year: 2024, books: 1, pages: 100 },
      { year: 2025, books: 0, pages: 0 },
      { year: 2026, books: 2, pages: 500 },
    ]);
    expect(g.busiestYear?.year).toBe(2026);
    expect(g.lastYear).toBeNull();
    expect(rhythm(d).spans).toEqual([]);
    expect(rhythm(d).perMonth[3].books).toBe(1);
    expect(critic(d).byYear.find((y) => y.year === 2024)?.avg).toBe(4);
    expect(prediction(d)).toBeNull();
  });

  it("finds the real country of a setting even when Goodreads leaves it out", () => {
    expect(placeCountry({ name: "Spain", country: null })?.iso).toBe("724");
    expect(placeCountry({ name: "Seville, Spain", country: null })?.iso).toBe("724");
    expect(placeCountry({ name: "España", country: null })?.iso).toBe("724");
    expect(placeCountry({ name: "Catalunya", country: null })?.iso).toBe("724");
    expect(placeCountry({ name: "Barcelona", country: "Spain" })).toEqual({ iso: "724", name: "Spain" });
    expect(placeCountry({ name: "Middle-earth", country: null })).toBeNull();
  });

  it("groups settings by country with the books set there", () => {
    const a = book({ finished: "2026-01-01", title: "Gurb" });
    const b = book({ finished: "2026-02-01", title: "Homage" });
    const c = book({ finished: "2026-03-01", title: "Hobbit" });
    const details = {
      [a.bookId]: { places: [{ name: "Barcelona, Spain", country: null }] },
      [b.bookId]: { places: [{ name: "Spain", country: null }] },
      [c.bookId]: { places: [{ name: "Middle-earth", country: null }, { name: "Middle-earth", country: null }] },
    } as any;
    const g = genres(data([a, b, c], { details }));
    expect(g.settingCountries).toEqual([
      { iso: "724", name: "Spain", books: [{ title: "Gurb", places: ["Barcelona, Spain"] }, { title: "Homage", places: [] }] },
    ]);
    expect(g.placeNames.find((p) => p.name === "Spain")?.real).toBe(true);
    expect(g.placeNames.find((p) => p.name === "Middle-earth")?.real).toBe(false);
  });

  it("points at the book that has waited longest on Want to Read", () => {
    const old = book({ title: "Ulysses", dateAdded: "2019-03-12" });
    const r = toRead(data([], { toReadOldest: old }));
    expect(r.longestWait?.book.title).toBe("Ulysses");
    expect(r.longestWait!.days).toBeGreaterThan(365 * 7);
    expect(toRead(data([])).longestWait).toBeNull();
  });

  it("stacks books at a realistic height, covers included", () => {
    // A 300-page paperback is about 2 cm thick, a 500-page hardcover nearly 4 cm.
    expect(stackHeight([book({ pages: 300 })])).toBeCloseTo(2.05, 2);
    expect(stackHeight([book({ pages: 500, format: "Hardcover" })])).toBeCloseTo(3.75, 2);
    // 69 typical paperbacks make a pile about as tall as a person.
    expect(stackHeight(Array.from({ length: 69 }, () => book({ pages: 300 })))).toBeGreaterThan(140);
    // A book with no page count counts as a typical one.
    expect(stackHeight([book({ pages: 200 }), book({ pages: 0 })])).toBeCloseTo(2 * (200 * 0.0065 + 0.1), 2);
  });
});
