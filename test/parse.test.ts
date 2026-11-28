import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGrDate, parseShelfPage, splitSeries } from "../src/worker/parse";
import { parseUserInput } from "../src/shared/user";
import { pageIsPastYear, readInYear } from "../src/shared/year";

const html = readFileSync(new URL("./fixtures/shelf-page.html", import.meta.url), "utf8");

describe("parseShelfPage", () => {
  const page = parseShelfPage(html);

  it("reads page metadata", () => {
    expect(page.rowCount).toBe(3);
    expect(page.books).toHaveLength(3);
    expect(page.userName).toBe("Gerard Asbert");
    expect(page.shelfTotal).toBe(97);
    expect(page.hasNext).toBe(true);
  });

  it("reads a standalone book", () => {
    const b = page.books[0];
    expect(b).toMatchObject({
      bookId: "237647202",
      title: "Historia de un hombre contada por su esqueleto",
      series: null,
      author: "Manuel Fernández y González",
      authorId: "3337038",
      rating: 3.75,
      avgRating: 3.89,
      numRatings: 11,
      pages: 264,
      publishedYear: 1976,
      format: "Hardcover",
      readCount: 1,
      dateAdded: "2026-11-22",
      sessions: [{ started: "2026-11-22", finished: "2026-11-24" }],
      shelves: ["read"],
      review: "Sample full review\nsecond line",
    });
    expect(b.cover).toContain("._SX318_.");
  });

  it("splits the series and keeps the full title", () => {
    const b = page.books[1];
    expect(b.title).toBe("The Butcher's Masquerade");
    expect(b.fullTitle).toBe("The Butcher's Masquerade (Dungeon Crawler Carl, #5)");
    expect(b.series).toEqual({ name: "Dungeon Crawler Carl", number: "5" });
    expect(b.publishedYear).toBe(2022);
  });

  it("handles month-only dates", () => {
    expect(page.books[2].sessions).toEqual([{ started: "2026-09", finished: "2026-09-03" }]);
  });
});

describe("helpers", () => {
  it("parses Goodreads dates", () => {
    expect(parseGrDate("Nov 24, 2026")).toBe("2026-11-24");
    expect(parseGrDate("Feb 2026")).toBe("2026-02");
    expect(parseGrDate("November 2, 2026")).toBe("2026-11-02");
    expect(parseGrDate("2026")).toBe("2026");
    expect(parseGrDate("not set")).toBeNull();
  });

  it("splits series with decimal numbers", () => {
    expect(splitSeries("Sword of Destiny (The Witcher, #0.7)").series).toEqual({ name: "The Witcher", number: "0.7" });
    expect(splitSeries("El extremo (Nuevos Tiempos) (Spanish Edition)").series).toBeNull();
  });

  it("extracts user IDs from links", () => {
    expect(parseUserInput("https://www.goodreads.com/user/show/156549304-gerard-asbert")).toBe("156549304");
    expect(parseUserInput("goodreads.com/review/list/156549304?shelf=read")).toBe("156549304");
    expect(parseUserInput("156549304-gerard-asbert")).toBe("156549304");
    expect(parseUserInput("  156549304 ")).toBe("156549304");
    expect(parseUserInput("gerardasbert")).toBeNull();
  });

  it("knows when the shelf has gone past the year", () => {
    const books = parseShelfPage(html).books;
    expect(readInYear(books[0], 2026)).toBe(true);
    expect(pageIsPastYear(books, 2026)).toBe(false);
    expect(pageIsPastYear(books, 2027)).toBe(true);
  });
});
