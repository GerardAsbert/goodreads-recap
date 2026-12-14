import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/worker/index";
import { resetGuard } from "../src/worker/guard";

const bookHtml = readFileSync(new URL("./fixtures/book-page.html", import.meta.url), "utf8");

function memoryKV() {
  const store = new Map<string, { value: string | ArrayBuffer; metadata?: unknown }>();
  const asText = (v: string | ArrayBuffer) => (typeof v === "string" ? v : new TextDecoder().decode(v));
  return {
    store,
    async get(k: string, type?: string) {
      const hit = store.get(k);
      if (!hit) return null;
      return type === "json" ? JSON.parse(asText(hit.value)) : asText(hit.value);
    },
    async getWithMetadata(k: string) {
      const hit = store.get(k);
      if (!hit) return { value: null, metadata: null };
      return { value: new Blob([hit.value]).stream(), metadata: hit.metadata ?? null };
    },
    async put(k: string, value: string | ArrayBuffer, opts?: { metadata?: unknown }) {
      store.set(k, { value, metadata: opts?.metadata });
    },
  };
}
const gzip = (text: string) => new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
const postShare = async (env: any, recap: unknown, headers: Record<string, string> = {}) =>
  call("/api/share", env, { method: "POST", headers: { "Content-Type": "application/gzip", ...headers }, body: await gzip(JSON.stringify(recap)) });
const INDEX = `<!doctype html><html><head><title>Your year in books</title>
<meta name="description" content="Default description" />
<meta property="og:title" content="Your year in books" />
<meta property="og:description" content="Default description" />
<meta property="og:url" content="/" />
<meta property="og:image" content="/og.png" />
<meta name="twitter:title" content="Your year in books" />
<meta name="twitter:description" content="Default description" />
<meta name="twitter:image" content="/og.png" />
</head><body></body></html>`;
const assets = { fetch: async () => new Response(INDEX, { headers: { "Content-Type": "text/html; charset=utf-8" } }) };
const call = (path: string, env: any = {}, init?: RequestInit) => worker.fetch(new Request(`https://example.com${path}`, init), env);

afterEach(() => {
  vi.restoreAllMocks();
  resetGuard();
});

/** A stand-in for a Cloudflare rate limit binding that allows `max` calls. */
const limiter = (max: number) => {
  let used = 0;
  return { calls: () => used, limit: async () => ({ success: ++used <= max }) };
};

