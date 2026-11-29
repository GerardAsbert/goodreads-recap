<script lang="ts">
  // Ranked horizontal bars with the label on the left and the value on the right.
  import { tooltip } from "../lib/ui.svelte";
  import { num } from "../i18n/index.svelte";

  let {
    data,
    color = "var(--c1)",
    max: maxIn,
    format = (v: number) => num(v),
  }: {
    data: { label: string; value: number; tip?: string; color?: string; sub?: string }[];
    color?: string;
    max?: number;
    format?: (v: number) => string;
  } = $props();
  const max = $derived(maxIn ?? Math.max(1, ...data.map((d) => d.value)));
</script>

<ul class="hbars">
  {#each data as d}
    <li use:tooltip={d.tip ?? ""}>
      <span class="lab">{d.label}{#if d.sub}<span class="sub">{d.sub}</span>{/if}</span>
      <span class="track"><span class="bar" style:width="{(d.value / max) * 100}%" style:background={d.color ?? color}></span></span>
      <span class="val num">{format(d.value)}</span>
    </li>
  {/each}
</ul>

<style>
  .hbars { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.45rem; max-width: 760px; }
  li { display: grid; grid-template-columns: minmax(7rem, 14rem) 1fr 3.2rem; align-items: center; gap: 0.8rem; }
  .lab { font-size: 0.92rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sub { color: var(--ink-3); margin-inline-start: 0.4em; font-size: 0.82rem; }
  .track { height: 14px; }
  .bar { display: block; height: 100%; border-start-end-radius: 4px; border-end-end-radius: 4px; min-width: 2px; }
  .val { text-align: end; font-weight: 650; font-size: 0.92rem; }
  @media (max-width: 560px) { li { grid-template-columns: 8rem 1fr 2.6rem; gap: 0.5rem; } }
</style>
