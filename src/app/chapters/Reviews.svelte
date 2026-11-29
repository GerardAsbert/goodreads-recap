<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Facts from "../components/Facts.svelte";
  import Cover from "../components/Cover.svelte";
  import Lead from "./Lead.svelte";
  import { t, num, pct } from "../i18n/index.svelte";

  let { recap, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const r = $derived(recap.reviews);
  const L = $derived(t().reviews);
  const maxW = $derived(Math.max(1, ...r.topWords.map(([, n]) => n)));
  const excerpt = $derived(r.longest ? (r.longest.book.review!.length > 420 ? r.longest.book.review!.slice(0, 420).replace(/\s+\S*$/, "") + "…" : r.longest.book.review!) : "");
  const moodText = $derived(
    r.lowAvg != null && r.highAvg != null
      ? r.lowAvg > r.highAvg * 1.25 ? L.moreWhenLow(r.lowAvg, r.highAvg) : r.highAvg > r.lowAvg * 1.25 ? L.moreWhenHigh(r.highAvg, r.lowAvg) : L.same
      : null
  );
</script>

<Chapter {n} id="reviews" title={t().titles.reviews}>
  {#snippet lead()}{#if r.reviewed}<Lead parts={L.lead(r.reviewed, r.words)} />{:else}{L.leadNone}{/if}{/snippet}

  {#if r.reviewed}
    <Facts items={[
      { value: pct(r.share), label: L.share },
      { value: num(r.avgWords), label: L.avgWords },
      ...(r.longest ? [{ value: num(r.longest.words), label: L.longestWords }] : []),
    ]} />

    {#if r.topWords.length >= 5}
      <Figure title={L.words} note={L.wordsNote}>
        <p class="cloud serif">
          {#each r.topWords as [w, n]}
            <span style:font-size="{0.95 + (n / maxW) * 1.6}rem" style:font-weight={400 + Math.round((n / maxW) * 350)}>{w}</span>
          {/each}
        </p>
      </Figure>
    {/if}

    {#if r.longest}
      {@const on = L.on(r.longest.book.title, r.longest.book.rating)}
      <Figure title={L.longest}>
        <blockquote>
          <Cover book={r.longest.book} width={70} />
          <div>
            <p class="serif quote">{excerpt}</p>
            <p class="small muted">{on[0]}<em>{on[1]}</em>{on[2]}</p>
          </div>
        </blockquote>
      </Figure>
    {/if}

    {#if moodText}<p>{moodText}</p>{/if}
  {/if}
</Chapter>

<style>
  .cloud { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 1.1rem; margin: 0; line-height: 1.25; max-width: 52rem; }
  .cloud span:nth-child(3n) { color: var(--c1); }
  .cloud span:nth-child(3n + 1) { color: var(--ink); }
  .cloud span:nth-child(3n + 2) { color: var(--c4); }
  blockquote { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 1.25rem; max-width: 46rem; padding: 1.5rem; background: var(--white); border-inline-start: 4px solid var(--c2); border-start-end-radius: var(--radius-m); border-end-end-radius: var(--radius-m); }
  .quote { margin: 0 0 0.6rem; font-size: 1.08rem; line-height: 1.6; white-space: pre-line; font-style: italic; }
  blockquote p { margin: 0; }
  @media (max-width: 560px) { blockquote { grid-template-columns: 1fr; } }
</style>
