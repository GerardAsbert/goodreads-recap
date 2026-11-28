// Parser for Goodreads shelf pages (https://www.goodreads.com/review/list/<id>?shelf=read).
// Pure string handling, no DOM, so it runs both in the Worker and in Node tests.
// Every field is optional: if Goodreads changes one column, the others keep working.

import type { Book, ReadingSession, ShelfInfo } from "../shared/types";

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

const RATING_TITLES: Record<string, number> = {
  "did not like it": 1,
  "it was ok": 2,
  "liked it": 3,
  "really liked it": 4,
  "it was amazing": 5,
};

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&lrm;|&rlm;/g, "")
    .replace(/&amp;/g, "&");
}

function text(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

/** "Nov 24, 2026" -> "2026-11-24", "Sep 2026" -> "2026-09", "2026" -> "2026". */
export function parseGrDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    return `${m[3]}-${MONTHS[m[1].toLowerCase()]}-${m[2].padStart(2, "0")}`;
  }
  m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[2]}-${MONTHS[m[1].toLowerCase()]}`;
  m = s.match(/^(\d{4})$/);
  if (m) return m[1];
  return null;
}

/** Returns the inner HTML of <td class="field NAME"> in a row, or "" if missing. */
function field(row: string, name: string): string {
  const start = row.indexOf(`<td class="field ${name}"`);
  if (start < 0) return "";
  const end = row.indexOf("</td>", start);
  const td = row.slice(start, end < 0 ? undefined : end);
  const v = td.indexOf('<div class="value">');
  return v < 0 ? td : td.slice(v + '<div class="value">'.length);
}

function num(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** "Fernández y González, Manuel" -> "Manuel Fernández y González". */
function authorName(raw: string): string {
  const s = raw.replace(/\*/g, "").trim();
  const parts = s.split(",");
  if (parts.length === 2 && parts[1].trim()) return `${parts[1].trim()} ${parts[0].trim()}`;
  return s;
}

/** "Sword of Destiny (The Witcher, #0.75)" -> title + series. */
export function splitSeries(fullTitle: string): Pick<Book, "title" | "series"> {
  const m = fullTitle.match(/^(.*\S)\s+\(([^()]+?),?\s+#([\d.]+(?:-[\d.]+)?)\)$/);
  if (m) return { title: m[1], series: { name: m[2].trim(), number: m[3] } };
  return { title: fullTitle, series: null };
}

function upscaleCover(src: string | null): string | null {
  if (!src) return null;
  if (/nophoto/.test(src)) return null;
  return src.replace(/\._S[XY]\d+(_S[XY]\d+)?_\./, "._SX318_.");
}

function parseRating(td: string): number | null {
  const attr = td.match(/data-rating="([\d.]+)"/);
  if (attr) {
    const r = Number(attr[1]);
    return r > 0 ? r : null;
  }
  // Logged-out pages may render read-only stars with a text title instead.
  const titled = td.match(/class="staticStars[^"]*"[^>]*title="([^"]+)"/);
  if (titled && RATING_TITLES[titled[1]] !== undefined) return RATING_TITLES[titled[1]];
  const on = (td.match(/class="(?:star on|staticStar p10)"/g) || []).length;
  return on > 0 ? on : null;
}

function parseSessions(startTd: string, readTd: string): ReadingSession[] {
  // Each reading session has a class like date_read_amzn1grreading_sessionv1<id>.
  const collect = (td: string, kind: "started" | "read") => {
    const out: { id: string; date: string | null }[] = [];
    const re = new RegExp(
      `class="editable_date date_${kind}_([^"\\s]*)"[\\s\\S]*?class="date_${kind}_value">([^<]*)<`,
      "g"
    );
    for (const m of td.matchAll(re)) out.push({ id: m[1], date: parseGrDate(text(m[2])) });
    if (out.length === 0) {
      // Fallback: plain dates anywhere in the cell (e.g. a logged-out layout).
      const plain = text(td).match(/[A-Z][a-z]{2} \d{1,2}, \d{4}|[A-Z][a-z]{2} \d{4}|\b\d{4}\b/g) || [];
      plain.forEach((d, i) => out.push({ id: `#${i}`, date: parseGrDate(d) }));
    }
    return out;
  };
  const starts = collect(startTd, "started");
  const reads = collect(readTd, "read");
  const used = new Set<number>();
  const sessions: ReadingSession[] = reads.map((r, i) => {
    let j = starts.findIndex((x) => x.id === r.id);
    if (j < 0 && i < starts.length && !used.has(i)) j = i;
    if (j >= 0) used.add(j);
    return { started: j >= 0 ? starts[j].date : null, finished: r.date };
  });
  // Sessions that were started but never finished.
  starts.forEach((s, j) => {
    if (!used.has(j)) sessions.push({ started: s.date, finished: null });
  });
  return sessions.filter((s) => s.started || s.finished);
}

