<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Bars from "../components/Bars.svelte";
  import HBars from "../components/HBars.svelte";
  import Split from "../components/Split.svelte";
  import Strip from "../components/Strip.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Cover from "../components/Cover.svelte";
  import Palette from "../components/Palette.svelte";
  import Lead from "./Lead.svelte";
  import { finishedOn } from "../stats/util";
  import { t } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const b = $derived(recap.books);
  const L = $derived(t().books);
  const inOrder = $derived([...data.books].sort((a, b) => (finishedOn(a, data.all ? null : data.year) ?? "").localeCompare(finishedOn(b, data.all ? null : data.year) ?? "")));
  const fmtColors: Record<string, string> = { print: "var(--c1)", ebook: "var(--c3)", audiobook: "var(--c4)", other: "var(--c-none)" };
</script>

<Chapter {n} id="books" title={t().titles.books}>
  {#snippet lead()}<Lead parts={L.lead(b.avgPages, b.avgAge)} />{/snippet}

  <div class="two">
    <Figure title={L.length}>
      <HBars data={b.lengths.map((l) => ({ label: L.lengths[l.key], sub: L.lengthDetail[l.key], value: l.count }))} color="var(--c1)" />
    </Figure>
    <div class="stack">
      {#if b.shortest}<BookLine book={b.shortest} label={L.shortest}>{t().common.pages(b.shortest.pages!)}</BookLine>{/if}
      {#if b.longest}<BookLine book={b.longest} label={L.longest}>{t().common.pages(b.longest.pages!)}</BookLine>{/if}
    </div>
  </div>

  {#if b.decades.length}
    <Figure title={L.written} note={b.releasedThisYear ? L.recent(b.releasedThisYear, data.year - 1, data.year) : undefined}>
      <Bars data={b.decades.map((d) => ({ label: L.decade(d.decade), value: d.count }))} height={140} color="var(--c4)" labelEvery={b.decades.length > 14 ? 2 : 1}
        tipFor={(d) => `<b>${d.label}</b><br>${t().common.books(d.value)}`} />
    </Figure>
    <div class="two">
      {#if b.oldest}<BookLine book={b.oldest.book} label={L.oldest}>{L.firstPublished(b.oldest.year)}</BookLine>{/if}
      {#if b.newest}<BookLine book={b.newest.book} label={L.newest}>{L.firstPublished(b.newest.year)}</BookLine>{/if}
    </div>
  {/if}

  <Palette books={inOrder} />

  {#if b.popularity.points.length >= 3}
    <Figure title={L.mainstream} note={L.mainstreamNote}>
      <Strip points={b.popularity.points} median={b.popularity.median} />
    </Figure>
  {/if}

  <div class="two">
    {#if b.formats.length}
      <Figure title={L.format}>
        <Split parts={b.formats.map((f) => ({ label: L.formats[f.label], value: f.count, color: fmtColors[f.label] }))} />
      </Figure>
    {/if}
    <Figure title={L.seriesOr}>
      <Split parts={[{ label: L.inSeries, value: b.inSeries, color: "var(--c2)" }, { label: L.standalone, value: b.standalone, color: "var(--c1)" }]} />
    </Figure>
  </div>

  {#if b.series.length}
    <Figure title={L.series}>
      <ul class="series">
        {#each b.series.slice(0, 6) as s}
          <li>
            <div class="covers">{#each s.thisYear.slice(0, 6) as bk}<Cover book={bk} width={34} />{/each}</div>
            <div>
              <p class="serif sname">{s.name}</p>
              <p class="small muted">{L.seriesNote(s.thisYear.length, s.highest)}</p>
            </div>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if b.rereads.length}
    <Figure title={L.rereads}>
      <div class="two">{#each b.rereads as bk}<BookLine book={bk}>{L.readBefore}</BookLine>{/each}</div>
    </Figure>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .stack { display: grid; gap: 1.25rem; }
  .series { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.2rem 2.5rem; }
  .series li { display: flex; gap: 1rem; align-items: center; }
  .covers { display: flex; }
  .covers :global(.cover + .cover) { margin-inline-start: -14px; }
  .sname { margin: 0; font-weight: 650; }
  .series p { margin: 0; }
</style>
