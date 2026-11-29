// Builds public/example.json, the recap behind "See an example", from the made-up reader
// in scripts/example/data.mjs. It runs the app's own export parser and buildRecap, with the
// Worker's answers (book pages, Wikidata) supplied from the data file instead of the network.
//
//   npm run make-example
import { writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { AUTHORS, CURRENTLY_READING, DNF, LAST_YEAR, READ, TO_READ, YEAR } from "./example/data.mjs";

const HEADER = "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies";
const cell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const lastFirst = (name) => {
  const parts = name.split(" ");
  return parts.length > 1 ? `${parts.at(-1)}, ${parts.slice(0, -1).join(" ")}` : name;
};
/** A week or two before it was finished, so "added" dates look natural. */
const addedBefore = (date, days) => {
  const d = new Date(date.replace(/\//g, "-") + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10).replace(/-/g, "/");
};

let nextId = 9100001;
const rows = [];
const details = {};
const authorIds = Object.fromEntries(Object.keys(AUTHORS).map((k, i) => [k, String(8100001 + i)]));
const row = (r) =>
  rows.push(
    [r.id, r.title, r.author, lastFirst(r.author), "", '=""', '=""', r.rating ?? 0, r.avg, "", r.format ?? "Paperback", r.pages, r.published ?? "", r.published ?? "", r.read ?? "", r.added, r.shelves ?? "", "", r.shelf, r.review ?? "", "", "", r.read ? 1 : 0, 0]
      .map(cell)
      .join(",")
  );

READ.forEach(([title, author, published, pages, language, originalTitle, genres, places, rating, avg, read, format, a, b], i) => {
  const review = typeof a === "string" ? a : null;
  const awards = Array.isArray(a) ? a : Array.isArray(b) ? b : [];
  const id = String(nextId++);
  row({ id, title, author: AUTHORS[author][0], rating, avg, format, pages, published, read, added: addedBefore(read, 9 + ((i * 7) % 30)), shelf: "read", review });
  details[id] = {
    bookId: id,
    language,
    originalTitle: originalTitle ?? title,
    genres,
    places,
    awards,
    firstPublished: Date.UTC(published, 0, 1),
    authorId: authorIds[author],
    cover: null,
    ratingsCount: Math.round(40000 + ((i * 7919) % 900000)),
    pages,
  };
});
LAST_YEAR.forEach(([title, author, pages, rating, avg, read, format], i) =>
  row({ id: String(nextId++), title, author, rating, avg, format, pages, read, added: addedBefore(read, 12 + ((i * 5) % 40)), shelf: "read" })
);
TO_READ.forEach(([title, author, pages, avg, added, genres]) => {
  const id = String(nextId++);
  row({ id, title, author, avg, pages, added, shelf: "to-read", shelves: "to-read" });
  details[id] = { bookId: id, language: "English", originalTitle: title, genres, places: [], awards: [], firstPublished: null, authorId: null, cover: null };
});
DNF.forEach(([title, author, pages, avg, added]) => row({ id: String(nextId++), title, author, avg, pages, added, shelf: "did-not-finish", shelves: "did-not-finish" }));
CURRENTLY_READING.forEach(([title, author, pages, avg, added]) => row({ id: String(nextId++), title, author, avg, pages, added, shelf: "currently-reading", shelves: "currently-reading" }));
const csv = [HEADER, ...rows].join("\n");

const authorInfo = Object.fromEntries(
  Object.entries(AUTHORS).map(([k, [label, gender, born, died, countries, languages]]) => [
    authorIds[k],
    { key: authorIds[k], wikidataId: `example-${k}`, label, gender, birthYear: born, deathYear: died, countries, languages, matchedBy: "goodreads-id" },
  ])
);

// Stand in for the Worker.
globalThis.fetch = async (url, init) => {
  const u = new URL(String(url), "https://example.invalid");
  const reply = (body) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
  if (u.pathname === "/api/books") return reply(u.searchParams.get("ids").split(",").map((id) => details[id] ?? null));
  if (u.pathname === "/api/authors") return reply(JSON.parse(init.body).map((a) => authorInfo[a.goodreadsId] ?? null));
  throw new Error(`Unexpected request: ${url}`);
};

const vite = await createServer({ configFile: false, appType: "custom", logLevel: "error", server: { middlewareMode: true } });
try {
  const { readGoodreadsExport } = await vite.ssrLoadModule("/src/app/csv.ts");
  const { buildRecap } = await vite.ssrLoadModule("/src/app/api.ts");
  const { computeRecap } = await vite.ssrLoadModule("/src/app/stats/index.ts");
  const library = readGoodreadsExport(csv);
  const data = await buildRecap(library, YEAR, "Alex");
  // The books have made-up IDs, so link to a Goodreads search instead of a book page.
  const search = (b) => ({ ...b, url: `https://www.goodreads.com/search?q=${encodeURIComponent(`${b.title} ${b.author}`)}` });
  for (const key of ["readAll", "books", "toRead", "toReadAdded", "dnf"]) if (Array.isArray(data[key])) data[key] = data[key].map(search);
  if (data.toReadOldest) data.toReadOldest = search(data.toReadOldest);
  const recap = computeRecap(data); // fails loudly if the example breaks a chapter
  await writeFile(new URL("../public/example.json", import.meta.url), JSON.stringify(data));
  console.log(`example.json: ${data.books.length} books in ${YEAR}, ${data.readAll.length} read in all, ${recap.glance.pages} pages`);
  const invented = recap.genres.placeNames.filter((p) => !p.real).map((p) => p.name);
  console.log(`settings: ${recap.genres.settingCountries.length} countries; invented places: ${invented.join(", ")}`);
} finally {
  await vite.close();
}
