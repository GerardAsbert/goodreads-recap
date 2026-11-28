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

/** A shelf listed in the sidebar of a user's shelf page. */
export interface ShelfInfo {
  /** Slug used in URLs: "read", "to-read", "did-not-finish", "preferits"... */
  slug: string;
  name: string;
  count: number | null;
}

/** One page of one of a user's shelves. */
export interface ShelfPage {
  user: { id: string; name: string | null; profileUrl: string };
  shelf: string;
  page: number;
  /** Total books on this shelf (all years). */
  shelfTotal: number | null;
  books: Book[];
  hasNext: boolean;
  /** All the user's shelves (only filled on page 1). */
  shelves: ShelfInfo[];
}

/** Extra data from a book's own Goodreads page (the edition the user shelved). */
export interface BookDetails {
  bookId: string;
  /** Language of this edition, i.e. the language the user read it in. */
  language: string | null;
  originalTitle: string | null;
  genres: string[];
  places: { name: string; country: string | null }[];
  awards: { name: string; category: string | null; year: number | null; won: boolean }[];
  /** First publication of the work (ms since epoch), more precise than the shelf's "date pub". */
  firstPublished: number | null;
  /** Goodreads author ID of the primary author, when the page has it. */
  authorId: string | null;
}

export type Gender = "male" | "female" | "non-binary" | "other";

/** Author facts from Wikidata. */
export interface AuthorInfo {
  /** Goodreads author ID (or "name:<name>" when we had to match by name). */
  key: string;
  wikidataId: string | null;
  label: string | null;
  gender: Gender | null;
  birthYear: number | null;
  deathYear: number | null;
  countries: { name: string; iso: string | null }[];
  /** Languages the author writes in (Wikidata "writing language", then "languages spoken/written"). */
  languages: string[];
  /** How the match was made: by Goodreads author ID (reliable) or by name (best effort). */
  matchedBy: "goodreads-id" | "name" | null;
}

export interface Profile {
  id: string;
  name: string | null;
  avatar: string | null;
  /** Reading challenge for the requested year, when the profile shows it. */
  challenge: { year: number; read: number; goal: number } | null;
}

export interface ApiError {
  error: "bad_input" | "not_found_or_private" | "upstream" | "parse" | "not_found";
  message: string;
}
