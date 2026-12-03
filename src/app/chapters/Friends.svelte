<script lang="ts" module>
  import type { Book as SharedBook } from "../../shared/types";
  /** What the story's friend card needs from a comparison. */
  export interface FriendMatch {
    me: string | null;
    them: string | null;
    score: number;
    verdict: string;
    /** Books you've both read, your favourites first. */
    shared: SharedBook[];
    mine: number;
    theirs: number;
  }
</script>

<script lang="ts">
  import type { RecapData } from "../api";
  import { loadShared } from "../api";
  import { readGoodreadsExport } from "../csv";
  import { compare } from "../stats";
  import { blend } from "../stats/extras";
  import { workKey } from "../stats/util";
  import type { Book } from "../../shared/types";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Cover from "../components/Cover.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Lead from "./Lead.svelte";
  import { t, num, stars } from "../i18n/index.svelte";

  let { data, n, onmatch }: { data: RecapData; n: number; onmatch?: (m: FriendMatch | null) => void } = $props();

  let link = $state("");
  let loading = $state(false);
  let error = $state<"badLink" | "openFailed" | "fileFailed" | "">("");
  let friend = $state.raw<{ name: string | null; books: Book[]; toRead: Book[] | null } | null>(null);
  const result = $derived(friend ? compare(data.readAll, friend.books) : null);
  const mix = $derived(friend ? blend({ read: data.readAll, toRead: data.toRead ?? null }, { read: friend.books, toRead: friend.toRead }) : null);
  const B = $derived(t().blend);
  // Their recommendations, minus the ones already shown as "on your list".
  const forMe = $derived(result && mix ? result.forMe.filter((b) => !mix.theirFavesOnMyList?.some((x) => workKey(x) === workKey(b))) : []);
  const forThem = $derived(result && mix ? result.forThem.filter((b) => !mix.myFavesOnTheirList?.some((x) => workKey(x) === workKey(b))) : []);
  const tapeRows = $derived(
    mix
      ? ([
          ["books", mix.me.books, mix.them.books, (v: number) => num(v), true],
          ["pages", mix.me.pages, mix.them.pages, (v: number) => num(v), true],
          ["avgPages", mix.me.avgPages, mix.them.avgPages, (v: number) => num(Math.round(v)), false],
          ["avgRating", mix.me.avgRating, mix.them.avgRating, (v: number) => stars(v, 2), false],
          ["fiveStars", mix.me.fiveStars, mix.them.fiveStars, (v: number) => num(v), true],
          ["medianYear", mix.me.medianYear, mix.them.medianYear, (v: number) => String(Math.round(v)), false],
        ] as const).filter((r) => r[1] != null && r[2] != null)
      : []
  );
  const L = $derived(t().friends);
  const first = (n: string | null | undefined) => n?.trim().split(" ")[0] || null;
  const me = $derived(first(data.user.name));
  const them = $derived(first(friend?.name));

  async function fromLink(e: SubmitEvent) {
    e.preventDefault();
    const id = link.trim().match(/\/r\/([a-z0-9]{6,20})/)?.[1] ?? (link.trim().match(/^[a-z0-9]{6,20}$/)?.[0] ?? null);
    if (!id) {
      error = "badLink";
      return;
    }
    loading = true;
    error = "";
    try {
      const d = await loadShared(id);
      friend = { name: d.user.name, books: d.readAll, toRead: d.toRead ?? null };
    } catch {
      error = "openFailed";
    } finally {
      loading = false;
    }
  }

  async function fromFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    error = "";
    try {
      const lib = readGoodreadsExport(await file.text());
      friend = { name: null, books: lib.books.filter((b) => b.shelf === "read"), toRead: lib.books.filter((b) => b.shelves.includes("to-read") && b.shelf !== "read") };
    } catch {
      error = "fileFailed";
    }
  }

  const verdict = (s: number) => L.verdicts[s >= 80 ? 4 : s >= 60 ? 3 : s >= 40 ? 2 : s >= 20 ? 1 : 0];

  // Hand the comparison to the story, which adds a card for it.
  $effect(() => {
    if (!result || !friend) return onmatch?.(null);
    const shared = result.shared
      .map((x) => x.mine)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.numRatings ?? 0) - (a.numRatings ?? 0));
    onmatch?.({ me, them, score: result.score, verdict: verdict(result.score), shared, mine: data.readAll.length, theirs: friend.books.length });
  });
</script>

