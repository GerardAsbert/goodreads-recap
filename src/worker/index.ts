// Cloudflare Worker: serves the API. Everything that isn't /api/* is a static
// file from the built frontend (see "assets" in wrangler.jsonc).
//
// Routes
//   GET  /api/shelf?user=&shelf=read&sort=date_read&page=1   one page of a shelf
//   GET  /api/books?ids=1,2,3                                  extra data from book pages (max 4)
//   POST /api/authors  [{goodreadsId, name}, …]                author facts from Wikidata (max 60)
//   GET  /api/profile?user=&year=                              name, avatar, reading challenge
//   GET  /api/img?u=<cover url>                                same-origin cover images (for "save as image")
//   GET  /api/debug?user=  |  /api/debug?book=                 what Goodreads sends us, for troubleshooting

import { parseShelfPage } from "./parse";
import { parseBookPage } from "./bookpage";
import { parseProfilePage } from "./profile";
import { lookupAuthors } from "./wikidata";
import { parseUserInput } from "../shared/user";
import type { ApiError, AuthorInfo, BookDetails, ShelfPage } from "../shared/types";

export interface Env {
  /** Optional KV namespace for long-lived caching of book pages and authors. */
  CACHE?: KVNamespace;
}

const PER_PAGE = 30; // keeps each request well inside the free plan's CPU budget
const MAX_PAGE = 200;
const MAX_BOOKS_PER_CALL = 4;
const MAX_AUTHORS_PER_CALL = 60;
const DAY = 86400;
const CACHE_VERSION = "v1";

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "en-US,en;q=0.9",
};

const IMAGE_HOSTS = ["i.gr-assets.com", "s.gr-assets.com", "images-na.ssl-images-amazon.com", "m.media-amazon.com"];

function json(body: unknown, status = 200, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheSeconds ? `public, max-age=${cacheSeconds}` : "no-store",
    },
  });
}

function fail(status: number, error: ApiError["error"], message: string): Response {
  return json({ error, message } satisfies ApiError, status);
}

/** Read-through cache in KV. Works without KV too (just doesn't cache). */
async function cached<T>(env: Env, key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const k = `${CACHE_VERSION}:${key}`;
  if (env.CACHE) {
    try {
      const hit = await env.CACHE.get<T>(k, "json");
      if (hit !== null) return hit;
    } catch {
      /* fall through */
    }
  }
  const value = await load();
  if (env.CACHE) {
    try {
      await env.CACHE.put(k, JSON.stringify(value), { expirationTtl: ttl });
    } catch {
      /* free plan write limit reached; serve uncached */
    }
  }
  return value;
}

function goodreads(path: string, cacheTtl = 600) {
  return fetch(`https://www.goodreads.com${path}`, {
    headers: BROWSER_HEADERS,
    redirect: "follow",
    cf: { cacheTtl, cacheEverything: true },
  });
}

function shelfPath(id: string, shelf: string, sort: string, page: number): string {
  const q = new URLSearchParams({ shelf, sort, order: "d", per_page: String(PER_PAGE), page: String(page) });
  return `/review/list/${id}?${q}`;
}

function readUser(url: URL): string | null {
  return parseUserInput(url.searchParams.get("user") ?? "");
}

const NO_USER = "Paste your Goodreads profile link (it contains a number, like /user/show/12345678).";

async function handleShelf(url: URL): Promise<Response> {
  const id = readUser(url);
  if (!id) return fail(400, "bad_input", NO_USER);
  const page = Math.min(Math.max(Number(url.searchParams.get("page")) || 1, 1), MAX_PAGE);
  const shelf = url.searchParams.get("shelf") || "read";
  if (!/^[\w%.-]{1,80}$/.test(shelf)) return fail(400, "bad_input", "Invalid shelf name.");
  const sort = url.searchParams.get("sort") === "date_added" ? "date_added" : "date_read";

  let res: Response;
  try {
    res = await goodreads(shelfPath(id, shelf, sort, page));
  } catch {
    return fail(502, "upstream", "Couldn't reach Goodreads. Try again in a minute.");
  }
  if (res.status === 404) return fail(404, "not_found_or_private", "No Goodreads user with that ID.");
  if (!res.ok) return fail(502, "upstream", `Goodreads answered with an error (${res.status}).`);
  if (/\/user\/sign_in|\/ap\/signin/.test(res.url)) {
    return fail(403, "not_found_or_private", "This profile is private, so its shelves can't be read.");
  }
  const html = await res.text();
  const parsed = parseShelfPage(html);
  if (!/books on Goodreads/.test(html) && parsed.rowCount === 0) {
    return fail(403, "not_found_or_private", "This profile seems private or doesn't exist.");
  }
  if (parsed.rowCount > 0 && parsed.books.length === 0) {
    return fail(500, "parse", "Goodreads changed its page layout and the site needs an update.");
  }

  const body: ShelfPage = {
    user: { id, name: parsed.userName, profileUrl: `https://www.goodreads.com/user/show/${id}` },
    shelf,
    page,
    shelfTotal: parsed.shelfTotal,
    books: parsed.books,
    hasNext: parsed.hasNext,
    shelves: page === 1 ? parsed.shelves : [],
  };
  return json(body, 200, 600);
}

