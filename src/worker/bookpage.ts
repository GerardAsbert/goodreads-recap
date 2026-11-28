// Parser for a Goodreads book page (https://www.goodreads.com/book/show/<id>).
// The page is a Next.js app: all its data sits in <script id="__NEXT_DATA__">
// as an Apollo cache (objects keyed by "Book:…", "Work:…", linked with {"__ref": …}).
// JSON-LD (<script type="application/ld+json">) is used as a fallback.

import type { BookDetails } from "../shared/types";
import { decodeEntities } from "../shared/text";

type Obj = Record<string, any>;

function extractScript(html: string, marker: string): string | null {
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const start = html.indexOf(">", i) + 1;
  const end = html.indexOf("</script>", start);
  return end > start ? html.slice(start, end) : null;
}

function asArray<T = any>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

export function parseBookPage(html: string, bookId: string): BookDetails {
  const details: BookDetails = {
    bookId,
    language: null,
    originalTitle: null,
    genres: [],
    places: [],
    awards: [],
    firstPublished: null,
    authorId: null,
    cover: null,
    ratingsCount: null,
    pages: null,
  };

  const nextRaw = extractScript(html, 'id="__NEXT_DATA__"');
  let state: Obj | null = null;
  if (nextRaw) {
    try {
      state = JSON.parse(nextRaw)?.props?.pageProps?.apolloState ?? null;
    } catch {
      state = null;
    }
  }

  if (state) {
    const deref = (v: any): any => (v && typeof v === "object" && typeof v.__ref === "string" ? state![v.__ref] : v);
    const objects = Object.values(state) as Obj[];
    const book =
      objects.find((o) => o?.__typename === "Book" && String(o.legacyId) === bookId) ??
      objects.find((o) => o?.__typename === "Book" && o.details);
    if (book) {
      details.language = book.details?.language?.name ?? null;
      details.cover = typeof book.imageUrl === "string" ? book.imageUrl : null;
      details.pages = typeof book.details?.numPages === "number" && book.details.numPages > 0 ? book.details.numPages : null;
      details.genres = asArray(book.bookGenres)
        .map((g) => deref(g?.genre)?.name ?? g?.genre?.name)
        .filter((n): n is string => typeof n === "string");
      const author = deref(book.primaryContributorEdge?.node);
      if (author?.legacyId != null) details.authorId = String(author.legacyId);
      const work = deref(book.work);
      const stats = work?.stats;
      if (typeof stats?.ratingsCount === "number") details.ratingsCount = stats.ratingsCount;
      const wd = work?.details;
      if (wd) {
        details.originalTitle = typeof wd.originalTitle === "string" && wd.originalTitle.trim() ? wd.originalTitle.trim() : null;
        details.firstPublished = typeof wd.publicationTime === "number" ? wd.publicationTime : null;
        details.places = asArray(wd.places)
          .map((p) => deref(p))
          .filter((p) => p?.name)
          .map((p) => ({ name: String(p.name), country: p.countryName ? String(p.countryName) : null }));
        details.awards = asArray(wd.awardsWon)
          .map((a) => deref(a))
          .filter((a) => a?.name)
          .map((a) => ({
            name: String(a.name),
            category: a.category ? String(a.category) : null,
            year: typeof a.awardedAt === "number" ? new Date(a.awardedAt).getUTCFullYear() : null,
            won: String(a.designation ?? "").toUpperCase() === "WINNER",
          }));
      }
    }
  }

  if (!details.cover) {
    const og = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/)?.[1];
    details.cover = og && !/nophoto/.test(og) ? decodeEntities(og) : null;
  }

  // Fallback / complement: JSON-LD.
  if (!details.language || details.awards.length === 0) {
    const ldRaw = extractScript(html, 'type="application/ld+json"');
    if (ldRaw) {
      try {
        const ld = JSON.parse(ldRaw);
        if (!details.language && typeof ld.inLanguage === "string") details.language = ld.inLanguage;
        if (details.ratingsCount == null && typeof ld.aggregateRating?.ratingCount === "number") details.ratingsCount = ld.aggregateRating.ratingCount;
        if (!details.pages && typeof ld.numberOfPages === "number") details.pages = ld.numberOfPages;
        if (!details.cover && typeof ld.image === "string") details.cover = ld.image;
        if (details.awards.length === 0 && typeof ld.awards === "string") {
          details.awards = decodeEntities(ld.awards)
            .split(/,\s*(?=[A-Z])/)
            .map((s: string) => s.trim())
            .filter(Boolean)
            .map((s: string) => {
              const year = s.match(/\((\d{4})\)/);
              return {
                name: s.replace(/\s*\(\d{4}\)\s*$/, "").replace(/\s+(Nominee|Winner)\b.*$/i, "").trim(),
                category: s.match(/for (.+?)(?:\s*\(\d{4}\))?$/)?.[1] ?? null,
                year: year ? Number(year[1]) : null,
                won: !/nominee/i.test(s),
              };
            });
        }
      } catch {
        /* ignore */
      }
    }
  }

  return details;
}
