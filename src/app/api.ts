// Loads everything the recap needs, through our Worker (/api/*).
// Order: read shelf (all of it, for "first-time authors" and last-year comparisons),
// then the year's books get enriched with their book pages and Wikidata authors.
// Enrichment failures never break the recap; those stats just show as unavailable.

import type { ApiError, AuthorInfo, Book, BookDetails, Profile, ShelfInfo, ShelfPage } from "../shared/types";
import { readInYear } from "../shared/year";

export interface RecapData {
  user: ShelfPage["user"];
  year: number;
  profile: Profile | null;
  shelves: ShelfInfo[];
  /** Every book on the read shelf (all years). */
  readAll: Book[];
  /** Books finished in `year`. */
  books: Book[];
  /** Books added to the to-read shelf in `year` (null if it couldn't be loaded). */
  toReadAdded: Book[] | null;
  /** Books on a did-not-finish shelf that were shelved or read in `year` (null if there's no such shelf). */
  dnf: Book[] | null;
  details: Record<string, BookDetails | null>;
  /** Keyed by authorKey(book). */
  authors: Record<string, AuthorInfo | null>;
  enrichment: { books: "ok" | "partial" | "failed"; authors: "ok" | "failed" };
}

export class LoadError extends Error {
  constructor(public code: ApiError["error"], message: string) {
    super(message);
  }
}

export type Progress = (stage: string, fraction: number) => void;

export const authorKey = (b: Pick<Book, "authorId" | "author">) => b.authorId ?? `name:${b.author}`;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => null)) as T | ApiError | null;
  if (!res.ok || !body || (typeof body === "object" && body !== null && "error" in (body as object))) {
    const err = body && typeof body === "object" && "error" in (body as object) ? (body as ApiError) : null;
    throw new LoadError(err?.error ?? "upstream", err?.message ?? `Request failed (${res.status}).`);
  }
  return body as T;
}

/** Runs `tasks` with at most `limit` in flight. */
async function pool<T>(tasks: (() => Promise<T>)[], limit: number, onDone?: (n: number) => void): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await tasks[i]();
        onDone?.(++done);
      }
    })
  );
  return out;
}

const shelfUrl = (user: string, shelf: string, page: number, sort = "date_read") =>
  `/api/shelf?user=${encodeURIComponent(user)}&shelf=${encodeURIComponent(shelf)}&sort=${sort}&page=${page}`;

/** Loads a whole shelf: page 1 first, then the rest in parallel. */
export async function loadWholeShelf(
  user: string,
  shelf = "read",
  onPage?: (loaded: number, total: number) => void,
  maxPages = 60
): Promise<{ first: ShelfPage; books: Book[] }> {
  const first = await getJson<ShelfPage>(shelfUrl(user, shelf, 1));
  const perPage = Math.max(first.books.length, 1);
  const total = first.shelfTotal ?? perPage;
  const pages = first.hasNext ? Math.min(Math.ceil(total / perPage), maxPages) : 1;
  onPage?.(1, pages);
  const rest = await pool(
    Array.from({ length: pages - 1 }, (_, i) => () => getJson<ShelfPage>(shelfUrl(user, shelf, i + 2))),
    4,
    (n) => onPage?.(n + 1, pages)
  );
  const seen = new Map<string, Book>();
  for (const p of [first, ...rest]) for (const b of p.books) seen.set(b.reviewId, b);
  return { first, books: [...seen.values()] };
}

async function loadAddedInYear(user: string, shelf: string, year: number, maxPages = 15): Promise<Book[]> {
  const out: Book[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const p = await getJson<ShelfPage>(shelfUrl(user, shelf, page, "date_added"));
    for (const b of p.books) if (b.dateAdded?.startsWith(String(year))) out.push(b);
    const oldest = p.books.map((b) => b.dateAdded ?? "").filter(Boolean).sort()[0];
    if (!p.hasNext || p.books.length === 0 || (oldest && Number(oldest.slice(0, 4)) < year)) break;
  }
  return out;
}

const DNF_SHELF = /^(did-not-finish|dnf|abandon|abandoned|abandonats?|abandonados?|deixats?|no-acabats?|not-finished|unfinished)$/i;

export async function loadRecap(user: string, year: number, onProgress: Progress = () => {}): Promise<RecapData> {
  onProgress("Opening the shelf", 0.02);
  const profileP = getJson<Profile>(`/api/profile?user=${encodeURIComponent(user)}&year=${year}`).catch(() => null);
  const { first, books: readAll } = await loadWholeShelf(user, "read", (loaded, total) =>
    onProgress(`Reading the shelf (page ${loaded} of ${total})`, 0.05 + 0.35 * (loaded / total))
  );
  const books = readAll.filter((b) => readInYear(b, year));

  onProgress("Checking the other shelves", 0.42);
  const dnfShelf = first.shelves.find((s) => DNF_SHELF.test(s.slug) && (s.count ?? 1) > 0);
  const [toReadAdded, dnf] = await Promise.all([
    loadAddedInYear(user, "to-read", year).catch(() => null),
    dnfShelf
      ? loadWholeShelf(user, dnfShelf.slug, undefined, 5)
          .then(({ books: bs }) => bs.filter((b) => b.dateAdded?.startsWith(String(year)) || readInYear(b, year) || b.sessions.some((s) => s.started?.startsWith(String(year)))))
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  // Book pages: 4 per request, 3 requests at a time.
  const details: Record<string, BookDetails | null> = {};
  const ids = [...new Set(books.map((b) => b.bookId))];
  const chunks = Array.from({ length: Math.ceil(ids.length / 4) }, (_, i) => ids.slice(i * 4, i * 4 + 4));
  let failedBooks = 0;
  await pool(
    chunks.map((chunk) => async () => {
      try {
        const res = await getJson<(BookDetails | null)[]>(`/api/books?ids=${chunk.join(",")}`);
        chunk.forEach((id, i) => {
          details[id] = res[i] ?? null;
          if (!res[i]) failedBooks++;
        });
      } catch {
        chunk.forEach((id) => (details[id] = null));
        failedBooks += chunk.length;
      }
    }),
    3,
    (n) => onProgress(`Opening each book (${Math.min(n * 4, ids.length)} of ${ids.length})`, 0.45 + 0.35 * (n / Math.max(chunks.length, 1)))
  );

  // Authors: prefer the author ID from the book page, else the shelf's.
  onProgress("Looking up the authors", 0.85);
  const authorList = new Map<string, { goodreadsId: string | null; name: string }>();
  for (const b of books) {
    const id = b.authorId ?? details[b.bookId]?.authorId ?? null;
    authorList.set(authorKey(b), { goodreadsId: id, name: b.author });
  }
  const authors: Record<string, AuthorInfo | null> = {};
  let authorsOk = true;
  const entries = [...authorList.entries()];
  for (let i = 0; i < entries.length; i += 60) {
    const slice = entries.slice(i, i + 60);
    try {
      const res = await getJson<(AuthorInfo | null)[]>("/api/authors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(slice.map(([, a]) => a)),
      });
      slice.forEach(([k], j) => (authors[k] = res[j] ?? null));
    } catch {
      authorsOk = false;
      slice.forEach(([k]) => (authors[k] = null));
    }
  }

  onProgress("Writing your recap", 1);
  return {
    user: first.user,
    year,
    profile: await profileP,
    shelves: first.shelves,
    readAll,
    books,
    toReadAdded,
    dnf,
    details,
    authors,
    enrichment: {
      books: failedBooks === 0 ? "ok" : failedBooks >= ids.length ? "failed" : "partial",
      authors: authorsOk ? "ok" : "failed",
    },
  };
}
