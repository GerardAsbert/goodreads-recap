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
  import Lead from "./Lead.svelte";
  import { esc } from "../lib/ui.svelte";
  import { t, num, pct, genreName, joinParts } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const r = $derived(recap.rhythm);
  const L = $derived(t().rhythm);
  // Without start dates (the Goodreads export has none), show covers by month instead of a timeline.
  const calendar = $derived(!r.spans.some((s) => !s.approximate));
  const topIdx = $derived(r.busiest ? r.perMonth.map((m, i) => (m.books === r.busiest!.books ? i : -1)).filter((i) => i >= 0) : []);
  const leadParts = $derived.by(() => {
    if (data.all) {
      const best = recap.glance.busiestYear;
      return best ? t().all.rhythmLead(best.year, best.books) : [L.leadNone];
    }
    if (!r.busiest) return [L.leadNone];
    const first = topIdx.length > 2 ? L.leadMany(r.busiest.books, topIdx.length) : L.leadTop(t().list(topIdx.map((i) => t().months[i])), r.busiest.books, topIdx.length > 1);
    return joinParts(first, r.avgDays ? L.leadAvg(r.avgDays) : [], ["."]);
  });
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const yearFinish = (b: (typeof data.books)[number]) =>
    data.all ? b.sessions.map((s) => s.finished).filter(Boolean).sort().at(-1) : b.sessions.find((s) => s.finished?.startsWith(String(data.year)))?.finished;
  const gapParts = $derived(r.gap ? L.gapText(r.gap.before.title, t().date(yearFinish(r.gap.before), data.all), r.gap.after.title) : []);
</script>

<Chapter {n} id="rhythm" title={t().titles.rhythm}>
  {#snippet lead()}<Lead parts={leadParts} />{/snippet}

  {#if data.all}
    <Figure title={t().all.byMonth} note={L.perMonthNote}>
      <Bars data={r.perMonth.map((m, i) => ({ label: t().monthsShort[i], value: m.books }))} tipFor={(d, i) => L.monthTip(t().months[i], d.value, r.perMonth[i].pages)} />
    </Figure>
  {:else if !calendar}
    <Figure title={L.perMonth} note={L.perMonthNote}>
      <Bars data={r.perMonth.map((m, i) => ({ label: t().monthsShort[i], value: m.books }))} tipFor={(d, i) => L.monthTip(t().months[i], d.value, r.perMonth[i].pages)} />
    </Figure>
    <Figure title={L.timeline} note={L.timelineNote(!!r.juggle)}>
      <Timeline spans={r.spans} year={data.year} mark={r.juggle?.date ?? null} />
    </Figure>
  {:else if data.books.length}
    <Figure title={L.calendar}>
      <CoverCalendar books={data.books} year={data.year} />
    </Figure>
  {/if}

  <div class="grid">
    {#if r.gap && r.gap.days > 1}
      <div class="item">
        <p class="k">{L.gap}</p>
        <p class="stamp-line"><Stamp>{L.gapDays(r.gap.days)}</Stamp></p>
        <p class="small muted">{gapParts[0]}<em>{gapParts[1]}</em>{gapParts[2]}<em>{gapParts[3]}</em>{gapParts[4]}</p>
      </div>
    {/if}
    {#if r.juggle}
      <div class="item">
        <p class="k">{L.open}</p>
        <p class="big serif num">{num(r.juggle.count)}</p>
        <p class="small muted">{L.openText(t().date(iso(r.juggle.date!)), r.juggle.books.map((b) => b.title).join(", "))}</p>
      </div>
    {/if}
    {#if r.fastest}
      <div class="item">
        <p class="k">{L.fastest}</p>
        <BookLine book={r.fastest.book}>{L.fastestNote(r.fastest.pagesPerDay, r.fastest.days)}</BookLine>
      </div>
    {/if}
    {#if r.slowest && r.slowest.days > 1}
      <div class="item">
        <p class="k">{L.slowest}</p>
        <BookLine book={r.slowest.book}>{L.slowestNote(r.slowest.days)}</BookLine>
      </div>
    {/if}
    {#if r.pace}
      <div class="item">
        <p class="k">{L.pace}</p>
        <p class="big serif num">{num(r.pace.firstHalf)} → {num(r.pace.secondHalf)}</p>
        <p class="small muted">{L.paceNote(r.pace.secondHalf > r.pace.firstHalf * 1.1 ? "up" : r.pace.secondHalf < r.pace.firstHalf * 0.9 ? "down" : "same")}</p>
      </div>
    {/if}
    {#if r.weekendShare != null}
      <div class="item">
        <p class="k">{L.weekend}</p>
        <p class="big serif num">{pct(r.weekendShare)}</p>
        <p class="small muted">{L.weekendNote}</p>
      </div>
    {/if}
  </div>

  {#if r.weekendShare != null}
    <Figure title={L.weekday}>
      <Bars data={r.weekday.map((w, i) => ({ label: t().weekdaysShort[i], value: w.books }))} height={110} color="var(--c4)"
        tipFor={(d, i) => `<b>${esc(t().weekdays[i])}</b><br>${t().common.books(d.value)}`} />
    </Figure>
  {/if}

  <Figure title={L.seasons}>
    <div class="seasons">
      {#each recap.seasons as s}
        <div class="season" class:empty={!s.books}>
          <p class="sname serif">{L.seasonNames[s.key]}</p>
          <p class="num">{t().common.books(s.books)}</p>
          {#if s.genre}<p class="small muted">{L.mostly(genreName(s.genre))}</p>{/if}
          {#if s.avgRating}<p class="small muted">{L.seasonAvg(s.avgRating)}</p>{/if}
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
