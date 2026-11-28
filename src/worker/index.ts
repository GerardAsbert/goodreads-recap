// Cloudflare Worker: serves the API. Everything that isn't /api/* is a static
// file from the built frontend (see "assets" in wrangler.jsonc).
//
// The reader's Goodreads export is parsed in the browser. The Worker only:
//   GET  /api/books?ids=1,2,3        details from Goodreads book pages (max 4)
//   POST /api/authors                Wikidata facts for [{goodreadsId, name}] (max 60)
//   GET  /api/img?u=<cover url>      same-origin cover images (for "Save image")
//   POST /api/share                  stores a recap snapshot the reader chose to share
//   GET  /api/share/<id>             reads it back
//   GET  /api/debug?book=<id>        what a book page gives us, for troubleshooting

import { parseBookPage } from "./bookpage";
import { lookupAuthors } from "./wikidata";
import type { ApiError, AuthorInfo, BookDetails } from "../shared/types";

export interface Env {
  /** KV namespace: long-lived cache for book pages and authors, plus shared recaps. */
  CACHE?: KVNamespace;
}

const MAX_BOOKS_PER_CALL = 4;
const MAX_AUTHORS_PER_CALL = 60;
const MAX_SHARE_BYTES = 4_000_000;
const DAY = 86400;
const CACHE_VERSION = "v2";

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
    const hit = await env.CACHE.get<T>(k, "json").catch(() => null);
    if (hit !== null) return hit;
  }
  const value = await load();
  if (env.CACHE) await env.CACHE.put(k, JSON.stringify(value), { expirationTtl: ttl }).catch(() => {});
  return value;
}

function goodreads(path: string, cacheTtl = DAY) {
  return fetch(`https://www.goodreads.com${path}`, {
    headers: BROWSER_HEADERS,
    redirect: "follow",
    cf: { cacheTtl, cacheEverything: true },
  });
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
          const res = await goodreads(`/book/show/${id}`);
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
        await env.CACHE?.put(`${CACHE_VERSION}:author:${info.key}`, JSON.stringify(info), {
          expirationTtl: (info.wikidataId ? 90 : 14) * DAY,
        }).catch(() => {});
      }
    } catch {
      return fail(502, "upstream", "Couldn't reach Wikidata. Try again in a minute.");
    }
  }
  return json(authors.map((a) => found.get(keyOf(a)) ?? null));
}

async function handleImage(url: URL): Promise<Response> {
  let parsed: URL;
  try {
    parsed = new URL(url.searchParams.get("u") ?? "");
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

function newId(): string {
  const alphabet = "23456789abcdefghijkmnpqrstuvwxyz";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

async function handleShareCreate(request: Request, env: Env): Promise<Response> {
  if (!env.CACHE) return fail(503, "unavailable", "Sharing isn't set up on this server yet.");
  const body = await request.text();
  if (body.length > MAX_SHARE_BYTES) return fail(413, "bad_input", "This recap is too big to share.");
  let parsed: any;
  try {
    parsed = JSON.parse(body);
  } catch {
    return fail(400, "bad_input", "Invalid recap.");
  }
  if (!parsed || typeof parsed.year !== "number" || !Array.isArray(parsed.readAll)) {
    return fail(400, "bad_input", "Invalid recap.");
  }
  const id = newId();
  await env.CACHE.put(`share:${id}`, body, { expirationTtl: 400 * DAY });
  return json({ id });
}

async function handleShareGet(id: string, env: Env): Promise<Response> {
  if (!env.CACHE) return fail(503, "unavailable", "Sharing isn't set up on this server yet.");
  const body = await env.CACHE.get(`share:${id}`);
  if (!body) return fail(404, "not_found", "This recap link doesn't exist or has expired.");
  return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

async function handleDebug(url: URL): Promise<Response> {
  const book = url.searchParams.get("book");
  if (!book || !/^\d+$/.test(book)) return fail(400, "bad_input", "Use ?book=<book id>");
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (request.method === "POST") {
        if (url.pathname === "/api/authors") return await handleAuthors(request, env);
        if (url.pathname === "/api/share") return await handleShareCreate(request, env);
        return fail(404, "not_found", "Unknown API route.");
      }
      if (request.method !== "GET") return fail(405, "bad_input", "Method not allowed.");
      const share = url.pathname.match(/^\/api\/share\/([a-z0-9]{6,20})$/);
      if (share) return await handleShareGet(share[1], env);
      switch (url.pathname) {
        case "/api/books":
          return await handleBooks(url, env);
        case "/api/img":
          return await handleImage(url);
        case "/api/debug":
          return await handleDebug(url);
        default:
          return fail(404, "not_found", "Unknown API route.");
      }
    } catch (e) {
      return fail(500, "upstream", `Unexpected error: ${(e as Error).message}`);
    }
  },
} satisfies ExportedHandler<Env>;
