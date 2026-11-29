// Newer chapters: reading bingo, what to read next, how your taste changed, and the friend blend.
// Pure functions like the rest of the stats: no fetching, no DOM.

import type { Book, BookDetails } from "../../shared/types";
import type { RecapData } from "../api";
import { authorKey } from "../api";
import { finishedYears } from "../../shared/year";
import { placeCountry } from "../lib/countries";
import { GENERIC_GENRES, bookLanguages } from "./index";
import { countBy, days, formatGroup, fullDate, mean, median, pubYear, readingDays, sessionInYear, sum, topEntries, workKey } from "./util";

const scope = (data: RecapData) => (data.all ? null : data.year);
const topGenres = (d: BookDetails | null | undefined) => (d?.genres ?? []).filter((g) => !GENERIC_GENRES.has(g)).slice(0, 3);
const hasGenre = (d: BookDetails | null | undefined, ...names: string[]) => topGenres(d).some((g) => names.includes(g)) || (d?.genres ?? []).slice(0, 5).some((g) => names.includes(g));

// ───────────────────────────── Reading bingo ─────────────────────────────

/** The 24 squares, in card order. The free square sits in the middle. */
export const BINGO_SQUARES = [
  "long", "short", "old", "fresh", "translated",
  "unknownLang", "woman", "youngAuthor", "lateAuthor", "seriesLater",
  "award", "hidden", /* free */ "everyone", "invented",
  "fiveStars", "lowStars", "oneDay", "slow", "waited",
  "reread", "audio", "nonfiction", "graphic", "review",
] as const;
export type BingoSquare = (typeof BINGO_SQUARES)[number] | "free";

export function bingo(data: RecapData) {
  const year = scope(data);
  const author = (b: Book) => data.authors[authorKey(b)] ?? null;
  const det = (b: Book) => data.details[b.bookId];
  const langs = data.books.map((b) => ({ b, ...bookLanguages(b, det(b), author(b)) }));
  const readIn = new Set(langs.map((l) => l.read).filter(Boolean));
  const finishYear = (b: Book) => (year ?? Math.max(...finishedYears(b), 0)) || null;
  const authorAge = (b: Book) => {
    const a = author(b);
    const py = pubYear(b, det(b)?.firstPublished);
    if (!a?.birthYear || py == null) return null;
    if (a.deathYear != null && py > a.deathYear) return null;
    const age = py - a.birthYear;
    return age >= 8 && age <= 105 ? age : null;
  };
  const tests: Record<(typeof BINGO_SQUARES)[number], (b: Book) => boolean> = {
    long: (b) => (b.pages ?? 0) > 500,
    short: (b) => !!b.pages && b.pages < 150,
    old: (b) => (pubYear(b, det(b)?.firstPublished) ?? 9999) < 1900,
    fresh: (b) => {
      const py = pubYear(b, det(b)?.firstPublished);
      const fy = finishYear(b);
      return py != null && fy != null && fy - py <= 1 && fy - py >= 0;
    },
    translated: (b) => langs.find((l) => l.b === b)?.translated === true,
    unknownLang: (b) => {
      const o = langs.find((l) => l.b === b)?.original;
      return !!o && !readIn.has(o);
    },
    woman: (b) => author(b)?.gender === "female",
    youngAuthor: (b) => (authorAge(b) ?? 99) < 30,
    lateAuthor: (b) => {
      const a = author(b);
      return a?.deathYear != null && a.deathYear < (finishYear(b) ?? data.year) - 50;
    },
    seriesLater: (b) => Number(b.series?.number) >= 3,
    award: (b) => (det(b)?.awards ?? []).some((a) => a.won),
    hidden: (b) => b.numRatings != null && b.numRatings < 1000,
    everyone: (b) => (b.numRatings ?? 0) >= 500_000,
    invented: (b) => (det(b)?.places ?? []).some((p) => !placeCountry(p)),
    fiveStars: (b) => (b.rating ?? 0) >= 5,
    lowStars: (b) => b.rating != null && b.rating > 0 && b.rating <= 2,
    oneDay: (b) => readingDays(b, year) === 1,
    slow: (b) => (readingDays(b, year) ?? 0) > 31,
    waited: (b) => {
      const added = fullDate(b.dateAdded);
      const s = sessionInYear(b, year);
      const began = fullDate(s?.started) ?? fullDate(s?.finished);
      return !!added && !!began && days(added, began) > 365;
    },
    reread: (b) => (b.readCount ?? 1) > 1,
    audio: (b) => formatGroup(b.format) === "audiobook",
    nonfiction: (b) => hasGenre(det(b), "Nonfiction", "Biography", "Memoir", "History", "Essays", "Science", "Philosophy"),
    graphic: (b) => hasGenre(det(b), "Graphic Novels", "Comics", "Manga", "Graphic Novels Comics"),
    review: (b) => !!b.review && b.review.trim().split(/\s+/).length >= 20,
  };
  const order = (b: Book) => sessionInYear(b, year)?.finished ?? "";
  const books = [...data.books].sort((a, b) => order(a).localeCompare(order(b)));
  const squares: { id: BingoSquare; books: Book[] }[] = BINGO_SQUARES.map((id) => ({ id, books: books.filter(tests[id]) }));
  squares.splice(12, 0, { id: "free", books: [] });
  const filled = squares.map((s) => s.id === "free" || s.books.length > 0);
  const lines: number[][] = [];
  for (let i = 0; i < 5; i++) {
    lines.push([0, 1, 2, 3, 4].map((j) => i * 5 + j));
    lines.push([0, 1, 2, 3, 4].map((j) => j * 5 + i));
  }
  lines.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  const bingos = lines.filter((l) => l.every((i) => filled[i]));
  const inBingo = new Set(bingos.flat());
  return {
    squares: squares.map((s, i) => ({ ...s, filled: filled[i], inBingo: inBingo.has(i) })),
    filled: filled.filter(Boolean).length - 1,
    bingos: bingos.length,
    blackout: filled.every(Boolean),
  };
}

