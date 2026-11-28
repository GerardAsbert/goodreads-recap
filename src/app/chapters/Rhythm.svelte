<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Bars from "../components/Bars.svelte";
  import Timeline from "../components/Timeline.svelte";
  import CoverCalendar from "../components/CoverCalendar.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Stamp from "../components/Stamp.svelte";
  import { fmtNum, pct, esc } from "../lib/ui.svelte";
  import { MONTHS_LONG, MONTHS, fmtDate } from "../stats/util";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const r = $derived(recap.rhythm);
  // Without start dates (the Goodreads export has none), show covers by month instead of a timeline.
  const calendar = $derived(!r.spans.some((s) => !s.approximate));
  const top = $derived(r.busiest ? r.perMonth.filter((m) => m.books === r.busiest!.books) : []);
  const busiestName = $derived(top.map((m) => MONTHS_LONG[MONTHS.indexOf(m.label)]).join(" and "));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
</script>

<Chapter n={2} id="rhythm" title="Your reading rhythm">
  {#snippet lead()}
    {#if r.busiest}
      {#if top.length > 2}You finished up to {r.busiest.books} books in a month, in {top.length} different months{:else}Your busiest {top.length > 1 ? "months were" : "month was"} <strong>{busiestName}</strong>, with {r.busiest.books} {r.busiest.books === 1 ? "book" : "books"}{top.length > 1 ? " each" : ""}{/if}{#if r.avgDays}, and a book took you <strong>{fmtNum(r.avgDays, 0)} days</strong> on average{/if}.
    {:else}
      No finish dates this year, so there's no rhythm to show yet.
    {/if}
  {/snippet}

  {#if !calendar}
  <Figure title="Books finished each month" note="Hover a month to see its pages too.">
    <Bars
      data={r.perMonth.map((m) => ({ label: m.label, value: m.books }))}
      unit="books"
      tipFor={(d, i) => `<b>${MONTHS_LONG[i]}</b><br>${d.value} book${d.value === 1 ? "" : "s"}, ${fmtNum(r.perMonth[i].pages)} pages`}
    />
  </Figure>
  {/if}

  {#if !calendar}
    <Figure title="Every book, from first page to last" note="Each line is one book. Circles are books without a start date.{r.juggle ? ' The plum line marks your busiest day.' : ''}">
      <Timeline spans={r.spans} year={data.year} mark={r.juggle?.date ?? null} />
    </Figure>
  {:else if data.books.length}
    <Figure title="Every book, in the month you finished it">
      <CoverCalendar books={data.books} year={data.year} />
    </Figure>
  {/if}

  <div class="grid">
    {#if r.gap && r.gap.days > 1}
      <div class="item">
        <p class="k">Longest break between two books</p>
        <p class="stamp-line"><Stamp>{r.gap.days} days</Stamp></p>
        <p class="small muted">After <em>{r.gap.before.title}</em> ({fmtDate(r.gap.before.sessions.find((s) => s.finished?.startsWith(String(data.year)))?.finished)}) until <em>{r.gap.after.title}</em>.</p>
      </div>
    {/if}
    {#if r.juggle}
      <div class="item">
        <p class="k">Most books open at once</p>
        <p class="big serif num">{r.juggle.count}</p>
        <p class="small muted">On {fmtDate(iso(r.juggle.date!))}: {r.juggle.books.map((b) => b.title).join(", ")}.</p>
      </div>
    {/if}
    {#if r.fastest}
      <div class="item">
        <p class="k">Fastest read</p>
        <BookLine book={r.fastest.book}>{fmtNum(r.fastest.pagesPerDay)} pages a day, done in {r.fastest.days} {r.fastest.days === 1 ? "day" : "days"}</BookLine>
      </div>
    {/if}
    {#if r.slowest && r.slowest.days > 1}
      <div class="item">
        <p class="k">Took its time</p>
        <BookLine book={r.slowest.book}>{r.slowest.days} days from start to finish</BookLine>
      </div>
    {/if}
    {#if r.pace}
      <div class="item">
        <p class="k">Pace, first half vs second half</p>
        <p class="big serif num">{fmtNum(r.pace.firstHalf)} → {fmtNum(r.pace.secondHalf)}</p>
        <p class="small muted">pages a day. You {r.pace.secondHalf > r.pace.firstHalf * 1.1 ? "sped up" : r.pace.secondHalf < r.pace.firstHalf * 0.9 ? "slowed down" : "kept a steady pace"} as the year went on.</p>
      </div>
    {/if}
    {#if r.weekendShare != null}
      <div class="item">
        <p class="k">Finished on a weekend</p>
        <p class="big serif num">{pct(r.weekendShare)}</p>
        <p class="small muted">of your books. Weekends are 29% of the week.</p>
      </div>
    {/if}
  </div>

  {#if r.weekendShare != null}
    <Figure title="Which day you finish books">
      <Bars data={r.weekday.map((w) => ({ label: w.label.slice(0, 3), value: w.books }))} height={110} color="var(--c4)" unit="books"
        tipFor={(d, i) => `<b>${esc(r.weekday[i].label)}</b><br>${d.value} book${d.value === 1 ? "" : "s"}`} />
    </Figure>
  {/if}

  <Figure title="Reading by season">
    <div class="seasons">
      {#each recap.seasons as s}
        <div class="season" class:empty={!s.books}>
          <p class="sname serif">{s.name}</p>
          <p class="num">{s.books} {s.books === 1 ? "book" : "books"}</p>
          {#if s.genre}<p class="small muted">mostly {s.genre}</p>{/if}
          {#if s.avgRating}<p class="small muted">{fmtNum(s.avgRating, 1)}★ average</p>{/if}
        </div>
      {/each}
    </div>
  </Figure>
</Chapter>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 2rem 2.5rem; }
  .item p { margin: 0; }
  .k { font-size: 0.85rem; color: var(--ink-2); margin-bottom: 0.6rem !important; }
  .big { font-size: 2.2rem; font-weight: 700; line-height: 1.1; margin-bottom: 0.3rem !important; }
  .stamp-line { font-size: 1.6rem; margin: 0.3rem 0 0.7rem !important; }
  .seasons { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }
  .season { padding: 1rem; background: var(--stock); }
  .season:first-child { border-radius: var(--radius-m) 0 0 var(--radius-m); }
  .season:last-child { border-radius: 0 var(--radius-m) var(--radius-m) 0; }
  .season.empty { opacity: 0.55; }
  .season p { margin: 0 0 0.2rem; }
  .sname { font-size: 1.25rem; font-weight: 700; font-style: italic; }
  @media (max-width: 640px) {
    .seasons { grid-template-columns: repeat(2, 1fr); }
    .season { border-radius: 0 !important; }
  }
</style>
