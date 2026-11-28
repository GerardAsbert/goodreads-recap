<script lang="ts">
  import type { RecapData } from "../api";
  import { loadShared } from "../api";
  import { readGoodreadsExport } from "../csv";
  import { compare } from "../stats";
  import type { Book } from "../../shared/types";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Cover from "../components/Cover.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Lead from "./Lead.svelte";
  import { t } from "../i18n/index.svelte";

  let { data }: { data: RecapData } = $props();

  let link = $state("");
  let loading = $state(false);
  let error = $state<"badLink" | "openFailed" | "fileFailed" | "">("");
  let friend = $state.raw<{ name: string | null; books: Book[] } | null>(null);
  const result = $derived(friend ? compare(data.readAll, friend.books) : null);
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
      friend = { name: d.user.name, books: d.readAll };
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
      friend = { name: null, books: lib.books.filter((b) => b.shelf === "read") };
    } catch {
      error = "fileFailed";
    }
  }

  const verdict = (s: number) => L.verdicts[s >= 80 ? 4 : s >= 60 ? 3 : s >= 40 ? 2 : s >= 20 ? 1 : 0];
</script>

<Chapter n={11} id="friends" title={t().titles.friends}>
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

    <div class="two">
      {#if result.forMe.length}
        <Figure title={L.forMe(them)} note={L.theirPicks}>
          <div class="list">{#each result.forMe as b}<BookLine book={b}>{L.gaveTheirs(them, b.rating!)}</BookLine>{/each}</div>
        </Figure>
      {/if}
      {#if result.forThem.length}
        <Figure title={L.forThem(them)} note={L.yourPicks}>
          <div class="list">{#each result.forThem as b}<BookLine book={b}>{L.gaveMine(me, b.rating!)}</BookLine>{/each}</div>
        </Figure>
      {/if}
    </div>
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
  .error { color: #a1283a; }
  .score { display: flex; gap: 1.75rem; align-items: center; flex-wrap: wrap; }
  .score p { margin: 0 0 0.4rem; max-width: 40ch; }
  .ring { fill: none; stroke: var(--stock); stroke-width: 12; }
  .fill { fill: none; stroke: var(--c3); stroke-width: 12; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 60px 60px; }
  .pct { font-size: 26px; font-weight: 750; fill: var(--ink); }
  .covers { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .list { display: grid; gap: 1rem; }
  @media (max-width: 640px) { .inputs { grid-template-columns: minmax(0, 1fr); } }
</style>
