// Shapes shared by the Worker (server) and the page (client).

/** One reading of a book. The Goodreads export only has the finish date of the latest read. */
export interface ReadingSession {
  /** "2026-11-24", "2026-09" or "2026" depending on how precise the date is. */
  started: string | null;
  finished: string | null;
}

export interface Book {
  bookId: string;
  /** Unique per book on the user's shelves (the export has one row per book). */
  reviewId: string;
  /** Title without the series suffix, e.g. "Dungeon Crawler Carl". */
  title: string;
  /** Title exactly as Goodreads shows it, e.g. "Dungeon Crawler Carl (Dungeon Crawler Carl, #1)". */
  fullTitle: string;
  series: { name: string; number: string | null } | null;
  url: string;
  author: string;
  /** Goodreads author ID, filled in from the book page when available. */
  authorId: string | null;
  cover: string | null;
  /** The user's rating, 1–5 (can be fractional). null if unrated. */
  rating: number | null;
  avgRating: number | null;
  numRatings: number | null;
  pages: number | null;
  /** Original publication date as text ("1976", "Feb 28, 2022"...). */
  published: string | null;
  publishedYear: number | null;
  format: string | null;
  /** Publisher of the edition on the shelf, as the export writes it. Missing in libraries saved before it was read. */
  publisher?: string | null;
  readCount: number | null;
  dateAdded: string | null;
  sessions: ReadingSession[];
  /** Exclusive shelf: "read", "to-read", "currently-reading", or a custom one like "did-not-finish". */
  shelf: string;
  /** Every shelf and tag the book is on. */
  shelves: string[];
  review: string | null;
}

/** A shelf the user has, with how many books are on it. */
export interface ShelfInfo {
  slug: string;
  name: string;
  count: number | null;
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
  /** First publication of the work (ms since epoch). */
  firstPublished: number | null;
  /** Goodreads author ID of the primary author. */
  authorId: string | null;
  cover?: string | null;
  ratingsCount?: number | null;
  pages?: number | null;
}

export type Gender = "male" | "female" | "non-binary" | "other";

/** Author facts from Wikidata. */
export interface AuthorInfo {
  /** Goodreads author ID (or "name:<name>" when only the name was known). */
  key: string;
  wikidataId: string | null;
  label: string | null;
  gender: Gender | null;
  birthYear: number | null;
  deathYear: number | null;
  /** iso = ISO 3166-1 numeric ("724"), alpha2 = "ES". */
  countries: { name: string; iso: string | null; alpha2?: string | null }[];
  /** Languages the author writes in (Wikidata "writing language", then "languages spoken/written"). */
  languages: string[];
  /** How the match was made: by Goodreads author ID (reliable) or by name (best effort). */
  matchedBy: "goodreads-id" | "name" | null;
}

/** What a shared link shows when it is previewed in a chat app (stored next to the recap). */
export interface SharePreview {
  title: string;
  description: string;
}

export interface ApiError {
  error: "bad_input" | "upstream" | "not_found" | "unavailable" | "rate_limited" | "too_big";
  message: string;
}
