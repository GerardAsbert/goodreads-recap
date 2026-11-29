<script lang="ts">
  // One proportional bar split into parts, with a legend that names every part.
  import { tooltip, esc } from "../lib/ui.svelte";
  import { num, pct } from "../i18n/index.svelte";

  let { parts, height = 34 }: { parts: { label: string; value: number; color: string; pattern?: boolean }[]; height?: number } = $props();
  const total = $derived(parts.reduce((s, p) => s + p.value, 0));
  const shown = $derived(parts.filter((p) => p.value > 0));
</script>

{#if total > 0}
  <div class="split" style:height="{height}px" role="img" aria-label={shown.map((p) => `${p.label}: ${p.value}`).join(", ")}>
    {#each shown as p}
      <span
        class="seg"
        class:pattern={p.pattern}
        style:flex-grow={p.value}
        style:--col={p.color}
        use:tooltip={`<b>${esc(p.label)}</b><br>${num(p.value)} · ${pct(p.value / total)}`}
      ></span>
    {/each}
  </div>
  <ul class="legend">
    {#each shown as p}
      <li><span class="key" class:pattern={p.pattern} style:--col={p.color}></span>{p.label} <b class="num">{pct(p.value / total)}</b> <span class="muted num">({num(p.value)})</span></li>
    {/each}
  </ul>
{/if}

<style>
  .split { display: flex; gap: 2px; width: 100%; }
  .seg { flex-basis: 0; min-width: 4px; background: var(--col); }
  .seg:first-child { border-radius: 4px 0 0 4px; }
  .seg:last-child { border-start-end-radius: 4px; border-end-end-radius: 4px; }
  .seg:only-child { border-radius: 4px; }
  .pattern { background: repeating-linear-gradient(45deg, var(--col) 0 3px, transparent 3px 7px) !important; box-shadow: inset 0 0 0 1.5px var(--col); }
  .legend { list-style: none; padding: 0; margin: 0.8rem 0 0; display: flex; flex-wrap: wrap; gap: 0.4rem 1.4rem; font-size: 0.9rem; }
  .key { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 2px; background: var(--col); margin-inline-end: 0.4em; vertical-align: -0.05em; }
</style>
