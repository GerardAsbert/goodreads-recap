// Cloudflare Worker: serves the API. Everything that isn't /api/* is a static
// file from the built frontend (see "assets" in wrangler.jsonc).
//
// The reader's Goodreads export is parsed in the browser. The Worker only:
//   GET  /api/books?ids=1,2,3        details from Goodreads book pages (max 4)
//   POST /api/authors                Wikidata facts for [{goodreadsId, name}] (max 60)
//   GET  /api/img?u=<cover url>      same-origin cover images (for "Save image")
//   POST /api/share                  stores a recap snapshot the reader chose to share
//   GET  /api/share/<id>             reads it back
//   POST /api/feedback               emails a reader's suggestion to the site's owner
//
// It also serves "/" and "/r/<id>" itself, to fill in the link-preview tags (title,
// description, absolute image URL) that chat apps read when someone pastes a link.

import { parseBookPage } from "./bookpage";
import { lookupAuthors, WikidataError } from "./wikidata";
import { isCooling, isRefusal, noteRefusal, startCooldown, type Upstream } from "./guard";
import type { ApiError, AuthorInfo, BookDetails, SharePreview } from "../shared/types";
import { SITE_HOST } from "../shared/site";
import { homePath, langFromPath, type Lang } from "../app/i18n/state";

export interface Env {
  /** KV namespace: long-lived cache for book pages and authors, plus shared recaps. */
  CACHE?: KVNamespace;
  /** The built frontend, used to serve index.html with preview tags filled in. */
  ASSETS?: Fetcher;
  /** Short burst limit on creating share links (see wrangler.jsonc). */
  SHARE_LIMITER?: RateLimit;
  /** Cloudflare Email Sending, for suggestions (see wrangler.jsonc). */
  FEEDBACK_EMAIL?: SendEmail;
  /** Where suggestions go. A secret set in the Cloudflare dashboard, so it isn't in the public code. */
  FEEDBACK_TO?: string;
  /** Short burst limit on sending suggestions. */
  FEEDBACK_LIMITER?: RateLimit;
  /** Per-visitor limit on books fetched from Goodreads (saved books don't count). */
  BOOKS_LIMITER?: RateLimit;
  /** Per-visitor limit on author lookups that reach Wikidata (saved authors don't count). */
  AUTHORS_LIMITER?: RateLimit;
}

const MAX_BOOKS_PER_CALL = 4;
const MAX_AUTHORS_PER_CALL = 60;
/** What the page is told to wait when it hits a per-visitor limit, in seconds. */
const LIMIT_RETRY_AFTER = 15;
const DAY = 86400;
/*
  Share limits. Recaps arrive gzipped. A typical recap is well under 100 KB; an extreme
  3,000-book library with a long review on every book is about 4 MB, so it still fits.
  The daily caps bound what a script could store: per visitor, and overall as a backstop
  for the hosting bill.
*/
const MAX_SHARE_GZ_BYTES = 5_000_000;
const MAX_SHARE_JSON_BYTES = 40_000_000;
const SHARES_PER_IP_PER_DAY = 20;
const SHARES_PER_DAY = 3000;

/* Suggestions: one inbox, so the caps are low. Each email comes from this address with this
   subject tag, so they're easy to filter. */
const FEEDBACK_FROM = `feedback@${SITE_HOST}`;
const FEEDBACK_TAG = "[Year in books]";
const FEEDBACK_MAX_CHARS = 4000;
const FEEDBACKS_PER_IP_PER_DAY = 10;
const FEEDBACKS_PER_DAY = 300;
const SHARE_TTL = 400 * DAY;
const CACHE_VERSION = "v3";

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

/** A saved value from KV, or null. */
async function readCache<T>(env: Env, key: string): Promise<T | null> {
  if (!env.CACHE) return null;
  return await env.CACHE.get<T>(`${CACHE_VERSION}:${key}`, "json").catch(() => null);
}

async function writeCache(env: Env, key: string, value: unknown, ttl: number) {
  await env.CACHE?.put(`${CACHE_VERSION}:${key}`, JSON.stringify(value), { expirationTtl: ttl }).catch(() => {});
}

const visitor = (request: Request) => request.headers.get("CF-Connecting-IP") ?? "unknown";

