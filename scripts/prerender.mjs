// Runs after `vite build`. Renders the home page into the built index.html once per language:
//   dist/client/index.html        English, served at /
//   dist/client/_home/<lang>.html the other languages, served by the Worker at /es, /ca…
// Each page gets its language's title and description, a canonical address, and links to its
// translations, so search engines can index every language. Also writes sitemap.xml.
import { build } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const client = join(root, "dist/client");
const outDir = join(root, "node_modules/.prerender");
const ORIGIN = "https://yearinbooks.app";

await build({
  configFile: false,
  root,
  logLevel: "warn",
  plugins: [svelte()],
  build: { ssr: "src/prerender.ts", outDir, emptyOutDir: true },
});
const { renderHome, LANGS, homePath } = await import(pathToFileURL(join(outDir, "prerender.js")).href);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta\\s+${attr}="${key.replace(/[:.]/g, "\\$&")}"\\s+content=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`index.html has no <meta ${attr}="${key}">`);
  return html.replace(re, (_, a, b) => a + esc(value) + b);
}

const template = readFileSync(join(client, "index.html"), "utf8");
for (const marker of ['<html lang="en"', "<title>", '<div id="app"></div>', "<!-- seo-links -->"]) {
  if (!template.includes(marker)) throw new Error(`index.html is missing ${marker}`);
}
// Tells search engines which pages are translations of each other ("/" doubles as the default).
const alternates = [
  ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${ORIGIN}${homePath(l)}" />`),
  `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/" />`,
].join("\n    ");

mkdirSync(join(client, "_home"), { recursive: true });
for (const lang of LANGS) {
  const page = await renderHome(lang);
  let html = template
    .replace('<html lang="en"', `<html lang="${lang}"${page.rtl ? ' dir="rtl"' : ""}`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(page.title)}</title>`)
    .replace("<!-- seo-links -->", `<link rel="canonical" href="${ORIGIN}${homePath(lang)}" />\n    ${alternates}`)
    .replace('<div id="app"></div>', `<div id="app"><div class="prerendered">${page.html}</div></div>`);
  html = setMeta(html, "name", "description", page.description);
  // Link previews keep the site's name as their title, in the page's language.
  html = setMeta(html, "property", "og:title", page.brand);
  html = setMeta(html, "name", "twitter:title", page.brand);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "name", "twitter:description", page.description);
  writeFileSync(lang === "en" ? join(client, "index.html") : join(client, "_home", `${lang}.html`), html);
}

const links = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${ORIGIN}${homePath(l)}"/>`).join("");
const urls = [
  ...LANGS.map((l) => `  <url><loc>${ORIGIN}${homePath(l)}</loc>${links}<xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/"/></url>`),
  `  <url><loc>${ORIGIN}/example</loc></url>`,
];
writeFileSync(
  join(client, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`
);
console.log(`prerendered the home page in ${LANGS.length} languages`);
