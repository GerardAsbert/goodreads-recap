<script lang="ts">
  // Every book of the year as a small cover, stacked in the month you finished it.
  import type { Book } from "../../shared/types";
  import { finishedOn } from "../stats/util";
  import { clothFor, coverSrc, tooltip, esc } from "../lib/ui.svelte";
  import { t, stars } from "../i18n/index.svelte";

  let { books, year }: { books: Book[]; year: number } = $props();
  const months = $derived(
    t().monthsShort.map((_, i) =>
      books
        .filter((b) => Number(finishedOn(b, year)?.slice(5, 7)) === i + 1)
        .sort((a, b) => (finishedOn(a, year) ?? "").localeCompare(finishedOn(b, year) ?? ""))
    )
  );
  const failed = $state<Record<string, boolean>>({});
</script>

<div class="cal" role="list" aria-label={t().rhythm.calendar}>
  {#each months as list, i}
    <div class="month" role="listitem" aria-label="{t().months[i]}: {t().common.books(list.length)}">
      <div class="stack">
        {#each list as b (b.reviewId)}
          {@const src = coverSrc(b.cover)}
          <a href={b.url} target="_blank" rel="noopener" class="mini" style:--cloth={clothFor(b.bookId)}
            use:tooltip={`<b>${esc(b.title)}</b><br>${esc(b.author)}<br><span class="dim">${t().common.finished(t().date(finishedOn(b, year)))}${b.rating ? ` · ${stars(b.rating)}` : ""}</span>`}>
            {#if src && !failed[b.bookId]}<img {src} alt="" loading="lazy" onerror={() => (failed[b.bookId] = true)} />{/if}
          </a>
        {/each}
      </div>
      <span class="label">{t().monthsShort[i]}</span>
      <span class="count num">{list.length || ""}</span>
    </div>
  {/each}
</div>

<style>
  .cal { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; align-items: end; }
  .month { display: flex; flex-direction: column; align-items: stretch; min-width: 0; }
  .stack { display: flex; flex-direction: column-reverse; align-items: center; gap: 3px; padding-bottom: 6px; border-bottom: 1.5px solid var(--ink); }
  .mini { display: block; width: min(100%, 46px); aspect-ratio: 2 / 3; border-radius: 2px 3px 3px 2px; overflow: hidden; background: var(--cloth); box-shadow: inset 2px 0 0 rgb(0 0 0 / 0.18); }
  .mini img { width: 100%; height: 100%; object-fit: cover; }
  .mini:hover, .mini:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
  .label { margin-top: 0.35rem; text-align: center; font-size: 0.75rem; color: var(--ink-2); }
  .count { text-align: center; font-size: 0.8rem; font-weight: 700; min-height: 1.2em; }
  @media (max-width: 560px) { .cal { gap: 3px; } .stack { gap: 2px; } .label { font-size: 0.65rem; } }
</style>
