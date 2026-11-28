import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/worker/index";

const html = readFileSync(new URL("./fixtures/shelf-page.html", import.meta.url), "utf8");

function call(path: string) {
  return worker.fetch(new Request(`https://example.com${path}`), {} as never, {} as never);
}

function mockGoodreads(body: string, status = 200, url = "https://www.goodreads.com/review/list/1") {
  const res = new Response(body, { status });
  Object.defineProperty(res, "url", { value: url });
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(res);
}

afterEach(() => vi.restoreAllMocks());

describe("/api/shelf", () => {
  it("returns parsed books and asks Goodreads for the right page", async () => {
    const spy = mockGoodreads(html);
    const res = await call("/api/shelf?user=https://www.goodreads.com/user/show/156549304-gerard-asbert&page=2");
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.user.id).toBe("156549304");
    expect(body.page).toBe(2);
    expect(body.books).toHaveLength(3);
    const requested = String(spy.mock.calls[0][0]);
    expect(requested).toContain("/review/list/156549304?");
    expect(requested).toContain("sort=date_read");
    expect(requested).toContain("page=2");
  });

  it("rejects input without an ID", async () => {
    const res = await call("/api/shelf?user=gerardasbert");
    expect(res.status).toBe(400);
  });

  it("detects private profiles", async () => {
    mockGoodreads("<html>sign in</html>", 200, "https://www.goodreads.com/user/sign_in");
    const res = await call("/api/shelf?user=123");
    expect(res.status).toBe(403);
    expect(((await res.json()) as any).error).toBe("not_found_or_private");
  });

  it("reports a layout change when rows exist but can't be parsed", async () => {
    mockGoodreads('<tr id="review_1"><td>???</td></tr>');
    const res = await call("/api/shelf?user=123");
    expect(res.status).toBe(500);
  });
});
