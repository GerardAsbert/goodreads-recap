<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Facts from "../components/Facts.svelte";
  import Cover from "../components/Cover.svelte";
  import Stamp from "../components/Stamp.svelte";
  import BookLine from "../components/BookLine.svelte";
  import { fmtDateYear } from "../stats/util";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const t = $derived(recap.toRead);
  const waitText = (d: number) => (d >= 730 ? `${Math.floor(d / 365)} years` : d >= 365 ? "over a year" : d >= 60 ? `${Math.round(d / 30)} months` : `${d} days`);
</script>

<Chapter n={9} id="to-read" title="The to-read pile">
  {#snippet lead()}
    {#if t.net != null}
      {#if t.net > 0}
        Your Want to Read shelf <strong>grew by {t.net}</strong>: you added {t.added} books and finished {t.read}.
      {:else if t.net < 0}
        You <strong>shrank your Want to Read pile</strong>: {t.read} books read{t.added ? `, only ${t.added} added` : " and none added"}.
      {:else}
        You added exactly as many books as you read: <strong>{t.read}</strong>.
      {/if}
    {:else}
      Here's how long books waited for you.
    {/if}
  {/snippet}

  <Facts items={[
    ...(t.added != null ? [{ value: String(t.added), label: `books added to Want to Read in ${data.year}` }] : []),
    ...(t.toReadTotal != null ? [{ value: String(t.toReadTotal), label: "still waiting on the shelf" }] : []),
    { value: String(t.patient), label: "books you read more than a month after shelving them" },
  ]} />

  {#if t.waits.length}
    <Figure title="Worth the wait" note="The time between adding a book to Goodreads and finishing it.">
      <ul class="waits">
        {#each t.waits as w, i}
          <li>
            <BookLine book={w.book}>added {fmtDateYear(w.book.dateAdded)}</BookLine>
            <Stamp tilt={i % 2 ? 3 : -3}>waited {waitText(w.days)}</Stamp>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if t.dnf && t.dnf.length}
    <Figure title="Did not finish" note="Life's too short.">
      <div class="covers">{#each t.dnf as b}<Cover book={b} width={56} />{/each}</div>
    </Figure>
  {/if}

  {#if t.favShelf && t.favourites.length}
    <Figure title="Added to “{t.favShelf.name}”" note="Books from this year that made it onto your favourites shelf.">
      <div class="covers">{#each t.favourites as b}<Cover book={b} width={72} />{/each}</div>
    </Figure>
  {/if}
</Chapter>

<style>
  .waits { list-style: none; padding: 0; margin: 0; display: grid; gap: 1.2rem; max-width: 40rem; }
  .waits li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 1rem; }
  @media (max-width: 480px) { .waits li { grid-template-columns: 1fr; justify-items: start; } }
  .covers { display: flex; flex-wrap: wrap; gap: 0.75rem; }
</style>
