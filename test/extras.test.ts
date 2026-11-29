import { describe, expect, it } from "vitest";
import type { Book } from "../src/shared/types";
import type { RecapData } from "../src/app/api";
import { bingo, blend, readNext, readNextCandidates, tasteChange } from "../src/app/stats/extras";

let n = 0;
function book(p: Partial<Book> & { finished?: string; started?: string }): Book {
  n++;
  return {
    bookId: String(n), reviewId: String(1000 + n), title: p.title ?? `Book ${n}`, fullTitle: p.title ?? `Book ${n}`, series: p.series ?? null,
    url: "", author: p.author ?? "Ann Author", authorId: null, cover: null, rating: p.rating ?? null, avgRating: p.avgRating ?? null,
    numRatings: p.numRatings ?? 5000, pages: p.pages === undefined ? 300 : p.pages, published: null, publishedYear: p.publishedYear ?? 2000, format: p.format ?? "Paperback",
    readCount: p.readCount ?? 1, dateAdded: p.dateAdded ?? null, sessions: [{ started: p.started ?? null, finished: p.finished ?? null }], shelf: p.shelf ?? "read", shelves: p.shelves ?? ["read"], review: p.review ?? null,
  };
}
const data = (books: Book[], extra: Partial<RecapData> = {}): RecapData => ({
  user: { name: "Me" }, year: 2026, shelves: [], readAll: books, books, toReadAdded: [], dnf: null,
  details: {}, authors: {}, enrichment: { books: "ok", authors: "ok" }, ...extra,
});

describe("bingo", () => {
  it("fills squares from the year's books and counts lines", () => {
    const books = [
      book({ finished: "2026-01-02", pages: 650 }),
      book({ finished: "2026-02-02", pages: 120, rating: 5 }),
      book({ finished: "2026-03-02", started: "2026-03-02", format: "Audible Audio" }),
    ];
    const b = bingo(data(books));
    const sq = (id: string) => b.squares.find((s) => s.id === id)!;
    expect(b.squares).toHaveLength(25);
    expect(b.squares[12].id).toBe("free");
    expect(sq("long").books.map((x) => x.pages)).toEqual([650]);
    expect(sq("short").filled).toBe(true);
    expect(sq("fiveStars").filled).toBe(true);
    expect(sq("oneDay").filled).toBe(true);
    expect(sq("audio").filled).toBe(true);
    expect(sq("award").filled).toBe(false);
    expect(b.filled).toBe(5);
    expect(b.bingos).toBe(0);
  });
});

describe("read next", () => {
  it("puts the next book in a series you're reading first, with reasons", () => {
    const read = [
      book({ finished: "2026-01-01", title: "Wish", author: "Sapkowski", series: { name: "Witcher", number: "1" }, rating: 5 }),
      book({ finished: "2026-02-01", title: "Sword", author: "Sapkowski", series: { name: "Witcher", number: "2" }, rating: 4 }),
    ];
    const toRead = [
      book({ title: "Random", author: "Someone", avgRating: 3.6, shelf: "to-read", shelves: ["to-read"] }),
      book({ title: "Blood of Elves", author: "Sapkowski", series: { name: "Witcher", number: "3" }, avgRating: 4.1, shelf: "to-read", shelves: ["to-read"] }),
      book({ title: "Sword", author: "Sapkowski", shelf: "to-read", shelves: ["to-read"] }), // already read
    ];
    expect(readNextCandidates(toRead, read).map((b) => b.title)).toEqual(["Blood of Elves", "Random"]);
    const picks = readNext(data(read, { toRead }));
    expect(picks[0].book.title).toBe("Blood of Elves");
    expect(picks[0].reasons[0]).toEqual({ kind: "series", series: "Witcher", after: 2 });
    expect(picks[0].reasons[1]).toMatchObject({ kind: "author", author: "Sapkowski", count: 2 });
  });
});

describe("taste change", () => {
  it("compares the first and last years", () => {
    const books = [
      ...Array.from({ length: 5 }, () => book({ finished: "2020-05-01", pages: 200, rating: 4 })),
      ...Array.from({ length: 5 }, () => book({ finished: "2026-05-01", pages: 500, rating: 4.5 })),
    ];
    const t = tasteChange(data(books, { all: true }))!;
    expect(t.thenYears).toEqual([2020]);
    expect(t.nowYears).toEqual([2026]);
    const pages = t.trends.find((x) => x.key === "pages")!;
    expect([pages.then, pages.now]).toEqual([200, 500]);
    expect(t.biggest[0].key).toBe("pages");
    expect(tasteChange(data(books))).toBeNull();
  });
});

describe("blend", () => {
  it("finds buddy reads and favourites waiting on the other's list", () => {
    const me = { read: [book({ title: "Dune", author: "Herbert", rating: 5 }), book({ title: "Emma", author: "Austen", rating: 4 })], toRead: [book({ title: "Ulysses", author: "Joyce", shelf: "to-read" }), book({ title: "Kindred", author: "Butler", shelf: "to-read" })] };
    const them = { read: [book({ title: "Kindred", author: "Butler", rating: 5 }), book({ title: "Persuasion", author: "Austen", rating: 3 })], toRead: [book({ title: "Ulysses", author: "Joyce", shelf: "to-read" }), book({ title: "Dune", author: "Herbert", shelf: "to-read" })] };
    const r = blend(me, them);
    expect(r.buddy!.map((b) => b.title)).toEqual(["Ulysses"]);
    expect(r.theirFavesOnMyList!.map((b) => b.title)).toEqual(["Kindred"]);
    expect(r.myFavesOnTheirList!.map((b) => b.title)).toEqual(["Dune"]);
    expect(r.sharedAuthors.map((a) => a.name)).toEqual(["Austen"]);
    expect(blend(me, { read: them.read, toRead: null }).buddy).toBeNull();
  });
});

import { colourName, hex, toLab, toRgb } from "../src/app/lib/palette";
describe("palette colours", () => {
  it("round-trips through OKLab and names colours", () => {
    expect(hex(toRgb(toLab([45, 93, 180])))).toBe("#2d5db4");
    expect(colourName([24, 35, 63])).toEqual({ tone: "dark", hue: "blue" });
    expect(colourName([247, 174, 79]).hue).toBe("orange");
    expect(colourName([250, 250, 250]).hue).toBe("white");
    expect(colourName([200, 30, 40]).hue).toBe("red");
    expect(colourName([15, 154, 126]).hue).toBe("teal");
  });
});
