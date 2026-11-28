import type { Book } from "../../shared/types";

export const DAY_MS = 86_400_000;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** "2026-11-24" -> Date (UTC). Only full dates; "2026-11" and "2026" return null. */
export function fullDate(iso: string | null | undefined): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return new Date(`${iso}T00:00:00Z`);
}

/** Any precision -> Date at the start of that period (UTC). */
export function looseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return null;
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export const days = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY_MS);

export function sum(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0);
}
export function mean(xs: number[]): number | null {
  return xs.length ? sum(xs) / xs.length : null;
}
export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function pearson(xs: number[], ys: number[]): number | null {
  if (xs.length < 4) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let num = 0, dx = 0, dy = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my);
    dx += (x - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  });
  return dx && dy ? num / Math.sqrt(dx * dy) : null;
}

export function countBy<T>(items: T[], key: (t: T) => string | null | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

export function topEntries(m: Map<string, number>, n = Infinity): [string, number][] {
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

export function maxBy<T>(items: T[], f: (t: T) => number | null | undefined): T | null {
  let best: T | null = null;
  let bv = -Infinity;
  for (const it of items) {
    const v = f(it);
    if (v != null && !Number.isNaN(v) && v > bv) {
      bv = v;
      best = it;
    }
  }
  return best;
}
export const minBy = <T>(items: T[], f: (t: T) => number | null | undefined) => maxBy(items, (t) => {
  const v = f(t);
  return v == null ? null : -v;
});

/** The reading session of `book` that ended in `year` (latest one if several). */
export function sessionInYear(book: Book, year: number) {
  return book.sessions
    .filter((s) => s.finished?.startsWith(String(year)))
    .sort((a, b) => (b.finished ?? "").localeCompare(a.finished ?? ""))[0] ?? null;
}

export function finishedOn(book: Book, year: number): string | null {
  return sessionInYear(book, year)?.finished ?? null;
}

/** Days spent on the book this year (inclusive), only with full start and finish dates. */
export function readingDays(book: Book, year: number): number | null {
  const s = sessionInYear(book, year);
  const a = fullDate(s?.started);
  const b = fullDate(s?.finished);
  if (!a || !b || b < a) return null;
  return days(a, b) + 1;
}

/** Normalized key to recognise the same book across editions/translations: title + author surname. */
export function workKey(b: Pick<Book, "title" | "author">): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[:(].*$/, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const surname = norm(b.author).split(" ").at(-1) ?? "";
  return `${norm(b.title)}|${surname}`;
}

export function pubYear(b: Book, firstPublished?: number | null): number | null {
  if (firstPublished != null) {
    const y = new Date(firstPublished).getUTCFullYear();
    if (y > -3000 && y < 3000) return y;
  }
  return b.publishedYear;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (d) return `${d} ${MONTHS[m - 1]}`;
  if (m) return `${MONTHS_LONG[m - 1]} ${y}`;
  return String(y);
}

export type Formats = "Print" | "Ebook" | "Audiobook" | "Other";
export function formatGroup(f: string | null): Formats | null {
  if (!f) return null;
  if (/audio|audible|mp3/i.test(f)) return "Audiobook";
  if (/kindle|ebook|e-book|nook|digital/i.test(f)) return "Ebook";
  if (/paperback|hardcover|mass market|board|library binding|leather|spiral|bolsillo|tapa/i.test(f)) return "Print";
  return "Other";
}

/** "2019-03-04" -> "4 Mar 2019" (with year, for dates outside the recap year). */
export function fmtDateYear(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return [d || null, m ? MONTHS[m - 1] : null, y].filter(Boolean).join(" ");
}
