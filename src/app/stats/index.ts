// Turns the loaded shelf data into the numbers each chapter of the recap shows.
// Pure functions: no fetching, no DOM. Everything that can be missing is nullable,
// and each chapter's UI hides what isn't available.

import type { AuthorInfo, Book, BookDetails } from "../../shared/types";
import type { RecapData } from "../api";
import { authorKey } from "../api";
import { finishedYears, readInYear } from "../../shared/year";
import {
  MONTHS, WEEKDAYS, countBy, fmtDate, days, finishedOn, formatGroup, fullDate, looseDate, maxBy, mean, median,
  minBy, pearson, pubYear, readingDays, sessionInYear, sum, topEntries, workKey, type Formats,
} from "./util";
import { STOPWORDS } from "./stopwords";

export const WORDS_PER_PAGE = 275;
export const WORDS_PER_MINUTE = 250;

export interface BookRef {
  book: Book;
  value?: number;
  note?: string;
}

const ref = (book: Book | null, value?: number, note?: string): BookRef | null => (book ? { book, value, note } : null);

// ───────────────────────────── 1. At a glance ─────────────────────────────

export function glance(data: RecapData) {
  const { books, readAll, year, profile } = data;
  const pages = sum(books.map((b) => b.pages ?? 0));
  const words = pages * WORDS_PER_PAGE;
  const lastYear = readAll.filter((b) => readInYear(b, year - 1));
  const lastYearPages = sum(lastYear.map((b) => b.pages ?? 0));
  // A printed page is ~0.1 mm of paper per leaf, i.e. 0.05 mm per page.
  const stackCm = pages * 0.005;
  return {
    books: books.length,
    pages,
    missingPages: books.filter((b) => !b.pages).length,
    words,
    hours: Math.round(words / WORDS_PER_MINUTE / 60),
    stackCm,
    stackComparison: stackComparison(stackCm),
    lastYear: lastYear.length ? { books: lastYear.length, pages: lastYearPages } : null,
    challenge: profile?.challenge && profile.challenge.year === year ? profile.challenge : null,
  };
}

