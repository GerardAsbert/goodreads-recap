<script lang="ts">
  // Small grid: rows (e.g. genres) × 12 months, darker = more books.
  import { MONTHS } from "../stats/util";
  import { tooltip, esc } from "../lib/ui.svelte";
  let { rows }: { rows: { label: string; values: number[] }[] } = $props();
  const max = $derived(Math.max(1, ...rows.flatMap((r) => r.values)));
  const steps = ["var(--seq-0)", "var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];
  const fill = (v: number) => (v === 0 ? "transparent" : steps[Math.max(1, Math.round((v / max) * (steps.length - 1)))]);
</script>

<div class="heat" role="table" aria-label="Books per month">
  <div class="row head" role="row">
    <span role="columnheader"></span>
    {#each MONTHS as m}<span class="m" role="columnheader">{m[0]}</span>{/each}
  </div>
  {#each rows as r}
    <div class="row" role="row">
      <span class="lab" role="rowheader">{r.label}</span>
      {#each r.values as v, i}
        <span class="cell" role="cell" style:background={fill(v)} class:zero={v === 0} use:tooltip={v ? `<b>${esc(r.label)}</b> · ${MONTHS[i]}<br>${v} book${v === 1 ? "" : "s"}` : ""}>
          <span class="visually-hidden">{v}</span>
        </span>
      {/each}
    </div>
  {/each}
</div>

<style>
  .heat { display: grid; gap: 3px; }
  .row { display: grid; grid-template-columns: minmax(6rem, 11rem) repeat(12, 1fr); gap: 3px; align-items: center; }
  .lab { font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: 0.5rem; }
  .m { font-size: 0.72rem; color: var(--ink-2); text-align: center; }
  .cell { aspect-ratio: 1.6; border-radius: 3px; }
  .cell.zero { box-shadow: inset 0 0 0 1px var(--rule); }
</style>
