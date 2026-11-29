import { afterEach, describe, expect, it, vi } from "vitest";
import { siteHost, siteOrigin } from "../src/app/lib/site";

afterEach(() => vi.unstubAllGlobals());

describe("site address", () => {
  it("is always yearinbooks.app on the live site, whichever address the page was opened on", () => {
    vi.stubGlobal("location", { host: "goodreads-recap.someone.workers.dev", origin: "https://goodreads-recap.someone.workers.dev" });
    expect(siteHost()).toBe("yearinbooks.app");
    expect(siteOrigin()).toBe("https://yearinbooks.app");
  });

  it("keeps the local address during development", () => {
    vi.stubGlobal("location", { host: "localhost:5173", origin: "http://localhost:5173" });
    expect(siteHost()).toBe("localhost:5173");
    expect(siteOrigin()).toBe("http://localhost:5173");
  });
});
