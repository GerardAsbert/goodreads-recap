// Turns the loaded shelf data into the numbers each chapter of the recap shows.
// Pure functions: no fetching, no DOM. Everything that can be missing is nullable,
// and each chapter's UI hides what isn't available.

import type { AuthorInfo, Book, BookDetails } from "../../shared/types";
import type { RecapData } from "../api";
import { authorKey } from "../api";
import { finishedYears, readInYear } from "../../shared/year";
import { isCountryName, placeCountry } from "../lib/countries";
import { bingo, readNext, tasteChange } from "./extras";
import {
  MONTHS, WEEKDAYS, countBy, days, finishedOn, formatGroup, fullDate, looseDate, maxBy, mean, median,
  minBy, pearson, pubYear, readingDays, sessionInYear, sum, topEntries, workKey, type Formats,
} from "./util";
import { STOPWORDS } from "./stopwords";
import { displayName, imprintOf, type Imprint } from "../lib/publishers";

export const WORDS_PER_PAGE = 275;
export const WORDS_PER_MINUTE = 250;

export interface BookRef {
  book: Book;
  value?: number;
  note?: string;
}


/** The year to filter by, or null for the "All years" recap. */
const scope = (data: RecapData) => (data.all ? null : data.year);

/** Books and pages per year, for every year that has a finished book (the "All years" recap). */
export function perYear(data: RecapData) {
  const years = new Map<number, { books: number; pages: number }>();
  for (const b of data.books) {
    for (const y of new Set(finishedYears(b))) {
      const e = years.get(y) ?? { books: 0, pages: 0 };
      e.books++;
      e.pages += b.pages ?? 0;
      years.set(y, e);
    }
  }
  const list = [...years.keys()].sort((a, b) => a - b);
  if (!list.length) return [];
  // Include empty years in between so the chart doesn't hide gaps.
  const out: { year: number; books: number; pages: number }[] = [];
  for (let y = list[0]; y <= list.at(-1)!; y++) out.push({ year: y, ...(years.get(y) ?? { books: 0, pages: 0 }) });
  return out;
}

// ───────────────────────────── 1. At a glance ─────────────────────────────

export function glance(data: RecapData) {
  const { books, readAll, year } = data;
  const pages = sum(books.map((b) => b.pages ?? 0));
  const words = pages * WORDS_PER_PAGE;
  const lastYear = data.all ? [] : readAll.filter((b) => readInYear(b, year - 1));
  const years = data.all ? perYear(data) : [];
  const busiest = years.length ? years.reduce((a, b) => (b.books > a.books ? b : a)) : null;
  const lastYearPages = sum(lastYear.map((b) => b.pages ?? 0));
  const stackCm = stackHeight(books);
  return {
    books: books.length,
    pages,
    missingPages: books.filter((b) => !b.pages).length,
    words,
    hours: Math.round(words / WORDS_PER_MINUTE / 60),
    stackCm,
    stackComparison: stackComparison(stackCm),
    lastYear: lastYear.length ? { books: lastYear.length, pages: lastYearPages } : null,
    years,
    activeYears: years.filter((y) => y.books > 0).length,
    busiestYear: busiest,
    undated: data.all ? books.filter((b) => finishedYears(b).length === 0).length : 0,
  };
}

/** Paper per page (a leaf of book paper is ~0.13 mm and holds two pages) and covers per book, in cm. */
const CM_PER_PAGE = 0.0065;
const HARDCOVER_CM = 0.5;
const SOFTCOVER_CM = 0.1;

/**
 * How tall the books would be stacked on top of each other, covers included. Books with no page
 * count on Goodreads count as a typical book from the same list, so they don't vanish from the pile.
 */
export function stackHeight(books: Book[]): number {
  const typical = median(books.map((b) => b.pages).filter((p): p is number => !!p)) ?? 300;
  return sum(books.map((b) => (b.pages || typical) * CM_PER_PAGE + (/hardcover|tapa dura|library binding|leather/i.test(b.format ?? "") ? HARDCOVER_CM : SOFTCOVER_CM)));
}

export const STACK_THINGS = [
  ["mug", 8],
  ["cat", 25],
  ["hydrant", 45],
  ["table", 75],
  ["guitar", 100],
  ["child", 140],
  ["adult", 175],
  ["doorway", 210],
  ["hoop", 300],
  ["giraffe", 550],
  ["house", 1000],
] as const;
export type StackThing = (typeof STACK_THINGS)[number][0];

/** The everyday object closest in height to the page stack, and how many of it. */
function stackComparison(cm: number): { thing: StackThing; ratio: number; kind: "times" | "percent" | "about" } {
  let best: (typeof STACK_THINGS)[number] = STACK_THINGS[0];
  for (const t of STACK_THINGS) if (Math.abs(Math.log(t[1] / cm)) < Math.abs(Math.log(best[1] / cm))) best = t;
  const ratio = cm / best[1];
  return { thing: best[0], ratio, kind: ratio > 1.4 ? "times" : ratio < 0.7 ? "percent" : "about" };
}

// ───────────────────────────── 2. Rhythm ─────────────────────────────

export interface Span {
  book: Book;
  start: Date;
  end: Date;
  /** True when the start date is only known to the month (or missing). */
  approximate: boolean;
}

