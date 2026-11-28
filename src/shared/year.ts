import type { Book } from "./types";

/** Years (as numbers) in which this book was finished. */
export function finishedYears(book: Book): number[] {
  return book.sessions
    .map((s) => (s.finished ? Number(s.finished.slice(0, 4)) : NaN))
    .filter((y) => !Number.isNaN(y));
}

export function readInYear(book: Book, year: number): boolean {
  return finishedYears(book).includes(year);
}

/**
 * The shelf is sorted by date read, newest first. Once a page only contains
 * books finished before `year` (ignoring undated ones), later pages can't
 * contain anything from `year`, so we can stop fetching.
 */
export function pageIsPastYear(books: Book[], year: number): boolean {
  const dated = books.filter((b) => finishedYears(b).length > 0);
  if (dated.length === 0) return false;
  return dated.every((b) => Math.max(...finishedYears(b)) < year);
}
