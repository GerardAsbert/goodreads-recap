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
  import { fmtNum, pct, esc } from "../lib/ui.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const a = $derived(recap.authors);
  const g = $derived(a.genderCounts);
  const mapValues = $derived(new Map(a.countries.filter((c) => c.iso).map((c) => [c.iso!, c.authors.length])));
  const byIso = $derived(new Map(a.countries.filter((c) => c.iso).map((c) => [c.iso!, c])));
  const unmapped = $derived(a.countries.filter((c) => !c.iso));
  const ageText = $derived.by(() => {
    if (a.ageCorr == null) return null;
    if (a.ageCorr > 0.2) return "The older the author was when they wrote it, the more you tended to like it.";
    if (a.ageCorr < -0.2) return "You tended to like books written by younger authors more.";
    return "The author's age didn't really change how much you liked a book.";
  });
  const wikiFailed = $derived(data.enrichment.authors === "failed");
</script>

<Chapter n={5} id="authors" title="The people behind the books">
  {#snippet lead()}
    You read <strong>{a.count} {a.count === 1 ? "author" : "authors"}</strong>{#if a.hasHistory}, and <strong>{a.newAuthors}</strong> of them {a.newAuthors === 1 ? "was" : "were"} new to you{/if}.
  {/snippet}

  {#if wikiFailed}
    <p class="muted">Author details from Wikidata couldn't be loaded right now, so gender, nationality and age are missing. Reload the page to try again.</p>
  {/if}

  <Facts items={[
    ...(a.mostRead ? [{ value: String(a.mostRead.books.length), label: `books by ${a.mostRead.name}, your most read author` }] : []),
    { value: pct(a.loyalShare), label: "of your books came from authors you read more than once this year" },
    ...(a.alive + a.dead > 0 ? [{ value: `${a.alive} / ${a.dead}`, label: "authors alive / no longer alive" }] : []),
  ]} />

  {#if !wikiFailed}
    <Figure title="Authors by gender" note="Counted per author, from Wikidata. Unknown means the author isn't on Wikidata or has no gender listed. Nothing is guessed from names.">
      <Split parts={[
        { label: "Women", value: g.female, color: "var(--c2)" },
        { label: "Men", value: g.male, color: "var(--c1)" },
        { label: "Non-binary", value: g["non-binary"], color: "var(--c3)" },
        { label: "Other", value: g.other, color: "var(--c4)" },
        { label: "Unknown", value: g.unknown, color: "var(--c-none)", pattern: true },
      ]} />
      {#if a.genderRating.filter((x) => x.avg != null).length >= 2}
        <p class="small muted after">
          Your average rating:
          {#each a.genderRating.filter((x) => x.avg != null) as x, i}{i ? "; " : ""}{x.gender === "female" ? "women" : x.gender === "male" ? "men" : "non-binary authors"} {fmtNum(x.avg, 2)}★{/each}.
        </p>
      {/if}
    </Figure>

    {#if a.countries.length}
      <Figure title="Where your authors are from" note="Country of citizenship on Wikidata. Hover a country to see who.">
        <WorldMap values={mapValues} describe={(iso, name, v) => `<b>${esc(name)}</b><br>${byIso.get(iso)?.authors.map(esc).join("<br>") ?? v}`} />
      </Figure>
      <div class="two">
        <HBars data={a.countries.slice(0, 8).map((c) => ({ label: c.name, value: c.authors.length, tip: c.authors.map(esc).join("<br>") }))} />
        {#if unmapped.length}<p class="small muted">Not on the map: {unmapped.map((c) => `${c.name} (${c.authors.join(", ")})`).join("; ")}.</p>{/if}
      </div>
    {/if}

    {#if a.ages.length >= 3}
      <Figure title="How old the author was when they wrote the book" note="Author's age in the year the book was first published. Books published after the author's death are left out.">
        <Bars data={a.ageBuckets.map((b) => ({ label: b.label, value: b.count }))} unit="books" height={130} color="var(--c3)"
          tipFor={(d, i) => `<b>Written in their ${esc(a.ageBuckets[i].label)}</b><br>${d.value} book${d.value === 1 ? "" : "s"}${a.ageBuckets[i].avgRating ? `<br>you rated them ${a.ageBuckets[i].avgRating!.toFixed(2)}★ on average` : ""}`} />
      </Figure>
      <div class="two">
        <div>
          <p class="k">Your average rating by the author's age</p>
          <HBars
            data={a.ageBuckets.filter((b) => b.avgRating != null).map((b) => ({ label: b.label === "under 30" ? "Under 30" : b.label === "70+" ? "70 and over" : `In their ${b.label}`, value: b.avgRating!, sub: `${b.rated} rated`, color: b.label === a.favouriteAge?.label ? "var(--c2)" : "var(--c-none)" }))}
            max={5}
            format={(v) => `${v.toFixed(2)}★`}
          />
          <p class="small">
            {#if a.favouriteAge}You rated books by authors <strong>{a.favouriteAge.label === "under 30" ? "under 30" : a.favouriteAge.label === "70+" ? "aged 70 and over" : `in their ${a.favouriteAge.label}`}</strong> highest.{/if}
            {ageText ?? ""}
          </p>
        </div>
        <div class="stack">
          {#if a.avgAge}<p class="small muted">On average, your authors were <strong class="ink">{fmtNum(a.avgAge)}</strong> when their book came out.</p>{/if}
          {#if a.youngest}<BookLine book={a.youngest.book} label="Youngest author">{a.youngest.book.author} was {a.youngest.age}</BookLine>{/if}
          {#if a.oldest}<BookLine book={a.oldest.book} label="Oldest author">{a.oldest.book.author} was {a.oldest.age}</BookLine>{/if}
        </div>
      </div>
    {/if}
  {/if}

  {#if a.top.length > 1}
    <Figure title="Most read authors">
      <HBars data={a.top.filter((t) => t.books.length > 1).slice(0, 6).map((t) => ({ label: t.name, value: t.books.length, tip: t.books.map((b) => esc(b.title)).join("<br>") }))} color="var(--c4)" />
    </Figure>
  {/if}

  <p class="small muted">Found {a.known} of {a.count} authors on Wikidata.</p>
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .stack { display: grid; gap: 1.25rem; }
  .k { font-size: 0.85rem; color: var(--ink-2); margin: 0 0 0.75rem; }
  .after { margin: 0.75rem 0 0; }
  .ink { color: var(--ink); }
</style>
