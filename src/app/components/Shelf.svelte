<script lang="ts">
  // The hero: every book of the year as a spine on a shelf, in the order you finished them.
  // Spine height and thickness follow the page count; the cloth colour is decorative.
  import type { Book } from "../../shared/types";
  import { clothFor, tooltip, esc } from "../lib/ui.svelte";
  import { finishedOn } from "../stats/util";
  import { t } from "../i18n/index.svelte";

  let { books, year }: { books: Book[]; year: number | null } = $props();
  let width = $state(0);

  const ordered = $derived([...books].sort((a, b) => (finishedOn(a, year) ?? "").localeCompare(finishedOn(b, year) ?? "")));
  const spine = (b: Book) => {
    const p = b.pages ?? 250;
    return {
      w: Math.round(Math.min(46, Math.max(17, 12 + p / 22))),
      h: Math.round(Math.min(250, Math.max(130, 120 + p / 5))),
    };
  };
  const rows = $derived.by(() => {
    const out: { book: Book; w: number; h: number; idx: number }[][] = [[]];
    let used = 0;
    const avail = Math.max(width - 12, 260);
    const total = ordered.reduce((s, b) => s + spine(b).w + 2, 0);
    const target = total / Math.ceil(total / avail);
    for (const b of ordered) {
      const s = spine(b);
      if ((used + s.w / 2 > target || used + s.w + 2 > avail) && out.at(-1)!.length) {
        out.push([]);
        used = 0;
      }
      out.at(-1)!.push({ book: b, ...s, idx: out.flat().length });
      used += s.w + 2;
    }
    // Widen the spines a little so each shelf looks full (never more than 1.6×).
    return out.map((row) => {
      const w = row.reduce((sum, s) => sum + s.w + 2, 0);
      const k = Math.min(1.6, Math.max(1, avail / w));
      return row.map((s) => ({ ...s, w: Math.floor(s.w * k) }));
    });
  });
  const tipFor = (b: Book) =>
    `<b>${esc(b.title)}</b><br>${esc(b.author)}<br><span class="dim">${t().shelf.tip(b.pages, b.rating, t().date(finishedOn(b, year)))}</span>`;
</script>

<div class="shelf" bind:clientWidth={width} role="group" aria-label={t().shelf.label(books.length)}>
  {#each width > 0 ? rows : [] as row}
    <div class="row">
      {#each row as s (s.book.reviewId)}
        <a

          class="spine"
          href={s.book.url}
          target="_blank"
          rel="noopener"
          style:width="{s.w}px"
          style:height="{s.h}px"
          style:--cloth={clothFor(s.book.bookId)}
          style:--delay="{s.idx * Math.min(28, 900 / Math.max(ordered.length, 1))}ms"
          aria-label="{s.book.title} by {s.book.author}"
          use:tooltip={tipFor(s.book)}
        >
          <span class="title serif">{s.book.title}</span>
        </a>
      {/each}
    </div>
  {/each}
</div>

<style>
  .shelf { display: grid; gap: 22px; }
  .row {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    padding: 0 6px;
    border-bottom: 12px solid var(--ink);
    box-shadow: 0 6px 0 -3px rgb(24 35 63 / 0.18);
    min-height: 140px;
  }
  .spine {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: var(--cloth);
    border-radius: 3px 3px 1px 1px;
    color: white;
    text-decoration: none;
    box-shadow: inset 2px 0 0 rgb(255 255 255 / 0.18), inset -3px 0 0 rgb(0 0 0 / 0.18);
    transform-origin: bottom;
    animation: rise 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
    animation-delay: var(--delay);
    transition: transform 0.15s;
  }
  /* head and tail bands */
  .spine::before, .spine::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: rgb(255 255 255 / 0.4);
  }
  .spine::before { top: 12px; }
  .spine::after { bottom: 12px; }
  .spine:hover, .spine:focus-visible { transform: translateY(-8px); }
  .title {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1;
    max-height: calc(100% - 34px);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  @keyframes rise {
    from { transform: translateY(40px) scaleY(0.6); opacity: 0; }
    to { transform: none; opacity: 1; }
  }
</style>
