<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Facts from "../components/Facts.svelte";
  import Lead from "./Lead.svelte";
  import { t, num } from "../i18n/index.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const g = $derived(recap.glance);
  const L = $derived(t().glance);
  const diff = $derived(g.lastYear ? g.books - g.lastYear.books : null);
  const stack = $derived(g.stackCm >= 100 ? `${num(g.stackCm / 100, 2)} m` : `${num(Math.round(g.stackCm))} cm`);
  const comparison = $derived(L.compare(g.stackComparison.kind, g.stackComparison.ratio, L.things[g.stackComparison.thing]));
</script>

<Chapter n={1} id="glance" title={t().titles.glance}>
  {#snippet lead()}<Lead parts={L.lead(g.books, g.pages, data.year)} />{/snippet}

  <Facts
    items={[
      { value: `${num(g.words / 1_000_000, 1)}M`, label: L.words, sub: L.wordsSub },
      { value: num(g.hours), label: L.hours, sub: L.hoursSub },
      { value: stack, label: L.stack, sub: comparison },
      ...(g.lastYear
        ? [{ value: `${diff! >= 0 ? "+" : "−"}${num(Math.abs(diff!))}`, label: L.vsLast(data.year - 1), sub: L.vsLastSub(g.lastYear.books, g.lastYear.pages) }]
        : []),
    ]}
  />

  {#if g.missingPages}
    <p class="small muted">{L.missingPages(g.missingPages)}</p>
  {/if}
</Chapter>
