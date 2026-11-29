<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import CatalogCard from "../components/CatalogCard.svelte";
  import Lead from "./Lead.svelte";
  import { t } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const p = $derived(recap.persona);
  const pred = $derived(recap.prediction);
  const L = $derived(t().awards);
  const main = $derived(L.personas[p.main.id]);
</script>

<Chapter {n} id="awards" title={t().titles.awards}>
  {#snippet lead()}<Lead parts={L.lead(main[0])} />{/snippet}

  <div class="persona">
    <p class="pname serif">{main[0]}</p>
    <p class="pdesc">{main[1]}</p>
    {#if p.traits.length}
      <p class="also small">{L.withABit} {#each p.traits as tr}<span class="trait">{L.trait(L.personas[tr.id][0])}</span>{" "}{/each}</p>
    {/if}
  </div>

  {#if recap.superlatives.length}
    <Figure title={L.honours}>
      <div class="cards">
        {#each recap.superlatives as s}
          <CatalogCard title={L.superlatives[s.id][0]} why={L.superlatives[s.id][1]} book={s.book} note={L.note(s.id, s.value, s.extra)} />
        {/each}
      </div>
    </Figure>
  {/if}

  {#if pred}
    <p class="prediction serif">
      <Lead parts={pred.kind === "this-year" ? L.thisYear(data.year, pred.books) : L.nextYear(data.year + 1, pred.books, pred.pages)} />
    </p>
  {/if}
</Chapter>

<style>
  .persona {
    position: relative;
    padding: clamp(1.75rem, 5vw, 3rem);
    border-radius: var(--radius-m);
    background: var(--hero-bg);
    color: var(--hero-fg);
    overflow: hidden;
  }
  .persona::after {
    content: "";
    position: absolute;
    inset-inline-end: -40px;
    bottom: -60px;
    width: 220px;
    height: 220px;
    border: 3px solid var(--stamp);
    border-radius: 50%;
    opacity: 0.6;
  }
  .pname { margin: 0; font-size: clamp(2.2rem, 6vw, 4rem); font-weight: 760; font-style: italic; line-height: 1; font-variation-settings: "opsz" 72; }
  .pdesc { margin: 0.8rem 0 0; font-size: 1.15rem; max-width: 36ch; color: var(--hero-fg-2); }
  .also { margin: 1.25rem 0 0; color: var(--hero-fg-3); }
  .persona > p { position: relative; z-index: 1; }
  .also { padding-inline-end: min(150px, 30%); }
  .trait { display: inline-block; margin: 0.25rem 0 0; margin-inline-end: 0.35rem; padding: 0.2rem 0.65rem; border-radius: 999px; border: 1.5px solid var(--hero-fg-3); color: var(--hero-fg); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 1.25rem; }
  .prediction { margin: 0; font-size: 1.35rem; max-width: 32ch; }
</style>
