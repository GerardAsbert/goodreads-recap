import { describe, expect, it } from "vitest";
import type { Book } from "../src/shared/types";
import type { RecapData } from "../src/app/api";
import { houseKey, imprintOf } from "../src/app/lib/publishers";
import { publishers, superlatives } from "../src/app/stats";
import { bingo } from "../src/app/stats/extras";

const group = (raw: string, author?: string, lang?: string) => {
  const i = imprintOf(raw, author, lang);
  return i.kind === "house" ? i.house.group : i.kind;
};

describe("publishing houses", () => {
  it("merges the ways Goodreads writes one house", () => {
    const keys = ["Plaza & Janes S.A.", "Plaza y Janés", "Plaza Y Janes Editores S.A.", "Plaza & Janés"].map(houseKey);
    expect(new Set(keys).size).toBe(1);
    expect(houseKey("Edicions 62, s.a.")).toBe(houseKey("Edicions 62"));
    expect(houseKey("Obscura Editorial, SL")).toBe(houseKey("Obscura editorial"));
    expect(houseKey("Tor Books")).toBe(houseKey("Tor"));
    const penguin = imprintOf("Penguin (Non-Classics)");
    expect(penguin.kind === "house" && penguin.house.name).toBe("Penguin Books");
    const delRey = ["Del Rey/Ballantine Books", "Ballantine Del Rey", "Del Rey Books"].map((n) => imprintOf(n));
    expect(delRey.every((i) => i.kind === "house" && i.house.key === "del rey")).toBe(true);
  });

  it("spots self-published books and missing publishers", () => {
    expect(imprintOf("CreateSpace Independent Publishing Platform").kind).toBe("self");
    expect(imprintOf("Self-published").kind).toBe("self");
    expect(imprintOf("https://parahumans.wordpress.com").kind).toBe("self");
    expect(imprintOf("George M. Frost", "George M. Frost").kind).toBe("self");
    expect(imprintOf("").kind).toBe("unknown");
    expect(imprintOf(null).kind).toBe("unknown");
  });

  it("knows who owns an imprint today", () => {
    expect(group("Roca")).toBe("Penguin Random House"); // bought 2023
    expect(group("Salamandra")).toBe("Penguin Random House"); // bought 2019
    expect(group("Ediciones B")).toBe("Penguin Random House");
    expect(group("Periscopi")).toBe("Planeta"); // Grup 62 since 2025
    expect(group("Seix Barral")).toBe("Planeta");
    expect(group("Tor Books")).toBe("Macmillan");
    expect(group("Gollancz")).toBe("Hachette");
    expect(group("GPO ED RANDOM HOUSE MONDADORI")).toBe("Penguin Random House");
    expect(group("Mondadori", undefined, "Spanish")).toBe("Penguin Random House");
    expect(group("Mondadori", undefined, "Italian")).toBe("Mondadori");
    expect(group("Blackie Books")).toBe(null);
    expect(group("Angle editorial")).toBe(null);
    expect(group("Bloomsbury")).toBe(null);
  });
});

let n = 0;
function book(p: Partial<Book> & { finished: string }): Book {
  n++;
  return {
    bookId: String(n), reviewId: String(n), title: p.title ?? `Book ${n}`, fullTitle: p.title ?? `Book ${n}`, series: null, url: "",
    author: p.author ?? "Ann Author", authorId: "1", cover: null, rating: p.rating ?? null, avgRating: 4, numRatings: 1000, pages: 300,
    published: null, publishedYear: 2000, format: "Paperback", publisher: p.publisher, readCount: 1, dateAdded: null,
    sessions: [{ started: null, finished: p.finished }], shelf: "read", shelves: ["read"], review: null,
  };
}
function data(books: Book[]): RecapData {
  return {
    user: { name: null }, year: 2026, shelves: [], readAll: books, books: books.filter((b) => b.sessions[0].finished?.startsWith("2026")),
    toReadAdded: [], dnf: null, details: {}, authors: {}, enrichment: { books: "ok", authors: "ok" },
  };
}

describe("publishers chapter", () => {
  const earlier = [1, 2, 3, 4, 5].map((i) => book({ finished: `2025-0${i}-01`, publisher: i === 1 ? "Ace Books" : "Orbit" }));
  const year = [
    book({ finished: "2026-01-01", publisher: "Ace", rating: 5 }),
    book({ finished: "2026-02-01", publisher: "Ace Books", rating: 4 }),
    book({ finished: "2026-03-01", publisher: "Ace", rating: 5 }),
    book({ finished: "2026-04-01", publisher: "Blackie Books", rating: 4 }),
    book({ finished: "2026-05-01", publisher: "Mai Més", rating: 3 }),
    book({ finished: "2026-06-01", publisher: "Mai Més Llibres", rating: 3 }),
    book({ finished: "2026-07-01", publisher: "Self-published" }),
    book({ finished: "2026-08-01", publisher: "" }),
  ];
  const d = data([...earlier, ...year]);
  const p = publishers(d)!;

  it("ranks houses and finds the house of the year", () => {
    expect(p.top?.name).toBe("Ace");
    expect(p.top?.books).toHaveLength(3);
    expect(p.houses.map((h) => h.name)).toEqual(["Ace", "Mai Més", "Blackie Books"]);
    expect(p.singles).toBe(1);
  });

  it("splits big groups, independents and self-published", () => {
    expect(p.split).toEqual({ big: 3, indie: 3, self: 1, unknown: 1 });
    expect(p.indieShare).toBeCloseTo(3 / 7);
    expect(p.groups).toEqual([["Penguin Random House", 3]]);
  });

  it("finds the best-rated house and the houses new this year", () => {
    expect(p.bestRated?.name).toBe("Ace"); // only house with three rated books
    expect(p.newHouses?.map((h) => h.name)).toEqual(["Mai Més", "Blackie Books"]); // Ace was read in 2025
  });

  it("feeds the award and the bingo square", () => {
    const loyal = superlatives(d).find((s) => s.id === "loyalHouse");
    expect(loyal?.value).toBe("Ace");
    expect(loyal?.extra).toBe(3);
    const indie = bingo(d).squares.find((s) => s.id === "indie");
    expect(indie?.books.map((b) => b.publisher)).toEqual(["Blackie Books", "Mai Més", "Mai Més Llibres"]);
  });

  it("stays hidden for libraries saved before publishers were read", () => {
    const old = year.map(({ publisher, ...b }) => b as Book);
    expect(publishers(data(old))).toBe(null);
  });
});
