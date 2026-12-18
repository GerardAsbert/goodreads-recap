// Reads the Goodreads library export ("goodreads_library_export.csv") in the browser.
// The file never leaves the device; only book IDs and author names are sent for lookups.

import type { Book, ShelfInfo } from "../shared/types";
import { htmlToText, splitSeries } from "../shared/text";

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

/** `code` picks the translated message shown to the reader. */
export class CsvError extends Error {
  constructor(public code: "empty" | "notExport" | "noBooks") {
    super(code);
  }
}

export interface Library {
  /** Every book in the export, on any shelf. */
  books: Book[];
  shelves: ShelfInfo[];
  /** Years that have at least one finished book, newest first. */
  years: number[];
  /** Read books without a "date read" (Goodreads leaves them out of every year too). */
  undated: number;
}

/** "2026/11/24" -> "2026-11-24" */
function isoDate(s: string | undefined): string | null {
  const m = s?.trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
}

/** Excel-safe values like ="0123456789" -> 0123456789 */
const clean = (s: string | undefined) => (s ?? "").replace(/^="?|"$/g, "").trim();

const num = (s: string | undefined) => {
  const v = Number(clean(s).replace(/,/g, ""));
  return clean(s) !== "" && Number.isFinite(v) ? v : null;
};

const SHELF_NAMES: Record<string, string> = {
  read: "Read",
  "to-read": "Want to Read",
  "currently-reading": "Currently Reading",
  "did-not-finish": "Did Not Finish",
};

export function readGoodreadsExport(text: string): Library {
  const rows = parseCsv(text);
  if (rows.length === 0) throw new CsvError("empty");
  const header = rows[0].map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const required = ["Book Id", "Title", "Author", "Exclusive Shelf"];
  const missing = required.filter((r) => col(r) < 0);
  if (missing.length) {
    throw new CsvError("notExport");
  }
  const get = (r: string[], name: string) => {
    const i = col(name);
    return i >= 0 ? r[i] ?? "" : "";
  };

  const books: Book[] = [];
  for (const r of rows.slice(1)) {
    const bookId = clean(get(r, "Book Id"));
    if (!/^\d+$/.test(bookId)) continue;
    const fullTitle = get(r, "Title").trim();
    const shelf = get(r, "Exclusive Shelf").trim() || "read";
    const finished = isoDate(get(r, "Date Read"));
    const original = num(get(r, "Original Publication Year"));
    const edition = num(get(r, "Year Published"));
    const rating = num(get(r, "My Rating"));
    const reviewHtml = get(r, "My Review");
    const shelves = get(r, "Bookshelves")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    books.push({
      bookId,
      reviewId: bookId,
      fullTitle,
      ...splitSeries(fullTitle),
      url: `https://www.goodreads.com/book/show/${bookId}`,
      author: get(r, "Author").replace(/\s+/g, " ").trim(),
      authorId: null,
      cover: null,
      rating: rating && rating > 0 ? rating : null,
      avgRating: num(get(r, "Average Rating")) || null,
      numRatings: null,
      pages: num(get(r, "Number of Pages")) || null,
      published: original != null ? String(original) : edition != null ? String(edition) : null,
      publishedYear: original ?? edition ?? null,
      format: get(r, "Binding").trim() || null,
      publisher: get(r, "Publisher").replace(/\s+/g, " ").trim() || null,
      readCount: num(get(r, "Read Count")),
      dateAdded: isoDate(get(r, "Date Added")),
      sessions: shelf === "read" ? [{ started: null, finished }] : [],
      shelf,
      shelves: [...new Set([shelf, ...shelves])],
      review: reviewHtml.trim() ? htmlToText(reviewHtml) || null : null,
    });
  }
  if (books.length === 0) throw new CsvError("noBooks");

  const counts = new Map<string, number>();
  for (const b of books) for (const s of b.shelves) counts.set(s, (counts.get(s) ?? 0) + 1);
  const shelves = [...counts.entries()].map(([slug, count]) => ({ slug, name: SHELF_NAMES[slug] ?? slug, count }));

  const read = books.filter((b) => b.shelf === "read");
  const years = [...new Set(read.map((b) => b.sessions[0]?.finished?.slice(0, 4)).filter(Boolean).map(Number))].sort((a, b) => b - a);
  return { books, shelves, years, undated: read.filter((b) => !b.sessions[0]?.finished).length };
}