export function rhythm(data: RecapData) {
  const { books, year } = data;
  const y = scope(data);
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const dec31 = new Date(Date.UTC(year, 11, 31));

  const perMonth = MONTHS.map((label, i) => {
    const bs = books.filter((b) => looseDate(finishedOn(b, y))?.getUTCMonth() === i);
    return { label, books: bs.length, pages: sum(bs.map((b) => b.pages ?? 0)) };
  });
  const active = perMonth.filter((m) => m.books > 0);
  const busiest = active.length ? active.reduce((a, b) => (b.books > a.books || (b.books === a.books && b.pages > a.pages) ? b : a)) : null;
  const quietest = perMonth.reduce((a, b) => (b.books < a.books ? b : a));

  // Timeline spans (clamped to the year).
  const spans: Span[] = [];
  for (const b of data.all ? [] : books) {
    const s = sessionInYear(b, year);
    const end = looseDate(s?.finished);
    if (!end) continue;
    let start = fullDate(s?.started);
    const approximate = !start;
    if (!start) start = end;
    if (start < jan1) start = jan1;
    if (start > end) start = end;
    spans.push({ book: b, start, end, approximate });
  }
  spans.sort((a, b) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime());

  // Longest gap between two consecutive finishes.
  const finishes = books
    .map((b) => ({ b, d: fullDate(finishedOn(b, y)) }))
    .filter((x): x is { b: Book; d: Date } => !!x.d)
    .sort((a, b) => a.d.getTime() - b.d.getTime());
  let gap: { days: number; before: Book; after: Book } | null = null;
  for (let i = 1; i < finishes.length; i++) {
    const g = days(finishes[i - 1].d, finishes[i].d);
    if (!gap || g > gap.days) gap = { days: g, before: finishes[i - 1].b, after: finishes[i].b };
  }

  // Speed.
  const timed = books
    .map((b) => ({ b, d: readingDays(b, y) }))
    .filter((x): x is { b: Book; d: number } => x.d != null);
  const withSpeed = timed.filter((x) => x.b.pages).map((x) => ({ ...x, ppd: x.b.pages! / x.d }));
  const fastest = maxBy(withSpeed, (x) => x.ppd);
  const slowest = maxBy(timed, (x) => x.d);
  const avgDays = mean(timed.map((x) => x.d));
  const firstHalf = data.all ? null : mean(withSpeed.filter((x) => (fullDate(finishedOn(x.b, year))?.getUTCMonth() ?? 0) < 6).map((x) => x.ppd));
  const secondHalf = data.all ? null : mean(withSpeed.filter((x) => (fullDate(finishedOn(x.b, year))?.getUTCMonth() ?? 0) >= 6).map((x) => x.ppd));

  // Juggling: most books open on the same day (exact-date spans only).
  let juggle = { count: 0, date: null as Date | null, books: [] as Book[] };
  const exact = spans.filter((s) => !s.approximate);
  for (let t = jan1.getTime(); t <= dec31.getTime(); t += 86_400_000) {
    const open = exact.filter((s) => s.start.getTime() <= t && s.end.getTime() >= t);
    if (open.length > juggle.count) juggle = { count: open.length, date: new Date(t), books: open.map((s) => s.book) };
  }

  // Weekday of finishing.
  const weekday = WEEKDAYS.map((label) => ({ label, books: 0 }));
  for (const f of finishes) weekday[(f.d.getUTCDay() + 6) % 7].books++;
  const weekendShare = finishes.length ? (weekday[5].books + weekday[6].books) / finishes.length : null;

  return {
    perMonth,
    busiest,
    quietest: quietest.books < (busiest?.books ?? 0) ? quietest : null,
    spans,
    gap,
    fastest: fastest ? { book: fastest.b, pagesPerDay: fastest.ppd, days: fastest.d } : null,
    slowest: slowest ? { book: slowest.b, days: slowest.d } : null,
    avgDays,
    pace: firstHalf != null && secondHalf != null ? { firstHalf, secondHalf } : null,
    juggle: juggle.count > 1 ? juggle : null,
    weekday,
    weekendShare,
  };
}

export const SEASONS = [
  { key: "winter", months: [11, 0, 1] },
  { key: "spring", months: [2, 3, 4] },
  { key: "summer", months: [5, 6, 7] },
  { key: "autumn", months: [8, 9, 10] },
] as const;

export function seasons(data: RecapData) {
  return SEASONS.map((s) => {
    const months: readonly number[] = s.months;
    const bs = data.books.filter((b) => months.includes(looseDate(finishedOn(b, scope(data)))?.getUTCMonth() ?? -1));
    const genre = topEntries(countBy(bs, (b) => data.details[b.bookId]?.genres[0]), 1)[0]?.[0] ?? null;
    return {
      key: s.key,
      books: bs.length,
      avgPages: mean(bs.filter((b) => b.pages).map((b) => b.pages!)),
      avgRating: mean(bs.filter((b) => b.rating).map((b) => b.rating!)),
      genre,
    };
  });
}

// ───────────────────────────── 3. Critic ─────────────────────────────

export function critic(data: RecapData) {
  const { books, year } = data;
  const rated = books.filter((b) => b.rating != null);
  const fractional = rated.some((b) => b.rating! % 1 !== 0);
  const step = fractional ? 0.5 : 1;
  const bins: { label: string; value: number; count: number }[] = [];
  for (let v = step; v <= 5 + 1e-9; v += step) bins.push({ label: String(v), value: v, count: 0 });
  for (const b of rated) {
    const v = Math.min(5, Math.max(step, Math.round(b.rating! / step) * step));
    bins[Math.round(v / step) - 1].count++;
  }

  const compared = rated.filter((b) => b.avgRating != null).map((b) => ({ book: b, diff: b.rating! - b.avgRating! }));
  const gap = mean(compared.map((c) => c.diff));
  const lovedMore = maxBy(compared, (c) => c.diff);
  const lovedLess = minBy(compared, (c) => c.diff);
  const gem = minBy(rated.filter((b) => b.rating! >= 4 && b.numRatings != null), (b) => b.numRatings);

  const withPages = rated.filter((b) => b.pages);
  const lengthCorr = pearson(withPages.map((b) => b.pages!), withPages.map((b) => b.rating!));

  const moodByMonth = MONTHS.map((label, i) => {
    const rs = rated.filter((b) => looseDate(finishedOn(b, scope(data)))?.getUTCMonth() === i).map((b) => b.rating!);
    return { label, avg: mean(rs), count: rs.length };
  });

  return {
    rated: rated.length,
    unrated: books.length - rated.length,
    average: mean(rated.map((b) => b.rating!)),
    crowdAverage: mean(compared.map((c) => c.book.avgRating!)),
    bins,
    gap,
    compared,
    lovedMore: lovedMore && lovedMore.diff > 0.25 ? lovedMore : null,
    lovedLess: lovedLess && lovedLess.diff < -0.25 ? lovedLess : null,
    gem: gem && gem.numRatings! < 50_000 ? gem : null,
    lengthCorr,
    fiveStars: rated.filter((b) => b.rating! >= 5).length,
    moodByMonth,
    byYear: data.all
      ? perYear(data).map((py) => {
          const rs = rated.filter((b) => finishedYears(b).includes(py.year)).map((b) => b.rating!);
          return { year: py.year, avg: mean(rs), count: rs.length };
        })
      : [],
  };
}

