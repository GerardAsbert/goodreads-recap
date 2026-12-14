// Builds a recap from the reader's Goodreads export, enriching the year's books
// through our Worker: book pages (genres, language, cover, settings, awards) and
// Wikidata (author facts). Enrichment failures never break the recap; those stats
// just show as unavailable.

import type { ApiError, AuthorInfo, Book, BookDetails, SharePreview, ShelfInfo } from "../shared/types";
import { readInYear } from "../shared/year";
import type { Library } from "./csv";
import { readNextCandidates } from "./stats/extras";

export interface RecapData {
  user: { name: string | null };
  /** The recap year. With `all`, the latest year in the library (used for "as of" facts like living authors). */
  year: number;
  /** True for the "All years" recap: every read book, whatever its date. */
  all?: boolean;
  shelves: ShelfInfo[];
  /** Every book on the read shelf (all years). */
  readAll: Book[];
  /** Books finished in `year`. */
  books: Book[];
  /** Books added to Want to Read in `year`. */
  toReadAdded: Book[] | null;
  /** Everything on the Want to Read shelf (for "what to read next" and the friend blend). Missing in old shared links. */
  toRead?: Book[];
  /** The book that has been on Want to Read the longest (added by the end of `year`). Missing in old shared links. */
  toReadOldest?: Book | null;
  /** Books on a did-not-finish shelf added in `year` (null if there's no such shelf). */
  dnf: Book[] | null;
  details: Record<string, BookDetails | null>;
  /** Keyed by authorKey(book). */
  authors: Record<string, AuthorInfo | null>;
  /** `busy`: Goodreads or Wikidata was refusing requests, so trying again in a few minutes should fill the gaps. */
  enrichment: { books: "ok" | "partial" | "failed"; authors: "ok" | "failed"; busy?: boolean };
}

export class LoadError extends Error {
  constructor(public code: ApiError["error"], message: string, public busy = false) {
    super(message);
  }
}

export type Stage = { key: "books"; done: number; total: number } | { key: "authors" } | { key: "writing" };
export type Progress = (stage: Stage, fraction: number) => void;

/** Authors are keyed by normalized name, so books from any year line up. */
export const authorKey = (b: Pick<Book, "author">) =>
  b.author.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => null)) as T | ApiError | null;
  if (!res.ok || !body || (typeof body === "object" && "error" in (body as object))) {
    const err = body && typeof body === "object" && "error" in (body as object) ? (body as ApiError) : null;
    throw new LoadError(err?.error ?? "upstream", err?.message ?? `Request failed (${res.status}).`);
  }
  return body as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * For the book and author lookups. If the Worker says "slow down" (this visitor has asked for
 * many new books in a short time), wait as long as it asks and try again instead of leaving
 * gaps. `busy` is true when Goodreads or Wikidata is refusing requests right now.
 */
async function getEnrichment<T>(url: string, init?: RequestInit): Promise<{ body: T; busy: boolean }> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    const busy = res.headers.has("X-Busy");
    const body = (await res.json().catch(() => null)) as T | ApiError | null;
    if (res.status === 429 && attempt < 4) {
      await sleep((Number(res.headers.get("Retry-After")) || 15) * 1000);
      continue;
    }
    if (!res.ok || !body || (typeof body === "object" && "error" in (body as object))) {
      const err = body && typeof body === "object" && "error" in (body as object) ? (body as ApiError) : null;
      throw new LoadError(err?.error ?? "upstream", err?.message ?? `Request failed (${res.status}).`, busy);
    }
    return { body: body as T, busy };
  }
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

const DNF_SHELF = /^(did-not-finish|dnf|abandon(ed)?|abandonats?|abandonados?|deixats?|no-acabats?|not-finished|unfinished)$/i;