export function parseRow(row: string): Book | null {
  const reviewId = row.match(/^<tr id="review_(\d+)"/)?.[1];
  const titleTd = field(row, "title");
  const link = titleTd.match(/<a\b[^>]*href="(\/book\/show\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/);
  if (!reviewId || !link) return null;
  const [tag, href, bookId, inner] = link;
  const titleAttr = tag.match(/title="([^"]*)"/)?.[1];
  const fullTitle = (titleAttr ? decodeEntities(titleAttr) : text(inner)).trim();

  const authorTd = field(row, "author");
  const authorLink = authorTd.match(/href="\/author\/show\/(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/);

  const reviewTd = field(row, "review");
  const fullReview = reviewTd.match(/<span id="freeTextreview\d+"[^>]*>([\s\S]*?)<\/span>/)
    ?? reviewTd.match(/<span id="freeTextContainerreview\d+"[^>]*>([\s\S]*?)<\/span>/);
  const review = fullReview ? text(fullReview[1]) : null;

  const dateAddedTd = field(row, "date_added");
  const added = dateAddedTd.match(/<span title="([^"]+)"/)?.[1];

  const pagesTxt = text(field(row, "num_pages"));
  const pages = num(pagesTxt);

  const formatTxt = text(field(row, "format")).replace(/\[edit\]/g, "").trim();
  const pubTxt = text(field(row, "date_pub"));

  return {
    bookId,
    reviewId,
    fullTitle,
    ...splitSeries(fullTitle),
    url: `https://www.goodreads.com${decodeEntities(href)}`,
    author: authorLink ? authorName(text(authorLink[2])) : text(authorTd),
    authorId: authorLink?.[1] ?? null,
    cover: upscaleCover(field(row, "cover").match(/<img[^>]*src="([^"]+)"/)?.[1] ?? null),
    rating: parseRating(field(row, "rating")),
    avgRating: num(text(field(row, "avg_rating"))),
    numRatings: num(text(field(row, "num_ratings"))),
    pages: pages && pages > 0 ? pages : null,
    published: /unknown/i.test(pubTxt) || !pubTxt ? null : pubTxt,
    publishedYear: num(pubTxt.match(/-?\d{3,4}$/)?.[0]),
    format: formatTxt || null,
    readCount: num(text(field(row, "read_count"))),
    dateAdded: parseGrDate(added ? decodeEntities(added) : text(dateAddedTd)),
    sessions: parseSessions(field(row, "date_started"), field(row, "date_read")),
    shelves: [...field(row, "shelves").matchAll(/class="shelfLink"[^>]*>([^<]*)</g)].map((m) =>
      decodeEntities(m[1]).trim()
    ),
    review: review && review !== "None" ? review : null,
  };
}

export interface ParsedPage {
  books: Book[];
  rowCount: number;
  userName: string | null;
  shelfTotal: number | null;
  hasNext: boolean;
  shelves: ShelfInfo[];
}

/** The shelf list in the left sidebar: "Want to Read (145)", "preferits (13)"... */
export function parseShelfList(html: string): ShelfInfo[] {
  const start = html.indexOf('id="paginatedShelfList"');
  if (start < 0) return [];
  const end = html.indexOf("</div>\n  </div>", start);
  const block = html.slice(start, end > start ? end : start + 20000);
  const out: ShelfInfo[] = [];
  const re = /<a title="[^"]*" class="(?:actionLinkLite|selectedShelf)[^"]*" href="[^"]*[?&](?:amp;)?(?:shelf|tag)=([^"&]+)[^"]*">([\s\S]*?)<\/a>/g;
  for (const m of block.matchAll(re)) {
    const label = text(m[2]);
    const count = label.match(/\((\d[\d,]*)\)\s*$/);
    const slug = decodeURIComponent(decodeEntities(m[1]));
    if (out.some((s) => s.slug === slug)) continue;
    out.push({ slug, name: label.replace(/\s*\(\d[\d,]*\)\s*$/, "").trim(), count: count ? num(count[1]) : null });
  }
  return out;
}

export function parseShelfPage(html: string): ParsedPage {
  const books: Book[] = [];
  let rowCount = 0;
  const parts = html.split('<tr id="review_');
  for (let i = 1; i < parts.length; i++) {
    rowCount++;
    const chunk = parts[i];
    const end = chunk.indexOf("</tr>");
    const book = parseRow('<tr id="review_' + (end < 0 ? chunk : chunk.slice(0, end)));
    if (book) books.push(book);
  }
  const ogTitle = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1];
  const title = ogTitle ? decodeEntities(ogTitle) : "";
  const userName = title.match(/^(.*?)[’']s\s/)?.[1]?.trim() ?? null;
  const shelfTotal = num(title.match(/\(([\d,]+) books?\)/)?.[1]);
  const hasNext = /<a class="next_page"[^>]*rel="next"/.test(html);
  return { books, rowCount, userName, shelfTotal, hasNext, shelves: parseShelfList(html) };
}
