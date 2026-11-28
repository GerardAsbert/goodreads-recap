import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/worker/index";

const bookHtml = readFileSync(new URL("./fixtures/book-page.html", import.meta.url), "utf8");

function memoryKV() {
  const store = new Map<string, string>();
  return {
    store,
    async get(k: string, type?: string) {
      const v = store.get(k);
      return v == null ? null : type === "json" ? JSON.parse(v) : v;
    },
    async put(k: string, v: string) {
      store.set(k, v);
    },
  };
}
const call = (path: string, env: any = {}, init?: RequestInit) => worker.fetch(new Request(`https://example.com${path}`, init), env);

afterEach(() => vi.restoreAllMocks());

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

  it("shares a recap and reads it back", async () => {
    const env = { CACHE: memoryKV() };
    const res = await call("/api/share", env, { method: "POST", body: JSON.stringify({ year: 2026, readAll: [] }) });
    const { id } = (await res.json()) as { id: string };
    expect(id).toMatch(/^[a-z0-9]{10}$/);
    const back = await call(`/api/share/${id}`, env);
    expect(await back.json()).toEqual({ year: 2026, readAll: [] });
    expect((await call("/api/share/doesnotexist", env)).status).toBe(404);
  });

  it("rejects invalid shares and unknown routes", async () => {
    const env = { CACHE: memoryKV() };
    expect((await call("/api/share", env, { method: "POST", body: "{}" })).status).toBe(400);
    expect((await call("/api/shelf?user=1")).status).toBe(404);
  });

  it("only proxies images from Goodreads hosts", async () => {
    expect((await call("/api/img?u=https://evil.example.com/x.jpg")).status).toBe(400);
  });
});
