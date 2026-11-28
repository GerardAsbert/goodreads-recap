<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Facts from "../components/Facts.svelte";
  import Cover from "../components/Cover.svelte";
  import { fmtNum, pct } from "../lib/ui.svelte";

  let { recap }: { recap: Recap; data: RecapData } = $props();
  const r = $derived(recap.reviews);
  const maxW = $derived(Math.max(1, ...r.topWords.map(([, n]) => n)));
  const excerpt = $derived(r.longest ? (r.longest.book.review!.length > 420 ? r.longest.book.review!.slice(0, 420).replace(/\s+\S*$/, "") + "…" : r.longest.book.review!) : "");
  const moodText = $derived(
    r.lowAvg != null && r.highAvg != null
      ? r.lowAvg > r.highAvg * 1.25
        ? `You write more when you're disappointed: ${fmtNum(r.lowAvg)} words for low-rated books, ${fmtNum(r.highAvg)} for the ones you loved.`
        : r.highAvg > r.lowAvg * 1.25
          ? `You write more about books you love: ${fmtNum(r.highAvg)} words for 4★ and up, ${fmtNum(r.lowAvg)} for the rest.`
          : "You write about the same amount whether you loved a book or not."
      : null
  );
</script>

<Chapter n={8} id="reviews" title="In your own words">
  {#snippet lead()}
    {#if r.reviewed}
      You reviewed <strong>{r.reviewed} {r.reviewed === 1 ? "book" : "books"}</strong> and wrote <strong>{fmtNum(r.words)} words</strong> about them.
    {:else}
      No reviews this year. The books will forgive you.
    {/if}
  {/snippet}

  {#if r.reviewed}
    <Facts items={[
      { value: pct(r.share), label: "of your books got a review" },
      { value: fmtNum(r.avgWords), label: "words in an average review" },
      ...(r.longest ? [{ value: fmtNum(r.longest.words), label: "words in your longest review" }] : []),
    ]} />

    {#if r.topWords.length >= 5}
      <Figure title="Words you kept coming back to" note="Words that appear in more than one review, bigger means more reviews.">
        <p class="cloud serif">
          {#each r.topWords as [w, n]}
            <span style:font-size="{0.95 + (n / maxW) * 1.6}rem" style:font-weight={400 + Math.round((n / maxW) * 350)}>{w}</span>
          {/each}
        </p>
      </Figure>
    {/if}

    {#if r.longest}
      <Figure title="Your longest review">
        <blockquote>
          <Cover book={r.longest.book} width={70} />
          <div>
            <p class="serif quote">{excerpt}</p>
            <p class="small muted">On <em>{r.longest.book.title}</em>, {r.longest.book.rating ? `${r.longest.book.rating}★` : "unrated"}</p>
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
  blockquote { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 1.25rem; max-width: 46rem; padding: 1.5rem; background: var(--white); border-left: 4px solid var(--c2); border-radius: 0 var(--radius-m) var(--radius-m) 0; }
  .quote { margin: 0 0 0.6rem; font-size: 1.08rem; line-height: 1.6; white-space: pre-line; font-style: italic; }
  blockquote p { margin: 0; }
  @media (max-width: 560px) { blockquote { grid-template-columns: 1fr; } }
</style>
