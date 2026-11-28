<script lang="ts">
  import { onMount } from "svelte";
  import { loadRecap, LoadError, type RecapData } from "./api";
  import { computeRecap, type Recap } from "./stats";
  import { parseUserInput } from "../shared/user";
  import { CLOTH } from "./lib/ui.svelte";
  import Tooltip from "./components/Tooltip.svelte";
  import Shelf from "./components/Shelf.svelte";
  import Glance from "./chapters/Glance.svelte";
  import Rhythm from "./chapters/Rhythm.svelte";
  import Critic from "./chapters/Critic.svelte";
  import Books from "./chapters/Books.svelte";
  import Authors from "./chapters/Authors.svelte";
  import Languages from "./chapters/Languages.svelte";
  import Genres from "./chapters/Genres.svelte";
  import Reviews from "./chapters/Reviews.svelte";
  import ToRead from "./chapters/ToRead.svelte";
  import Awards from "./chapters/Awards.svelte";
  import Friends from "./chapters/Friends.svelte";

  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 2006 }, (_, i) => thisYear - i);

  let input = $state("");
  let year = $state(thisYear);
  let inputError = $state("");

  let loading = $state(false);
  let stage = $state("");
  let fraction = $state(0);
  let error = $state("");
  let data = $state.raw<RecapData | null>(null);
  let recap = $state.raw<Recap | null>(null);
  let friendId = $state<string | null>(null);
  let copied = $state(false);

  const CHAPTERS = [
    ["glance", "The year at a glance"],
    ["rhythm", "Your reading rhythm"],
    ["critic", "You, the critic"],
    ["books", "The books themselves"],
    ["authors", "The people behind the books"],
    ["languages", "Languages and translation"],
    ["genres", "Genres, places and prizes"],
    ["reviews", "In your own words"],
    ["to-read", "The to-read pile"],
    ["awards", "Awards night"],
    ["friends", "You and a friend"],
  ];

  function readRoute() {
    const m = location.pathname.match(/^\/u\/(\d+)(?:\/(\d{4}))?(?:\/vs\/(\d+))?\/?$/);
    return m ? { id: m[1], year: m[2] ? Number(m[2]) : thisYear, friend: m[3] ?? null } : null;
  }

  async function show(id: string, y: number) {
    loading = true;
    error = "";
    data = null;
    recap = null;
    fraction = 0;
    try {
      const d = await loadRecap(id, y, (s, f) => {
        stage = s;
        fraction = f;
      });
      recap = computeRecap(d);
      data = d;
      document.title = `${d.user.name ?? "Your"} · ${y} in books`;
    } catch (e) {
      error = e instanceof LoadError ? e.message : "Something went wrong while reading the shelf. Try again in a minute.";
    } finally {
      loading = false;
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const id = parseUserInput(input);
    if (!id) {
      inputError = "That doesn't look like a profile link. Open your profile on Goodreads and copy the address: it contains a number, like goodreads.com/user/show/12345678-your-name";
      return;
    }
    inputError = "";
    friendId = null;
    history.pushState(null, "", `/u/${id}/${year}`);
    show(id, year);
  }

  function changeYear(y: number) {
    if (!data) return;
    year = y;
    history.pushState(null, "", `/u/${data.user.id}/${y}`);
    show(data.user.id, y);
  }

  function onRoute() {
    const r = readRoute();
    if (r) {
      year = r.year;
      input ||= r.id;
      friendId = r.friend;
      if (data?.user.id !== r.id || data?.year !== r.year) show(r.id, r.year);
    } else {
      data = null;
      recap = null;
      error = "";
      document.title = "Your year in books";
    }
  }

  onMount(() => {
    onRoute();
    window.addEventListener("popstate", onRoute);
    return () => window.removeEventListener("popstate", onRoute);
  });

  async function copyLink() {
    await navigator.clipboard.writeText(location.href);
    copied = true;
    setTimeout(() => (copied = false), 1600);
  }

  const firstName = $derived(data?.user.name?.split(" ")[0] ?? null);
</script>

<Tooltip />

{#if !data && !loading}
  <main class="home">
    <div class="home-shelf" aria-hidden="true">
      {#each Array.from({ length: 22 }) as _, i}
        <span style:background={CLOTH[(i * 7) % CLOTH.length]} style:height="{90 + ((i * 37) % 70)}px" style:width="{16 + ((i * 13) % 18)}px"></span>
      {/each}
    </div>
    <h1 class="serif">Your reading year, chapter by chapter.</h1>
    <p class="intro">Paste your Goodreads profile link. You'll get eleven chapters on what you read: your pace, your ratings against everyone else's, where your authors come from, how old they were when they wrote, which languages you read in, and more.</p>
    <form onsubmit={submit}>
      <label class="visually-hidden" for="profile">Goodreads profile link</label>
      <input id="profile" bind:value={input} placeholder="goodreads.com/user/show/12345678-your-name" autocomplete="off" />
      <label class="visually-hidden" for="year">Year</label>
      <select id="year" bind:value={year}>
        {#each years as y}<option value={y}>{y}</option>{/each}
      </select>
      <button class="btn" type="submit">Show my year</button>
    </form>
    {#if inputError}<p class="error">{inputError}</p>{/if}
    {#if error}<p class="error">{error}</p>{/if}
    <p class="small muted fine">Your profile needs to be public. Nothing is stored except a cache of public book and author details. Not affiliated with Goodreads.</p>
  </main>
{/if}

{#if loading}
  <main class="loading" aria-live="polite">
    <div class="fill-shelf" aria-hidden="true">
      {#each Array.from({ length: 24 }) as _, i}
        <span class:on={i < Math.round(fraction * 24)} style:--c={CLOTH[(i * 7) % CLOTH.length]} style:height="{70 + ((i * 37) % 55)}px"></span>
      {/each}
    </div>
    <p class="serif stage">{stage}…</p>
    <p class="small muted">Big shelves take a little while the first time.</p>
  </main>
{/if}

{#if data && recap}
  <header class="bar">
    <a href="/" class="brand serif" onclick={(e) => { e.preventDefault(); history.pushState(null, "", "/"); onRoute(); }}>Your year in books</a>
    <div class="bar-actions">
      <label class="visually-hidden" for="year-switch">Year</label>
      <select id="year-switch" value={data.year} onchange={(e) => changeYear(Number((e.currentTarget as HTMLSelectElement).value))}>
        {#each years as y}<option value={y}>{y}</option>{/each}
      </select>
      <button class="btn ghost" onclick={copyLink}>{copied ? "Link copied" : "Copy link"}</button>
    </div>
  </header>

  <main class="recap">
    <section class="hero">
      <h1 class="serif">
        <span class="who">{data.user.name ?? "Your"}{data.user.name ? "’s" : ""}</span>
        <span class="year num">{data.year}</span>
      </h1>
      <p class="hero-sub">{data.books.length} {data.books.length === 1 ? "book" : "books"}, shelved in the order {firstName ? `${firstName} finished` : "you finished"} them. Taller and thicker spines are longer books.</p>
      {#if data.books.length}
        <Shelf books={data.books} year={data.year} />
      {:else}
        <p class="error">No books on the read shelf have a finish date in {data.year}. Try another year with the menu at the top.</p>
      {/if}
    </section>

    {#if data.enrichment.books !== "ok"}
      <p class="notice">
        {data.enrichment.books === "failed" ? "Book details (genres, languages, settings, awards) couldn't be loaded from Goodreads" : "Some book details couldn't be loaded"}, so a few chapters are thinner than usual. Reloading usually fixes it.
      </p>
    {/if}

    <nav class="contents" aria-label="Contents">
      <p class="serif ctitle">Contents</p>
      <ol>
        {#each CHAPTERS as [id, title], i}
          <li><a href="#{id}"><span class="cn num">{i + 1}</span><span class="ct">{title}</span></a></li>
        {/each}
      </ol>
    </nav>

    {#if data.books.length}
      <Glance {recap} {data} />
      <Rhythm {recap} {data} />
      <Critic {recap} {data} />
      <Books {recap} {data} />
      <Authors {recap} {data} />
      <Languages {recap} {data} />
      <Genres {recap} {data} />
      <Reviews {recap} {data} />
      <ToRead {recap} {data} />
      <Awards {recap} {data} />
    {/if}
    <Friends {data} {friendId} />

    <footer>
      <p>Built from the public Goodreads shelf of <a href={data.user.profileUrl} target="_blank" rel="noopener">{data.user.name ?? "this reader"}</a>, book pages on Goodreads, and author facts from <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a>. Word and hour counts are estimates. Not affiliated with Goodreads.</p>
    </footer>
  </main>
{/if}

<style>
  /* Home */
  .home { width: var(--page); margin: 0 auto; padding: clamp(3rem, 10vh, 7rem) 0 4rem; max-width: 900px; }
  .home-shelf { display: flex; align-items: flex-end; gap: 2px; border-bottom: 10px solid var(--ink); padding: 0 4px; margin-bottom: 2.5rem; max-width: 520px; overflow: hidden; }
  .home-shelf span { flex: none; border-radius: 3px 3px 1px 1px; box-shadow: inset 2px 0 0 rgb(255 255 255 / 0.18), inset -3px 0 0 rgb(0 0 0 / 0.18); }
  h1 { margin: 0; }
  .home h1 { font-size: clamp(2.6rem, 7.5vw, 5.4rem); line-height: 0.98; font-weight: 760; letter-spacing: -0.025em; font-variation-settings: "opsz" 72; max-width: 13ch; }
  .intro { font-size: 1.15rem; max-width: 48ch; margin: 1.5rem 0 2rem; color: var(--ink-2); }
  form { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  input, select { padding: 0.75rem 1rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  input { flex: 1 1 320px; }
  input:focus, select:focus { border-color: var(--ink); outline: none; }
  .error { color: #a1283a; max-width: 60ch; }
  .fine { margin-top: 2rem; max-width: 60ch; }

  /* Loading */
  .loading { width: var(--page); margin: 0 auto; padding: 22vh 0 4rem; max-width: 640px; }
  .fill-shelf { display: flex; align-items: flex-end; gap: 3px; border-bottom: 10px solid var(--ink); padding: 0 4px; height: 140px; }
  .fill-shelf span { flex: 1; border-radius: 3px 3px 1px 1px; background: var(--stock); transition: background 0.3s, transform 0.3s; transform: scaleY(0.92); transform-origin: bottom; }
  .fill-shelf span.on { background: var(--c); transform: none; }
  .stage { font-size: 1.4rem; margin: 1.5rem 0 0.3rem; }

  /* Recap */
  .bar { position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.7rem max(1.25rem, (100vw - 1080px) / 2); background: rgb(244 246 250 / 0.92); backdrop-filter: blur(8px); border-bottom: 1px solid var(--rule); }
  .brand { font-weight: 700; font-style: italic; color: var(--ink); text-decoration: none; font-size: 1.05rem; }
  .bar-actions { display: flex; gap: 0.5rem; align-items: center; }
  .bar select { padding: 0.45rem 0.8rem; }
  .bar .btn { padding: 0.45rem 0.9rem; font-size: 0.9rem; white-space: nowrap; }
  .brand { white-space: nowrap; }
  @media (max-width: 420px) { .brand { font-size: 0.92rem; } .bar { padding-inline: 1rem; } }

  .recap { width: var(--page); margin: 0 auto; }
  .hero { padding: clamp(2.5rem, 7vw, 5rem) 0 3.5rem; }
  .hero h1 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.3em; font-variation-settings: "opsz" 72; letter-spacing: -0.03em; line-height: 0.9; }
  .who { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 760; }
  .year { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 300; font-style: italic; color: var(--c1); }
  .hero-sub { color: var(--ink-2); margin: 1rem 0 2.5rem; max-width: 52ch; }

  .notice { padding: 0.9rem 1.1rem; border-radius: var(--radius-m); background: #fbf1e3; border-left: 4px solid var(--c2); max-width: 62ch; }

  .contents { margin: 0 0 1rem; padding: 2rem 0 3rem; border-top: 1.5px solid var(--ink); }
  .ctitle { font-style: italic; font-size: 1.05rem; color: var(--ink-2); margin: 0 0 1rem; }
  .contents ol { list-style: none; padding: 0; margin: 0; columns: 2 300px; column-gap: 3rem; }
  .contents li { break-inside: avoid; }
  .contents a { display: flex; gap: 0.9rem; align-items: baseline; padding: 0.45rem 0; border-bottom: 1px dotted var(--rule); color: var(--ink); text-decoration: none; }
  .contents a:hover .ct { text-decoration: underline; }
  .cn { min-width: 1.4rem; color: var(--ink-3); font-size: 0.9rem; }
  .ct { font-family: var(--serif); font-size: 1.1rem; }

  footer { border-top: 1.5px solid var(--ink); padding: 2rem 0 4rem; color: var(--ink-2); font-size: 0.88rem; }
  footer p { max-width: 70ch; margin: 0; }
</style>
