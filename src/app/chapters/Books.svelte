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
  import { fmtNum } from "../lib/ui.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const b = $derived(recap.books);
  const fmtColors: Record<string, string> = { Print: "var(--c1)", Ebook: "var(--c3)", Audiobook: "var(--c4)", Other: "var(--c-none)" };
  const decadeLabel = (d: number) => (d < 0 ? `${-d} BC` : `${d}s`);
</script>

<Chapter n={4} id="books" title="The books themselves">
  {#snippet lead()}
    {#if b.avgPages && b.avgAge != null}
      Your average book had <strong>{fmtNum(b.avgPages)} pages</strong> and was <strong>{fmtNum(b.avgAge)} years old</strong> when you read it.
    {:else if b.avgPages}
      Your average book had <strong>{fmtNum(b.avgPages)} pages</strong>.
    {:else}
      Here's what your books looked like.
    {/if}
  {/snippet}

  <div class="two">
    <Figure title="Length">
      <HBars data={b.lengths.map((l) => ({ label: l.label, sub: l.detail, value: l.count }))} color="var(--c1)" />
    </Figure>
    <div class="stack">
      {#if b.shortest}<BookLine book={b.shortest} label="Shortest">{b.shortest.pages} pages</BookLine>{/if}
      {#if b.longest}<BookLine book={b.longest} label="Longest">{b.longest.pages} pages</BookLine>{/if}
    </div>
  </div>

  {#if b.decades.length}
    <Figure title="When they were written" note={b.releasedThisYear ? `${b.releasedThisYear} came out in ${data.year - 1} or ${data.year}.` : undefined}>
      <Bars data={b.decades.map((d) => ({ label: decadeLabel(d.decade), value: d.count }))} unit="books" height={140} color="var(--c4)" labelEvery={b.decades.length > 14 ? 2 : 1} />
    </Figure>
    <div class="two">
      {#if b.oldest}<BookLine book={b.oldest.book} label="Oldest">first published in {b.oldest.year}</BookLine>{/if}
      {#if b.newest}<BookLine book={b.newest.book} label="Newest">first published in {b.newest.year}</BookLine>{/if}
    </div>
  {/if}

  {#if b.popularity.points.length >= 3}
    <Figure title="Mainstream or niche?" note="How many people have rated each book on Goodreads.">
      <Strip points={b.popularity.points} median={b.popularity.median} />
    </Figure>
  {/if}

  <div class="two">
    {#if b.formats.length}
      <Figure title="Format">
        <Split parts={b.formats.map((f) => ({ label: f.label, value: f.count, color: fmtColors[f.label] }))} />
      </Figure>
    {/if}
    <Figure title="Series or standalone">
      <Split parts={[{ label: "Part of a series", value: b.inSeries, color: "var(--c2)" }, { label: "Standalone", value: b.standalone, color: "var(--c1)" }]} />
    </Figure>
  </div>

  {#if b.series.length}
    <Figure title="Series you read">
      <ul class="series">
        {#each b.series.slice(0, 6) as s}
          <li>
            <div class="covers">{#each s.thisYear.slice(0, 6) as bk}<Cover book={bk} width={34} />{/each}</div>
            <div>
              <p class="serif sname">{s.name}</p>
              <p class="small muted">{s.thisYear.length} this year{s.highest ? `, you've read up to book ${s.highest}` : ""}</p>
            </div>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if b.rereads.length}
    <Figure title="Rereads">
      <div class="two">{#each b.rereads as bk}<BookLine book={bk}>read before</BookLine>{/each}</div>
    </Figure>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .stack { display: grid; gap: 1.25rem; }
  .series { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.2rem 2.5rem; }
  .series li { display: flex; gap: 1rem; align-items: center; }
  .covers { display: flex; }
  .covers :global(.cover + .cover) { margin-left: -14px; }
  .sname { margin: 0; font-weight: 650; }
  .series p { margin: 0; }
</style>
