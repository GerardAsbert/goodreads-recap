<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import HBars from "../components/HBars.svelte";
  import Heat from "../components/Heat.svelte";
  import WorldMap from "../components/WorldMap.svelte";
  import Cover from "../components/Cover.svelte";
  import Lead from "./Lead.svelte";
  import { esc } from "../lib/ui.svelte";
  import { booksTip } from "../lib/tips";
  import { t, num, stars, genreName, countryName } from "../i18n/index.svelte";

  let { recap, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const g = $derived(recap.genres);
  const L = $derived(t().genres);
  const settings = $derived(new Map(g.settingCountries.map((c) => [c.iso, c])));
  const settingValues = $derived(new Map(g.settingCountries.map((c) => [c.iso, c.books.length])));
  const MAX_TIP = 8;
  const settingTip = (iso: string) => {
    const c = settings.get(iso)!;
    const lines = c.books.slice(0, MAX_TIP).map((b) => `${esc(b.title)}${b.places.length ? ` · ${esc(b.places.join(", "))}` : ""}`);
    return L.placeTip(esc(countryName(c.name)), c.books.length, lines, Math.max(0, c.books.length - MAX_TIP));
  };
</script>

<Chapter {n} id="genres" title={t().titles.genres}>
  {#snippet lead()}
    {#if g.top.length}
      <Lead parts={L.lead(genreName(g.top[0][0]), g.top[1] ? genreName(g.top[1][0]) : null, L.variety(g.variety ?? 0), g.variety)} />
    {:else}{L.leadNone}{/if}
  {/snippet}

  {#if g.top.length}
    <div class="two">
      <Figure title={L.top} note={L.topNote}>
        <HBars data={g.top.slice(0, 8).map(([name, n]) => ({ label: genreName(name), value: n, tip: booksTip(genreName(name), g.genreBooks[name]) }))} color="var(--c3)" />
      </Figure>
      {#if g.genreRating.filter((x) => x.avg != null).length >= 2}
        <Figure title={L.byRating}>
          <HBars
            data={g.genreRating.filter((x) => x.avg != null).map((x) => ({ label: genreName(x.genre), value: x.avg!, color: x.genre === g.favourite?.genre ? "var(--c2)" : "var(--c-none)" }))}
            max={5}
            format={(v) => stars(v, 2)}
          />
        </Figure>
      {/if}
    </div>
    {#if g.byMonth.length}
      <Figure title={L.byMonth}>
        <Heat rows={g.byMonth.map((r) => ({ label: genreName(r.genre), values: r.months }))} />
      </Figure>
    {/if}
  {/if}

  {#if g.placeNames.length}
    <Figure title={L.places} note={L.placesNote}>
      {#if settings.size}<WorldMap values={settingValues} describe={(iso) => settingTip(iso)} />{/if}
      <ul class="chips">
        {#each g.placeNames as p}<li class:fiction={!p.real}>{p.name}{#if p.n > 1}<span class="muted">&nbsp;×{num(p.n)}</span>{/if}</li>{/each}
      </ul>
    </Figure>
  {/if}

  {#if g.awarded.length}
    <Figure title={L.awards} note={L.awardsNote(g.winners.length, g.awarded.length)}>
      <ul class="awards">
        {#each g.awarded.slice(0, 8) as x}
          {@const top = x.awards.find((a) => a.won) ?? x.awards[0]}
          <li>
            <Cover book={x.book} width={40} />
            <div>
              <p class="serif t">{x.book.title}</p>
              <p class="small">{L.award(top.won, top.name, top.category, top.year, x.awards.length - 1)}</p>
            </div>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .chips { list-style: none; padding: 0; margin: 1rem 0 0; display: flex; flex-wrap: wrap; gap: 0.45rem; }
  .chips li { padding: 0.3rem 0.7rem; border-radius: 999px; background: var(--stock); font-size: 0.88rem; }
  .chips li.fiction { background: transparent; box-shadow: inset 0 0 0 1.5px var(--c4); color: var(--c4); font-style: italic; }
  .awards { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem 2.5rem; }
  .awards li { display: flex; gap: 0.8rem; align-items: center; }
  .awards p { margin: 0; }
  .t { font-weight: 650; }
</style>