// ───────────────────────────── 4. The books ─────────────────────────────

export const LENGTHS = [
  { key: "short", max: 199 },
  { key: "medium", max: 399 },
  { key: "long", max: 599 },
  { key: "brick", max: Infinity },
] as const;

export function theBooks(data: RecapData) {
  const { books, year, readAll } = data;
  const withPages = books.filter((b) => b.pages);
  const lengths = LENGTHS.map((l, i) => ({
    ...l,
    count: withPages.filter((b) => b.pages! <= l.max && (i === 0 || b.pages! > LENGTHS[i - 1].max)).length,
  }));

  const dated = books
    .map((b) => ({ book: b, year: pubYear(b, data.details[b.bookId]?.firstPublished) }))
    .filter((x): x is { book: Book; year: number } => x.year != null);
  const decadeMap = new Map<number, number>();
  for (const d of dated) {
    const dec = Math.floor(d.year / 10) * 10;
    decadeMap.set(dec, (decadeMap.get(dec) ?? 0) + 1);
  }
  const decades = [...decadeMap.entries()].sort((a, b) => a[0] - b[0]).map(([decade, count]) => ({ decade, count }));
  const oldest = minBy(dated, (d) => d.year);
  const newest = maxBy(dated, (d) => d.year);
  // Age of each book when it was read (its finish year, or the recap year).
  const readYear = (b: Book) => (data.all ? Math.max(...finishedYears(b), -Infinity) : year);
  const avgAge = mean(dated.map((d) => readYear(d.book) - d.year).filter((a) => Number.isFinite(a)));
  const releasedThisYear = data.all ? 0 : dated.filter((d) => d.year >= year - 1).length;

  const pop = books.filter((b) => b.numRatings != null);
  const popularity = {
    median: median(pop.map((b) => b.numRatings!)),
    most: maxBy(pop, (b) => b.numRatings),
    least: minBy(pop, (b) => b.numRatings),
    points: pop.map((b) => ({ book: b, n: b.numRatings! })),
  };

  const formats = countBy(books, (b) => formatGroup(b.format));
  const formatList = (["print", "ebook", "audiobook", "other"] as Formats[])
    .map((f) => ({ label: f, count: formats.get(f) ?? 0 }))
    .filter((f) => f.count > 0);

  // Series: what you read this year, and how far you are overall.
  const seriesMap = new Map<string, { name: string; thisYear: Book[]; highest: number | null }>();
  for (const b of books) {
    if (!b.series) continue;
    const e = seriesMap.get(b.series.name) ?? { name: b.series.name, thisYear: [], highest: null };
    e.thisYear.push(b);
    seriesMap.set(b.series.name, e);
  }
  for (const b of readAll) {
    const e = b.series && seriesMap.get(b.series.name);
    const n = b.series?.number ? Number(b.series.number) : NaN;
    if (e && !Number.isNaN(n) && Number.isInteger(n)) e.highest = Math.max(e.highest ?? 0, n);
  }
  const series = [...seriesMap.values()].sort((a, b) => b.thisYear.length - a.thisYear.length);

  const rereads = books.filter(
    (b) => (b.readCount ?? 1) > 1 || (!data.all && (finishedYears(b).filter((y) => y === year).length > 1 || finishedYears(b).some((y) => y < year)))
  );

  return {
    lengths,
    shortest: minBy(withPages, (b) => b.pages),
    longest: maxBy(withPages, (b) => b.pages),
    avgPages: mean(withPages.map((b) => b.pages!)),
    decades,
    oldest,
    newest,
    avgAge,
    releasedThisYear,
    popularity,
    formats: formatList,
    inSeries: books.filter((b) => b.series).length,
    standalone: books.filter((b) => !b.series).length,
    series,
    rereads,
  };
}

// ───────────────────────────── 5. Authors ─────────────────────────────

