// Small text helpers shared by the Worker and the page.

import type { Book } from "./types";

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&lrm;|&rlm;/g, "")
    .replace(/&amp;/g, "&");
}

/** HTML fragment (e.g. a Goodreads review) to plain text with line breaks. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "Sword of Destiny (The Witcher, #0.75)" -> title + series. */
export function splitSeries(fullTitle: string): Pick<Book, "title" | "series"> {
  const m = fullTitle.match(/^(.*\S)\s+\(([^()]+?),?\s+#([\d.]+(?:-[\d.]+)?)\)$/);
  if (m) return { title: m[1], series: { name: m[2].trim(), number: m[3] } };
  return { title: fullTitle, series: null };
}
