<script lang="ts">
  import type { RecapData } from "../api";
  import { loadShared, LoadError } from "../api";
  import { readGoodreadsExport, CsvError } from "../csv";
  import { compare } from "../stats";
  import type { Book } from "../../shared/types";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Cover from "../components/Cover.svelte";
  import BookLine from "../components/BookLine.svelte";
  import { fmtNum } from "../lib/ui.svelte";

  let { data }: { data: RecapData } = $props();

  let link = $state("");
  let loading = $state(false);
  let error = $state("");
  let friend = $state.raw<{ name: string; named: boolean; books: Book[] } | null>(null);
  const result = $derived(friend ? compare(data.readAll, friend.books) : null);
  const me = $derived(data.user.name?.trim().split(" ")[0] || "You");
  const them = $derived(friend?.named ? friend.name.trim().split(" ")[0] : "Your friend");

  async function fromLink(e: SubmitEvent) {
    e.preventDefault();
    const id = link.trim().match(/\/r\/([a-z0-9]{6,20})/)?.[1] ?? (link.trim().match(/^[a-z0-9]{6,20}$/)?.[0] ?? null);
    if (!id) {
      error = "Paste the link to your friend's recap, like …/r/abc123xyz9";
      return;
    }
    loading = true;
    error = "";
    try {
      const d = await loadShared(id);
      friend = { name: d.user.name ?? "Your friend", named: !!d.user.name?.trim(), books: d.readAll };
    } catch (err) {
      error = err instanceof LoadError ? err.message : "Couldn't open that recap.";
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
      friend = { name: "Your friend", named: false, books: lib.books.filter((b) => b.shelf === "read") };
    } catch (err) {
      error = err instanceof CsvError ? err.message : "Couldn't read that file.";
    }
  }

  const verdict = (s: number) => (s >= 80 ? "Reading soulmates" : s >= 60 ? "Very compatible" : s >= 40 ? "Some common ground" : s >= 20 ? "Different shelves" : "Opposite ends of the library");
</script>

<Chapter n={11} id="friends" title="You and a friend">
  {#snippet lead()}
    {#if result}
      {me} and {them}: <strong>{result.score}% compatible</strong>. {verdict(result.score)}.
    {:else}
      Compare your shelf with a friend's: books in common, how much you agree, and what to read next.
    {/if}
  {/snippet}

  <div class="inputs no-capture">
    <form onsubmit={fromLink}>
      <label for="friend-link">Their recap link</label>
      <div class="row">
        <input id="friend-link" bind:value={link} placeholder="…/r/abc123xyz9" autocomplete="off" />
        <button class="btn" disabled={loading}>{loading ? "Opening…" : "Compare"}</button>
      </div>
    </form>
    <div>
      <span class="label">Or their Goodreads export</span>
      <label class="btn ghost file">
        <input type="file" accept=".csv,text/csv" class="visually-hidden" onchange={fromFile} />
        Choose their CSV file
      </label>
    </div>
  </div>
  {#if error}<p class="error no-capture">{error}</p>{/if}

  {#if result && friend}
    <div class="score">
      <svg viewBox="0 0 120 120" width="140" height="140" aria-hidden="true">
        <circle cx="60" cy="60" r="50" class="ring" />
        <circle cx="60" cy="60" r="50" class="fill" style:stroke-dasharray="{(result.score / 100) * 314} 314" />
        <text x="60" y="66" text-anchor="middle" class="pct serif">{result.score}%</text>
      </svg>
      <div>
        <p><strong>{result.shared.length}</strong> books in common. {me === "You" ? "You have" : `${me} has`} read {data.readAll.length}, {them === "Your friend" ? "your friend" : them} {friend.books.length}.</p>
        {#if result.agreement != null}
          <p>On the {result.bothRated} you both rated, you're <strong>{fmtNum(result.agreement, 2)} stars</strong> apart on average.</p>
        {/if}
      </div>
    </div>

    {#if result.shared.length}
      <Figure title="Books you've both read">
        <div class="covers">{#each result.shared.slice(0, 24) as s}<Cover book={s.mine} width={50} />{/each}</div>
      </Figure>
    {/if}

    {#if result.biggestFight}
      <Figure title="Your biggest disagreement">
        <BookLine book={result.biggestFight.mine}>{me} {result.biggestFight.mine.rating}★, {them} {result.biggestFight.theirs.rating}★</BookLine>
      </Figure>
    {/if}

    <div class="two">
      {#if result.forMe.length}
        <Figure title="{them} recommends to {me}" note="Their 4★ and 5★ books you haven't read.">
          <div class="list">{#each result.forMe as b}<BookLine book={b}>{them} gave it {b.rating}★</BookLine>{/each}</div>
        </Figure>
      {/if}
      {#if result.forThem.length}
        <Figure title="{me} recommends to {them}" note="Your 4★ and 5★ books they haven't read.">
          <div class="list">{#each result.forThem as b}<BookLine book={b}>{me} gave it {b.rating}★</BookLine>{/each}</div>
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