// ───────────────────────────── What to read next ─────────────────────────────

export type NextReason =
  | { kind: "series"; series: string; after: number }
  | { kind: "author"; author: string; avg: number; count: number }
  | { kind: "genre"; genre: string; count: number; avg: number | null }
  | { kind: "loved"; avg: number }
  | { kind: "waiting"; since: string };

const seriesNo = (b: Book) => {
  const n = Number(b.series?.number);
  return Number.isFinite(n) ? n : null;
};

/** Scores from the export alone: series, authors you rate highly, Goodreads ratings, time waiting. */
function quickScore(b: Book, read: Book[]): { score: number; reasons: NextReason[] } {
  const reasons: NextReason[] = [];
  let score = 0;
  if (b.series && seriesNo(b) != null) {
    const sameSeries = read.filter((r) => r.series?.name === b.series!.name).map(seriesNo).filter((n): n is number => n != null);
    if (sameSeries.length) {
      const max = Math.max(...sameSeries);
      if (seriesNo(b)! === Math.floor(max) + 1) {
        score += 6;
        reasons.push({ kind: "series", series: b.series.name, after: max });
      } else if (seriesNo(b)! > max) score += 1;
    } else if (seriesNo(b)! > 1.5) score -= 2; // book 3 of a series you haven't started
  }
  const byAuthor = read.filter((r) => authorKey(r) === authorKey(b) && r.rating);
  const avg = mean(byAuthor.map((r) => r.rating!));
  if (avg != null) {
    if (avg >= 3.75) {
      score += 2 * (avg - 3) + 0.3 * Math.min(byAuthor.length, 3);
      reasons.push({ kind: "author", author: b.author, avg, count: byAuthor.length });
    } else if (avg < 3) score -= 2;
  }
  if (b.avgRating) {
    score += Math.max(-1, Math.min(1.2, 2 * (b.avgRating - 3.9)));
    if (b.avgRating >= 4.25 && (b.numRatings ?? 0) >= 1000) reasons.push({ kind: "loved", avg: b.avgRating });
  }
  const added = fullDate(b.dateAdded);
  if (added) {
    const years = days(added, new Date()) / 365;
    score += 0.15 * Math.min(years, 6);
    if (years >= 2) reasons.push({ kind: "waiting", since: b.dateAdded! });
  }
  return { score, reasons };
}