/** "Slow down": the page waits `Retry-After` seconds and asks again. */
function rateLimited(message: string): Response {
  const res = fail(429, "rate_limited", message);
  res.headers.set("Retry-After", String(LIMIT_RETRY_AFTER));
  return res;
}

/** Tells the page that a service is refusing right now, so some details are missing. */
function markBusy(res: Response, upstream: Upstream): Response {
  res.headers.set("X-Busy", upstream);
  return res;
}

/**
 * Not cached at Cloudflare's edge: if Goodreads ever answers with a bot check instead of
 * the book, that page must not be kept. Real book pages are saved in KV instead.
 */
function goodreads(path: string) {
  return fetch(`https://www.goodreads.com${path}`, { headers: BROWSER_HEADERS, redirect: "follow" });
}

/** A real book page carries its data in one of these; a bot check or error page doesn't. */
const looksLikeBookPage = (html: string) => html.includes('id="__NEXT_DATA__"') || html.includes('type="application/ld+json"');

async function handleBooks(request: Request, url: URL, env: Env): Promise<Response> {
  const ids = [...new Set((url.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s)))]
    .slice(0, MAX_BOOKS_PER_CALL);
  if (ids.length === 0) return fail(400, "bad_input", "Missing ?ids=");

  // Saved books cost Goodreads nothing, so they're always answered.
  const results = await Promise.all(ids.map((id) => readCache<BookDetails>(env, `book:${id}`)));
  const missing = ids.filter((_, i) => results[i] === null);
  let busy = false;

  if (missing.length && (await isCooling(env.CACHE, "goodreads"))) {
    busy = true;
  } else if (missing.length) {
    // Each book we'd fetch from Goodreads counts towards this visitor's limit.
    if (env.BOOKS_LIMITER) {
      for (const _ of missing) {
        if (!(await env.BOOKS_LIMITER.limit({ key: visitor(request) })).success) return rateLimited("Too many new books in a short time.");
      }
    }
    await Promise.all(
      missing.map(async (id) => {
        try {
          const res = await goodreads(`/book/show/${id}`);
          if (!res.ok) {
            if (isRefusal(res.status)) {
              busy = true;
              await noteRefusal(env.CACHE, "goodreads");
            }
            return; // not saved, so a later visit retries
          }
          const html = await res.text();
          if (!looksLikeBookPage(html)) {
            busy = true;
            await noteRefusal(env.CACHE, "goodreads");
            return;
          }
          const details = parseBookPage(html, id);
          results[ids.indexOf(id)] = details;
          await writeCache(env, `book:${id}`, details, 120 * DAY);
        } catch {
          // network trouble: not saved, so a later visit retries
        }
      })
    );
  }
  // Only complete answers may be kept by the browser; otherwise "try again" would get the same gaps.
  const res = json(results, 200, results.every((r) => r !== null) ? 7 * DAY : 0);
  return busy ? markBusy(res, "goodreads") : res;
}