export async function buildRecap(library: Library, which: number | "all", name: string | null, onProgress: Progress = () => {}): Promise<RecapData> {
  const all = which === "all";
  const year = all ? Math.max(...library.years, new Date().getFullYear()) : which;
  const readAll = library.books.filter((b) => b.shelf === "read");
  const inYear = all ? readAll : readAll.filter((b) => readInYear(b, year));
  const added = (b: Book) => all || b.dateAdded?.startsWith(String(year));
  const dnfShelf = library.shelves.find((s) => DNF_SHELF.test(s.slug));

  // Book pages: 4 per request, 3 requests at a time. Also the best "read next" candidates,
  // whose genres sharpen the ranking (only a dozen, to stay light on the Goodreads cache).
  const details: Record<string, BookDetails | null> = {};
  const toRead = library.books.filter((b) => b.shelves.includes("to-read") && b.shelf !== "read");
  const candidates = readNextCandidates(toRead, readAll, 12);
  const ids = [...new Set([...inYear, ...candidates].map((b) => b.bookId))];
  const chunks = Array.from({ length: Math.ceil(ids.length / 4) }, (_, i) => ids.slice(i * 4, i * 4 + 4));
  // Only the recap's own books count towards "details couldn't be loaded".
  const yearIds = new Set(inYear.map((b) => b.bookId));
  let failedBooks = 0;
  let busy = false;
  onProgress({ key: "books", done: 0, total: ids.length }, 0.05);
  await pool(
    chunks.map((chunk) => async () => {
      try {
        const got = await getEnrichment<(BookDetails | null)[]>(`/api/books?ids=${chunk.join(",")}`);
        const res = got.body;
        if (got.busy) busy = true;
        chunk.forEach((id, i) => {
          details[id] = res[i] ?? null;
          if (!res[i] && yearIds.has(id)) failedBooks++;
        });
      } catch (e) {
        if (e instanceof LoadError && e.busy) busy = true;
        chunk.forEach((id) => (details[id] = null));
        failedBooks += chunk.filter((id) => yearIds.has(id)).length;
      }
    }),
    3,
    (n) => onProgress({ key: "books", done: Math.min(n * 4, ids.length), total: ids.length }, 0.05 + 0.75 * (n / Math.max(chunks.length, 1)))
  );

  // Fill in what the export doesn't have: cover, author ID, number of ratings.
  const enrich = (b: Book): Book => {
    const d = details[b.bookId];
    if (!d) return b;
    return {
      ...b,
      cover: d.cover ?? b.cover,
      authorId: d.authorId ?? b.authorId,
      numRatings: d.ratingsCount ?? b.numRatings,
      pages: b.pages ?? d.pages ?? null,
    };
  };
  const books = inYear.map(enrich);
  const byId = new Map(books.map((b) => [b.bookId, b]));
  const readAllEnriched = readAll.map((b) => byId.get(b.bookId) ?? b);
  const byIdAll = new Map(candidates.map((b) => [b.bookId, enrich(b)]));

  onProgress({ key: "authors" }, 0.85);
  const authorList = new Map<string, { goodreadsId: string | null; name: string }>();
  for (const b of books) authorList.set(authorKey(b), { goodreadsId: b.authorId, name: b.author });
  const authors: Record<string, AuthorInfo | null> = {};
  let authorsOk = true;
  const entries = [...authorList.entries()];
  for (let i = 0; i < entries.length; i += 60) {
    const slice = entries.slice(i, i + 60);
    try {
      const { body: res } = await getEnrichment<(AuthorInfo | null)[]>("/api/authors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(slice.map(([, a]) => a)),
      });
      slice.forEach(([k], j) => (authors[k] = res[j] ?? null));
    } catch (e) {
      if (e instanceof LoadError && e.busy) busy = true;
      authorsOk = false;
      slice.forEach(([k]) => (authors[k] = null));
    }
  }

  onProgress({ key: "writing" }, 1);
  return {
    user: { name },
    year,
    all,
    shelves: library.shelves,
    readAll: readAllEnriched,
    books,
    toRead: toRead.map((b) => byIdAll.get(b.bookId) ?? b),
    toReadAdded: all ? null : library.books.filter((b) => b.shelves.includes("to-read") && added(b)),
    toReadOldest:
      library.books
        .filter((b) => b.shelves.includes("to-read") && b.dateAdded && (all || b.dateAdded.slice(0, 4) <= String(year)))
        .sort((a, b) => a.dateAdded!.localeCompare(b.dateAdded!))[0] ?? null,
    dnf: dnfShelf ? library.books.filter((b) => b.shelves.includes(dnfShelf.slug) && added(b)) : null,
    details,
    authors,
    enrichment: {
      books: failedBooks === 0 ? "ok" : failedBooks >= yearIds.size ? "failed" : "partial",
      authors: authorsOk ? "ok" : "failed",
      ...(busy ? { busy: true } : {}),
    },
  };
}

/**
 * Stores a snapshot of the recap so it can be opened from a link.
 * Reviews are kept only for the recap year; private notes are never read from the export.
 */
export async function shareRecap(data: RecapData, preview: SharePreview): Promise<string> {
  const snapshot: RecapData = {
    ...data,
    readAll: data.readAll.map((b) => (data.all || readInYear(b, data.year) ? b : { ...b, review: null })),
    toReadAdded: data.toReadAdded?.map((b) => ({ ...b, review: null })) ?? null,
    toReadOldest: data.toReadOldest ? { ...data.toReadOldest, review: null } : null,
    toRead: data.toRead?.map((b) => ({ ...b, review: null })),
    dnf: data.dnf?.map((b) => ({ ...b, review: null })) ?? null,
  };
  const json = JSON.stringify({ ...snapshot, preview });
  // Recaps shrink to a fraction of their size gzipped, which keeps big libraries under the limit.
  const gz = await gzip(json);
  const { id } = await getJson<{ id: string }>("/api/share", {
    method: "POST",
    headers: { "Content-Type": gz ? "application/gzip" : "application/json" },
    body: gz ?? json,
  });
  return id;
}

async function gzip(text: string): Promise<Blob | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    return await new Response(stream).blob();
  } catch {
    return null;
  }
}

export function loadShared(id: string): Promise<RecapData> {
  return getJson<RecapData>(`/api/share/${encodeURIComponent(id)}`);
}