/** The Want to Read books worth fetching details for (genres refine the ranking). */
export function readNextCandidates(toRead: Book[], read: Book[], n = 12): Book[] {
  const readKeys = new Set(read.map(workKey));
  return toRead
    .filter((b) => !readKeys.has(workKey(b)))
    .map((b) => ({ b, s: quickScore(b, read).score }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.b);
}

export function readNext(data: RecapData, n = 5) {
  const toRead = data.toRead ?? [];
  if (!toRead.length) return [];
  const read = data.readAll;
  // Your taste in genres, from the books in this recap that have them.
  const genreStats = new Map<string, { count: number; ratings: number[] }>();
  for (const b of data.books)
    for (const g of topGenres(data.details[b.bookId])) {
      const e = genreStats.get(g) ?? { count: 0, ratings: [] };
      e.count++;
      if (b.rating) e.ratings.push(b.rating);
      genreStats.set(g, e);
    }
  const withGenres = data.books.filter((b) => topGenres(data.details[b.bookId]).length).length || 1;
  const genreWeight = (g: string) => {
    const e = genreStats.get(g);
    if (!e) return 0;
    const avg = mean(e.ratings);
    return (e.count / withGenres) * (avg == null ? 1 : Math.max(0, avg - 2.5));
  };
  const candidates = readNextCandidates(toRead, read, 12);
  return candidates
    .map((b) => {
      const q = quickScore(b, read);
      const gs = topGenres(data.details[b.bookId]);
      const best = gs.map((g) => ({ g, w: genreWeight(g) })).sort((a, b) => b.w - a.w)[0];
      const genreScore = Math.min(3, sum(gs.map(genreWeight)) * 4);
      const reasons = [...q.reasons];
      const bestStats = best && best.w > 0 ? genreStats.get(best.g)! : null;
      // Only worth saying if you actually like the genre.
      if (best && bestStats && (mean(bestStats.ratings) ?? 4) >= 3.6) {
        const e = bestStats;
        reasons.push({ kind: "genre", genre: best.g, count: e.count, avg: mean(e.ratings) });
      }
      const rank: Record<NextReason["kind"], number> = { series: 0, author: 1, genre: 2, loved: 3, waiting: 4 };
      reasons.sort((a, b) => rank[a.kind] - rank[b.kind]);
      return { book: b, score: q.score + genreScore, reasons: reasons.slice(0, 2) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

// ───────────────────────────── How your taste changed ─────────────────────────────

export type TrendKey = "pages" | "age" | "translated" | "women" | "rating";

export function tasteChange(data: RecapData) {
  if (!data.all) return null;
  const det = (b: Book) => data.details[b.bookId];
  const author = (b: Book) => data.authors[authorKey(b)] ?? null;
  const byYear = new Map<number, Book[]>();
  for (const b of data.books) for (const y of new Set(finishedYears(b))) byYear.set(y, [...(byYear.get(y) ?? []), b]);
  const years = [...byYear.keys()].sort((a, b) => a - b);
  if (years.length < 2) return null;

  const metric: Record<TrendKey, (bs: Book[], year: number) => number | null> = {
    pages: (bs) => mean(bs.map((b) => b.pages).filter((p): p is number => !!p)),
    age: (bs, y) => median(bs.map((b) => pubYear(b, det(b)?.firstPublished)).filter((p): p is number => p != null).map((p) => y - p)),
    translated: (bs) => {
      const known = bs.map((b) => bookLanguages(b, det(b), author(b)).translated).filter((t): t is boolean => t != null);
      return known.length ? known.filter(Boolean).length / known.length : null;
    },
    women: (bs) => {
      const known = bs.map((b) => author(b)?.gender).filter((g) => g === "female" || g === "male" || g === "non-binary");
      return known.length ? known.filter((g) => g === "female").length / known.length : null;
    },
    rating: (bs) => mean(bs.map((b) => b.rating).filter((r): r is number => !!r)),
  };

  // "Then" and "now": the first and last active years, each widened (without overlapping)
  // until it has at least 5 books.
  const count = (y: number) => byYear.get(y)!.length;
  let a = 0, b = years.length - 1;
  let nThen = count(years[0]), nNow = count(years[b]);
  while (a + 1 < b && (nThen < 5 || nNow < 5)) {
    if (nThen < 5 && (nThen <= nNow || nNow >= 5)) nThen += count(years[++a]);
    else nNow += count(years[--b]);
  }
  const thenYears = years.slice(0, a + 1);
  const nowYears = years.slice(b);
  // Fewer than 3 books on either side would be noise, not a trend.
  if (nThen < 3 || nNow < 3) return null;
  const pool = (ys: number[]) => ys.flatMap((y) => byYear.get(y)!.map((b) => ({ b, y })));
  const at = (key: TrendKey, ys: number[]) => {
    const rows = pool(ys);
    if (key === "age") return median(rows.map(({ b, y }) => { const p = pubYear(b, det(b)?.firstPublished); return p == null ? null : y - p; }).filter((x): x is number => x != null));
    return metric[key](rows.map((r) => r.b), ys.at(-1)!);
  };
  const scale: Record<TrendKey, number> = { pages: 120, age: 25, translated: 0.25, women: 0.25, rating: 0.6 };
  const trends = (Object.keys(metric) as TrendKey[])
    .map((key) => {
      const then = at(key, thenYears);
      const now = at(key, nowYears);
      return {
        key,
        then,
        now,
        perYear: years.map((y) => ({ year: y, value: byYear.get(y)!.length >= 2 ? metric[key](byYear.get(y)!, y) : null })),
        strength: then != null && now != null ? (now - then) / scale[key] : 0,
      };
    })
    .filter((t) => t.then != null && t.now != null);

  // Genres: share of each year's books, for the genres you read most overall.
  const share = (bs: Book[], g: string) => {
    const known = bs.filter((b) => topGenres(det(b)).length);
    return known.length ? known.filter((b) => topGenres(det(b)).includes(g)).length / known.length : 0;
  };
  const allCounts = new Map<string, number>();
  for (const b of data.books) for (const g of topGenres(det(b))) allCounts.set(g, (allCounts.get(g) ?? 0) + 1);
  const top = topEntries(allCounts, 7).map(([g]) => g);
  const genreRows = top.map((g) => ({ genre: g, values: years.map((y) => share(byYear.get(y)!, g)), counts: years.map((y) => byYear.get(y)!.filter((b) => topGenres(det(b)).includes(g)).length) }));
  const thenBooks = pool(thenYears).map((r) => r.b);
  const nowBooks = pool(nowYears).map((r) => r.b);
  const shifts = [...allCounts.keys()]
    .filter((g) => allCounts.get(g)! >= 3)
    .map((g) => ({ genre: g, delta: share(nowBooks, g) - share(thenBooks, g) }))
    .sort((a, b) => b.delta - a.delta);
  return {
    years,
    thenYears,
    nowYears,
    trends,
    biggest: [...trends].filter((t) => Math.abs(t.strength) >= 0.25).sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength)).slice(0, 2),
    genreRows,
    rising: shifts.filter((s) => s.delta >= 0.08).slice(0, 3),
    fading: shifts.filter((s) => s.delta <= -0.08).reverse().slice(0, 3),
  };
}

// ───────────────────────────── Book blend ─────────────────────────────

export interface Reader {
  read: Book[];
  toRead: Book[] | null;
}

export function blend(me: Reader, them: Reader) {
  const keys = (bs: Book[]) => new Map(bs.map((b) => [workKey(b), b]));
  const myRead = keys(me.read), theirRead = keys(them.read);
  const myList = me.toRead ? keys(me.toRead) : null;
  const theirList = them.toRead ? keys(them.toRead) : null;
  const loved = (bs: Book[], list: Map<string, Book> | null, notRead: Map<string, Book>) =>
    list
      ? bs
          .filter((b) => (b.rating ?? 0) >= 4 && list.has(workKey(b)) && !notRead.has(workKey(b)))
          .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
          .slice(0, 6)
      : null;
  const buddy = myList && theirList ? [...myList.entries()].filter(([k]) => theirList.has(k) && !myRead.has(k) && !theirRead.has(k)).map(([, b]) => b).slice(0, 8) : null;

  const authorsOf = (bs: Book[]) => countBy(bs, authorKey);
  const mine = authorsOf(me.read), theirs = authorsOf(them.read);
  const names = new Map(me.read.map((b) => [authorKey(b), b.author]));
  const sharedAuthors = [...mine.keys()]
    .filter((k) => theirs.has(k))
    .map((k) => ({ name: names.get(k)!, mine: mine.get(k)!, theirs: theirs.get(k)! }))
    .sort((a, b) => b.mine + b.theirs - (a.mine + a.theirs))
    .slice(0, 8);

  const profile = (bs: Book[]) => ({
    books: bs.length,
    pages: sum(bs.map((b) => b.pages ?? 0)),
    avgPages: mean(bs.map((b) => b.pages).filter((p): p is number => !!p)),
    avgRating: mean(bs.map((b) => b.rating).filter((r): r is number => !!r)),
    fiveStars: bs.filter((b) => b.rating === 5).length,
    medianYear: median(bs.map((b) => b.publishedYear).filter((y): y is number => y != null)),
  });
  return {
    theirFavesOnMyList: loved(them.read, myList, myRead),
    myFavesOnTheirList: loved(me.read, theirList, theirRead),
    buddy,
    sharedAuthors,
    me: profile(me.read),
    them: profile(them.read),
  };
}
