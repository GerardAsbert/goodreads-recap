// Local replacement for the old public /api/debug route: shows what a Goodreads book page
// gives us and what the parser makes of it.
//
//   npm run inspect-book -- 4671             fetch book 4671 from Goodreads
//   npm run inspect-book -- saved-page.html  parse a page saved from the browser
//
// If Goodreads blocks the plain fetch, open the book in your browser, save the page as
// HTML, and pass the file instead.
import { readFile } from "node:fs/promises";
import { createServer } from "vite";

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: npm run inspect-book -- <book id | page.html>");
  process.exit(1);
}

let html, id, source;
if (/^\d+$/.test(arg)) {
  id = arg;
  const res = await fetch(`https://www.goodreads.com/book/show/${id}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  html = await res.text();
  source = { status: res.status, finalUrl: res.url };
} else {
  html = await readFile(arg, "utf8");
  id = html.match(/\/book\/show\/(\d+)/)?.[1] ?? "0";
  source = { file: arg };
}

// Load the Worker's TypeScript parser through Vite, without the Cloudflare plugin.
const vite = await createServer({ configFile: false, appType: "custom", logLevel: "error", server: { middlewareMode: true } });
try {
  const { parseBookPage } = await vite.ssrLoadModule("/src/worker/bookpage.ts");
  console.log(
    JSON.stringify(
      {
        ...source,
        htmlLength: html.length,
        hasNextData: html.includes('id="__NEXT_DATA__"'),
        hasJsonLd: html.includes('type="application/ld+json"'),
        parsed: parseBookPage(html, id),
      },
      null,
      2
    )
  );
} finally {
  await vite.close();
}
