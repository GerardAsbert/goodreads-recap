<script lang="ts">
  // You vs the crowd: Goodreads average (x) against your rating (y), with the "agree" diagonal.
  import type { Book } from "../../shared/types";
  import { tooltip, esc } from "../lib/ui.svelte";

  let { points }: { points: { book: Book; diff: number }[] } = $props();
  const W = 560, H = 360, P = { l: 44, r: 16, t: 16, b: 44 };
  const xMin = 2.5, xMax = 5, yMin = 0.5, yMax = 5;
  const sx = (v: number) => P.l + ((Math.min(Math.max(v, xMin), xMax) - xMin) / (xMax - xMin)) * (W - P.l - P.r);
  const sy = (v: number) => H - P.b - ((v - yMin) / (yMax - yMin)) * (H - P.t - P.b);
  const yTicks = [1, 2, 3, 4, 5];
  const xTicks = [2.5, 3, 3.5, 4, 4.5, 5];
</script>

<svg viewBox="0 0 {W} {H}" class="scatter" role="img" aria-label="Your rating against the Goodreads average for {points.length} books">
  {#each yTicks as t}
    <line x1={P.l} x2={W - P.r} y1={sy(t)} y2={sy(t)} class="grid" />
    <text x={P.l - 10} y={sy(t)} class="tick" text-anchor="end" dominant-baseline="middle">{t}★</text>
  {/each}
  {#each xTicks as t}
    <text x={sx(t)} y={H - P.b + 18} class="tick" text-anchor="middle">{t}</text>
  {/each}
  <line x1={sx(xMin)} y1={sy(xMin)} x2={sx(xMax)} y2={sy(xMax)} class="diag" />
  <text x={sx(2.55)} y={sy(2.55) + 18} class="diag-label">same as the crowd</text>
  <text x={(W + P.l) / 2} y={H - 6} class="axis" text-anchor="middle">Goodreads average</text>
  {#each points as p}
    <circle
      cx={sx(p.book.avgRating!)}
      cy={sy(p.book.rating!)}
      r="6"
      class:above={p.diff > 0.25}
      class:below={p.diff < -0.25}
     
      use:tooltip={`<b>${esc(p.book.title)}</b><br>You: ${p.book.rating}★ · Goodreads: ${p.book.avgRating!.toFixed(2)}★`}
    />
  {/each}
</svg>
<ul class="legend small">
  <li><span class="dot above"></span>You liked it more</li>
  <li><span class="dot below"></span>You liked it less</li>
  <li><span class="dot"></span>Roughly agree</li>
</ul>

<style>
  .scatter { width: 100%; max-width: 640px; height: auto; overflow: visible; }
  .grid { stroke: var(--rule); stroke-width: 1; }
  .tick { font-size: 12px; fill: var(--ink-2); }
  .axis { font-size: 12px; fill: var(--ink-2); }
  .diag { stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 4 4; }
  .diag-label { font-size: 12px; fill: var(--ink-2); font-style: italic; }
  circle { fill: var(--c-none); stroke: var(--paper); stroke-width: 2; cursor: default; }
  circle.above { fill: var(--c3); }
  circle.below { fill: var(--c2); }
  circle:hover, circle:focus { stroke: var(--ink); }
  .legend { list-style: none; padding: 0; margin: 0.5rem 0 0; display: flex; gap: 1.2rem; flex-wrap: wrap; color: var(--ink-2); }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: var(--c-none); margin-right: 0.35em; }
  .dot.above { background: var(--c3); }
  .dot.below { background: var(--c2); }
</style>
