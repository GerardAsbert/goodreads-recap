<script lang="ts">
  import type { RecapData } from "../api";
  import { loadWholeShelf, LoadError } from "../api";
  import { compare } from "../stats";
  import { parseUserInput } from "../../shared/user";
  import type { Book } from "../../shared/types";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Cover from "../components/Cover.svelte";
  import BookLine from "../components/BookLine.svelte";
  import { fmtNum } from "../lib/ui.svelte";

  let { data, friendId = null }: { data: RecapData; friendId?: string | null } = $props();

  let input = $state("");
  let loading = $state(false);
  let progress = $state("");
  let error = $state("");
  let friend = $state<{ id: string; name: string; books: Book[] } | null>(null);
  const result = $derived(friend ? compare(data.readAll, friend.books) : null);
  const me = $derived(data.user.name?.split(" ")[0] ?? "You");
  const them = $derived(friend?.name.split(" ")[0] ?? "Them");

  async function run(id: string) {
    loading = true;
    error = "";
    try {
      const { first, books } = await loadWholeShelf(id, "read", (n, total) => (progress = `Reading their shelf (page ${n} of ${total})`));
      friend = { id, name: first.user.name ?? "Your friend", books };
      history.replaceState(null, "", `/u/${data.user.id}/${data.year}/vs/${id}`);
    } catch (e) {
      error = e instanceof LoadError ? e.message : "Couldn't load that profile.";
    } finally {
      loading = false;
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const id = parseUserInput(input);
    if (!id) {
      error = "Paste your friend's Goodreads profile link, like goodreads.com/user/show/12345678-name";
      return;
    }
    if (id === data.user.id) {
      error = "That's this profile. Paste a friend's link instead.";
      return;
    }
    run(id);
  }

  let started = false;
  $effect(() => {
    if (friendId && !started) {
      started = true;
      input = friendId;
      run(friendId);
    }
  });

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

  <form class="no-capture" onsubmit={submit}>
    <label for="friend" class="visually-hidden">Friend's Goodreads profile link</label>
    <input id="friend" bind:value={input} placeholder="Friend's profile link, e.g. goodreads.com/user/show/12345678" autocomplete="off" />
    <button class="btn" disabled={loading}>{loading ? "Comparing…" : "Compare shelves"}</button>
  </form>
  {#if loading}<p class="muted small no-capture">{progress}</p>{/if}
  {#if error}<p class="error no-capture">{error}</p>{/if}

  {#if result && friend}
    <div class="score">
      <svg viewBox="0 0 120 120" width="140" height="140" aria-hidden="true">
        <circle cx="60" cy="60" r="50" class="ring" />
        <circle cx="60" cy="60" r="50" class="fill" style:stroke-dasharray="{(result.score / 100) * 314} 314" />
        <text x="60" y="66" text-anchor="middle" class="pct serif">{result.score}%</text>
      </svg>
      <div>
        <p><strong>{result.shared.length}</strong> books in common out of {data.readAll.length} ({me}) and {friend.books.length} ({them}).</p>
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
  form { display: flex; flex-wrap: wrap; gap: 0.6rem; max-width: 46rem; }
  input { flex: 1 1 300px; padding: 0.7rem 1rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  input:focus { border-color: var(--ink); outline: none; }
  .error { color: #a1283a; }
  .score { display: flex; gap: 1.75rem; align-items: center; flex-wrap: wrap; }
  .score p { margin: 0 0 0.4rem; max-width: 40ch; }
  .ring { fill: none; stroke: var(--stock); stroke-width: 12; }
  .fill { fill: none; stroke: var(--c3); stroke-width: 12; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 60px 60px; }
  .pct { font-size: 26px; font-weight: 750; fill: var(--ink); }
  .covers { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .list { display: grid; gap: 1rem; }
</style>