/** Historical states → the modern country they're drawn on (ISO 3166-1 numeric). */
const HISTORICAL_ISO: Record<string, string> = {
  "Kingdom of Italy": "380",
  "Russian Empire": "643",
  "Soviet Union": "643",
  "Russian Soviet Federative Socialist Republic": "643",
  "German Empire": "276",
  "German Reich": "276",
  "Nazi Germany": "276",
  "West Germany": "276",
  "East Germany": "276",
  "Weimar Republic": "276",
  "Kingdom of Prussia": "276",
  "United Kingdom of Great Britain and Ireland": "826",
  "Kingdom of Great Britain": "826",
  "Kingdom of England": "826",
  "Kingdom of Scotland": "826",
  "Second Polish Republic": "616",
  "Polish People's Republic": "616",
  "Congress Poland": "616",
  "Austria-Hungary": "040",
  "Austrian Empire": "040",
  "Czechoslovakia": "203",
  "Kingdom of Yugoslavia": "688",
  "Socialist Federal Republic of Yugoslavia": "688",
  "Ottoman Empire": "792",
  "Kingdom of France": "250",
  "French Third Republic": "250",
  "Spanish Empire": "724",
  "Second Spanish Republic": "724",
  "Francoist Spain": "724",
  "Crown of Castile": "724",
  "Crown of Aragon": "724",
  "Kingdom of the Netherlands": "528",
  "Dutch Republic": "528",
  "Empire of Japan": "392",
  "Qing dynasty": "156",
  "Republic of China (1912–1949)": "156",
  "Kingdom of Portugal": "620",
  "Irish Free State": "372",
  "Kingdom of Hungary": "348",
  "Kingdom of Romania": "642",
  "Kingdom of Greece": "300",
  "Kingdom of Denmark": "208",
  "Sweden-Norway": "752",
  "Grand Duchy of Finland": "246",
};

/** ISO numeric -> alpha-2 for the modern countries historical states are drawn on. */
const HISTORICAL_ALPHA2: Record<string, string> = {
  "380": "IT", "643": "RU", "276": "DE", "826": "GB", "616": "PL", "040": "AT", "203": "CZ", "688": "RS", "792": "TR",
  "250": "FR", "724": "ES", "528": "NL", "392": "JP", "156": "CN", "620": "PT", "372": "IE", "348": "HU", "642": "RO",
  "300": "GR", "208": "DK", "752": "SE", "246": "FI",
};

export function authorCountry(a: AuthorInfo | null): { name: string; iso: string | null; alpha2: string | null } | null {
  if (!a || a.countries.length === 0) return null;
  const withIso = a.countries.find((c) => c.iso);
  if (withIso) return { name: withIso.name, iso: withIso.iso!.padStart(3, "0"), alpha2: withIso.alpha2 ?? null };
  const hist = a.countries.find((c) => HISTORICAL_ISO[c.name]);
  if (hist) {
    const iso = HISTORICAL_ISO[hist.name];
    return { name: hist.name, iso, alpha2: HISTORICAL_ALPHA2[iso] ?? null };
  }
  return { name: a.countries[0].name, iso: null, alpha2: a.countries[0].alpha2 ?? null };
}

export function authorsChapter(data: RecapData) {
  const { books, year, readAll, authors } = data;
  const info = (b: Book) => authors[authorKey(b)] ?? null;

  const byAuthor = new Map<string, Book[]>();
  for (const b of books) byAuthor.set(authorKey(b), [...(byAuthor.get(authorKey(b)) ?? []), b]);
  const unique = [...byAuthor.entries()].map(([key, bs]) => ({ key, name: bs[0].author, books: bs, info: authors[key] ?? null }));
  const top = [...unique].sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name));
  const loyalShare = books.length ? unique.filter((u) => u.books.length > 1).reduce((s, u) => s + u.books.length, 0) / books.length : 0;

  // New to you: no finished book by this author before this year.
  const before = new Set(data.all ? [] : readAll.filter((b) => finishedYears(b).some((y) => y < year)).map((b) => authorKey(b)));
  const newAuthors = unique.filter((u) => !before.has(u.key));

  // Gender, counted per author.
  const genderCounts = { female: 0, male: 0, "non-binary": 0, other: 0, unknown: 0 };
  for (const u of unique) genderCounts[(u.info?.gender ?? "unknown") as keyof typeof genderCounts]++;
  const genderBooks = { female: 0, male: 0, "non-binary": 0, other: 0, unknown: 0 };
  for (const b of books) genderBooks[(info(b)?.gender ?? "unknown") as keyof typeof genderBooks]++;
  const genderRating = (["female", "male", "non-binary"] as const).map((g) => ({
    gender: g,
    avg: mean(books.filter((b) => info(b)?.gender === g && b.rating).map((b) => b.rating!)),
  }));

  // Countries, counted per author (map shows authors per country).
  const countryMap = new Map<string, { name: string; iso: string | null; alpha2: string | null; authors: string[] }>();
  for (const u of unique) {
    const c = authorCountry(u.info);
    if (!c) continue;
    const key = c.iso ?? c.name;
    const e = countryMap.get(key) ?? { name: c.name, iso: c.iso, alpha2: c.alpha2, authors: [] };
    e.authors.push(u.name);
    countryMap.set(key, e);
  }
  const countries = [...countryMap.values()].sort((a, b) => b.authors.length - a.authors.length);

  // Alive or not (as of the end of the recap year).
  let alive = 0, dead = 0;
  for (const u of unique) {
    if (!u.info?.birthYear) continue;
    if (u.info.deathYear != null && u.info.deathYear <= year) dead++;
    else if (year - u.info.birthYear < 110) alive++;
  }

  // Age of the author when the book was first published.
  const ages = books
    .map((b) => {
      const a = info(b);
      const py = pubYear(b, data.details[b.bookId]?.firstPublished);
      if (!a?.birthYear || py == null) return null;
      const posthumous = a.deathYear != null && py > a.deathYear;
      const age = py - a.birthYear;
      if (age < 8 || age > 105) return null;
      return { book: b, age, posthumous };
    })
    .filter((x): x is { book: Book; age: number; posthumous: boolean } => !!x && !x.posthumous);
  const ageBuckets = [20, 30, 40, 50, 60, 70].map((lo, i, arr) => {
    const hi = i === arr.length - 1 ? 200 : arr[i + 1];
    const inB = ages.filter((x) => x.age >= (i === 0 ? 0 : lo) && x.age < hi);
    const rs = inB.filter((x) => x.book.rating).map((x) => x.book.rating!);
    // lo = 0 means "under 30", hi = 200 means "70 and over"
    return { lo: i === 0 ? 0 : lo, hi, count: inB.length, avgRating: mean(rs), rated: rs.length };
  });
  const rated = ages.filter((x) => x.book.rating);
  const ageCorr = pearson(rated.map((x) => x.age), rated.map((x) => x.book.rating!));
  const favouriteAge = maxBy(ageBuckets.filter((b) => b.rated >= 2), (b) => b.avgRating);

  return {
    count: unique.length,
    top: top.slice(0, 5),
    mostRead: top[0] && top[0].books.length > 1 ? top[0] : null,
    loyalShare,
    newAuthors: newAuthors.length,
    returning: unique.length - newAuthors.length,
    hasHistory: !data.all && readAll.some((b) => finishedYears(b).some((y) => y < year)),
    known: unique.filter((u) => u.info?.wikidataId).length,
    genderCounts,
    genderBooks,
    genderRating,
    countries,
    alive,
    dead,
    ages,
    ageBuckets,
    avgAge: mean(ages.map((x) => x.age)),
    youngest: minBy(ages, (x) => x.age),
    oldest: maxBy(ages, (x) => x.age),
    ageCorr,
    favouriteAge,
  };
}

