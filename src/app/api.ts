import type { ApiError, Book, ShelfPage } from "../shared/types";
import { pageIsPastYear, readInYear } from "../shared/year";

export interface YearData {
  user: ShelfPage["user"];
  year: number;
  shelfTotal: number | null;
  books: Book[];
}

export class LoadError extends Error {
  constructor(public code: ApiError["error"], message: string) {
    super(message);
  }
}

const MAX_PAGES = 60;

/**
 * Walks the read shelf (newest first) one page at a time through our Worker,
 * keeping the books finished in `year`, and stops once it's past that year.
 */
export async function loadYear(
  userId: string,
  year: number,
  onProgress?: (page: number, found: number) => void
): Promise<YearData> {
  const books = new Map<string, Book>();
  let first: ShelfPage | null = null;

  for (let page = 1; page <= MAX_PAGES; page++) {
    onProgress?.(page, books.size);
    const res = await fetch(`/api/shelf?user=${encodeURIComponent(userId)}&page=${page}`);
    const body = (await res.json().catch(() => null)) as ShelfPage | ApiError | null;
    if (!res.ok || !body || "error" in body) {
      const err = body && "error" in body ? body : null;
      throw new LoadError(err?.error ?? "upstream", err?.message ?? `Request failed (${res.status}).`);
    }
    first ??= body;
    for (const b of body.books) if (readInYear(b, year)) books.set(b.reviewId, b);
    if (!body.hasNext || body.books.length === 0 || pageIsPastYear(body.books, year)) break;
  }

  return {
    user: first!.user,
    year,
    shelfTotal: first!.shelfTotal,
    books: [...books.values()],
  };
}
