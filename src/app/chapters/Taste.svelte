<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import type { TrendKey } from "../stats/extras";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Lead from "./Lead.svelte";
  import { t, pct, stars, genreName } from "../i18n/index.svelte";
  import { tooltip, esc } from "../lib/ui.svelte";

  let { recap, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const tc = $derived(recap.taste!);
  const L = $derived(t().taste);
  const fmt = (key: TrendKey, v: number) =>
    key === "pages" ? L.pages(v) : key === "age" ? L.age(v) : key === "rating" ? stars(v, 1) : pct(v);
  const leadParts = $derived(L.lead(tc.years[0], tc.biggest.map((x) => L.change[x.key][x.now! >= x.then! ? 0 : 1])));
  const range = (ys: number[]) => L.range(ys[0], ys.at(-1)!);

  // Sparkline geometry.
  const W = 220, H = 52, P = 5;
  function spark(points: { year: number; value: number | null }[]) {
    const vals = points.filter((p) => p.value != null).map((p) => p.value!);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const x = (i: number) => P + (i / Math.max(points.length - 1, 1)) * (W - 2 * P);
    const y = (v: number) => (hi === lo ? H / 2 : H - P - ((v - lo) / (hi - lo)) * (H - 2 * P));
    const dots = points.map((p, i) => (p.value == null ? null : { x: x(i), y: y(p.value), year: p.year, value: p.value })).filter((d) => !!d);
    return { dots, path: dots.map((d, i) => `${i ? "L" : "M"}${d.x.toFixed(1)},${d.y.toFixed(1)}`).join("") };
  }
  const maxShare = $derived(Math.max(0.01, ...tc.genreRows.flatMap((r) => r.values)));
  const steps = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];
  const fill = (v: number) => (v === 0 ? "transparent" : steps[Math.min(steps.length - 1, Math.floor((v / maxShare) * steps.length))]);
</script>

<Chapter {n} id="taste" title={t().titles.taste}>
  {#snippet lead()}<Lead parts={leadParts} />{/snippet}

  <Figure title={L.thenNow} note={L.thenNowNote(range(tc.thenYears), range(tc.nowYears))}>
    <div class="trends">
      {#each tc.trends as tr}
        {@const s = spark(tr.perYear)}
        <article class="trend">
          <p class="mlabel">{L.metric[tr.key]}</p>
          <p class="values serif"><span class="then">{fmt(tr.key, tr.then!)}</span><span class="arrow" aria-hidden="true">→</span><strong>{fmt(tr.key, tr.now!)}</strong></p>
          <svg viewBox="0 0 {W} {H}" class="spark" aria-hidden="true">
            <path d={s.path} />
            {#each s.dots as d}
              <circle cx={d.x} cy={d.y} r="3.2" use:tooltip={L.yearTip(d.year, esc(fmt(tr.key, d.value)))} />
            {/each}
          </svg>
        </article>
      {/each}
    </div>
  </Figure>

  {#if tc.genreRows.length}
    <Figure title={L.genres} note={L.genresNote}>
      <div class="heat" style:--cols={tc.years.length} role="table" aria-label={L.genres}>
        <div class="row head" role="row">
          <span role="columnheader"></span>
          {#each tc.years as y, i}<span class="yr num" role="columnheader">{tc.years.length > 10 && i % 2 ? "" : `’${String(y).slice(2)}`}</span>{/each}
        </div>
        {#each tc.genreRows as r}
          <div class="row" role="row">
            <span class="lab" role="rowheader">{genreName(r.genre)}</span>
            {#each r.values as v, i}
              <span class="cell" class:zero={v === 0} role="cell" style:background={fill(v)}
                use:tooltip={L.genreTip(esc(genreName(r.genre)), tc.years[i], r.counts[i], pct(v))}><span class="visually-hidden">{pct(v)}</span></span>
            {/each}
          </div>
        {/each}
      </div>
    </Figure>
  {/if}

  {#if tc.rising.length || tc.fading.length}
    <div class="two">
      {#if tc.rising.length}
        <Figure title={L.rising} note={L.shiftNote}>
          <ul class="shifts">{#each tc.rising as s}<li><span>{genreName(s.genre)}</span><span class="up num">{L.shift(s.delta)}</span></li>{/each}</ul>
        </Figure>
      {/if}
      {#if tc.fading.length}
        <Figure title={L.fading} note={tc.rising.length ? undefined : L.shiftNote}>
          <ul class="shifts">{#each tc.fading as s}<li><span>{genreName(s.genre)}</span><span class="down num">{L.shift(s.delta)}</span></li>{/each}</ul>
        </Figure>
      {/if}
    </div>
  {/if}
</Chapter>

<style>
  .trends { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 11.5rem), 1fr)); gap: 1rem; }
  .trend { background: var(--white); border-radius: var(--radius-m); padding: 1rem 1.1rem 0.8rem; box-shadow: inset 0 0 0 1px var(--rule); }
  .trend p { margin: 0; }
  .mlabel { font-size: 0.82rem; color: var(--ink-2); min-height: 2.3em; }
  .values { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 0.4rem; font-size: 1.15rem; margin: 0.3rem 0 0.5rem !important; }
  .then { color: var(--ink-2); }
  .arrow { color: var(--ink-3); }
  .values strong { font-size: 1.45rem; font-weight: 720; }
  .spark { width: 100%; height: auto; display: block; overflow: visible; }
  .spark path { fill: none; stroke: var(--c1); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .spark circle { fill: var(--white); stroke: var(--c1); stroke-width: 2; }
  .spark circle:hover { fill: var(--c1); }
  .heat { display: grid; gap: 3px; overflow-x: auto; }
  .row { display: grid; grid-template-columns: minmax(6rem, 11rem) repeat(var(--cols), minmax(18px, 52px)); gap: 3px; align-items: center; }
  .lab { font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-inline-end: 0.5rem; }
  .yr { font-size: 0.72rem; color: var(--ink-2); text-align: center; }
  .cell { aspect-ratio: 1.6; border-radius: 3px; }
  .cell.zero { box-shadow: inset 0 0 0 1px var(--rule); }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .shifts { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; max-width: 22rem; }
  .shifts li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px dotted var(--rule); }
  .up { color: var(--c3); font-weight: 700; }
  .down { color: var(--neg); font-weight: 700; }
</style>
