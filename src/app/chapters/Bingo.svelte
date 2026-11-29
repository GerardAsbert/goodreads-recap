<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Lead from "./Lead.svelte";
  import { t, i18n } from "../i18n/index.svelte";
  import { tooltip, esc } from "../lib/ui.svelte";
  import { booksTip } from "../lib/tips";

  let { recap, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const b = $derived(recap.bingo);
  const L = $derived(t().bingo);
  const label = (id: string) => (id === "free" ? L.free : L.squares[id as keyof typeof L.squares]);
  const tipFor = (s: (typeof b.squares)[number]) => {
    const [, desc] = label(s.id);
    if (s.id === "free") return `<b>${esc(L.free[0])}</b><br>${esc(L.free[1])}`;
    return s.books.length ? booksTip(desc, s.books, 8) : `<b>${esc(desc)}</b><br><span class="dim">${esc(L.notYet)}</span>`;
  };
  // A slightly different dab for every square, as if stamped by hand.
  const wobble = (i: number) => `${((i * 37) % 9) - 4}px ${((i * 53) % 7) - 3}px`;
</script>

<Chapter {n} id="bingo" title={t().titles.bingo}>
  {#snippet lead()}<Lead parts={L.lead(b.filled, b.bingos, b.blackout)} />{/snippet}

  <div class="wrap">
    <div class="card" lang={i18n.lang}>
      <div class="letters serif" aria-hidden="true">{#each "BINGO" as ch}<span>{ch}</span>{/each}</div>
      <ul class="grid">
        {#each b.squares as s, i}
          <li
            class="sq"
            class:filled={s.filled}
            class:line={s.inBingo}
            class:free={s.id === "free"}
            style:--off={wobble(i)}
            use:tooltip={tipFor(s)}
          >
            {#if s.filled}<span class="dab" aria-hidden="true"></span>{/if}
            {#if s.id === "free"}
              <svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
            {/if}
            <span class="lab">{label(s.id)[0]}</span>
            {#if s.books.length > 1}<span class="count num">×{s.books.length}</span>{/if}
            <span class="visually-hidden">{s.filled ? "✓" : "–"}</span>
          </li>
        {/each}
      </ul>
    </div>
    <div class="side">
      <p class="small muted">{L.note}</p>
      {#if b.bingos}<p class="small legend"><span class="key" aria-hidden="true"></span>{L.inLine}</p>{/if}
    </div>
  </div>
</Chapter>

<style>
  .wrap { display: grid; grid-template-columns: minmax(0, 640px) minmax(12rem, 1fr); gap: 2rem 3rem; align-items: end; }
  @media (max-width: 860px) { .wrap { grid-template-columns: minmax(0, 1fr); } }
  .card {
    background: var(--white);
    border: 2px solid var(--ink);
    border-radius: 14px;
    padding: clamp(0.6rem, 2vw, 1.1rem);
    box-shadow: 6px 6px 0 var(--stock);
  }
  .letters { display: grid; grid-template-columns: repeat(5, 1fr); text-align: center; font-weight: 760; font-size: clamp(1.4rem, 5vw, 2.4rem); line-height: 1; padding: 0.15em 0 0.3em; color: var(--ink); }
  .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(3px, 0.9vw, 6px); }
  .sq {
    position: relative;
    aspect-ratio: 1;
    display: flex;
    align-items: flex-end;
    padding: clamp(4px, 1.2vw, 9px);
    border-radius: 6px;
    background: var(--paper);
    box-shadow: inset 0 0 0 1px var(--rule);
    overflow: hidden;
    cursor: default;
    outline-offset: 2px;
  }
  .lab {
    position: relative;
    font-size: clamp(0.56rem, 1.75vw, 0.86rem);
    line-height: 1.15;
    font-weight: 600;
    color: var(--ink-3);
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  .filled { background: var(--white); box-shadow: inset 0 0 0 1px var(--ink-3); }
  .filled .lab { color: var(--ink); }
  /* A bingo dauber's ink: flat, translucent, a little darker at the rim. */
  .dab {
    position: absolute;
    top: 8%;
    left: 50%;
    width: 72%;
    aspect-ratio: 1;
    translate: -50% 0;
    margin: var(--off);
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--dab) 24%, transparent) 60%, color-mix(in srgb, var(--dab) 38%, transparent) 70%, transparent 71%);
  }
  .line .dab { background: radial-gradient(circle, color-mix(in srgb, var(--stamp) 26%, transparent) 60%, color-mix(in srgb, var(--stamp) 42%, transparent) 70%, transparent 71%); }
  .line { box-shadow: inset 0 0 0 2px var(--stamp); }
  .free { align-items: center; justify-content: center; flex-direction: column; gap: 0.2rem; text-align: center; }
  .free .lab { color: var(--ink); }
  .star { position: relative; width: 38%; fill: var(--c2); }
  .count { position: absolute; top: clamp(3px, 0.8vw, 7px); right: clamp(4px, 1vw, 8px); font-size: clamp(0.55rem, 1.5vw, 0.75rem); font-weight: 700; color: var(--ink-2); }
  .side p { margin: 0 0 0.75rem; max-width: 36ch; }
  .legend { display: flex; align-items: center; gap: 0.5rem; }
  .key { width: 18px; height: 18px; border-radius: 50%; background: color-mix(in srgb, var(--stamp) 45%, transparent); box-shadow: 0 0 0 2px var(--stamp); }
</style>