async function handleAuthors(request: Request, env: Env): Promise<Response> {
  const ip = visitor(request);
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
    if (await isCooling(env.CACHE, "wikidata")) {
      return markBusy(fail(503, "unavailable", "Wikidata is busy. Try again in a few minutes."), "wikidata");
    }
    // One lookup (up to 60 new authors) counts once towards this visitor's limit.
    if (env.AUTHORS_LIMITER && !(await env.AUTHORS_LIMITER.limit({ key: ip })).success) {
      return rateLimited("Too many author lookups in a short time.");
    }
    try {
      const fresh = await lookupAuthors(missing);
      for (const info of fresh) {
        found.set(info.key, info);
        await env.CACHE?.put(`${CACHE_VERSION}:author:${info.key}`, JSON.stringify(info), {
          expirationTtl: (info.wikidataId ? 90 : 14) * DAY,
        }).catch(() => {});
      }
    } catch (e) {
      if (e instanceof WikidataError && e.status === 429) {
        // Wikidata asks clients to back off when it says this.
        await startCooldown(env.CACHE, "wikidata", e.retryAfter ?? undefined);
        return markBusy(fail(503, "unavailable", "Wikidata is busy. Try again in a few minutes."), "wikidata");
      }
      if (e instanceof WikidataError && (isRefusal(e.status) || e.status >= 500)) await noteRefusal(env.CACHE, "wikidata");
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

type ShareMeta = { gz: 1 } & Partial<SharePreview>;

async function gzipBytes(text: string): Promise<ArrayBuffer> {
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
}

/** Gunzips, giving up (null) on bad data or once the output passes `max` bytes. */
async function gunzipText(bytes: ArrayBuffer, max: number): Promise<string | null> {
  try {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.byteLength;
    }
    return new TextDecoder().decode(out);
  } catch {
    return null;
  }
}

/** Keeps the preview short enough for KV metadata (1 KB) and free of control characters. */
function cleanPreview(p: unknown): SharePreview | null {
  if (!p || typeof p !== "object") return null;
  const tidy = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
  const preview = { title: tidy((p as any).title, 120), description: tidy((p as any).description, 280) };
  while (new TextEncoder().encode(JSON.stringify(preview)).byteLength > 900) preview.description = preview.description.slice(0, -20);
  return preview.title ? preview : null;
}

async function bumpCounter(kv: KVNamespace, key: string, current: number) {
  await kv.put(key, String(current + 1), { expirationTtl: 2 * DAY }).catch(() => {});
}

async function handleShareCreate(request: Request, env: Env): Promise<Response> {
  if (!env.CACHE) return fail(503, "unavailable", "Sharing isn't set up on this server yet.");
  const kv = env.CACHE;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";

  // Bursts first (cheap, no storage), then the daily caps.
  if (env.SHARE_LIMITER && !(await env.SHARE_LIMITER.limit({ key: ip })).success) {
    return fail(429, "rate_limited", "Too many links in a short time.");
  }
  const day = new Date().toISOString().slice(0, 10);
  const ipKey = `quota:share:${day}:${ip}`;
  const allKey = `quota:share:${day}:all`;
  const [ipCount, allCount] = await Promise.all([ipKey, allKey].map(async (k) => Number((await kv.get(k).catch(() => null)) ?? 0)));
  if (ipCount >= SHARES_PER_IP_PER_DAY || allCount >= SHARES_PER_DAY) {
    return fail(429, "rate_limited", "Too many links today.");
  }

  const gzipped = (request.headers.get("Content-Type") ?? "").includes("gzip");
  const limit = gzipped ? MAX_SHARE_GZ_BYTES : MAX_SHARE_JSON_BYTES;
  if (Number(request.headers.get("Content-Length") ?? 0) > limit) return fail(413, "too_big", "This recap is too big to share.");
  const raw = await request.arrayBuffer();
  if (raw.byteLength > limit) return fail(413, "too_big", "This recap is too big to share.");

  const text = gzipped ? await gunzipText(raw, MAX_SHARE_JSON_BYTES) : new TextDecoder().decode(raw);
  if (text == null) return fail(400, "bad_input", "Invalid recap.");
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail(400, "bad_input", "Invalid recap.");
  }
  if (!parsed || typeof parsed.year !== "number" || !Array.isArray(parsed.readAll)) {
    return fail(400, "bad_input", "Invalid recap.");
  }
  const stored = gzipped ? raw : await gzipBytes(text);
  if (stored.byteLength > MAX_SHARE_GZ_BYTES) return fail(413, "too_big", "This recap is too big to share.");

  const id = newId();
  const meta: ShareMeta = { gz: 1, ...cleanPreview(parsed.preview) };
  await kv.put(`share:${id}`, stored, { expirationTtl: SHARE_TTL, metadata: meta });
  await Promise.all([bumpCounter(kv, ipKey, ipCount), bumpCounter(kv, allKey, allCount)]);
  return json({ id });
}

const looksLikeEmail = (s: string) => /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(s);
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * A suggestion from the box under "Enjoyed your recap?". Sends one plain-text email to the
 * owner: the message, the reader's email as Reply-To if they gave one, their language and the
 * year they were looking at. Nothing is stored.
 */
