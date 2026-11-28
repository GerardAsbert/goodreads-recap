import { describe, expect, it } from "vitest";
import { CsvError, parseCsv, readGoodreadsExport } from "../src/app/csv";

const HEADER =
  "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies";

const SAMPLE = [
  HEADER,
  `220772913,"The Butcher's Masquerade (Dungeon Crawler Carl, #5)",Matt Dinniman,"Dinniman, Matt",,"=""""","=""9780593820285""",5,4.67,Ace,Hardcover,720,2024,2022,2026/11/28,2026/11/17,"preferits","preferits (#3)",read,"El final del llibre <b>cine</b> absolut.<br/>Molt bé, ""too much"" a vegades.",,secret note,1,0`,
  `33549780,Tres ratones ciegos: (La ratonera),Agatha Christie,"Christie, Agatha",,"=""""","=""""",3,3.79,Molino,Hardcover,,1999,1950,2026/11/19,2026/11/17,,,read,,,,1,0`,
  `1,Some Future Book,Ann Author,"Author, Ann",,,,0,4.10,X,Kindle Edition,300,2020,2019,,2026/03/02,to-read,to-read (#1),to-read,,,,0,0`,
  `2,Abandoned Book,Ann Author,"Author, Ann",,,,0,3.10,X,Paperback,200,2020,2019,,2026/05/02,did-not-finish,,did-not-finish,,,,0,0`,
  `3,Old Read,Bob Writer,"Writer, Bob",,,,4,3.90,X,Paperback,250,2010,1990,2024/06/01,2024/05/01,,,read,,,,2,0`,
  `4,Undated Read,Bob Writer,"Writer, Bob",,,,4,3.90,X,Paperback,250,2010,1990,,2024/05/01,,,read,,,,1,0`,
].join("\r\n");

describe("parseCsv", () => {
  it("handles quotes, doubled quotes and newlines inside fields", () => {
    expect(parseCsv('a,"b ""c""","d\ne"\r\n1,2,3\n')).toEqual([["a", 'b "c"', "d\ne"], ["1", "2", "3"]]);
  });
});

describe("readGoodreadsExport", () => {
  const lib = readGoodreadsExport(SAMPLE);

  it("reads a book fully", () => {
    const b = lib.books[0];
    expect(b).toMatchObject({
      bookId: "220772913",
      title: "The Butcher's Masquerade",
      series: { name: "Dungeon Crawler Carl", number: "5" },
      author: "Matt Dinniman",
      rating: 5,
      avgRating: 4.67,
      pages: 720,
      publishedYear: 2022,
      format: "Hardcover",
      dateAdded: "2026-11-17",
      sessions: [{ started: null, finished: "2026-11-28" }],
      shelf: "read",
      shelves: ["read", "preferits"],
      review: 'El final del llibre cine absolut.\nMolt bé, "too much" a vegades.',
      readCount: 1,
    });
  });

  it("never keeps private notes", () => {
    expect(JSON.stringify(lib)).not.toContain("secret note");
  });

  it("handles missing pages, unrated and other shelves", () => {
    expect(lib.books[1].pages).toBeNull();
    expect(lib.books[2]).toMatchObject({ shelf: "to-read", rating: null, sessions: [] });
    expect(lib.books[3].shelf).toBe("did-not-finish");
  });

  it("lists years and shelves", () => {
    expect(lib.years).toEqual([2026, 2024]);
    expect(lib.undated).toBe(1);
    expect(lib.shelves.find((s) => s.slug === "to-read")).toMatchObject({ name: "Want to Read", count: 1 });
    expect(lib.shelves.find((s) => s.slug === "preferits")?.count).toBe(1);
  });

  it("rejects other files", () => {
    expect(() => readGoodreadsExport("name,email\nx,y")).toThrow(CsvError);
    try { readGoodreadsExport("name,email\nx,y"); } catch (e) { expect((e as CsvError).code).toBe("notExport"); }
  });
});
