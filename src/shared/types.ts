// Shapes shared by the Worker (server) and the page (client).

/** One reading of a book. A reread produces a second session. */
export interface ReadingSession {
  /** "2026-11-24", "2026-09" or "2026" depending on how precise Goodreads is. */
  started: string | null;
  finished: string | null;
}

export interface Book {
  bookId: string;
  reviewId: string;
  /** Title without the series suffix, e.g. "Dungeon Crawler Carl". */
  title: string;
  /** Title exactly as Goodreads shows it, e.g. "Dungeon Crawler Carl (Dungeon Crawler Carl, #1)". */
  fullTitle: string;
  series: { name: string; number: string | null } | null;
  url: string;
  author: string;
  authorId: string | null;
  cover: string | null;
  /** The user's rating, 0–5, can be fractional (e.g. 3.75). null if unrated. */
  rating: number | null;
  avgRating: number | null;
  numRatings: number | null;
  pages: number | null;
  /** Original publication date as shown by Goodreads ("date pub"): "1976", "Feb 28, 2022"... */
  published: string | null;
  publishedYear: number | null;
  format: string | null;
  readCount: number | null;
  dateAdded: string | null;
  sessions: ReadingSession[];
  shelves: string[];
  review: string | null;
}

/** One page of a user's "read" shelf, sorted by date read (newest first). */
export interface ShelfPage {
  user: { id: string; name: string | null; profileUrl: string };
  page: number;
  /** Total books on the read shelf (all years). */
  shelfTotal: number | null;
  books: Book[];
  hasNext: boolean;
}

export interface ApiError {
  error: "bad_input" | "not_found_or_private" | "upstream" | "parse" | "not_found";
  message: string;
}