async function handleBooks(url: URL, env: Env): Promise<Response> {
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .slice(0, MAX_BOOKS_PER_CALL);
  if (ids.length === 0) return fail(400, "bad_input", "Missing ?ids=");

  const results = await Promise.all(
    ids.map(async (id): Promise<BookDetails | null> => {
      try {
        return await cached(env, `book:${id}`, 120 * DAY, async () => {
          const res = await goodreads(`/book/show/${id}`, DAY);
          if (!res.ok) throw new Error(String(res.status));
          return parseBookPage(await res.text(), id);
        });
      } catch {
        return null; // not cached, so a later visit retries
      }
    })
  );
  return json(results, 200, 7 * DAY);
}

async function handleAuthors(request: Request, env: Env): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return fail(400, "bad_input", "Expected a JSON list of authors.");
  }
  const authors = (Array.isArray(input) ? input : [])
    .filter((a) => a && typeof a.name === "string")
    .slice(0, MAX_AUTHORS_PER_CALL)
    .map((a) => ({
      goodreadsId: typeof a.goodreadsId === "string" && /^\d+$/.test(a.goodreadsId) ? a.goodreadsId : null,
      name: String(a.name).slice(0, 200),
    }));
  if (authors.length === 0) return json([]);

  const keyOf = (a: { goodreadsId: string | null; name: string }) => a.goodreadsId ?? `name:${a.name}`;
  const found = new Map<string, AuthorInfo>();
  if (env.CACHE) {
    await Promise.all(
      authors.map(async (a) => {
        const hit = await env.CACHE!.get<AuthorInfo>(`${CACHE_VERSION}:author:${keyOf(a)}`, "json").catch(() => null);
        if (hit) found.set(keyOf(a), hit);
      })
    );
  }
  const missing = authors.filter((a) => !found.has(keyOf(a)));
  if (missing.length) {
    try {
      const fresh = await lookupAuthors(missing);
      for (const info of fresh) {
        found.set(info.key, info);
        if (env.CACHE) {
          await env.CACHE.put(`${CACHE_VERSION}:author:${info.key}`, JSON.stringify(info), {
            expirationTtl: (info.wikidataId ? 90 : 14) * DAY,
          }).catch(() => {});
        }
      }
    } catch {
      return fail(502, "upstream", "Couldn't reach Wikidata. Try again in a minute.");
    }
  }
  return json(authors.map((a) => found.get(keyOf(a)) ?? null));
}

async function handleProfile(url: URL): Promise<Response> {
  const id = readUser(url);
  if (!id) return fail(400, "bad_input", NO_USER);
  const year = Number(url.searchParams.get("year")) || new Date().getUTCFullYear();
  try {
    const res = await goodreads(`/user/show/${id}`, 3600);
    if (!res.ok) return fail(502, "upstream", `Goodreads answered with an error (${res.status}).`);
    return json(parseProfilePage(await res.text(), id, year), 200, 3600);
  } catch {
    return fail(502, "upstream", "Couldn't reach Goodreads.");
  }
}

async function handleImage(url: URL): Promise<Response> {
  const target = url.searchParams.get("u") ?? "";
  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return fail(400, "bad_input", "Bad image URL.");
  }
  if (parsed.protocol !== "https:" || !IMAGE_HOSTS.includes(parsed.hostname)) {
    return fail(400, "bad_input", "Image host not allowed.");
  }
  const res = await fetch(parsed.toString(), { cf: { cacheTtl: 30 * DAY, cacheEverything: true } });
  if (!res.ok) return new Response(null, { status: res.status });
  const headers = new Headers();
  headers.set("Content-Type", res.headers.get("Content-Type") ?? "image/jpeg");
  headers.set("Cache-Control", `public, max-age=${30 * DAY}, immutable`);
  return new Response(res.body, { headers });
}

/**
 * Probe: tries the other Goodreads pages that could hold a user's books and reports
 * which ones a signed-out visitor (this Worker) can actually read.
 * Optional ?key= is the private key from the user's shelf RSS link.
 */
