# goodreads-recap

A deeper "year in books" recap for any public Goodreads profile. Paste a profile link, pick a year, and get eleven chapters about your reading year. Every chapter can be saved as an image, and the whole recap can be shared with a link like `/u/<goodreads-id>/<year>` (or `/u/<id>/<year>/vs/<friend-id>` for a comparison).

Not affiliated with Goodreads.

## The chapters

1. **The year at a glance**: books, pages, words, hours, the height of your page stack, last year, reading challenge
2. **Your reading rhythm**: books per month, a timeline of every book, longest break, fastest and slowest read, juggling, weekday finishes, seasons
3. **You, the critic**: rating distribution, you vs the Goodreads average, controversial picks, hidden gems, rating by month
4. **The books themselves**: length, publication decades, mainstream vs niche, format, series, rereads
5. **The people behind the books**: gender, nationalities (map), alive vs dead, **the author's age when the book was written** and how you rate books by age, most read authors
6. **Languages and translation**: the language you read in, translated vs original, translation flows
7. **Genres, places and prizes**: top genres, variety score, genres by month, story settings (map), awards
8. **In your own words**: reviews, word counts, most used words, longest review
9. **The to-read pile**: added vs read, longest wait, did-not-finish, favourites shelf
10. **Awards night**: reading persona, superlatives, a prediction
11. **You and a friend**: compatibility score, shared books, disagreements, recommendations both ways

## How it works

```
Browser ──/api/*──▶ Cloudflare Worker ──▶ goodreads.com (shelves, book pages, profile)
                          │           └─▶ query.wikidata.org (author facts)
                          └── KV cache (book pages and authors, kept for months)
```

- Goodreads has no public API anymore, so the Worker reads public pages and parses them.
- The page loads the whole "read" shelf (30 books per request, a few in parallel), then enriches the year's books with their Goodreads book page (genres, edition language, settings, awards) and their authors with Wikidata (gender, birth/death, citizenship, writing languages).
- Authors are matched on Wikidata by their **Goodreads author ID** (property P2963), which is exact. Authors without that link fall back to an exact name match. Nothing is inferred from names.
- Small requests keep each Worker call inside the Cloudflare free plan's CPU limit.
- Private profiles can't be read.

## API

| Route | What it returns |
|---|---|
| `GET /api/shelf?user=&shelf=read&sort=date_read&page=1` | One page of a shelf (+ the list of shelves on page 1) |
| `GET /api/books?ids=1,2,3` | Details from up to 4 book pages |
| `POST /api/authors` with `[{goodreadsId, name}]` | Wikidata facts for up to 60 authors |
| `GET /api/profile?user=&year=` | Name, avatar, reading challenge |
| `GET /api/img?u=` | Cover images served from our own domain (needed for "Save image") |
| `GET /api/debug?user=` or `?book=` | What Goodreads sent and what the parser made of it |

## Project layout

| Path | What it is |
|---|---|
| `src/worker/` | The Worker: routes (`index.ts`) and parsers for shelves, book pages, profiles and Wikidata |
| `src/shared/` | Types and helpers used by both sides |
| `src/app/api.ts` | Loads everything for a recap |
| `src/app/stats/` | Turns the data into each chapter's numbers (pure functions, tested) |
| `src/app/chapters/` | One Svelte component per chapter |
| `src/app/components/` | Charts (bars, timeline, scatter, map…), the bookshelf, catalogue cards |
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

Open `/api/debug?user=<your id>` and `/api/debug?book=<a book id>`. They show the raw response from Goodreads and the parsed result, which is usually enough to see what changed.