// ───────────────────────────── 6. Languages ─────────────────────────────

const normTitle = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[:(].*$/, "").replace(/[^a-z0-9]+/g, "").trim();

export function bookLanguages(b: Book, d: BookDetails | null | undefined, a: AuthorInfo | null | undefined) {
  const read = d?.language ?? null;
  const authorLangs = a?.languages ?? [];
  let translated: boolean | null = null;
  if (read && authorLangs.length) translated = !authorLangs.includes(read);
  else if (d?.originalTitle) translated = normTitle(d.originalTitle) !== normTitle(b.title) && normTitle(d.originalTitle) !== normTitle(b.fullTitle);
  const original = translated === false ? read : translated && authorLangs.length ? authorLangs[0] : null;
  return { read, original, translated };
}

export function languages(data: RecapData) {
  const rows = data.books.map((b) => ({ book: b, ...bookLanguages(b, data.details[b.bookId], data.authors[authorKey(b)]) }));
  const readIn = topEntries(countBy(rows, (r) => r.read));
  const known = rows.filter((r) => r.translated != null);
  const translated = known.filter((r) => r.translated);
  const flows = topEntries(countBy(translated.filter((r) => r.original && r.read), (r) => `${r.original}→${r.read}`)).map(([k, n]) => {
    const [from, to] = k.split("→");
    return { from, to, count: n };
  });
  const originals = topEntries(countBy(rows, (r) => r.original));
  const originalBooks = Object.fromEntries(originals.map(([lang]) => [lang, rows.filter((r) => r.original === lang).map((r) => r.book)]));
  return {
    readIn,
    known: known.length,
    translated: translated.length,
    inOriginal: known.length - translated.length,
    flows,
    originals,
    originalBooks,
    rows,
  };
}

// ───────────────────────────── 7. Genres, places, awards ─────────────────────────────

export const GENERIC_GENRES = new Set(["Fiction", "Audiobook", "Novels", "Literature", "Adult", "Adult Fiction", "Books About Books", "Kindle Unlimited", "Abandoned"]);

export function genres(data: RecapData) {
  const { books, details, year } = data;
  const bookGenres = (b: Book) => (details[b.bookId]?.genres ?? []).filter((g) => !GENERIC_GENRES.has(g)).slice(0, 3);
  const withGenres = books.filter((b) => bookGenres(b).length > 0);
  const counts = new Map<string, number>();
  for (const b of withGenres) for (const g of bookGenres(b)) counts.set(g, (counts.get(g) ?? 0) + 1);
  const top = topEntries(counts, 10);
  const genreBooks = Object.fromEntries(top.map(([g]) => [g, withGenres.filter((b) => bookGenres(b).includes(g))]));

  // Variety: normalized entropy of each book's main genre (0 = one genre, 100 = all different).
  const primary = countBy(withGenres, (b) => bookGenres(b)[0]);
  const n = withGenres.length;
  let H = 0;
  for (const c of primary.values()) H -= (c / n) * Math.log(c / n);
  const variety = n > 1 ? Math.round((H / Math.log(Math.min(n, 12))) * 100) : null;

  const top5 = top.slice(0, 5).map(([g]) => g);
  const byMonth = (data.all ? [] : top5).map((g) => ({
    genre: g,
    months: MONTHS.map((_, i) => withGenres.filter((b) => looseDate(finishedOn(b, year))?.getUTCMonth() === i && bookGenres(b).includes(g)).length),
  }));

  const genreRating = top.slice(0, 8).map(([g]) => ({
    genre: g,
    avg: mean(withGenres.filter((b) => bookGenres(b).includes(g) && b.rating).map((b) => b.rating!)),
  }));
  const favourite = maxBy(genreRating.filter((g) => g.avg != null), (g) => g.avg);

  // Places the stories are set in. A setting with no real country is usually an invented place.
  const placeRows = books.flatMap((b) =>
    (details[b.bookId]?.places ?? []).map((p) => ({ name: p.name, country: placeCountry(p), book: b })),
  );
  const countries = new Map<string, { iso: string; name: string; books: Map<string, { title: string; places: Set<string> }> }>();
  for (const r of placeRows) {
    if (!r.country?.iso) continue;
    const c = countries.get(r.country.iso) ?? { iso: r.country.iso, name: r.country.name, books: new Map() };
    countries.set(r.country.iso, c);
    const entry = c.books.get(r.book.reviewId) ?? { title: r.book.title, places: new Set<string>() };
    c.books.set(r.book.reviewId, entry);
    // "Barcelona" says more than "Spain" when hovering over Spain.
    if (!isCountryName(r.name)) entry.places.add(r.name);
  }
  const settingCountries = [...countries.values()]
    .map((c) => ({ iso: c.iso, name: c.name, books: [...c.books.values()].map((b) => ({ title: b.title, places: [...b.places] })) }))
    .sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name));
  const real = new Set(placeRows.filter((r) => r.country).map((r) => r.name));
  const ranked = topEntries(countBy(placeRows, (p) => p.name));
  // The 12 most common settings, then any other invented places so they aren't lost.
  const placeNames = [...ranked.slice(0, 12), ...ranked.slice(12).filter(([n]) => !real.has(n)).slice(0, 12)].map(([name, n]) => ({
    name,
    n,
    real: real.has(name),
  }));

  // Awards.
  const awarded = books
    .map((b) => ({ book: b, awards: details[b.bookId]?.awards ?? [] }))
    .filter((x) => x.awards.length > 0);
  const winners = awarded.filter((x) => x.awards.some((a) => a.won));
  const awardNames = topEntries(countBy(awarded.flatMap((x) => [...new Set(x.awards.filter((a) => a.won).map((a) => a.name))]), (s) => s), 8);

  return {
    withGenres: withGenres.length,
    top,
    genreBooks,
    variety,
    byMonth,
    favourite: favourite && favourite.avg != null ? favourite : null,
    genreRating,
    settingCountries,
    placeNames,
    placesKnown: new Set(placeRows.map((p) => p.book.reviewId)).size,
    awarded,
    winners,
    awardNames,
  };
}