describe("worker", () => {
  it("/api/books parses book pages and caches them", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(bookHtml));
    const env = { CACHE: memoryKV() };
    const res = await call("/api/books?ids=220772913", env);
    const body = (await res.json()) as any[];
    expect(body[0]).toMatchObject({ language: "English", ratingsCount: 292287 });
    await call("/api/books?ids=220772913", env);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("only counts books that must be fetched from Goodreads towards a visitor's limit", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(bookHtml));
    const BOOKS_LIMITER = limiter(2);
    const env = { CACHE: memoryKV(), BOOKS_LIMITER };
    expect((await call("/api/books?ids=1,2", env)).status).toBe(200);
    // Saved books are answered without using the limit.
    expect((await call("/api/books?ids=1,2", env)).status).toBe(200);
    expect(BOOKS_LIMITER.calls()).toBe(2);
    const res = await call("/api/books?ids=1,3", env);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("15");
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("stops asking Goodreads for a while after repeated refusals", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("Too many requests", { status: 429 }));
    const env = { CACHE: memoryKV() };
    const res = await call("/api/books?ids=1,2,3", env);
    expect(res.headers.get("X-Busy")).toBe("goodreads");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual([null, null, null]);
    expect([...env.CACHE.store.keys()]).toEqual(["cooldown:goodreads"]);
    // During the cooldown Goodreads isn't contacted at all.
    spy.mockClear();
    const again = await call("/api/books?ids=4", env);
    expect(again.headers.get("X-Busy")).toBe("goodreads");
    expect(spy).not.toHaveBeenCalled();
  });

  it("doesn't save a bot check as if it were a book", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("<html><body>Please verify you are a human</body></html>"));
    const env = { CACHE: memoryKV() };
    const res = await call("/api/books?ids=7", env);
    expect(await res.json()).toEqual([null]);
    expect(res.headers.get("X-Busy")).toBe("goodreads");
    expect([...env.CACHE.store.keys()].filter((k) => k.includes("book:"))).toEqual([]);
  });

  it("backs off from Wikidata when it says 429", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("slow down", { status: 429, headers: { "Retry-After": "90" } }));
    const env = { CACHE: memoryKV(), AUTHORS_LIMITER: limiter(10) };
    const post = () => call("/api/authors", env, { method: "POST", body: JSON.stringify([{ goodreadsId: "123", name: "Ursula K. Le Guin" }]) });
    const res = await post();
    expect(res.status).toBe(503);
    expect(res.headers.get("X-Busy")).toBe("wikidata");
    spy.mockClear();
    expect((await post()).headers.get("X-Busy")).toBe("wikidata");
    expect(spy).not.toHaveBeenCalled();
  });

  it("shares a gzipped recap, keeps its preview, and reads it back as JSON", async () => {
    const env = { CACHE: memoryKV() };
    const recap = { year: 2026, readAll: [{ title: "Dune" }], preview: { title: "Gerard’s 2026 in books", description: "38 books and 11,845 pages." } };
    const res = await postShare(env, recap);
    const { id } = (await res.json()) as { id: string };
    expect(id).toMatch(/^[a-z0-9]{10}$/);
    expect(env.CACHE.store.get(`share:${id}`)!.metadata).toEqual({ gz: 1, title: "Gerard’s 2026 in books", description: "38 books and 11,845 pages." });
    const back = await call(`/api/share/${id}`, env);
    expect(await back.json()).toEqual(recap);
    expect((await call("/api/share/doesnotexist", env)).status).toBe(404);
  });

  it("still accepts plain JSON and reads links stored before compression", async () => {
    const env = { CACHE: memoryKV() };
    const res = await call("/api/share", env, { method: "POST", body: JSON.stringify({ year: 2025, readAll: [] }) });
    const { id } = (await res.json()) as { id: string };
    expect(await (await call(`/api/share/${id}`, env)).json()).toEqual({ year: 2025, readAll: [] });
    env.CACHE.store.set("share:oldlink123", { value: JSON.stringify({ year: 2024, readAll: [] }) });
    expect(await (await call("/api/share/oldlink123", env)).json()).toEqual({ year: 2024, readAll: [] });
  });

  it("limits how many links one visitor can create", async () => {
    const env = { CACHE: memoryKV() };
    const ip = { "CF-Connecting-IP": "203.0.113.9" };
    for (let i = 0; i < 20; i++) expect((await postShare(env, { year: 2026, readAll: [] }, ip)).status).toBe(200);
    const blocked = await postShare(env, { year: 2026, readAll: [] }, ip);
    expect(blocked.status).toBe(429);
    expect(((await blocked.json()) as any).error).toBe("rate_limited");
    expect((await postShare(env, { year: 2026, readAll: [] }, { "CF-Connecting-IP": "198.51.100.1" })).status).toBe(200);
    const burst = { CACHE: memoryKV(), SHARE_LIMITER: { limit: async () => ({ success: false }) } };
    expect((await postShare(burst, { year: 2026, readAll: [] })).status).toBe(429);
  });

  it("rejects oversized, corrupt and invalid shares", async () => {
    const env = { CACHE: memoryKV() };
    const huge = await call("/api/share", env, { method: "POST", headers: { "Content-Type": "application/gzip" }, body: new Uint8Array(5_100_000) });
    expect(huge.status).toBe(413);
    expect(((await huge.json()) as any).error).toBe("too_big");
    expect((await call("/api/share", env, { method: "POST", headers: { "Content-Type": "application/gzip" }, body: "not gzip" })).status).toBe(400);
    expect((await call("/api/share", env, { method: "POST", body: "{}" })).status).toBe(400);
    expect((await call("/api/shelf?user=1")).status).toBe(404);
    expect((await call("/api/debug?book=1")).status).toBe(404);
  });

  it("redirects pages on the old workers.dev address to the site's domain", async () => {
    const res = await worker.fetch(new Request("https://goodreads-recap.someone.workers.dev/r/abc123def0?x=1"), { ASSETS: assets } as any);
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://yearinbooks.app/r/abc123def0?x=1");
    const example = await worker.fetch(new Request("https://goodreads-recap.someone.workers.dev/example"), { ASSETS: assets } as any);
    expect(example.headers.get("Location")).toBe("https://yearinbooks.app/example");
    const recapPage = await (await call("/recap", { ASSETS: assets })).text();
    expect(recapPage).toContain("<title>Your year in books</title>");
    const api = await worker.fetch(new Request("https://goodreads-recap.someone.workers.dev/api/share/nosuchlink"), { CACHE: memoryKV() } as any);
    expect(api.status).toBe(404);
  });

  it("emails suggestions to the owner, tagged and with the reader as Reply-To", async () => {
    const sent: any[] = [];
    const env = { CACHE: memoryKV(), FEEDBACK_TO: "owner@example.com", FEEDBACK_EMAIL: { send: async (m: any) => (sent.push(m), { messageId: "1" }) } };
    const post = (body: unknown, ip = "203.0.113.5") =>
      call("/api/feedback", env, { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: JSON.stringify(body) });

    const ok = await post({ message: "A chart of books by\nauthor country, please!", contact: "reader@example.org", lang: "ca", year: 2026 });
    expect(ok.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "owner@example.com", replyTo: "reader@example.org", from: { email: "feedback@yearinbooks.app" } });
    expect(sent[0].subject).toBe("[Year in books] Suggestion: A chart of books by author country, please!");
    expect(sent[0].text).toContain("A chart of books by\nauthor country, please!");
    expect(sent[0].text).toContain("Language: ca");
    expect(sent[0].text).toContain("Recap year: 2026");

    // No email given: no Reply-To. A filled-in hidden field: quietly ignored.
    await post({ message: "More languages", year: "all" });
    expect(sent[1].replyTo).toBeUndefined();
    expect(sent[1].text).toContain("Recap year: All years");
    expect((await post({ message: "spam spam", website: "http://spam.example" })).status).toBe(200);
    expect(sent).toHaveLength(2);

    expect((await post({ message: "hi" })).status).toBe(400);
    expect((await post({ message: "x".repeat(4001) })).status).toBe(400);
    expect((await post({ message: "Nice site", contact: "not an email" })).status).toBe(400);

    for (let i = 0; i < 9; i++) await post({ message: `Idea ${i}` }, "198.51.100.7");
    expect((await post({ message: "One more idea" }, "198.51.100.7")).status).toBe(200);
    expect((await post({ message: "And another" }, "198.51.100.7")).status).toBe(429);
  });

  it("reports suggestions as unavailable when email isn't set up or sending fails", async () => {
    const body = { method: "POST", body: JSON.stringify({ message: "Hello there" }) };
    expect((await call("/api/feedback", { CACHE: memoryKV() }, body)).status).toBe(503);
    const failing = { CACHE: memoryKV(), FEEDBACK_TO: "owner@example.com", FEEDBACK_EMAIL: { send: async () => { throw Object.assign(new Error("not ready"), { code: "E_SENDER_DOMAIN_NOT_AVAILABLE" }); } } };
    expect((await call("/api/feedback", failing, body)).status).toBe(503);
  });

  it("fills in link-preview tags for the home page and shared recaps", async () => {
    const env = { CACHE: memoryKV(), ASSETS: assets };
    const home = await (await call("/", env)).text();
    expect(home).toContain('<meta property="og:image" content="https://example.com/og.png" />');
    expect(home).toContain('<meta property="og:title" content="Your year in books" />');
    const { id } = (await (await postShare(env, { year: 2026, readAll: [], preview: { title: 'Ana "A" <b>’s 2026', description: "12 books & 3,000 pages." } })).json()) as { id: string };
    const page = await call(`/r/${id}`, env);
    const html = await page.text();
    expect(html).toContain("<title>Ana &quot;A&quot; &lt;b&gt;’s 2026</title>");
    expect(html).toContain('<meta property="og:title" content="Ana &quot;A&quot; &lt;b&gt;’s 2026" />');
    expect(html).toContain('<meta name="twitter:description" content="12 books &amp; 3,000 pages." />');
    expect(html).toContain(`<meta property="og:url" content="https://example.com/r/${id}" />`);
    const unknown = await (await call("/r/nosuchlink", env)).text();
    expect(unknown).toContain('<meta property="og:title" content="Your year in books" />');
  });

  it("only proxies images from Goodreads hosts", async () => {
    expect((await call("/api/img?u=https://evil.example.com/x.jpg")).status).toBe(400);
  });
});
