<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Bars from "../components/Bars.svelte";
  import Scatter from "../components/Scatter.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Facts from "../components/Facts.svelte";
  import { fmtNum } from "../lib/ui.svelte";
  import { MONTHS_LONG } from "../stats/util";

  let { recap }: { recap: Recap; data: RecapData } = $props();
  const c = $derived(recap.critic);
  const gapText = $derived(
    c.gap == null ? null : Math.abs(c.gap) < 0.1 ? "right in line with" : `${fmtNum(Math.abs(c.gap), 2)} stars ${c.gap < 0 ? "below" : "above"}`
  );
  const lengthText = $derived(
    c.lengthCorr == null ? null
      : c.lengthCorr > 0.25 ? "The longer the book, the more you liked it."
      : c.lengthCorr < -0.25 ? "Shorter books got your better ratings."
      : "Book length made no real difference to how you rated."
  );
</script>

<Chapter n={3} id="critic" title="You, the critic">
  {#snippet lead()}
    {#if gapText}
      Your ratings sit <strong>{gapText}</strong> the Goodreads crowd.
    {:else if c.rated}
      You rated {c.rated} books this year.
    {:else}
      You didn't rate any books this year.
    {/if}
  {/snippet}

  <Facts items={[
    { value: c.average ? `${fmtNum(c.average, 2)}★` : "–", label: "your average rating" },
    { value: c.crowdAverage ? `${fmtNum(c.crowdAverage, 2)}★` : "–", label: "Goodreads average for the same books" },
    { value: String(c.fiveStars), label: c.fiveStars === 1 ? "five-star book" : "five-star books" },
    ...(c.unrated ? [{ value: String(c.unrated), label: "left unrated" }] : []),
  ]} />

  {#if c.rated}
    <Figure title="How you rated">
      <Bars data={c.bins.map((b) => ({ label: `${b.label}★`, value: b.count }))} unit="books" height={150} color="var(--c2)" />
    </Figure>
  {/if}

  {#if c.compared.length >= 3}
    <Figure title="You against the crowd" note="Each dot is a book. Above the line, you liked it more than Goodreads did.">
      <Scatter points={c.compared} />
    </Figure>
  {/if}

  <div class="pair">
    {#if c.lovedMore}
      <BookLine book={c.lovedMore.book} label="You loved it, the crowd didn't">You {c.lovedMore.book.rating}★, Goodreads {fmtNum(c.lovedMore.book.avgRating, 2)}★</BookLine>
    {/if}
    {#if c.lovedLess}
      <BookLine book={c.lovedLess.book} label="Everyone loved it but you">You {c.lovedLess.book.rating}★, Goodreads {fmtNum(c.lovedLess.book.avgRating, 2)}★</BookLine>
    {/if}
    {#if c.gem}
      <BookLine book={c.gem} label="Hidden gem">{c.gem.rating}★ from you, only {fmtNum(c.gem.numRatings)} {c.gem.numRatings === 1 ? "rating" : "ratings"} on Goodreads</BookLine>
    {/if}
  </div>

  {#if c.moodByMonth.filter((m) => m.avg != null).length >= 3}
    <Figure title="Your average rating by month">
      <Bars
        data={c.moodByMonth.map((m) => ({ label: m.label, value: m.avg ? Math.round(m.avg * 100) / 100 : 0 }))}
        height={120}
        color="var(--c3)"
        tipFor={(d, i) => (c.moodByMonth[i].count ? `<b>${MONTHS_LONG[i]}</b><br>${d.value}★ average over ${c.moodByMonth[i].count} book${c.moodByMonth[i].count === 1 ? "" : "s"}` : `<b>${MONTHS_LONG[i]}</b><br>No rated books`)}
      />
    </Figure>
  {/if}
  {#if lengthText}<p>{lengthText}</p>{/if}
</Chapter>

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.75rem 2.5rem; }
</style>
