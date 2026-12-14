# goodreads-recap

A deeper "year in books" recap built from your Goodreads library export. Drop in `goodreads_library_export.csv`, pick a year (or "All years" for everything you have ever read), and get a dozen chapters about your reading. Every chapter can be saved as an image, the highlights play as phone-sized story cards (saved as 1080×1920 images), and the whole recap can be shared with a link like `/r/<id>`.

Why a CSV and not just a username: Goodreads now sends signed-out visitors to the sign-in page for every shelf, even on public profiles, so a server can't read anyone's books from a username anymore. The export has everything except start dates.

Not affiliated with Goodreads.

The site is available in 14 languages: English, Catalan, Spanish, Galician, Basque, Portuguese (Brazil), French, Italian, German, Dutch, Polish, Turkish, Indonesian and Arabic (right to left). Pick one from the menu at the top; it starts in the browser's language. Texts live in `src/app/i18n/`: `en.ts` defines every string and every other dictionary must have the same keys (the type checker and a test enforce it). Only English is in the main bundle; the others load the first time they're picked. Month and weekday names, numbers, percentages and plural rules come from the browser (`Intl`), as do country and language names, and common Goodreads genres are translated in each dictionary.

The look is a strict Bauhaus poster: off-white paper, black rules, blue for the data and a red circle as the recurring mark, all in Jost. Every colour, shadow and spine cloth is a CSS variable in `src/app/app.css`; `src/app/themes.css` restyles individual components under `:root[data-design="bauhaus"]` (set in `index.html`).

## The chapters

1. **The year at a glance**: books, pages, words, hours, the height of your page stack, last year, reading challenge
2. **Your reading rhythm**: every book by the month you finished it, busiest months, longest break, weekday finishes, seasons
3. **You, the critic**: rating distribution, you vs the Goodreads average, controversial picks, hidden gems, rating by month
4. **The books themselves**: length, publication decades, your year in colour (read from the covers), mainstream vs niche, format, series, rereads
5. **The people behind the books**: gender, nationalities (map), alive vs dead, **the author's age when the book was written** and how you rate books by age, most read authors
6. **Languages and translation**: the language you read in, translated vs original, translation flows
7. **Genres, places and prizes**: top genres, variety score, genres by month, story settings (map), awards
8. **In your own words**: reviews, word counts, most used words, longest review
9. **The to-read pile**: added vs read, longest wait, the book that has waited longest, what to read next, did-not-finish, favourites shelf
10. **How your taste changed** (All years only): then vs now for length, age of books, translations, women authors and ratings; genres year by year
11. **Reading bingo**: a 5×5 card that fills itself in from the year's books
12. **Awards night**: reading persona, superlatives, a prediction
13. **You and a friend** (paste their recap link or load their export): compatibility score, head to head, shared books, disagreements, buddy reads, favourites on each other's lists, shared authors, recommendations both ways

## How it works

```
Browser: reads the CSV, computes every stat
   │  book IDs + author names only
   ▼
Cloudflare Worker ──▶ goodreads.com/book/show/<id>  (cover, genres, edition language, settings, awards)
        │        └──▶ query.wikidata.org            (author gender, birth/death, citizenship, languages)
        └── KV: cache of book pages and authors, and recaps people chose to share
```

