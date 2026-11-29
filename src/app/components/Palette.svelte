<script lang="ts">
  // The year in colour: one thin band per book (its cover's main colour, in reading order)
  // and the year's palette underneath.
  import type { Book } from "../../shared/types";
  import { yearPalette, type YearPalette, type ColourName } from "../lib/palette";
  import { tooltip, esc } from "../lib/ui.svelte";
  import { t, pct } from "../i18n/index.svelte";
  import Figure from "./Figure.svelte";
  import Lead from "../chapters/Lead.svelte";

  let { books }: { books: Book[] } = $props();
  let palette = $state.raw<YearPalette | null>(null);
  $effect(() => {
    const list = books;
    let alive = true;
    palette = null;
    yearPalette(list).then((p) => alive && (palette = p));
    return () => (alive = false);
  });
  const L = $derived(t().palette);
  const C = $derived(t().colours);
  const nameOf = (n: ColourName) => C.name(n.tone ? C.tones[n.tone] : null, C.hues[n.hue]);
</script>

{#if !palette}
  <Figure title={L.title} note={L.note}><p class="small muted loading">{L.loading}</p></Figure>
{:else if palette.strip.length >= 3}
  <Figure title={L.title} note={L.note}>
    <div class="strip" role="img" aria-label={L.title}>
      {#each palette.strip as s}
        <span style:background={s.colour} use:tooltip={`<b>${esc(s.book.title)}</b><br><span class="dim">${esc(nameOf(s.name))}</span>`}></span>
      {/each}
    </div>
    {#if palette.swatches.length}
      <p class="mostly serif"><Lead parts={L.mostly(nameOf(palette.swatches[0].name))} /></p>
      <ul class="swatches">
        {#each palette.swatches as w}
          <li style:flex-grow={Math.max(w.share, 0.06)} use:tooltip={L.swatchTip(esc(nameOf(w.name)), pct(w.share))}>
            <span class="chip" style:background={w.colour}></span>
            <span class="name">{nameOf(w.name)}</span>
            <span class="meta num">{pct(w.share)}<span class="hexcode"> · {w.colour}</span></span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if palette.withoutCover}<p class="small muted">{L.noCovers(palette.withoutCover)}</p>{/if}
  </Figure>
{/if}

<style>
  .loading { min-height: 120px; }
  .strip { display: flex; height: clamp(90px, 14vw, 130px); border-radius: 6px; overflow: hidden; box-shadow: 0 1px 2px rgb(24 35 63 / 0.25); }
  .strip span { flex: 1 1 0; min-width: 0; }
  .mostly { font-size: 1.25rem; margin: 1.25rem 0 0.75rem; }
  .swatches { list-style: none; margin: 0; padding: 0; display: flex; gap: 6px; }
  .swatches li { flex-basis: 0; min-width: 0; display: grid; gap: 0.2rem; }
  .chip { height: 44px; border-radius: 4px; box-shadow: inset 0 0 0 1px rgb(24 35 63 / 0.12); }
  .name { font-size: 0.86rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta { font-size: 0.75rem; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  @media (max-width: 560px) {
    .swatches li:nth-child(n + 5) { display: none; }
    .name { white-space: normal; overflow-wrap: anywhere; font-size: 0.8rem; line-height: 1.2; }
    .hexcode { display: none; }
  }
</style>
