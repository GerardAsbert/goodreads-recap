<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import HBars from "../components/HBars.svelte";
  import Heat from "../components/Heat.svelte";
  import WorldMap from "../components/WorldMap.svelte";
  import Cover from "../components/Cover.svelte";
  import { fmtNum, esc } from "../lib/ui.svelte";
  import { countryIso } from "../lib/countries";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const g = $derived(recap.genres);
  const settingMap = $derived.by(() => {
    const m = new Map<string, number>();
    for (const [name, n] of g.settingCountries) {
      const iso = countryIso(name);
      if (iso) m.set(iso, (m.get(iso) ?? 0) + n);
    }
    return m;
  });
  const varietyText = $derived(
    g.variety == null ? "" : g.variety >= 75 ? "very eclectic" : g.variety >= 50 ? "quite varied" : g.variety >= 30 ? "fairly focused" : "very focused"
  );
</script>

<Chapter n={7} id="genres" title="Genres, places and prizes">
  {#snippet lead()}
    {#if g.top.length}
      Your year leaned <strong>{g.top[0][0]}</strong>{#if g.top[1]}, then {g.top[1][0]}{/if}. A {varietyText} reader{#if g.variety != null}, scoring <strong>{g.variety}/100</strong> for variety{/if}.
    {:else}
      Genres couldn't be loaded from Goodreads this time.
    {/if}
  {/snippet}

  {#if g.top.length}
    <div class="two">
      <Figure title="Top genres" note="Each book counts once for each of its top three Goodreads genres.">
        <HBars data={g.top.slice(0, 8).map(([name, n]) => ({ label: name, value: n }))} color="var(--c3)" />
      </Figure>
      {#if g.genreRating.filter((x) => x.avg != null).length >= 2}
        <Figure title="Your average rating by genre">
          <HBars
            data={g.genreRating.filter((x) => x.avg != null).map((x) => ({ label: x.genre, value: x.avg!, color: x.genre === g.favourite?.genre ? "var(--c2)" : "var(--c-none)" }))}
            max={5}
            format={(v) => `${v.toFixed(2)}★`}
          />
        </Figure>
      {/if}
    </div>
    {#if g.byMonth.length}
      <Figure title="Genres through the year">
        <Heat rows={g.byMonth.map((r) => ({ label: r.genre, values: r.months }))} />
      </Figure>
    {/if}
  {/if}

  {#if g.placeNames.length}
    <Figure title="Where the stories took you" note="Settings listed on Goodreads for your books.">
      {#if settingMap.size}<WorldMap values={settingMap} describe={(_, name, v) => `<b>${esc(name)}</b><br>${v} setting${v === 1 ? "" : "s"}`} />{/if}
      <ul class="chips">
        {#each g.placeNames as [name, n]}<li>{name}{#if n > 1}<span class="muted">&nbsp;×{n}</span>{/if}</li>{/each}
        {#each g.fictional.filter((f) => !g.placeNames.some(([p]) => p === f)) as f}<li class="fiction">{f}</li>{/each}
      </ul>
    </Figure>
  {/if}

  {#if g.awarded.length}
    <Figure title="Award-winning reads" note="{g.winners.length} of your books won at least one prize; {g.awarded.length} were winners or nominees.">
      <ul class="awards">
        {#each g.awarded.slice(0, 8) as x}
          {@const top = x.awards.find((a) => a.won) ?? x.awards[0]}
          <li>
            <Cover book={x.book} width={40} />
            <div>
              <p class="serif t">{x.book.title}</p>
              <p class="small">{top.won ? "Won" : "Nominated for"} the {top.name}{top.category ? `, ${top.category}` : ""}{top.year ? ` (${top.year})` : ""}{x.awards.length > 1 ? ` and ${x.awards.length - 1} more` : ""}</p>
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