- The export is parsed in the browser and kept in local storage on that device. It is never uploaded unless the reader clicks **Share**; then a snapshot of that recap (with reviews from that year only, and never private notes) is stored for 400 days.
- Authors are matched on Wikidata by their **Goodreads author ID** (property P2963, taken from the book page), which is exact. Authors without that link fall back to an exact name match. Nothing is inferred from names.
- Small requests keep each Worker call inside the Cloudflare free plan's CPU limit.
- Shared recaps are gzipped in the browser and stored compressed (at most 5 MB compressed; a typical recap is under 100 KB). Creating links is limited to 5 a minute and 20 a day per visitor, and 3,000 a day in total, so a script can't fill the storage. The numbers are at the top of `src/worker/index.ts` and in `ratelimits` in `wrangler.jsonc`.
- Being polite to Goodreads and Wikidata: saved books and authors are always answered, but books and authors that have to be looked up count towards a per-visitor limit (100 new books and 10 author lookups a minute, `BOOKS_LIMITER` and `AUTHORS_LIMITER` in `wrangler.jsonc`). A reader never gets near it; if they do, the page waits and asks again. When Goodreads or Wikidata refuses a few times in a minute (403, 429, 503, or a bot check instead of a book page), the Worker stops asking it for 3 minutes (`src/worker/guard.ts`) and the page shows a "busy, try again in a few minutes" note with a button. Refused answers are never saved, so trying again fills the gaps.
- Phones: Goodreads only exports from its website, so phones get their own steps (a direct button to the export page, browser-specific tips), a "send this link to myself" button, and the name typed is remembered while people are off getting their export. Inside apps like Instagram or TikTok, whose built-in browsers can't do the export, a banner explains how to open the page in a real browser (on Android, with a button that opens Chrome). Detection is in `src/app/lib/device.ts`.
- "See an example" opens `/example`, a recap for a made-up reader built from real book and author facts. It is `public/example.json`, generated by `npm run make-example` from `scripts/example/data.mjs` through the app's own parser and stats.
- Suggestions: the box under "Enjoyed your recap?" posts to `/api/feedback`, which emails the text to the owner from `feedback@yearinbooks.app` with a subject starting `[Year in books]`. The recipient is the `FEEDBACK_TO` secret (Worker → Settings → Variables and Secrets), so it isn't in this public repository; the domain must be onboarded in Email Service → Email Sending and the recipient verified. Limited to 3 a minute and 10 a day per visitor, 300 a day overall; nothing is stored.
- Link previews: `index.html` carries Open Graph and Twitter tags, and the Worker serves `/` and `/r/<id>` itself to make the image URL absolute and give each shared recap its own title and description (written in the sharer's language when they create the link). The preview image is `public/og.png`, 1200×630.

## API

| Route | What it returns |
|---|---|
| `GET /api/books?ids=1,2,3` | Details from up to 4 book pages |
| `POST /api/authors` with `[{goodreadsId, name}]` | Wikidata facts for up to 60 authors |
| `GET /api/img?u=` | Cover images served from our own domain (needed for "Save image") |
| `POST /api/share` / `GET /api/share/<id>` | Store a shared recap (gzipped JSON, with a `preview` title and description) / read it back as JSON |
| `POST /api/feedback` | Emails a reader's suggestion to the owner (Cloudflare Email Sending) |
| `GET /` and `GET /r/<id>` | The app's page with link-preview tags filled in |

## Project layout

| Path | What it is |
|---|---|
| `src/worker/` | The Worker: routes (`index.ts`), book page parser, Wikidata lookups |
| `src/shared/` | Types and helpers used by both sides |
| `src/app/csv.ts` | Reads the Goodreads export |
| `src/app/api.ts` | Enriches the year's books and builds the recap; sharing |
| `src/app/stats/` | Turns the data into each chapter's numbers (pure functions, tested) |
| `src/app/chapters/` | One Svelte component per chapter |
| `src/app/components/` | Charts (bars, timeline, scatter, map…), the bookshelf, catalogue cards |
| `src/app/app.css`, `src/app/themes.css` | Design tokens and component restyles |
| `scripts/inspect-book.mjs` | Shows what the parser gets from one Goodreads book page |
| `scripts/make-example.mjs`, `scripts/example/` | Builds the example recap (`public/example.json`) |
| `test/` | Tests with small sanitized fixtures |

## Commands

```bash
npm install
npm test          # parser, worker and stats tests
npm run check     # type-check
npm run dev       # local dev server (Worker + page)
npm run build     # production build into dist/
```

Cloudflare's GitHub integration runs `npm run build` and `npx wrangler deploy` on every push to `main`. The `CACHE` KV namespace in `wrangler.jsonc` has no id on purpose: Wrangler creates it on the first deploy. The site lives at **yearinbooks.app** (a Custom Domain in `routes`). The old workers.dev address stays on so earlier share links work, and the Worker redirects its pages to the domain (`SITE_HOST` in `src/worker/index.ts`).

## When something breaks

Run `npm run inspect-book -- <a book id>` on your computer. It fetches the Goodreads page and prints what the parser made of it, which is usually enough to see what changed. If Goodreads blocks the plain fetch, save the book page from your browser and run `npm run inspect-book -- page.html`.
