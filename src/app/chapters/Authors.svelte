<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Split from "../components/Split.svelte";
  import HBars from "../components/HBars.svelte";
  import Bars from "../components/Bars.svelte";
  import WorldMap from "../components/WorldMap.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Facts from "../components/Facts.svelte";
  import Lead from "./Lead.svelte";
  import { esc } from "../lib/ui.svelte";
  import { t, num, pct, stars, countryName, joinParts } from "../i18n/index.svelte";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const a = $derived(recap.authors);
  const L = $derived(t().authors);
  const g = $derived(a.genderCounts);
  const country = (c: { name: string; alpha2: string | null }) => countryName(c.name, c.alpha2);
  const mapValues = $derived(new Map(a.countries.filter((c) => c.iso).map((c) => [c.iso!, c.authors.length])));
  const byIso = $derived(new Map(a.countries.filter((c) => c.iso).map((c) => [c.iso!, c])));
  const unmapped = $derived(a.countries.filter((c) => !c.iso));
  const ageText = $derived(a.ageCorr == null ? null : a.ageCorr > 0.2 ? L.ageUp : a.ageCorr < -0.2 ? L.ageDown : L.ageNone);
  const wikiFailed = $derived(data.enrichment.authors === "failed");
  const ratedGenders = $derived(a.genderRating.filter((x) => x.avg != null));
</script>

<Chapter {n} id="authors" title={t().titles.authors}>
  {#snippet lead()}<Lead parts={L.lead(a.count, a.newAuthors, a.hasHistory)} />{/snippet}

  {#if wikiFailed}<p class="muted">{L.wikiFailed}</p>{/if}

  <Facts items={[
    ...(a.mostRead ? [{ value: num(a.mostRead.books.length), label: L.mostRead(a.mostRead.name) }] : []),
    { value: pct(a.loyalShare), label: L.loyal },
    ...(a.alive + a.dead > 0 ? [{ value: `${num(a.alive)} / ${num(a.dead)}`, label: L.aliveDead }] : []),
  ]} />

  {#if !wikiFailed}
    <Figure title={L.gender} note={L.genderNote}>
      <Split parts={[
        { label: L.genders.female, value: g.female, color: "var(--c2)" },
        { label: L.genders.male, value: g.male, color: "var(--c1)" },
        { label: L.genders["non-binary"], value: g["non-binary"], color: "var(--c3)" },
        { label: L.genders.other, value: g.other, color: "var(--c4)" },
        { label: L.genders.unknown, value: g.unknown, color: "var(--c-none)", pattern: true },
      ]} />
      {#if ratedGenders.length >= 2}
        <p class="small muted after">{L.genderRating(ratedGenders.map((x) => L.genderRatingPart(x.gender, x.avg!)).join("; "))}</p>
      {/if}
    </Figure>

    {#if a.countries.length}
      <Figure title={L.countries} note={L.countriesNote}>
        <WorldMap values={mapValues} describe={(iso, _name, v) => { const c = byIso.get(iso); return c ? `<b>${esc(country(c))}</b><br>${c.authors.map(esc).join("<br>")}` : String(v); }} />
      </Figure>
      <div class="two">
        <HBars data={a.countries.slice(0, 8).map((c) => ({ label: country(c), value: c.authors.length, tip: c.authors.map(esc).join("<br>") }))} />
        {#if unmapped.length}<p class="small muted">{L.notOnMap(unmapped.map((c) => `${country(c)} (${c.authors.join(", ")})`).join("; "))}</p>{/if}
      </div>
    {/if}

    {#if a.ages.length >= 3}
      <Figure title={L.age} note={L.ageNote}>
        <Bars data={a.ageBuckets.map((b) => ({ label: L.ageShort(b.lo), value: b.count }))} height={130} color="var(--c3)"
          tipFor={(d, i) => L.ageTip(a.ageBuckets[i].lo, d.value, a.ageBuckets[i].avgRating)} />
      </Figure>
      <div class="two">
        <div>
          <p class="k">{L.ageRating}</p>
          <HBars
            data={a.ageBuckets.filter((b) => b.avgRating != null).map((b) => ({ label: L.ageLong(b.lo), value: b.avgRating!, sub: L.rated(b.rated), color: b.lo === a.favouriteAge?.lo ? "var(--c2)" : "var(--c-none)" }))}
            max={5}
            format={(v) => stars(v, 2)}
          />
          <p class="small">
            {#if a.favouriteAge}<Lead parts={joinParts(L.favouriteAge(L.ageInline(a.favouriteAge.lo)), [" "])} />{/if}{ageText ?? ""}
          </p>
        </div>
        <div class="stack">
          {#if a.avgAge}<p class="small muted"><Lead parts={L.avgAge(a.avgAge)} /></p>{/if}
          {#if a.youngest}<BookLine book={a.youngest.book} label={L.youngest}>{L.wasAge(a.youngest.book.author, a.youngest.age)}</BookLine>{/if}
          {#if a.oldest}<BookLine book={a.oldest.book} label={L.oldest}>{L.wasAge(a.oldest.book.author, a.oldest.age)}</BookLine>{/if}
        </div>
      </div>
    {/if}
  {/if}

  {#if a.top.filter((x) => x.books.length > 1).length}
    <Figure title={L.topAuthors}>
      <HBars data={a.top.filter((x) => x.books.length > 1).slice(0, 6).map((x) => ({ label: x.name, value: x.books.length, tip: x.books.map((b) => esc(b.title)).join("<br>") }))} color="var(--c4)" />
    </Figure>
  {/if}

  <p class="small muted">{L.found(a.known, a.count)}</p>
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .stack { display: grid; gap: 1.25rem; }
  .k { font-size: 0.85rem; color: var(--ink-2); margin: 0 0 0.75rem; }
  .after { margin: 0.75rem 0 0; }
</style>
