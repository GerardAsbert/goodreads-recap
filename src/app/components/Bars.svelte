<script lang="ts">
  // Vertical bars (one series). Values on hover; the highest bar is labelled directly.
  import { tooltip, esc } from "../lib/ui.svelte";
  import { num } from "../i18n/index.svelte";

  let {
    data,
    height = 180,
    color = "var(--c1)",
    unit = "",
    tipFor,
    labelEvery = 1,
  }: {
    data: { label: string; value: number }[];
    height?: number;
    color?: string;
    unit?: string;
    tipFor?: (d: { label: string; value: number }, i: number) => string;
    labelEvery?: number;
  } = $props();

  const max = $derived(Math.max(1, ...data.map((d) => d.value)));
  const top = $derived(data.findIndex((d) => d.value === max));
</script>

<div class="bars" style:--h="{height}px" role="img" aria-label={data.map((d) => `${d.label}: ${d.value}${unit ? " " + unit : ""}`).join(", ")}>
  {#each data as d, i}
    <div class="col" use:tooltip={tipFor ? tipFor(d, i) : `<b>${esc(d.label)}</b><br>${num(d.value, d.value % 1 ? 2 : 0)} ${esc(unit)}`}>
      <div class="track">
        {#if i === top && d.value > 0}<span class="val num" style:bottom="{(d.value / max) * 100}%">{num(d.value, d.value % 1 ? 2 : 0)}</span>{/if}
        <div class="bar" style:height="{(d.value / max) * 100}%" style:background={color}></div>
      </div>
      <span class="lab" class:hide={i % labelEvery !== 0}>{d.label}</span>
    </div>
  {/each}
</div>

<style>
  .bars { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; align-items: end; }
  .col { display: flex; flex-direction: column; align-items: stretch; min-width: 0; cursor: default; }
  .track { position: relative; height: var(--h); display: flex; align-items: flex-end; border-bottom: 1.5px solid var(--ink); }
  .bar { width: 100%; border-radius: 4px 4px 0 0; min-height: 0; transition: filter 0.15s; }
  .col:hover .bar { filter: brightness(1.15); }
  .val { position: absolute; left: 50%; transform: translate(-50%, -0.3em); font-size: 0.8rem; font-weight: 700; white-space: nowrap; }
  .lab { margin-top: 0.35rem; text-align: center; font-size: 0.75rem; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: clip; }
  .lab.hide { visibility: hidden; }
</style>