async function handleFeedback(request: Request, env: Env): Promise<Response> {
  if (!env.FEEDBACK_EMAIL || !env.FEEDBACK_TO) return fail(503, "unavailable", "Suggestions aren't set up on this server yet.");
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (env.FEEDBACK_LIMITER && !(await env.FEEDBACK_LIMITER.limit({ key: ip })).success) {
    return fail(429, "rate_limited", "Too many suggestions in a short time.");
  }
  const kv = env.CACHE;
  const day = new Date().toISOString().slice(0, 10);
  const ipKey = `quota:feedback:${day}:${ip}`;
  const allKey = `quota:feedback:${day}:all`;
  const [ipCount, allCount] = kv ? await Promise.all([ipKey, allKey].map(async (k) => Number((await kv.get(k).catch(() => null)) ?? 0))) : [0, 0];
  if (ipCount >= FEEDBACKS_PER_IP_PER_DAY || allCount >= FEEDBACKS_PER_DAY) return fail(429, "rate_limited", "Too many suggestions today.");

  if (Number(request.headers.get("Content-Length") ?? 0) > 32_000) return fail(413, "too_big", "Too long.");
  let body: any;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return fail(400, "bad_input", "Invalid suggestion.");
  }
  // A hidden field people never see; bots that fill in every field get a quiet "thanks".
  if (typeof body?.website === "string" && body.website.trim()) return json({ ok: true });
  const message = typeof body?.message === "string" ? body.message.replace(/\r\n?/g, "\n").trim() : "";
  if (message.length < 3 || message.length > FEEDBACK_MAX_CHARS) return fail(400, "bad_input", "Write between 3 and 4,000 characters.");
  const contact = typeof body?.contact === "string" ? oneLine(body.contact).slice(0, 200) : "";
  if (contact && !looksLikeEmail(contact)) return fail(400, "bad_input", "That email address doesn't look right.");
  const lang = typeof body?.lang === "string" ? oneLine(body.lang).slice(0, 10) : "";
  const year = body?.year === "all" ? "All years" : Number.isInteger(body?.year) ? String(body.year) : "";

  const snippet = oneLine(message);
  const subject = `${FEEDBACK_TAG} Suggestion: ${snippet.length > 60 ? `${snippet.slice(0, 57)}…` : snippet}`;
  const text = [
    message,
    "",
    "—",
    `Reply to: ${contact || "(no email given)"}`,
    `Language: ${lang || "?"}`,
    `Recap year: ${year || "?"}`,
    `Sent: ${new Date().toISOString()}`,
  ].join("\n");
  try {
    await env.FEEDBACK_EMAIL.send({
      from: { email: FEEDBACK_FROM, name: "Year in books" },
      to: env.FEEDBACK_TO,
      ...(contact ? { replyTo: contact } : {}),
      subject,
      text,
    });
  } catch (e) {
    console.error("feedback email failed", (e as { code?: string }).code, (e as Error).message);
    return fail(503, "unavailable", "Your suggestion couldn't be sent right now.");
  }
  if (kv) await Promise.all([bumpCounter(kv, ipKey, ipCount), bumpCounter(kv, allKey, allCount)]);
  return json({ ok: true });
}