// ───────────────────────────── Publishing houses ─────────────────────────────

/** The house that published the edition on the shelf (see lib/publishers.ts). */
export function imprint(data: RecapData, b: Book): Imprint {
  return imprintOf(b.publisher, b.author, data.details[b.bookId]?.language ?? null);
}

export interface HouseStats {
  key: string;
  name: string;
  /** Big group it belongs to, or null for an independent house. */
  group: string | null;
  books: Book[];
  avg: number | null;
  rated: number;
  /** The genre most of its books share (at least two), if any. */
  specialty: string | null;
}

export function publishers(data: RecapData) {
  const { books, details } = data;
  // Libraries saved before the Publisher column was read have no `publisher` at all.
  if (books.length < 3 || books.filter((b) => b.publisher !== undefined).length < books.length / 2) return null;
  const rows = books.map((b) => ({ b, i: imprint(data, b) }));
  const byKey = new Map<string, { names: string[]; group: string | null; books: Book[] }>();
  for (const { b, i } of rows) {
    if (i.kind !== "house") continue;
    const h = byKey.get(i.house.key) ?? { names: [], group: i.house.group, books: [] };
    h.names.push(i.house.name);
    h.books.push(b);
    byKey.set(i.house.key, h);
  }
  const withHouse = rows.filter((r) => r.i.kind === "house").length;
  if (withHouse < 3) return null;

  const genresOf = (b: Book) => (details[b.bookId]?.genres ?? []).filter((g) => !GENERIC_GENRES.has(g)).slice(0, 3);
  const houses: HouseStats[] = [...byKey].map(([key, h]) => {
    const rated = h.books.filter((b) => b.rating);
    const g = topEntries(countBy(h.books.flatMap(genresOf), (x) => x), 1)[0];
    return {
      key,
      name: displayName(h.names),
      group: h.group,
      books: h.books,
      avg: mean(rated.map((b) => b.rating!)),
      rated: rated.length,
      specialty: h.books.length >= 2 && g && g[1] >= 2 ? g[0] : null,
    };
  });
  houses.sort((a, b) => b.books.length - a.books.length || (b.avg ?? 0) - (a.avg ?? 0) || a.name.localeCompare(b.name));

  const count = (kind: "big" | "indie" | "self" | "unknown") =>
    rows.filter(({ i }) =>
      kind === "self" ? i.kind === "self" : kind === "unknown" ? i.kind === "unknown" : i.kind === "house" && (kind === "big") === !!i.house.group,
    ).length;
  const split = { big: count("big"), indie: count("indie"), self: count("self"), unknown: count("unknown") };
  const groups = topEntries(countBy(houses.flatMap((h) => (h.group ? h.books.map(() => h.group!) : [])), (g) => g));

  // Best-rated: needs at least three rated books, so one great book doesn't win it.
  const bestRated = maxBy(houses.filter((h) => h.rated >= 3 && h.avg != null), (h) => h.avg! + h.rated / 1000) ?? null;

  // New houses: none of the books finished in earlier years came from them.
  let newHouses: HouseStats[] | null = null;
  if (!data.all) {
    const earlier = data.readAll.filter((b) => finishedYears(b).some((y) => y < data.year));
    if (earlier.length >= 5) {
      const seen = new Set(earlier.map((b) => imprint(data, b)).flatMap((i) => (i.kind === "house" ? [i.house.key] : [])));
      newHouses = houses.filter((h) => !seen.has(h.key));
    }
  }

  return {
    houses,
    /** The house with the most books, when one has at least two. */
    top: houses[0] && houses[0].books.length >= 2 ? houses[0] : null,
    singles: houses.filter((h) => h.books.length === 1).length,
    split,
    /** Share of books with a known house (or self-published) that came from independent presses. */
    indieShare: split.big + split.indie > 0 ? split.indie / (split.big + split.indie + split.self) : null,
    groups,
    bestRated,
    newHouses,
  };
}

// ───────────────────────────── 8. Reviews ─────────────────────────────

