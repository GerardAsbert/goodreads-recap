# goodreads-recap

A deeper "year in books" recap built from your Goodreads library export. Drop in `goodreads_library_export.csv`, pick a year (or "All years" for everything you have ever read), and get a dozen chapters about your reading. Every chapter can be saved as an image, the highlights play as phone-sized story cards (saved as 1080×1920 images), and the whole recap can be shared with a link like `/r/<id>`.

Why a CSV and not just a username: Goodreads now sends signed-out visitors to the sign-in page for every shelf, even on public profiles, so a server can't read anyone's books from a username anymore. The export has everything except start dates.

Not affiliated with Goodreads.

The site is available in 14 languages: English, Catalan, Spanish, Galician, Basque, Portuguese (Brazil), French, Italian, German, Dutch, Polish, Turkish, Indonesian and Arabic (right to left). Pick one from the menu at the top; it starts in the browser's language. Texts live in `src/app/i18n/`: `en.ts` defines every string and every other dictionary must have the same keys (the type checker and a test enforce it). Only English is in the main bundle; the others load the first time they're picked. Month and weekday names, numbers, percentages and plural rules come from the browser (`Intl`), as do country and language names, and common Goodreads genres are translated in each dictionary.

There are four designs, picked from the floating "Design" menu at the bottom of the page: **Library** (the original), **Riso** (risograph print: condensed type, pink and blue inks, off-register shadows), **Nocturne** (dark, lamp-lit, soft italic serif) and **Bauhaus** (primary colours, geometric shapes, hard black rules). The choice is saved in the browser, and `?design=riso` (or `nocturne`, `bauhaus`, `library`) in the URL opens the page in one directly. Every colour, shadow and spine cloth is a CSS variable in `src/app/app.css`; each design overrides them and adds its own touches in `src/app/themes.css` under `:root[data-design="…"]`. The browser only downloads the fonts the chosen design actually uses.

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

## API

| Route | What it returns |
|---|---|
| `GET /api/books?ids=1,2,3` | Details from up to 4 book pages |
| `POST /api/authors` with `[{goodreadsId, name}]` | Wikidata facts for up to 60 authors |
| `GET /api/img?u=` | Cover images served from our own domain (needed for "Save image") |
| `POST /api/share` / `GET /api/share/<id>` | Store / read a shared recap |
| `GET /api/debug?book=<id>` | What a book page gives us and what the parser made of it |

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
| `src/app/app.css`, `src/app/themes.css` | Design tokens and the four designs; `lib/design.svelte.ts` remembers the chosen one |
| `test/` | Tests with small sanitized fixtures |

## Commands

```bash
npm install
npm test          # parser, worker and stats tests
npm run check     # type-check
npm run dev       # local dev server (Worker + page)
npm run build     # production build into dist/
```

Cloudflare's GitHub integration runs `npm run build` and `npx wrangler deploy` on every push to `main`. The `CACHE` KV namespace in `wrangler.jsonc` has no id on purpose: Wrangler creates it on the first deploy.

## When something breaks

Open `/api/debug?book=<a book id>`. It shows the raw response from Goodreads and the parsed result, which is usually enough to see what changed.