async function handleProbe(url: URL): Promise<Response> {
  const id = readUser(url);
  if (!id) return fail(400, "bad_input", "Use ?user=<profile link or id>");
  const key = (url.searchParams.get("key") ?? "").replace(/[^\w-]/g, "");
  const year = new Date().getUTCFullYear();
  const candidates: Record<string, string> = {
    profile: `/user/show/${id}`,
    shelfPage: `/review/list/${id}?shelf=read`,
    rss: `/review/list_rss/${id}?shelf=read`,
    yearInBooks: `/user/year_in_books/${year}/${id}`,
    challenge: `/user_challenges?user_id=${id}`,
    printView: `/review/list/${id}?shelf=read&print=true`,
  };
  if (key) {
    candidates.rssWithKey = `/review/list_rss/${id}?key=${key}&shelf=read`;
    candidates.rssWithKeyPage2 = `/review/list_rss/${id}?key=${key}&shelf=read&page=2`;
    candidates.rssWithKeyAll = `/review/list_rss/${id}?key=${key}&shelf=%23ALL%23&per_page=200`;
  }
  const results = await Promise.all(
    Object.entries(candidates).map(async ([name, path]) => {
      try {
        const res = await goodreads(path, 0);
        const body = await res.text();
        const signIn = /\/user\/sign_in|\/ap\/signin/.test(res.url) || /<title>\s*Sign in/i.test(body);
        return [
          name,
          {
            path: path.replace(key || "\u0000", "KEY"),
            status: res.status,
            signIn,
            length: body.length,
            title: body.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim().slice(0, 120) ?? null,
            items: (body.match(/<item>/g) ?? []).length,
            reviewRows: (body.match(/<tr id="review_/g) ?? []).length,
            bookLinks: new Set(body.match(/\/book\/show\/\d+/g) ?? []).size,
            sample: signIn ? undefined : body.replace(/\s+/g, " ").slice(0, 600),
          },
        ] as const;
      } catch (e) {
        return [name, { path, error: (e as Error).message }] as const;
      }
    })
  );
  return json(Object.fromEntries(results));
}

/** Debug helper: shows what Goodreads sends to the Worker (not signed in). */
async function handleDebug(url: URL): Promise<Response> {
  const book = url.searchParams.get("book");
  if (book && /^\d+$/.test(book)) {
    const res = await goodreads(`/book/show/${book}`, 0);
    const html = await res.text();
    return json({
      status: res.status,
      finalUrl: res.url,
      htmlLength: html.length,
      hasNextData: html.includes('id="__NEXT_DATA__"'),
      hasJsonLd: html.includes('type="application/ld+json"'),
      parsed: parseBookPage(html, book),
    });
  }
  const id = readUser(url);
  if (!id) return fail(400, "bad_input", "Use ?user=<profile link or id> or ?book=<book id>");
  const page = Number(url.searchParams.get("page")) || 1;
  const path = shelfPath(id, url.searchParams.get("shelf") || "read", "date_read", page);
  const res = await goodreads(path, 0);
  const html = await res.text();
  const parsed = parseShelfPage(html);
  const firstRow = html.indexOf('<tr id="review_');
  return json({
    requested: `https://www.goodreads.com${path}`,
    status: res.status,
    finalUrl: res.url,
    htmlLength: html.length,
    rowCount: parsed.rowCount,
    parsedBooks: parsed.books.length,
    userName: parsed.userName,
    shelfTotal: parsed.shelfTotal,
    hasNext: parsed.hasNext,
    shelves: parsed.shelves,
    firstBook: parsed.books[0] ?? null,
    firstRowHtml: firstRow >= 0 ? html.slice(firstRow, html.indexOf("</tr>", firstRow) + 5) : null,
    htmlStart: firstRow < 0 ? html.slice(0, 3000) : undefined,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (request.method === "POST" && url.pathname === "/api/authors") return await handleAuthors(request, env);
      if (request.method !== "GET") return fail(405, "bad_input", "Method not allowed.");
      switch (url.pathname) {
        case "/api/shelf":
          return await handleShelf(url);
        case "/api/books":
          return await handleBooks(url, env);
        case "/api/profile":
          return await handleProfile(url);
        case "/api/img":
          return await handleImage(url);
        case "/api/debug":
          return await handleDebug(url);
        case "/api/probe":
          return await handleProbe(url);
        case "/api/raw-yib": {
          // Temporary: raw HTML of the Year in Books page, as a download, to design its parser.
          const id = readUser(url);
          const year = Number(url.searchParams.get("year")) || new Date().getUTCFullYear();
          if (!id) return fail(400, "bad_input", NO_USER);
          const res = await goodreads(`/user/year_in_books/${year}/${id}`, 0);
          return new Response(await res.text(), {
            status: res.status,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Content-Disposition": `attachment; filename="year-in-books-${year}-${id}.html"`,
            },
          });
        }
        default:
          return fail(404, "not_found", "Unknown API route.");
      }
    } catch (e) {
      return fail(500, "upstream", `Unexpected error: ${(e as Error).message}`);
    }
  },
} satisfies ExportedHandler<Env>;
