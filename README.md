# goodreads-recap

A deeper "year in books" recap for any public Goodreads profile. Paste a profile link, pick a year, get the recap, and share it with a link like `/u/<goodreads-id>/<year>`.

Not affiliated with Goodreads.

## How it works

```
Browser ──/api/shelf?user=…&page=N──▶ Cloudflare Worker ──▶ goodreads.com/review/list/<id>?shelf=read
   ▲                                       │ parses the HTML table into JSON
   └───────────── JSON (books) ◀───────────┘
```

- Goodreads has no public API anymore, so the Worker reads the public "read" shelf page (sorted by date read, newest first) and parses it.
- The page asks for one shelf page at a time and stops as soon as it has gone past the chosen year. Keeping each request small keeps it within the Cloudflare free plan's CPU limit.
- Private profiles can't be read.

## Project layout

| Path | What it is |
|---|---|
| `src/worker/index.ts` | The Worker: `/api/shelf` and `/api/debug` |
| `src/worker/parse.ts` | Turns a Goodreads shelf page into `Book` objects |
| `src/shared/` | Types and helpers used by both the Worker and the page |
| `src/app/` | The page (Svelte) |
| `test/` | Tests, with a small sanitized sample of a shelf page |
| `wrangler.jsonc` | Cloudflare config |

## Commands

```bash
npm install
npm test          # parser + worker tests
npm run dev       # local dev server (Worker + page)
npm run build     # production build into dist/
npm run deploy    # build + deploy with your Cloudflare login
```

Cloudflare's GitHub integration runs `npm run build` and `npx wrangler deploy` on every push to `main`.

## Debugging

`/api/debug?user=<profile link or id>` shows exactly what Goodreads sent to the Worker (status, final URL, first table row, and what the parser made of it). It's the first thing to check if the site stops working.
