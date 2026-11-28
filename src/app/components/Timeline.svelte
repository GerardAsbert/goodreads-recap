<script lang="ts">
  // Every book as a bar from the day you started to the day you finished.
  import type { Span } from "../stats";
  import { MONTHS, fmtDate } from "../stats/util";
  import { tooltip, esc } from "../lib/ui.svelte";

  let { spans, year, mark }: { spans: Span[]; year: number; mark?: Date | null } = $props();

  const start = $derived(Date.UTC(year, 0, 1));
  const len = $derived(Date.UTC(year + 1, 0, 1) - start);
  const x = (d: Date) => ((d.getTime() - start) / len) * 100;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
</script>

<div class="timeline" role="img" aria-label="Reading timeline: {spans.length} books from start to finish date">
  <div class="months" aria-hidden="true">
    {#each MONTHS as m, i}<span style:left="{(i / 12) * 100}%">{m}</span>{/each}
  </div>
  <div class="rows" style:--n={spans.length}>
    {#each MONTHS as _, i}<span class="grid" style:left="{(i / 12) * 100}%"></span>{/each}
    {#if mark}<span class="mark" style:left="{x(mark)}%"></span>{/if}
    {#each spans as s, i}
      {@const days = Math.round((s.end.getTime() - s.start.getTime()) / 86400000) + 1}
      <span
        class="span"
        class:approx={s.approximate}
        style:top="calc({i} * var(--row))"
        style:left="{x(s.start)}%"
        style:width={s.approximate ? "var(--row)" : `max(var(--row), ${x(s.end) - x(s.start) + 100 / 365}%)`}
        use:tooltip={`<b>${esc(s.book.title)}</b><br><span class="dim">${s.approximate ? "finished " + fmtDate(iso(s.end)) : `${fmtDate(iso(s.start))} → ${fmtDate(iso(s.end))} · ${days} day${days === 1 ? "" : "s"}`}</span>`}
      ></span>
    {/each}
  </div>
</div>

<style>
  .timeline { --row: 10px; position: relative; }
  .months { position: relative; height: 1.4rem; border-bottom: 1.5px solid var(--ink); }
  .months span { position: absolute; bottom: 0.3rem; font-size: 0.75rem; color: var(--ink-2); padding-left: 3px; }
  .rows { position: relative; height: calc(var(--n) * var(--row) + 8px); margin-top: 6px; }
  .grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--rule); }
  .mark { position: absolute; top: -6px; bottom: 0; width: 2px; margin-left: -1px; background: var(--stamp); }
  .span { position: absolute; height: calc(var(--row) - 3px); border-radius: 4px; background: var(--c1); cursor: default; }
  .span:hover { background: var(--ink); }
  .span.approx { background: transparent; box-shadow: inset 0 0 0 2px var(--c1); border-radius: 50%; width: calc(var(--row) - 3px) !important; }
  @media (max-width: 560px) { .timeline { --row: 8px; } .months span:nth-child(even) { display: none; } }
</style>
