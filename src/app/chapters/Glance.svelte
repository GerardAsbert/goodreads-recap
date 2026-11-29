<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Facts from "../components/Facts.svelte";
  import Figure from "../components/Figure.svelte";
  import Bars from "../components/Bars.svelte";
  import Lead from "./Lead.svelte";
  import { t, num } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const g = $derived(recap.glance);
  const L = $derived(t().glance);
  const diff = $derived(g.lastYear ? g.books - g.lastYear.books : null);
  const stack = $derived(g.stackCm >= 100 ? `${num(g.stackCm / 100, 2)} m` : `${num(Math.round(g.stackCm))} cm`);
  const comparison = $derived(L.compare(g.stackComparison.kind, g.stackComparison.ratio, L.things[g.stackComparison.thing]));
  const A = $derived(t().all);
  const first = $derived(g.years.find((y) => y.books > 0)?.year ?? null);
  const last = $derived(g.years.at(-1)?.year ?? null);
</script>

<Chapter {n} id="glance" title={t().titles.glance}>
  {#snippet lead()}<Lead parts={data.all ? A.glanceLead(g.books, g.pages, first) : L.lead(g.books, g.pages, data.year)} />{/snippet}

  <Facts
    items={[
      { value: `${num(g.words / 1_000_000, 1)}M`, label: L.words, sub: L.wordsSub },
      { value: num(g.hours), label: L.hours, sub: L.hoursSub },
      { value: stack, label: L.stack, sub: comparison },
      ...(g.lastYear
        ? [{ value: `${diff! >= 0 ? "+" : "−"}${num(Math.abs(diff!))}`, label: L.vsLast(data.year - 1), sub: L.vsLastSub(g.lastYear.books, g.lastYear.pages) }]
        : []),
      ...(data.all && first != null && last != null ? [{ value: num(g.activeYears), label: A.years, sub: A.yearsSub(first, last) }] : []),
      ...(data.all && g.busiestYear ? [{ value: num(g.busiestYear.books), label: A.busiest, sub: A.busiestSub(g.busiestYear.year, g.busiestYear.pages) }] : []),
    ]}
  />

  {#if data.all && g.years.length > 1}
    <Figure title={A.perYear}>
      <Bars data={g.years.map((y) => ({ label: String(y.year), value: y.books }))} color="var(--c1)" labelEvery={g.years.length > 16 ? 2 : 1}
        tipFor={(_, i) => A.perYearTip(g.years[i].year, g.years[i].books, g.years[i].pages)} />
    </Figure>
  {/if}
  {#if g.undated}<p class="small muted">{A.undated(g.undated)}</p>{/if}

  {#if g.missingPages}
    <p class="small muted">{L.missingPages(g.missingPages)}</p>
  {/if}
</Chapter>
