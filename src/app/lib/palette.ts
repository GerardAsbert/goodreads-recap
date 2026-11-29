// The colours of the year's covers. Covers come through our own /api/img proxy, so they're
// same-origin and a canvas can read their pixels.

import type { Book } from "../../shared/types";
import { coverSrc } from "./ui.svelte";

type RGB = [number, number, number];
type Lab = [number, number, number];

// ── colour maths (OKLab, so averages and distances look right to the eye) ──
const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
export function toLab([r, g, b]: RGB): Lab {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function toRgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
export const hex = (c: RGB) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
const dist = (p: Lab, q: Lab) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

export type ColourName = { tone: "dark" | "deep" | "light" | "pale" | "muted" | "bright" | null; hue: "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink" | "brown" | "grey" | "black" | "white" | "cream" };

/** A rough everyday name for a colour, e.g. dark + blue. Translated by the UI. */
export function colourName(c: RGB): ColourName {
  const [L, a, b] = toLab(c);
  const C = Math.hypot(a, b);
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (C < 0.035) return { tone: null, hue: L < 0.3 ? "black" : L > 0.92 ? "white" : "grey" };
  if (C < 0.07 && L > 0.85 && h > 40 && h < 120) return { tone: null, hue: "cream" };
  let hue: ColourName["hue"] =
    h < 20 || h >= 345 ? "pink" : h < 45 ? "red" : h < 78 ? "orange" : h < 110 ? "yellow" : h < 160 ? "green" : h < 215 ? "teal" : h < 285 ? "blue" : h < 330 ? "purple" : "pink";
  if ((hue === "orange" || hue === "red" || hue === "yellow") && L < 0.55 && C < 0.13) hue = "brown";
  if (hue === "pink" && L < 0.55) hue = "red";
  const tone = L < 0.38 ? "dark" : L < 0.52 && C > 0.1 ? "deep" : L > 0.86 ? "pale" : L > 0.74 ? "light" : C < 0.08 ? "muted" : C > 0.17 ? "bright" : null;
  return { tone, hue };
}

// ── reading covers ──
export interface CoverColours {
  /** The colour that stands out most on the cover. */
  main: RGB;
  /** Up to 4 colours with how much of the cover each covers. */
  swatches: { lab: Lab; weight: number }[];
}

const cache = new Map<string, Promise<CoverColours | null>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function readCover(src: string): Promise<CoverColours | null> {
  const img = await loadImage(src);
  const W = 24, H = 36;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  // Bucket pixels (4 bits per channel). Colourful pixels count more, so a red title on a
  // white cover still says "red"; white paper and black ink count less.
  const bins = new Map<number, { r: number; g: number; b: number; n: number; w: number }>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max ? (max - min) / max : 0;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = bins.get(key) ?? { r: 0, g: 0, b: 0, n: 0, w: 0 };
    e.r += r; e.g += g; e.b += b; e.n++;
    e.w += 0.35 + sat * (max > 40 ? 1.6 : 0.4);
    bins.set(key, e);
  }
  if (!bins.size) return null;
  const ranked = [...bins.values()].sort((a, b) => b.w - a.w);
  const avg = (e: (typeof ranked)[number]): RGB => [Math.round(e.r / e.n), Math.round(e.g / e.n), Math.round(e.b / e.n)];
  // Merge near-identical buckets into up to 4 swatches.
  const total = ranked.reduce((s, e) => s + e.n, 0);
  const swatches: { lab: Lab; weight: number }[] = [];
  for (const e of ranked.slice(0, 40)) {
    const lab = toLab(avg(e));
    const near = swatches.find((s) => dist(s.lab, lab) < 0.006);
    if (near) near.weight += e.n / total;
    else if (swatches.length < 4) swatches.push({ lab, weight: e.n / total });
  }
  return { main: avg(ranked[0]), swatches };
}

export function coverColours(book: Book): Promise<CoverColours | null> {
  const src = coverSrc(book.cover);
  if (!src) return Promise.resolve(null);
  if (!cache.has(src)) cache.set(src, readCover(src).catch(() => null));
  return cache.get(src)!;
}

export interface YearPalette {
  /** One colour per book with a cover, in reading order. */
  strip: { book: Book; colour: string; name: ColourName }[];
  /** The year's main colours, biggest share first. */
  swatches: { colour: string; share: number; name: ColourName }[];
  withoutCover: number;
}

/** Reads every cover (6 at a time) and clusters their colours into the year's palette. */
export async function yearPalette(books: Book[], k = 6): Promise<YearPalette> {
  const results: (CoverColours | null)[] = new Array(books.length).fill(null);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, books.length) }, async () => {
      while (next < books.length) {
        const i = next++;
        results[i] = await coverColours(books[i]);
      }
    }),
  );
  const strip = books
    .map((book, i) => ({ book, c: results[i] }))
    .filter((x): x is { book: Book; c: CoverColours } => !!x.c)
    .map(({ book, c }) => ({ book, colour: hex(c.main), name: colourName(c.main) }));

  // Weighted k-means over every cover's swatches; each book weighs the same in total.
  const points = results.flatMap((r) => r?.swatches ?? []);
  const clusters: { lab: Lab; weight: number }[] = [];
  if (points.length) {
    // Seed with the heaviest swatches that are far enough apart.
    for (const p of [...points].sort((a, b) => b.weight - a.weight)) {
      if (clusters.length >= k) break;
      if (clusters.every((c) => dist(c.lab, p.lab) > 0.012)) clusters.push({ lab: [...p.lab] as Lab, weight: 0 });
    }
    for (let iter = 0; iter < 12; iter++) {
      const acc = clusters.map(() => ({ L: 0, a: 0, b: 0, w: 0 }));
      for (const p of points) {
        let best = 0;
        for (let j = 1; j < clusters.length; j++) if (dist(p.lab, clusters[j].lab) < dist(p.lab, clusters[best].lab)) best = j;
        acc[best].L += p.lab[0] * p.weight; acc[best].a += p.lab[1] * p.weight; acc[best].b += p.lab[2] * p.weight; acc[best].w += p.weight;
      }
      clusters.forEach((c, j) => {
        if (acc[j].w) c.lab = [acc[j].L / acc[j].w, acc[j].a / acc[j].w, acc[j].b / acc[j].w];
        c.weight = acc[j].w;
      });
    }
  }
  const total = clusters.reduce((s, c) => s + c.weight, 0) || 1;
  const swatches = clusters
    .filter((c) => c.weight / total >= 0.02)
    .sort((a, b) => b.weight - a.weight)
    .map((c) => {
      const rgb = toRgb(c.lab);
      return { colour: hex(rgb), share: c.weight / total, name: colourName(rgb) };
    });
  return { strip, swatches, withoutCover: books.length - strip.length };
}
