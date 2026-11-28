<script lang="ts">
  // Books placed by how many Goodreads ratings they have (log scale), stacked when they collide.
  import type { Book } from "../../shared/types";
  import { tooltip, esc } from "../lib/ui.svelte";

  let { points, median }: { points: { book: Book; n: number }[]; median: number | null } = $props();
  const W = 640, R = 6, P = 20;
  const ticks = [10, 100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000];
  const lo = $derived(Math.max(1, Math.min(...points.map((p) => p.n), 100)));
  const hi = $derived(Math.max(...points.map((p) => p.n), 100_000));
  const lmin = $derived(Math.floor(Math.log10(lo)));
  const lmax = $derived(Math.ceil(Math.log10(hi)));
  const sx = (n: number) => P + ((Math.log10(Math.max(n, 1)) - lmin) / (lmax - lmin)) * (W - 2 * P);

  // Simple beeswarm: sort by x, place each dot on the lowest free row.
  const placed = $derived.by(() => {
    const rows: number[][] = [];
    return [...points]
      .sort((a, b) => a.n - b.n)
      .map((p) => {
        const x = sx(p.n);
        let r = 0;
        while (rows[r]?.some((ox) => Math.abs(ox - x) < 2 * R + 1)) r++;
        (rows[r] ??= []).push(x);
        return { ...p, x, r };
      });
  });
  const maxRow = $derived(Math.max(0, ...placed.map((p) => p.r)));
  const H = $derived((maxRow + 1) * (2 * R + 2) + 44);
  const fmt = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}k` : String(n));
</script>

<svg viewBox="0 0 {W} {H}" class="strip" role="img" aria-label="Number of Goodreads ratings per book, log scale">
  {#each ticks.filter((t) => Math.log10(t) >= lmin && Math.log10(t) <= lmax) as t}
    <line x1={sx(t)} x2={sx(t)} y1="0" y2={H - 26} class="grid" />
    <text x={sx(t)} y={H - 8} text-anchor="middle" class="tick">{fmt(t)}</text>
  {/each}
  {#if median}
    <line x1={sx(median)} x2={sx(median)} y1="0" y2={H - 26} class="median" />
  {/if}
  {#each placed as p}
    <circle cx={p.x} cy={H - 26 - R - 2 - p.r * (2 * R + 2)} r={R}
      use:tooltip={`<b>${esc(p.book.title)}</b><br>${p.n.toLocaleString("en")} ratings`} />
  {/each}
</svg>
<p class="small muted"><span class="mline"></span>Your typical book: {median ? Math.round(median).toLocaleString("en") : "–"} ratings. Left is niche, right is everywhere.</p>

<style>
  .strip { width: 100%; height: auto; overflow: visible; }
  .grid { stroke: var(--rule); }
  .median { stroke: var(--stamp); stroke-width: 2; }
  .tick { font-size: 12px; fill: var(--ink-2); }
  circle { fill: var(--c1); stroke: var(--paper); stroke-width: 1.5; }
  circle:hover, circle:focus { fill: var(--ink); }
  .mline { display: inline-block; width: 14px; height: 2px; background: var(--stamp); vertical-align: middle; margin-right: 0.5em; }
  p { margin: 0.5rem 0 0; }
</style>