async function handleShareGet(id: string, env: Env): Promise<Response> {
  if (!env.CACHE) return fail(503, "unavailable", "Sharing isn't set up on this server yet.");
  const { value, metadata } = await env.CACHE.getWithMetadata<ShareMeta>(`share:${id}`, "stream");
  if (!value) return fail(404, "not_found", "This recap link doesn't exist or has expired.");
  // Links made before compression was added are stored as plain JSON.
  const body = metadata?.gz ? value.pipeThrough(new DecompressionStream("gzip")) : value;
  return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Sets a <meta> tag's content in index.html, matched by its name or property attribute. */
function setMeta(html: string, attr: "name" | "property", key: string, value: string): string {
  const re = new RegExp(`(<meta\\s+${attr}="${key.replace(/[:.]/g, "\\$&")}"\\s+content=")[^"]*(")`);
  return html.replace(re, (_, a, b) => a + escapeAttr(value) + b);
}

/** The build's plain-HTML copy of the home page (see scripts/prerender.mjs), between these tags. */
const PRERENDERED = /<div id="app"><div class="prerendered">[\s\S]*<\/div><\/div>(?=\s*<\/body>)/;

/**
 * Serves a page's HTML with absolute preview-image and page URLs. Home pages ("/", "/es"…) come
 * from the build's copy in their language; other pages (shared recaps, /recap, /example) get the
 * app shell without the home page's text and links, and a shared recap gets its own title.
 */
async function handlePage(request: Request, env: Env, url: URL, home: Lang | null, shareId: string | null): Promise<Response> {
  if (!env.ASSETS) return fail(404, "not_found", "Not found.");
  const fetchAsset = (path: string) => env.ASSETS!.fetch(new Request(new URL(path, url), { headers: request.headers }));
  let asset = await fetchAsset(home && home !== "en" ? `/_home/${home}` : "/");
  // Without the build step that writes the other languages, the app still reads the address.
  if (!asset.ok && home) asset = await fetchAsset("/");
  if (!asset.ok || !(asset.headers.get("Content-Type") ?? "").includes("text/html")) return asset;
  let html = await asset.text();
  if (!home) {
    html = html.replace(PRERENDERED, '<div id="app"></div>');
    html = html.replace(/\s*<link rel="(?:canonical|alternate)"[^>]*>/g, "");
  }

  let preview: Partial<SharePreview> = {};
  if (shareId && env.CACHE) {
    const hit = await env.CACHE.getWithMetadata<ShareMeta>(`share:${shareId}`, "stream").catch(() => null);
    await hit?.value?.cancel().catch(() => {});
    preview = hit?.metadata ?? {};
  }
  const image = `${url.origin}/og.png`;
  html = setMeta(html, "property", "og:image", image);
  html = setMeta(html, "name", "twitter:image", image);
  html = setMeta(html, "property", "og:url", url.origin + url.pathname);
  if (preview.title) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(preview.title)}</title>`);
    html = setMeta(html, "property", "og:title", preview.title);
    html = setMeta(html, "name", "twitter:title", preview.title);
  }
  if (preview.description) {
    html = setMeta(html, "name", "description", preview.description);
    html = setMeta(html, "property", "og:description", preview.description);
    html = setMeta(html, "name", "twitter:description", preview.description);
  }
  const headers = new Headers(asset.headers);
  headers.delete("Content-Length");
  headers.delete("ETag");
  headers.set("Cache-Control", "public, max-age=300");
  return new Response(html, { status: 200, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (!url.pathname.startsWith("/api/")) {
        if (url.hostname.endsWith(".workers.dev") && request.method === "GET") {
          return Response.redirect(`https://${SITE_HOST}${url.pathname}${url.search}`, 301);
        }
        if (request.method !== "GET") return env.ASSETS ? env.ASSETS.fetch(request) : fail(404, "not_found", "Not found.");
        // The build's copies of the home page are only reachable at their own addresses.
        if (url.pathname.startsWith("/_home/")) return fail(404, "not_found", "Not found.");
        // One address per language: "/en" is "/", and "/es/" is "/es".
        const home = langFromPath(url.pathname) ?? (url.pathname === "/en" || url.pathname === "/en/" ? "en" : null);
        if (home && url.pathname !== homePath(home)) return Response.redirect(`${url.origin}${homePath(home)}${url.search}`, 301);
        const shared = url.pathname.match(/^\/r\/([a-z0-9]{6,20})\/?$/);
        if (home || shared || url.pathname === "/recap" || url.pathname.startsWith("/recap/") || url.pathname === "/example") {
          return await handlePage(request, env, url, home, shared?.[1] ?? null);
        }
        return env.ASSETS ? env.ASSETS.fetch(request) : fail(404, "not_found", "Not found.");
      }
      if (request.method === "POST") {
        if (url.pathname === "/api/authors") return await handleAuthors(request, env);
        if (url.pathname === "/api/share") return await handleShareCreate(request, env);
        if (url.pathname === "/api/feedback") return await handleFeedback(request, env);
        return fail(404, "not_found", "Unknown API route.");
      }
      if (request.method !== "GET") return fail(405, "bad_input", "Method not allowed.");
      const share = url.pathname.match(/^\/api\/share\/([a-z0-9]{6,20})$/);
      if (share) return await handleShareGet(share[1], env);
      switch (url.pathname) {
        case "/api/books":
          return await handleBooks(request, url, env);
        case "/api/img":
          return await handleImage(url);
        default:
          return fail(404, "not_found", "Unknown API route.");
      }
    } catch (e) {
      return fail(500, "upstream", `Unexpected error: ${(e as Error).message}`);
    }
  },
} satisfies ExportedHandler<Env>;
