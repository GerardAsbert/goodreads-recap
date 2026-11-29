<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Bars from "../components/Bars.svelte";
  import Scatter from "../components/Scatter.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Facts from "../components/Facts.svelte";
  import Lead from "./Lead.svelte";
  import { t, num, stars } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const c = $derived(recap.critic);
  const L = $derived(t().critic);
  const leadParts = $derived(
    c.gap == null ? [c.rated ? L.leadRated(c.rated) : L.leadNone] : Math.abs(c.gap) < 0.1 ? L.leadInLine : L.leadGap(c.gap)
  );
  const lengthText = $derived(c.lengthCorr == null ? null : c.lengthCorr > 0.25 ? L.lengthUp : c.lengthCorr < -0.25 ? L.lengthDown : L.lengthNone);
</script>

<Chapter {n} id="critic" title={t().titles.critic}>
  {#snippet lead()}<Lead parts={leadParts} />{/snippet}

  <Facts items={[
    { value: stars(c.average, 2), label: L.avg },
    { value: stars(c.crowdAverage, 2), label: L.crowd },
    { value: num(c.fiveStars), label: L.five(c.fiveStars) },
    ...(c.unrated ? [{ value: num(c.unrated), label: L.unrated }] : []),
  ]} />

  {#if c.rated}
    <Figure title={L.howRated}>
      <Bars data={c.bins.map((b) => ({ label: `${num(b.value, b.value % 1 ? 1 : 0)}★`, value: b.count }))} height={150} color="var(--c2)"
        tipFor={(d) => `<b>${d.label}</b><br>${t().common.books(d.value)}`} />
    </Figure>
  {/if}

  {#if c.compared.length >= 3}
    <Figure title={L.vsCrowd} note={L.vsCrowdNote}>
      <Scatter points={c.compared} />
    </Figure>
  {/if}

  <div class="pair">
    {#if c.lovedMore}
      <BookLine book={c.lovedMore.book} label={L.lovedIt}>{L.youVs(c.lovedMore.book.rating!, c.lovedMore.book.avgRating!)}</BookLine>
    {/if}
    {#if c.lovedLess}
      <BookLine book={c.lovedLess.book} label={L.everyoneButYou}>{L.youVs(c.lovedLess.book.rating!, c.lovedLess.book.avgRating!)}</BookLine>
    {/if}
    {#if c.gem}
      <BookLine book={c.gem} label={L.gem}>{L.gemNote(c.gem.rating!, c.gem.numRatings!)}</BookLine>
    {/if}
  </div>

  {#if data.all && c.byYear.filter((y) => y.avg != null).length >= 2}
    <Figure title={t().all.ratingByYear}>
      <Bars
        data={c.byYear.map((y) => ({ label: String(y.year), value: y.avg ? Math.round(y.avg * 100) / 100 : 0 }))}
        height={120}
        color="var(--c3)"
        labelEvery={c.byYear.length > 16 ? 2 : 1}
        tipFor={(_, i) => (c.byYear[i].count ? t().all.ratingYearTip(c.byYear[i].year, c.byYear[i].avg!, c.byYear[i].count) : `<b>${c.byYear[i].year}</b>`)}
      />
    </Figure>
  {:else if !data.all && c.moodByMonth.filter((m) => m.avg != null).length >= 3}
    <Figure title={L.byMonth}>
      <Bars
        data={c.moodByMonth.map((m, i) => ({ label: t().monthsShort[i], value: m.avg ? Math.round(m.avg * 100) / 100 : 0 }))}
        height={120}
        color="var(--c3)"
        tipFor={(_, i) => (c.moodByMonth[i].count ? L.monthTip(t().months[i], c.moodByMonth[i].avg!, c.moodByMonth[i].count) : L.monthNone(t().months[i]))}
      />
    </Figure>
  {/if}
  {#if lengthText}<p>{lengthText}</p>{/if}
</Chapter>

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.75rem 2.5rem; }
</style>