const STACK_THINGS: [number, string][] = [
  [8, "a coffee mug"],
  [25, "a sleeping cat"],
  [45, "a fire hydrant"],
  [75, "a kitchen table"],
  [100, "a guitar"],
  [140, "a ten-year-old"],
  [175, "a grown adult"],
  [210, "a doorway"],
  [300, "a basketball hoop"],
  [550, "a giraffe"],
  [1000, "a three-storey house"],
];
function stackComparison(cm: number): string {
  let best = STACK_THINGS[0];
  for (const t of STACK_THINGS) if (Math.abs(Math.log(t[0] / cm)) < Math.abs(Math.log(best[0] / cm))) best = t;
  const ratio = cm / best[0];
  if (ratio > 1.4) return `${ratio.toFixed(1).replace(/\.0$/, "")} × ${best[1]}`;
  if (ratio < 0.7) return `${Math.round(ratio * 100)}% of ${best[1]}`;
  return `about ${best[1]}`;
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
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const dec31 = new Date(Date.UTC(year, 11, 31));

  const perMonth = MONTHS.map((label, i) => {
    const bs = books.filter((b) => looseDate(finishedOn(b, year))?.getUTCMonth() === i);
    return { label, books: bs.length, pages: sum(bs.map((b) => b.pages ?? 0)) };
  });
  const active = perMonth.filter((m) => m.books > 0);
  const busiest = active.length ? active.reduce((a, b) => (b.books > a.books || (b.books === a.books && b.pages > a.pages) ? b : a)) : null;
  const quietest = perMonth.reduce((a, b) => (b.books < a.books ? b : a));

  // Timeline spans (clamped to the year).
  const spans: Span[] = [];
  for (const b of books) {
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
    .map((b) => ({ b, d: fullDate(finishedOn(b, year)) }))
    .filter((x): x is { b: Book; d: Date } => !!x.d)
    .sort((a, b) => a.d.getTime() - b.d.getTime());
  let gap: { days: number; before: Book; after: Book } | null = null;
  for (let i = 1; i < finishes.length; i++) {
    const g = days(finishes[i - 1].d, finishes[i].d);
    if (!gap || g > gap.days) gap = { days: g, before: finishes[i - 1].b, after: finishes[i].b };
  }

  // Speed.
  const timed = books
    .map((b) => ({ b, d: readingDays(b, year) }))
    .filter((x): x is { b: Book; d: number } => x.d != null);
  const withSpeed = timed.filter((x) => x.b.pages).map((x) => ({ ...x, ppd: x.b.pages! / x.d }));
  const fastest = maxBy(withSpeed, (x) => x.ppd);
  const slowest = maxBy(timed, (x) => x.d);
  const avgDays = mean(timed.map((x) => x.d));
  const firstHalf = mean(withSpeed.filter((x) => (fullDate(finishedOn(x.b, year))?.getUTCMonth() ?? 0) < 6).map((x) => x.ppd));
  const secondHalf = mean(withSpeed.filter((x) => (fullDate(finishedOn(x.b, year))?.getUTCMonth() ?? 0) >= 6).map((x) => x.ppd));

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
  { name: "Winter", months: [11, 0, 1] },
  { name: "Spring", months: [2, 3, 4] },
  { name: "Summer", months: [5, 6, 7] },
  { name: "Autumn", months: [8, 9, 10] },
];

export function seasons(data: RecapData) {
  return SEASONS.map((s) => {
    const bs = data.books.filter((b) => s.months.includes(looseDate(finishedOn(b, data.year))?.getUTCMonth() ?? -1));
    const genre = topEntries(countBy(bs, (b) => data.details[b.bookId]?.genres[0]), 1)[0]?.[0] ?? null;
    return {
      name: s.name,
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
    const rs = rated.filter((b) => looseDate(finishedOn(b, year))?.getUTCMonth() === i).map((b) => b.rating!);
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
  };
}

// ───────────────────────────── 4. The books ─────────────────────────────

export const LENGTHS = [
  { label: "Short", detail: "under 200 pages", max: 199 },
  { label: "Medium", detail: "200–399", max: 399 },
  { label: "Long", detail: "400–599", max: 599 },
  { label: "Brick", detail: "600+", max: Infinity },
];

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
  const avgAge = mean(dated.map((d) => year - d.year));
  const releasedThisYear = dated.filter((d) => d.year >= year - 1).length;

  const pop = books.filter((b) => b.numRatings != null);
  const popularity = {
    median: median(pop.map((b) => b.numRatings!)),
    most: maxBy(pop, (b) => b.numRatings),
    least: minBy(pop, (b) => b.numRatings),
    points: pop.map((b) => ({ book: b, n: b.numRatings! })),
  };

  const formats = countBy(books, (b) => formatGroup(b.format));
  const formatList = (["Print", "Ebook", "Audiobook", "Other"] as Formats[])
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
    (b) => (b.readCount ?? 1) > 1 || finishedYears(b).filter((y) => y === year).length > 1 || finishedYears(b).some((y) => y < year)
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

export function authorCountry(a: AuthorInfo | null): { name: string; iso: string | null } | null {
  if (!a || a.countries.length === 0) return null;
  const withIso = a.countries.find((c) => c.iso);
  if (withIso) return { name: withIso.name, iso: withIso.iso!.padStart(3, "0") };
  const hist = a.countries.find((c) => HISTORICAL_ISO[c.name]);
  return hist ? { name: hist.name, iso: HISTORICAL_ISO[hist.name] } : { ...a.countries[0], iso: null };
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
  const before = new Set(readAll.filter((b) => finishedYears(b).some((y) => y < year)).map((b) => authorKey(b)));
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
  const countryMap = new Map<string, { name: string; iso: string | null; authors: string[] }>();
  for (const u of unique) {
    const c = authorCountry(u.info);
    if (!c) continue;
    const key = c.iso ?? c.name;
    const e = countryMap.get(key) ?? { name: c.name, iso: c.iso, authors: [] };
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
    return { label: i === 0 ? "under 30" : i === arr.length - 1 ? "70+" : `${lo}s`, count: inB.length, avgRating: mean(rs), rated: rs.length };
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
    hasHistory: readAll.some((b) => finishedYears(b).some((y) => y < year)),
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
  return {
    readIn,
    known: known.length,
    translated: translated.length,
    inOriginal: known.length - translated.length,
    flows,
    originals,
    rows,
  };
}

// ───────────────────────────── 7. Genres, places, awards ─────────────────────────────

const GENERIC_GENRES = new Set(["Fiction", "Audiobook", "Novels", "Literature", "Adult", "Adult Fiction", "Books About Books", "Kindle Unlimited", "Abandoned"]);

export function genres(data: RecapData) {
  const { books, details, year } = data;
  const bookGenres = (b: Book) => (details[b.bookId]?.genres ?? []).filter((g) => !GENERIC_GENRES.has(g)).slice(0, 3);
  const withGenres = books.filter((b) => bookGenres(b).length > 0);
  const counts = new Map<string, number>();
  for (const b of withGenres) for (const g of bookGenres(b)) counts.set(g, (counts.get(g) ?? 0) + 1);
  const top = topEntries(counts, 10);

  // Variety: normalized entropy of each book's main genre (0 = one genre, 100 = all different).
  const primary = countBy(withGenres, (b) => bookGenres(b)[0]);
  const n = withGenres.length;
  let H = 0;
  for (const c of primary.values()) H -= (c / n) * Math.log(c / n);
  const variety = n > 1 ? Math.round((H / Math.log(Math.min(n, 12))) * 100) : null;

  const top5 = top.slice(0, 5).map(([g]) => g);
  const byMonth = top5.map((g) => ({
    genre: g,
    months: MONTHS.map((_, i) => withGenres.filter((b) => looseDate(finishedOn(b, year))?.getUTCMonth() === i && bookGenres(b).includes(g)).length),
  }));

  const genreRating = top.slice(0, 8).map(([g]) => ({
    genre: g,
    avg: mean(withGenres.filter((b) => bookGenres(b).includes(g) && b.rating).map((b) => b.rating!)),
  }));
  const favourite = maxBy(genreRating.filter((g) => g.avg != null), (g) => g.avg);

  // Places the stories are set in.
  const placeRows = books.flatMap((b) => (details[b.bookId]?.places ?? []).map((p) => ({ ...p, book: b })));
  const settingCountries = topEntries(countBy(placeRows, (p) => p.country));
  const fictional = [...new Set(placeRows.filter((p) => !p.country).map((p) => p.name))].slice(0, 12);
  const placeNames = topEntries(countBy(placeRows, (p) => p.name), 12);

  // Awards.
  const awarded = books
    .map((b) => ({ book: b, awards: details[b.bookId]?.awards ?? [] }))
    .filter((x) => x.awards.length > 0);
  const winners = awarded.filter((x) => x.awards.some((a) => a.won));
  const awardNames = topEntries(countBy(awarded.flatMap((x) => [...new Set(x.awards.filter((a) => a.won).map((a) => a.name))]), (s) => s), 8);

  return {
    withGenres: withGenres.length,
    top,
    variety,
    byMonth,
    favourite: favourite && favourite.avg != null ? favourite : null,
    genreRating,
    settingCountries,
    fictional,
    placeNames,
    placesKnown: new Set(placeRows.map((p) => p.book.reviewId)).size,
    awarded,
    winners,
    awardNames,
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
      const s = sessionInYear(b, year);
      const began = fullDate(s?.started) ?? fullDate(s?.finished);
      if (!added || !began) return null;
      const d = days(added, began);
      return d > 30 ? { book: b, days: d } : null;
    })
    .filter((x): x is { book: Book; days: number } => !!x)
    .sort((a, b) => b.days - a.days);

  const favShelf = data.shelves.find((s) => FAVOURITE_SHELF.test(s.slug));
  const favourites = favShelf ? books.filter((b) => b.shelves.includes(favShelf.slug) || b.shelves.includes(favShelf.name)) : [];

  return {
    waits: waits.slice(0, 3),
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

export function superlatives(data: RecapData) {
  const { books, year } = data;
  const r = rhythm(data);
  const withPages = books.filter((b) => b.pages);
  const dated = books.map((b) => ({ b, y: pubYear(b, data.details[b.bookId]?.firstPublished) })).filter((x) => x.y != null);
  const rated = books.filter((b) => b.rating != null && b.avgRating != null);
  const fiveStar = books
    .filter((b) => (b.rating ?? 0) >= 5)
    .sort((a, b) => (finishedOn(a, year) ?? "").localeCompare(finishedOn(b, year) ?? ""))[0];
  const list = [
    { title: "The Marathon", why: "Longest book", item: ref(maxBy(withPages, (b) => b.pages), undefined, `${maxBy(withPages, (b) => b.pages)?.pages} pages`) },
    { title: "The Sprint", why: "Fastest read", item: r.fastest ? ref(r.fastest.book, undefined, `${Math.round(r.fastest.pagesPerDay)} pages a day`) : null },
    { title: "The Crowd-Pleaser", why: "Highest Goodreads average", item: ref(maxBy(books, (b) => (b.numRatings ?? 0) > 100 ? b.avgRating : null), undefined, `${maxBy(books, (b) => (b.numRatings ?? 0) > 100 ? b.avgRating : null)?.avgRating?.toFixed(2)} average`) },
    { title: "The Underdog", why: "Fewest ratings on Goodreads", item: ref(minBy(books, (b) => b.numRatings), undefined, `${minBy(books, (b) => b.numRatings)?.numRatings?.toLocaleString("en")} rating${minBy(books, (b) => b.numRatings)?.numRatings === 1 ? "" : "s"}`) },
    { title: "The Fossil", why: "Oldest book", item: ref(minBy(dated, (x) => x.y)?.b ?? null, undefined, `from ${minBy(dated, (x) => x.y)?.y}`) },
    { title: "The Plot Twist", why: "You liked it way more than everyone", item: (() => { const x = maxBy(rated, (b) => b.rating! - b.avgRating!); return x && x.rating! - x.avgRating! > 0.4 ? ref(x, undefined, `${x.rating} vs ${x.avgRating!.toFixed(2)}`) : null; })() },
    { title: "First Five Stars", why: "Your first five-star read of the year", item: ref(fiveStar ?? null, undefined, `finished ${fmtDate(finishedOn(fiveStar ?? books[0], year))}`) },
  ];
  return list.filter((s) => s.item);
}

export interface Persona {
  name: string;
  description: string;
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
    { name: "The Time Traveller", description: "Your books were, on average, decades older than you.", score: ((b.avgAge ?? 0) - 25) / 40 },
    { name: "The Polyglot", description: "You read across languages like it was nothing.", score: (l.readIn.length - 1) / 2 + (l.translated / n) * 0.5 },
    { name: "The Harsh Critic", description: "You rate well below the crowd. Books have to earn it.", score: -(c.gap ?? 0) / 0.45 },
    { name: "The Generous Heart", description: "You rate above the crowd. You find the good in books.", score: (c.gap ?? 0) / 0.35 },
    { name: "The Brick Lifter", description: "Long books don't scare you.", score: ((b.avgPages ?? 0) - 330) / 130 },
    { name: "The Series Devotee", description: "Once you start a saga, you keep going.", score: (b.inSeries / n - 0.25) / 0.35 },
    { name: "The Explorer", description: "Many genres, many countries, never the same trip twice.", score: ((ge.variety ?? 0) - 45) / 35 + (a.countries.length - 4) / 8 },
    { name: "The Indie Scout", description: "You read what most people haven't found yet.", score: (Math.log10(20_000) - Math.log10(b.popularity.median ?? 20_000)) / 1.2 },
    { name: "The Speed Reader", description: "You get through books in a couple of days.", score: (5 - (r.avgDays ?? 5)) / 3 },
    { name: "The Marathoner", description: "A huge year of reading.", score: (g.books - 40) / 40 },
    { name: "The Loyal Fan", description: "When you like an author, you read everything.", score: (a.loyalShare - 0.25) / 0.3 },
  ];
  const sorted = candidates.sort((x, y) => y.score - x.score);
  const main = sorted[0].score > 0 ? sorted[0] : { name: "The Steady Reader", description: "A balanced, curious year of reading.", score: 0 };
  return { main, traits: sorted.filter((p) => p !== main && p.score > 0.3).slice(0, 3) };
}

export function prediction(data: RecapData, today = new Date()) {
  const { year, books } = data;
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
    glance: glance(data),
    rhythm: rhythm(data),
    seasons: seasons(data),
    critic: critic(data),
    books: theBooks(data),
    authors: authorsChapter(data),
    languages: languages(data),
    genres: genres(data),
    reviews: reviews(data),
    toRead: toRead(data),
    superlatives: superlatives(data),
    persona: persona(data),
    prediction: prediction(data),
  };
}
export type Recap = ReturnType<typeof computeRecap>;