export function reviews(data: RecapData) {
  const reviewed = data.books
    .filter((b) => b.review && b.review.trim().length > 0)
    .map((b) => ({ ...b, review: b.review!.replace(/\*\*\s*spoiler alert\s*\*\*/gi, "").trim() }))
    .filter((b) => b.review.length > 0);
  const wordsOf = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const counts = new Map<string, number>();
  for (const b of reviewed) {
    const tokens = b.review!
      .toLowerCase()
      .replace(/https?:\S+/g, " ")
      .split(/[^\p{L}'’·-]+/u)
      .map((w) => w.replace(/^['’·-]+|['’·-]+$/g, "").replace(/^(?:l|d|s|m|t|n)['’]/, ""))
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    for (const w of new Set(tokens)) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const titleWords = new Set(data.books.flatMap((b) => normTitle(b.title).split(/\s+/)));
  const topWords = topEntries(counts)
    .filter(([w, n]) => n > 1 && !titleWords.has(w))
    .slice(0, 18);

  const low = reviewed.filter((b) => b.rating != null && b.rating <= 2.5).map((b) => wordsOf(b.review!));
  const high = reviewed.filter((b) => b.rating != null && b.rating >= 4).map((b) => wordsOf(b.review!));
  const longest = maxBy(reviewed, (b) => wordsOf(b.review!));
  return {
    reviewed: reviewed.length,
    share: data.books.length ? reviewed.length / data.books.length : 0,
    words: sum(reviewed.map((b) => wordsOf(b.review!))),
    avgWords: mean(reviewed.map((b) => wordsOf(b.review!))),
    longest: longest ? { book: longest, words: wordsOf(longest.review!) } : null,
    topWords,
    lowAvg: mean(low),
    highAvg: mean(high),
  };
}

// ───────────────────────────── 9. To-read shelf ─────────────────────────────

const FAVOURITE_SHELF = /^(favou?rites?|favs?|favoritos?|preferits?|preferidos?|all-time-favou?rites?|best-of.*|top)$/i;

export function toRead(data: RecapData) {
  const { books, year } = data;
  const waits = books
    .map((b) => {
      const added = fullDate(b.dateAdded);
      const s = sessionInYear(b, scope(data));
      const began = fullDate(s?.started) ?? fullDate(s?.finished);
      if (!added || !began) return null;
      const d = days(added, began);
      return d > 30 ? { book: b, days: d } : null;
    })
    .filter((x): x is { book: Book; days: number } => !!x)
    .sort((a, b) => b.days - a.days);

  const favShelf = data.shelves.find((s) => FAVOURITE_SHELF.test(s.slug));
  const favourites = favShelf ? books.filter((b) => b.shelves.includes(favShelf.slug) || b.shelves.includes(favShelf.name)) : [];

  // The book that has waited longest on Want to Read, and is still waiting.
  const oldest = data.toReadOldest ?? null;
  const oldestAdded = fullDate(oldest?.dateAdded);
  const longestWait = oldest && oldestAdded ? { book: oldest, days: Math.max(0, days(oldestAdded, new Date())) } : null;

  return {
    waits: waits.slice(0, 3),
    longestWait,
    patient: waits.length,
    added: data.toReadAdded?.length ?? null,
    read: books.length,
    net: data.toReadAdded ? data.toReadAdded.length - books.length : null,
    toReadTotal: data.shelves.find((s) => s.slug === "to-read")?.count ?? null,
    dnf: data.dnf,
    favShelf: favShelf ?? null,
    favourites,
  };
}

// ───────────────────────────── 10. Awards & persona ─────────────────────────────

export type SuperlativeId = "marathon" | "sprint" | "crowdPleaser" | "underdog" | "fossil" | "plotTwist" | "firstFive" | "loyalHouse";

/** The year's "awards". `value` is the number shown under the book (pages, ratings, year...). */
export function superlatives(data: RecapData): { id: SuperlativeId; book: Book; value: number | string | null; extra?: number }[] {
  const { books, year } = data;
  const r = rhythm(data);
  const withPages = books.filter((b) => b.pages);
  const dated = books.map((b) => ({ b, y: pubYear(b, data.details[b.bookId]?.firstPublished) })).filter((x) => x.y != null);
  const rated = books.filter((b) => b.rating != null && b.avgRating != null);
  const fiveStar = books
    .filter((b) => (b.rating ?? 0) >= 5)
    .filter((b) => finishedOn(b, scope(data)))
    .sort((a, b) => (finishedOn(a, scope(data)) ?? "").localeCompare(finishedOn(b, scope(data)) ?? ""))[0];
  const longest = maxBy(withPages, (b) => b.pages);
  const pleaser = maxBy(books, (b) => ((b.numRatings ?? 0) > 100 ? b.avgRating : null));
  const underdog = minBy(books, (b) => b.numRatings);
  const fossil = minBy(dated, (x) => x.y);
  const twist = maxBy(rated, (b) => b.rating! - b.avgRating!);
  const house = publishers(data)?.top;
  const out: { id: SuperlativeId; book: Book | null | undefined; value: number | string | null; extra?: number }[] = [
    { id: "marathon", book: longest, value: longest?.pages ?? null },
    { id: "sprint", book: r.fastest?.book, value: r.fastest ? Math.round(r.fastest.pagesPerDay) : null },
    { id: "crowdPleaser", book: pleaser, value: pleaser?.avgRating ?? null },
    { id: "underdog", book: underdog, value: underdog?.numRatings ?? null },
    { id: "fossil", book: fossil?.b, value: fossil?.y ?? null },
    { id: "plotTwist", book: twist && twist.rating! - twist.avgRating! > 0.4 ? twist : null, value: twist?.rating ?? null, extra: twist?.avgRating ?? undefined },
    { id: "firstFive", book: fiveStar, value: fiveStar ? finishedOn(fiveStar, scope(data)) : null },
    // Loyal subscriber: three or more books from one house; shown with its best-rated one.
    ...(house && house.books.length >= 3
      ? [{ id: "loyalHouse" as const, book: maxBy(house.books, (b) => b.rating ?? 0) ?? house.books[0], value: house.name, extra: house.books.length }]
      : []),
  ];
  return out.filter((s): s is { id: SuperlativeId; book: Book; value: number | string | null; extra?: number } => !!s.book);
}

export type PersonaId =
  | "timeTraveller" | "polyglot" | "harshCritic" | "generousHeart" | "brickLifter" | "seriesDevotee"
  | "explorer" | "indieScout" | "speedReader" | "marathoner" | "loyalFan" | "steadyReader";

export interface Persona {
  id: PersonaId;
  score: number;
}

export function persona(data: RecapData): { main: Persona; traits: Persona[] } {
  const g = glance(data);
  const r = rhythm(data);
  const c = critic(data);
  const b = theBooks(data);
  const a = authorsChapter(data);
  const l = languages(data);
  const ge = genres(data);
  const n = Math.max(data.books.length, 1);

  const candidates: Persona[] = [
    { id: "timeTraveller", score: ((b.avgAge ?? 0) - 25) / 40 },
    { id: "polyglot", score: (l.readIn.length - 1) / 2 + (l.translated / n) * 0.5 },
    { id: "harshCritic", score: -(c.gap ?? 0) / 0.45 },
    { id: "generousHeart", score: (c.gap ?? 0) / 0.35 },
    { id: "brickLifter", score: ((b.avgPages ?? 0) - 330) / 130 },
    { id: "seriesDevotee", score: (b.inSeries / n - 0.25) / 0.35 },
    { id: "explorer", score: ((ge.variety ?? 0) - 45) / 35 + (a.countries.length - 4) / 8 },
    { id: "indieScout", score: (Math.log10(20_000) - Math.log10(b.popularity.median ?? 20_000)) / 1.2 },
    { id: "speedReader", score: (5 - (r.avgDays ?? 5)) / 3 },
    { id: "marathoner", score: ((data.all ? g.books / Math.max(g.activeYears, 1) : g.books) - 40) / 40 },
    { id: "loyalFan", score: (a.loyalShare - 0.25) / 0.3 },
  ];
  const sorted = candidates.sort((x, y) => y.score - x.score);
  const main: Persona = sorted[0].score > 0 ? sorted[0] : { id: "steadyReader", score: 0 };
  return { main, traits: sorted.filter((p) => p !== main && p.score > 0.3).slice(0, 3) };
}

export function prediction(data: RecapData, today = new Date()) {
  const { year, books } = data;
  if (data.all) return null;
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const now = Math.min(Math.max(today.getTime(), start), end);
  const fraction = (now - start) / (end - start);
  if (books.length === 0) return null;
  if (fraction < 0.98 && fraction > 0.1) {
    return { kind: "this-year" as const, books: Math.round(books.length / fraction), fraction };
  }
  const pages = sum(books.map((b) => b.pages ?? 0));
  return { kind: "next-year" as const, books: Math.round(books.length * 1.05), pages: Math.round(pages * 1.05 / 100) * 100 };
}

// ───────────────────────────── 11. Friends ─────────────────────────────

export function compare(mine: Book[], theirs: Book[]) {
  const mineByKey = new Map(mine.map((b) => [workKey(b), b]));
  const theirsByKey = new Map(theirs.map((b) => [workKey(b), b]));
  const shared = [...mineByKey.entries()]
    .filter(([k]) => theirsByKey.has(k))
    .map(([k, b]) => ({ mine: b, theirs: theirsByKey.get(k)! }));
  const bothRated = shared.filter((s) => s.mine.rating != null && s.theirs.rating != null);
  const diffs = bothRated.map((s) => Math.abs(s.mine.rating! - s.theirs.rating!));
  const agreement = mean(diffs);
  const corr = pearson(bothRated.map((s) => s.mine.rating!), bothRated.map((s) => s.theirs.rating!));
  // Compatibility: overlap (how much of the smaller shelf is shared) + rating agreement.
  const overlap = shared.length / Math.max(Math.min(mine.length, theirs.length), 1);
  const agree = agreement == null ? 0.5 : Math.max(0, 1 - agreement / 2);
  const score = Math.round(100 * Math.min(1, 0.45 * Math.min(1, overlap * 3) + 0.55 * agree));
  const recommend = (from: Book[], notIn: Map<string, Book>) =>
    from
      .filter((b) => (b.rating ?? 0) >= 4 && !notIn.has(workKey(b)))
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.avgRating ?? 0) - (a.avgRating ?? 0))
      .slice(0, 5);
  const biggestFight = maxBy(bothRated, (s) => Math.abs(s.mine.rating! - s.theirs.rating!));
  return {
    shared,
    bothRated: bothRated.length,
    agreement,
    corr,
    score,
    forMe: recommend(theirs, mineByKey),
    forThem: recommend(mine, theirsByKey),
    biggestFight: biggestFight && Math.abs(biggestFight.mine.rating! - biggestFight.theirs.rating!) >= 1.5 ? biggestFight : null,
  };
}

export function computeRecap(data: RecapData) {
  return {
    bingo: bingo(data),
    readNext: readNext(data),
    taste: tasteChange(data),
    glance: glance(data),
    rhythm: rhythm(data),
    seasons: seasons(data),
    critic: critic(data),
    books: theBooks(data),
    authors: authorsChapter(data),
    languages: languages(data),
    genres: genres(data),
    publishers: publishers(data),
    reviews: reviews(data),
    toRead: toRead(data),
    superlatives: superlatives(data),
    persona: persona(data),
    prediction: prediction(data),
  };
}
export type Recap = ReturnType<typeof computeRecap>;
