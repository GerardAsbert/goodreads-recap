<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Facts from "../components/Facts.svelte";
  import { fmtNum } from "../lib/ui.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const g = $derived(recap.glance);
  const diff = $derived(g.lastYear ? g.books - g.lastYear.books : null);
  const stack = $derived(g.stackCm >= 100 ? `${(g.stackCm / 100).toFixed(2)} m` : `${Math.round(g.stackCm)} cm`);
</script>

<Chapter n={1} id="glance" title="The year at a glance">
  {#snippet lead()}
    You finished <strong>{fmtNum(g.books)} books</strong> and turned <strong>{fmtNum(g.pages)} pages</strong> in {data.year}.
  {/snippet}

  <Facts
    items={[
      { value: `${fmtNum(g.words / 1_000_000, 1)}M`, label: "words, give or take", sub: "at about 275 words a page" },
      { value: fmtNum(g.hours), label: "hours of reading", sub: "at 250 words a minute" },
      { value: stack, label: "tall if you stacked the pages", sub: g.stackComparison },
      ...(g.lastYear
        ? [{ value: `${diff! >= 0 ? "+" : "−"}${Math.abs(diff!)}`, label: `books compared with ${data.year - 1}`, sub: `${g.lastYear.books} books and ${fmtNum(g.lastYear.pages)} pages that year` }]
        : []),
    ]}
  />


  {#if g.missingPages}
    <p class="small muted">{g.missingPages} {g.missingPages === 1 ? "book has" : "books have"} no page count on Goodreads and {g.missingPages === 1 ? "isn't" : "aren't"} included in the page totals.</p>
  {/if}
</Chapter>

