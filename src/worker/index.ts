// Cloudflare Worker: serves the API. Everything that isn't /api/* is a static
// file from the built frontend (see "assets" in wrangler.jsonc).

import { parseShelfPage } from "./parse";
import { parseUserInput } from "../shared/user";
import type { ApiError, ShelfPage } from "../shared/types";

const PER_PAGE = 30; // keeps each request well inside the free plan's CPU budget
const MAX_PAGE = 200;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "en-US,en;q=0.9",
};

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

function shelfUrl(id: string, page: number): string {
  const q = new URLSearchParams({
    shelf: "read",
    sort: "date_read",
    order: "d",
    per_page: String(PER_PAGE),
    page: String(page),
  });
  return `https://www.goodreads.com/review/list/${id}?${q}`;
}

async function fetchShelf(id: string, page: number) {
  const res = await fetch(shelfUrl(id, page), {
    headers: BROWSER_HEADERS,
    redirect: "follow",
    cf: { cacheTtl: 600, cacheEverything: true },
  });
  const html = res.ok ? await res.text() : "";
  return { res, html };
}

async function handleShelf(url: URL): Promise<Response> {
  const id = parseUserInput(url.searchParams.get("user") ?? "");
  if (!id) {
    return fail(400, "bad_input", "Paste your Goodreads profile link (it contains a number, like /user/show/12345678).");
  }
  const page = Math.min(Math.max(Number(url.searchParams.get("page")) || 1, 1), MAX_PAGE);

  let res: Response, html: string;
  try {
    ({ res, html } = await fetchShelf(id, page));
  } catch {
    return fail(502, "upstream", "Couldn't reach Goodreads. Try again in a minute.");
  }
  if (res.status === 404) return fail(404, "not_found_or_private", "No Goodreads user with that ID.");
  if (!res.ok) return fail(502, "upstream", `Goodreads answered with an error (${res.status}).`);
  if (/\/user\/sign_in|\/ap\/signin/.test(res.url)) {
    return fail(403, "not_found_or_private", "This profile is private, so its shelves can't be read.");
  }

  const parsed = parseShelfPage(html);
  const looksLikeShelf = /books on Goodreads/.test(html) || parsed.rowCount > 0;
  if (!looksLikeShelf) {
    return fail(403, "not_found_or_private", "This profile seems private or doesn't exist.");
  }
  if (parsed.rowCount > 0 && parsed.books.length === 0) {
    return fail(500, "parse", "Goodreads changed its page layout and the site needs an update.");
  }

  const body: ShelfPage = {
    user: { id, name: parsed.userName, profileUrl: `https://www.goodreads.com/user/show/${id}` },
    page,
    shelfTotal: parsed.shelfTotal,
    books: parsed.books,
    hasNext: parsed.hasNext,
  };
  return json(body, 200, 600);
}

/** Debug helper: shows what Goodreads sends to the Worker (not signed in). */
async function handleDebug(url: URL): Promise<Response> {
  const id = parseUserInput(url.searchParams.get("user") ?? "");
  if (!id) return fail(400, "bad_input", "Missing ?user=");
  const page = Number(url.searchParams.get("page")) || 1;
  const { res, html } = await fetchShelf(id, page);
  const parsed = parseShelfPage(html);
  const firstRow = html.indexOf('<tr id="review_');
  return json({
    requested: shelfUrl(id, page),
    status: res.status,
    finalUrl: res.url,
    htmlLength: html.length,
    rowCount: parsed.rowCount,
    parsedBooks: parsed.books.length,
    userName: parsed.userName,
    shelfTotal: parsed.shelfTotal,
    hasNext: parsed.hasNext,
    firstBook: parsed.books[0] ?? null,
    firstRowHtml: firstRow >= 0 ? html.slice(firstRow, html.indexOf("</tr>", firstRow) + 5) : null,
    htmlStart: firstRow < 0 ? html.slice(0, 3000) : undefined,
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "GET") return fail(405, "bad_input", "Only GET is supported.");
    switch (url.pathname) {
      case "/api/shelf":
        return handleShelf(url);
      case "/api/debug":
        return handleDebug(url);
      default:
        return fail(404, "not_found", "Unknown API route.");
    }
  },
} satisfies ExportedHandler;