<Chapter {n} id="friends" title={t().titles.friends}>
  {#snippet lead()}
    {#if result}<Lead parts={L.lead(me, them, result.score, verdict(result.score))} />{:else}{L.intro}{/if}
  {/snippet}

  <div class="inputs no-capture">
    <form onsubmit={fromLink}>
      <label for="friend-link">{L.linkLabel}</label>
      <div class="row">
        <input id="friend-link" bind:value={link} placeholder="…/r/abc123xyz9" autocomplete="off" />
        <button class="btn" disabled={loading}>{loading ? L.opening : L.compare}</button>
      </div>
    </form>
    <div>
      <span class="label">{L.fileLabel}</span>
      <label class="btn ghost file">
        <input type="file" accept=".csv,text/csv" class="visually-hidden" onchange={fromFile} />
        {L.fileButton}
      </label>
    </div>
  </div>
  {#if error}<p class="error no-capture">{L[error]}</p>{/if}

  {#if result && friend}
    <div class="score">
      <svg viewBox="0 0 120 120" width="140" height="140" aria-hidden="true">
        <circle cx="60" cy="60" r="50" class="ring" />
        <circle cx="60" cy="60" r="50" class="fill" style:stroke-dasharray="{(result.score / 100) * 314} 314" />
        <text x="60" y="66" text-anchor="middle" class="pct serif">{L.ringLabel(result.score)}</text>
      </svg>
      <div>
        <p><Lead parts={L.common(result.shared.length, me, data.readAll.length, them, friend.books.length)} /></p>
        {#if result.agreement != null}
          <p><Lead parts={L.agreement(result.bothRated, result.agreement)} /></p>
        {/if}
      </div>
    </div>

    {#if mix && tapeRows.length}
      <Figure title={B.headToHead}>
        <table class="tape">
          <thead><tr><th></th><th scope="col">{me ?? L.you}</th><th scope="col">{them ?? L.yourFriend}</th></tr></thead>
          <tbody>
            {#each tapeRows as [key, a, b, f, more]}
              <tr>
                <th scope="row">{B.rows[key]}</th>
                <td class="num" class:lead-val={more && a! > b!}>{f(a!)}</td>
                <td class="num" class:lead-val={more && b! > a!}>{f(b!)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </Figure>
    {/if}

    {#if result.shared.length}
      <Figure title={L.both}>
        <div class="covers">{#each result.shared.slice(0, 24) as s}<Cover book={s.mine} width={50} />{/each}</div>
      </Figure>
    {/if}

    {#if result.biggestFight}
      <Figure title={L.fight}>
        <BookLine book={result.biggestFight.mine}>{L.fightLine(me, result.biggestFight.mine.rating!, them, result.biggestFight.theirs.rating!)}</BookLine>
      </Figure>
    {/if}

    {#if mix?.buddy?.length}
      <Figure title={B.buddy} note={B.buddyNote}>
        <div class="buddy">{#each mix.buddy as b}<BookLine book={b} />{/each}</div>
      </Figure>
    {/if}

    {#if mix?.theirFavesOnMyList?.length || mix?.myFavesOnTheirList?.length}
      <div class="two">
        {#if mix.theirFavesOnMyList?.length}
          <Figure title={B.theirFaves(them)}>
            <div class="list">{#each mix.theirFavesOnMyList as b}<BookLine book={b}>{L.gaveTheirs(them, b.rating!)}</BookLine>{/each}</div>
          </Figure>
        {/if}
        {#if mix.myFavesOnTheirList?.length}
          <Figure title={B.myFaves(them)}>
            <div class="list">{#each mix.myFavesOnTheirList as b}<BookLine book={b}>{L.gaveMine(me, b.rating!)}</BookLine>{/each}</div>
          </Figure>
        {/if}
      </div>
    {/if}

    <div class="two">
      {#if forMe.length}
        <Figure title={L.forMe(them)} note={L.theirPicks}>
          <div class="list">{#each forMe as b}<BookLine book={b}>{L.gaveTheirs(them, b.rating!)}</BookLine>{/each}</div>
        </Figure>
      {/if}
      {#if forThem.length}
        <Figure title={L.forThem(them)} note={L.yourPicks}>
          <div class="list">{#each forThem as b}<BookLine book={b}>{L.gaveMine(me, b.rating!)}</BookLine>{/each}</div>
        </Figure>
      {/if}
    </div>

    {#if mix?.sharedAuthors.length}
      <Figure title={B.sharedAuthors}>
        <ul class="authors">
          {#each mix.sharedAuthors as a}<li><span class="aname">{a.name}</span><span class="small muted">{B.authorLine(me, a.mine, them, a.theirs)}</span></li>{/each}
        </ul>
      </Figure>
    {/if}
  {/if}
</Chapter>

<style>
  .inputs { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 1.5rem 2.5rem; max-width: 56rem; align-items: end; }
  label[for], .label { display: block; font-size: 0.88rem; color: var(--ink-2); margin-bottom: 0.4rem; }
  .file { cursor: pointer; }
  .file:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .row { display: flex; gap: 0.5rem; }
  #friend-link { flex: 1; min-width: 0; width: 100%; padding: 0.7rem 1rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  #friend-link:focus { border-color: var(--ink); outline: none; }
  .error { color: var(--error); }
  .score { display: flex; gap: 1.75rem; align-items: center; flex-wrap: wrap; }
  .score p { margin: 0 0 0.4rem; max-width: 40ch; }
  .ring { fill: none; stroke: var(--stock); stroke-width: 12; }
  .fill { fill: none; stroke: var(--c3); stroke-width: 12; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 60px 60px; }
  .pct { font-size: 26px; font-weight: 750; fill: var(--ink); }
  .covers { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .list { display: grid; gap: 1rem; }
  .buddy { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr)); gap: 1rem 2.5rem; }
  .tape { border-collapse: collapse; width: 100%; max-width: 34rem; font-size: 0.95rem; }
  .tape th, .tape td { padding: 0.5rem 0.6rem; border-bottom: 1px solid var(--rule); text-align: end; }
  .tape th[scope="row"] { text-align: start; font-weight: 500; color: var(--ink-2); }
  .tape thead th { font-family: var(--serif); font-size: 1.05rem; color: var(--ink); border-bottom: 1.5px solid var(--ink); }
  .tape td { font-weight: 550; }
  .tape td.lead-val { font-weight: 800; color: var(--c1); }
  .authors { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .authors li { display: grid; padding: 0.45rem 0.85rem; border-radius: 10px; background: var(--stock); }
  .aname { font-weight: 600; font-size: 0.92rem; }
  @media (max-width: 640px) { .inputs { grid-template-columns: minmax(0, 1fr); } }
</style>
