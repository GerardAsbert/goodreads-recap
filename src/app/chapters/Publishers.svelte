<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Facts from "../components/Facts.svelte";
  import HBars from "../components/HBars.svelte";
  import Split from "../components/Split.svelte";
  import Cover from "../components/Cover.svelte";
  import Lead from "./Lead.svelte";
  import { booksTip } from "../lib/tips";
  import { t, num, pct, genreName } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const p = $derived(recap.publishers!);
  const L = $derived(t().publishers);
  const total = $derived(p.split.big + p.split.indie + p.split.self + p.split.unknown);
  const known = $derived(total - p.split.unknown);
</script>

<Chapter {n} id="publishers" title={t().titles.publishers}>
  {#snippet lead()}
    {#if p.top}
      <Lead parts={(data.all ? L.leadAll : L.lead)(p.top.name, p.top.books.length)} />
    {:else}
      <Lead parts={L.leadSpread(known, p.houses.length)} />
    {/if}
  {/snippet}

  {#if p.top}
    <div class="house-of-year">
      <div class="covers">{#each p.top.books.slice(0, 6) as b}<Cover book={b} width={64} />{/each}</div>
    </div>
  {/if}

  <Facts items={[
    { value: num(p.houses.length), label: L.houses },
    ...(p.houses.length > 1 ? [{ value: num(p.singles), label: L.singles }] : []),
    ...(p.indieShare != null ? [{ value: pct(p.indieShare), label: L.indie }] : []),
  ]} />

  <div class="two">
    <Figure title={L.top} note={L.topNote}>
      <HBars data={p.houses.slice(0, 8).map((h) => ({
        label: h.name,
        sub: h.specialty ? genreName(h.specialty) : undefined,
        value: h.books.length,
        color: h.group ? "var(--c3)" : "var(--c1)",
        tip: booksTip(`${h.name} (${h.group ?? L.independent})`, h.books),
      }))} />
    </Figure>
    <Figure title={L.split} note={L.splitNote}>
      <Split parts={[
        { label: L.parts.big, value: p.split.big, color: "var(--c3)" },
        { label: L.parts.indie, value: p.split.indie, color: "var(--c1)" },
        { label: L.parts.self, value: p.split.self, color: "var(--c2)" },
        { label: L.parts.unknown, value: p.split.unknown, color: "var(--c-none)", pattern: true },
      ]} />
      {#if p.groups.length}
        <p class="small muted after">{L.groups(p.groups.map(([g, c]) => `${g} ${num(c)}`).join(", "))}</p>
      {/if}
    </Figure>
  </div>

  {#if p.bestRated || p.newHouses?.length}
    <div class="two">
      {#if p.bestRated}
        <Figure title={L.best}>
          <p class="serif big-name">{p.bestRated.name}</p>
          <p class="muted">{L.bestNote(p.bestRated.avg!, p.bestRated.rated)}</p>
        </Figure>
      {/if}
      {#if p.newHouses?.length}
        <Figure title={L.newHouses} note={L.newNote(p.newHouses.length)}>
          <ul class="chips">{#each p.newHouses.slice(0, 16) as h}<li>{h.name}</li>{/each}</ul>
        </Figure>
      {/if}
    </div>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .house-of-year { margin: 0 0 2rem; }
  .covers { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .after { margin-top: 0.9rem; }
  .big-name { margin: 0 0 0.3rem; font-size: clamp(1.6rem, 3.4vw, 2.2rem); font-weight: 700; line-height: 1.1; }
  .chips { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 0.45rem; }
  .chips li { padding: 0.3rem 0.7rem; border-radius: 999px; background: var(--stock); font-size: 0.88rem; }
</style>
