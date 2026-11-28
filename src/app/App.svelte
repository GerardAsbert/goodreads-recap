<script lang="ts">
  import { onMount } from "svelte";
  import { buildRecap, loadShared, shareRecap, LoadError, type RecapData } from "./api";
  import { readGoodreadsExport, CsvError, type Library } from "./csv";
  import { computeRecap, type Recap } from "./stats";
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

  const STORAGE_KEY = "year-in-books:library:v1";
  const thisYear = new Date().getFullYear();

  let library = $state.raw<Library | null>(null);
  let name = $state("");
  let year = $state(thisYear);
  let fileError = $state("");
  let dragging = $state(false);
  let saved = $state(false);

  let loading = $state(false);
  let stage = $state("");
  let fraction = $state(0);
  let error = $state("");
  let data = $state.raw<RecapData | null>(null);
  let recap = $state.raw<Recap | null>(null);
  let shared = $state(false);

  let shareState = $state<"idle" | "working" | "done" | "error">("idle");
  let shareUrl = $state("");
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

  function remember(lib: Library, n: string) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: n, library: lib }));
    } catch {
      /* storage full or blocked: the recap still works, it just won't survive a reload */
    }
  }
  function recall(): { name: string; library: Library } | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function forget() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    library = null;
    saved = false;
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    fileError = "";
    try {
      const lib = readGoodreadsExport(await file.text());
      if (!lib.years.length) {
        fileError = "Your export has no books with a “date read”, so there's no year to recap.";
        return;
      }
      library = lib;
      year = lib.years.includes(thisYear) ? thisYear : lib.years[0];
      remember(lib, name);
      history.pushState(null, "", "/recap");
      await show();
    } catch (e) {
      fileError = e instanceof CsvError ? e.message : "Couldn't read that file.";
    }
  }

  async function show() {
    if (!library) return;
    loading = true;
    error = "";
    data = null;
    recap = null;
    shared = false;
    shareState = "idle";
    fraction = 0;
    try {
      const d = await buildRecap(library, year, name.trim() || null, (s, f) => {
        stage = s;
        fraction = f;
      });
      recap = computeRecap(d);
      data = d;
      document.title = `${d.user.name ? d.user.name + "’s" : "My"} ${year} in books`;
    } catch (e) {
      error = e instanceof LoadError ? e.message : "Something went wrong while building the recap. Try again in a minute.";
    } finally {
      loading = false;
    }
  }

  async function showShared(id: string) {
    loading = true;
    stage = "Opening the recap";
    fraction = 0.5;
    error = "";
    try {
      const d = await loadShared(id);
      recap = computeRecap(d);
      data = d;
      shared = true;
      document.title = `${d.user.name ? d.user.name + "’s" : "A"} ${d.year} in books`;
    } catch (e) {
      error = e instanceof LoadError ? e.message : "Couldn't open this recap.";
    } finally {
      loading = false;
    }
  }

  function changeYear(y: number) {
    year = y;
    show();
  }

  function goHome() {
    history.pushState(null, "", "/");
    onRoute();
  }

  function onRoute() {
    const sharedId = location.pathname.match(/^\/r\/([a-z0-9]{6,20})\/?$/)?.[1];
    if (sharedId) {
      showShared(sharedId);
      return;
    }
    const stored = recall();
    if (stored) {
      library = stored.library;
      name = stored.name ?? "";
      saved = true;
    }
    if (location.pathname.startsWith("/recap") && library) {
      year = library.years.includes(year) ? year : library.years[0];
      if (!data || shared) show();
    } else {
      data = null;
      recap = null;
      shared = false;
      error = "";
      document.title = "Your year in books";
    }
  }

  onMount(() => {
    onRoute();
    window.addEventListener("popstate", onRoute);
    return () => window.removeEventListener("popstate", onRoute);
  });

  async function share() {
    if (!data) return;
    shareState = "working";
    try {
      const id = await shareRecap(data);
      shareUrl = `${location.origin}/r/${id}`;
      shareState = "done";
      await navigator.clipboard?.writeText(shareUrl).then(() => (copied = true)).catch(() => {});
      setTimeout(() => (copied = false), 2500);
    } catch {
      shareState = "error";
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    handleFile(e.dataTransfer?.files?.[0]);
  }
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
    <p class="intro">Drop in your Goodreads export and get eleven chapters on what you read: your pace, your ratings against everyone else's, where your authors come from, how old they were when they wrote, which languages you read in, and more.</p>

    {#if error}<p class="error">{error}</p>{/if}

    {#if saved && library}
      <div class="again">
        <button class="btn" onclick={() => { history.pushState(null, "", "/recap"); onRoute(); }}>Open my last recap</button>
        <button class="btn ghost" onclick={forget}>Use a different file</button>
      </div>
    {:else}
      <ol class="steps">
        <li>On Goodreads, open <a href="https://www.goodreads.com/review/import" target="_blank" rel="noopener">Import and export</a> (My Books → Tools, in the left column).</li>
        <li>Click <strong>Export Library</strong>. After a minute a link appears below the button: download that file.</li>
        <li>Drop it here.</li>
      </ol>

      <label class="name">
        <span>Your name, for the title (optional)</span>
        <input bind:value={name} placeholder="e.g. Gerard" autocomplete="given-name" />
      </label>

      <label
        class="drop"
        class:dragging
        ondragover={(e) => { e.preventDefault(); dragging = true; }}
        ondragleave={() => (dragging = false)}
        ondrop={onDrop}
      >
        <input type="file" accept=".csv,text/csv" class="visually-hidden" onchange={(e) => handleFile((e.currentTarget as HTMLInputElement).files?.[0])} />
        <span class="slot" aria-hidden="true"></span>
        <span class="serif dropTitle">Book return</span>
        <span>Drop <code>goodreads_library_export.csv</code> here, or click to choose it.</span>
      </label>
      {#if fileError}<p class="error">{fileError}</p>{/if}
    {/if}

    <p class="small muted fine">Your file is read in your browser and isn't uploaded. Only book IDs and author names are sent to look up covers, genres and author details. If you share your recap, a copy of it is stored so the link works. Not affiliated with Goodreads.</p>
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
    <p class="small muted">The first time takes a little longer; after that, books and authors are cached.</p>
  </main>
{/if}

{#if data && recap}
  <header class="bar">
    <a href="/" class="brand serif" onclick={(e) => { e.preventDefault(); goHome(); }}>Your year in books</a>
    <div class="bar-actions">
      {#if shared}
        <a class="btn ghost" href="/">Make your own</a>
      {:else if library}
        <label class="visually-hidden" for="year-switch">Year</label>
        <select id="year-switch" value={data.year} onchange={(e) => changeYear(Number((e.currentTarget as HTMLSelectElement).value))}>
          {#each library.years as y}<option value={y}>{y}</option>{/each}
        </select>
        <button class="btn" onclick={share} disabled={shareState === "working"}>
          {shareState === "working" ? "Creating link…" : shareState === "done" ? (copied ? "Link copied" : "Shared") : "Share"}
        </button>
      {/if}
    </div>
  </header>

  <main class="recap">
    {#if shareState === "done"}
      <p class="notice share-note">Anyone with this link can see this recap, including your reviews from {data.year}: <a href={shareUrl}>{shareUrl}</a></p>
    {:else if shareState === "error"}
      <p class="notice">Couldn't create a link right now. Try again in a minute.</p>
    {/if}

    <section class="hero">
      <h1 class="serif">
        <span class="who">{data.user.name ? `${data.user.name}’s` : "Your"}</span>
        <span class="year num">{data.year}</span>
      </h1>
      <p class="hero-sub">{data.books.length} {data.books.length === 1 ? "book" : "books"}, shelved in the order they were finished. Taller and thicker spines are longer books.</p>
      {#if data.books.length}
        <Shelf books={data.books} year={data.year} />
      {:else}
        <p class="error">No books have a “date read” in {data.year}. Pick another year at the top.</p>
      {/if}
    </section>

    {#if data.enrichment.books !== "ok"}
      <p class="notice">
        {data.enrichment.books === "failed" ? "Book details (covers, genres, languages, settings, awards) couldn't be loaded from Goodreads" : "Some book details couldn't be loaded"}, so a few chapters are thinner than usual. Reloading usually fixes it.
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
    <Friends {data} />

    <footer>
      <p>Built from a Goodreads library export, book pages on Goodreads, and author facts from <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a>. Word and hour counts are estimates. Not affiliated with Goodreads.</p>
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
  .steps { margin: 0 0 1.75rem; padding-left: 1.3rem; max-width: 56ch; display: grid; gap: 0.45rem; }
  .steps li::marker { font-family: var(--serif); font-weight: 700; }
  .name { display: grid; gap: 0.35rem; max-width: 22rem; margin-bottom: 1.25rem; font-size: 0.9rem; color: var(--ink-2); }
  .name input { padding: 0.65rem 1rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); color: var(--ink); }
  .name input:focus { border-color: var(--ink); outline: none; }
  .drop {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 0.5rem;
    max-width: 640px;
    padding: 2.25rem 1.5rem 2rem;
    border-radius: var(--radius-m);
    border: 2px dashed var(--ink-3);
    background: var(--white);
    text-align: center;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  .drop:hover, .drop.dragging, .drop:focus-within { border-color: var(--ink); background: var(--stock); }
  .slot { width: 120px; height: 14px; border-radius: 999px; background: var(--ink); box-shadow: inset 0 4px 6px rgb(0 0 0 / 0.5); margin-bottom: 0.5rem; }
  .dropTitle { font-size: 1.5rem; font-weight: 700; font-style: italic; }
  .drop code { font-size: 0.88em; background: var(--stock); padding: 0.05em 0.35em; border-radius: 4px; }
  .again { display: flex; gap: 0.6rem; flex-wrap: wrap; }
  .error { color: #a1283a; max-width: 60ch; }
  .fine { margin-top: 2rem; max-width: 62ch; }

  /* Loading */
  .loading { width: var(--page); margin: 0 auto; padding: 22vh 0 4rem; max-width: 640px; }
  .fill-shelf { display: flex; align-items: flex-end; gap: 3px; border-bottom: 10px solid var(--ink); padding: 0 4px; height: 140px; }
  .fill-shelf span { flex: 1; border-radius: 3px 3px 1px 1px; background: var(--stock); transition: background 0.3s, transform 0.3s; transform: scaleY(0.92); transform-origin: bottom; }
  .fill-shelf span.on { background: var(--c); transform: none; }
  .stage { font-size: 1.4rem; margin: 1.5rem 0 0.3rem; }

  /* Recap */
  .bar { position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.7rem max(1.25rem, (100vw - 1080px) / 2); background: rgb(244 246 250 / 0.92); backdrop-filter: blur(8px); border-bottom: 1px solid var(--rule); }
  .brand { font-weight: 700; font-style: italic; color: var(--ink); text-decoration: none; font-size: 1.05rem; white-space: nowrap; }
  .bar-actions { display: flex; gap: 0.5rem; align-items: center; }
  .bar select { padding: 0.45rem 0.8rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  .bar .btn { padding: 0.45rem 0.9rem; font-size: 0.9rem; white-space: nowrap; }
  @media (max-width: 420px) { .brand { font-size: 0.92rem; } .bar { padding-inline: 1rem; } }

  .recap { width: var(--page); margin: 0 auto; }
  .hero { padding: clamp(2.5rem, 7vw, 5rem) 0 3.5rem; }
  .hero h1 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.3em; font-variation-settings: "opsz" 72; letter-spacing: -0.03em; line-height: 0.9; }
  .who { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 760; }
  .year { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 300; font-style: italic; color: var(--c1); }
  .hero-sub { color: var(--ink-2); margin: 1rem 0 2.5rem; max-width: 52ch; }

  .notice { padding: 0.9rem 1.1rem; border-radius: var(--radius-m); background: #fbf1e3; border-left: 4px solid var(--c2); max-width: 62ch; }
  .share-note { background: #e9f4ef; border-left-color: var(--c3); margin-top: 1.5rem; overflow-wrap: anywhere; }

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
