<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import CatalogCard from "../components/CatalogCard.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const p = $derived(recap.persona);
  const pred = $derived(recap.prediction);
</script>

<Chapter n={10} id="awards" title="Awards night">
  {#snippet lead()}
    This year, you were <strong>{p.main.name}</strong>.
  {/snippet}

  <div class="persona">
    <p class="pname serif">{p.main.name}</p>
    <p class="pdesc">{p.main.description}</p>
    {#if p.traits.length}
      <p class="also small">With a bit of: {#each p.traits as tr, i}<span class="trait">{tr.name.replace(/^The /, "")}</span>{i < p.traits.length - 1 ? " " : ""}{/each}</p>
    {/if}
  </div>

  {#if recap.superlatives.length}
    <Figure title="The year's honours">
      <div class="cards">
        {#each recap.superlatives as s}
          <CatalogCard title={s.title} why={s.why} book={s.item!.book} note={s.item!.note} />
        {/each}
      </div>
    </Figure>
  {/if}

  {#if pred}
    <p class="prediction serif">
      {#if pred.kind === "this-year"}
        At this pace, you'll finish {data.year} with about <strong>{pred.books} books</strong>.
      {:else}
        A guess for {data.year + 1}: about <strong>{pred.books} books</strong> and {pred.pages.toLocaleString("en")} pages.
      {/if}
    </p>
  {/if}
</Chapter>

<style>
  .persona {
    position: relative;
    padding: clamp(1.75rem, 5vw, 3rem);
    border-radius: var(--radius-m);
    background: var(--ink);
    color: var(--paper);
    overflow: hidden;
  }
  .persona::after {
    content: "";
    position: absolute;
    right: -40px;
    bottom: -60px;
    width: 220px;
    height: 220px;
    border: 3px solid var(--stamp);
    border-radius: 50%;
    opacity: 0.6;
  }
  .pname { margin: 0; font-size: clamp(2.2rem, 6vw, 4rem); font-weight: 760; font-style: italic; line-height: 1; font-variation-settings: "opsz" 72; }
  .pdesc { margin: 0.8rem 0 0; font-size: 1.15rem; max-width: 36ch; color: #d7deec; }
  .also { margin: 1.25rem 0 0; color: #b8c1d6; }
  .trait { display: inline-block; margin: 0.25rem 0.35rem 0 0; padding: 0.2rem 0.65rem; border-radius: 999px; border: 1.5px solid #6d7896; color: var(--paper); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 1.25rem; }
  .prediction { margin: 0; font-size: 1.35rem; max-width: 32ch; }
</style>
