<script lang="ts">
  import { onMount } from "svelte";
  import { buildRecap, LoadError, loadShared, shareRecap, type RecapData, type Stage } from "./api";
  import { readGoodreadsExport, CsvError, type Library } from "./csv";
  import { computeRecap, type Recap } from "./stats";
  import { CLOTH } from "./lib/ui.svelte";
  import { t, i18n, setLang, LANGS, LANG_NAMES, type Lang } from "./i18n/index.svelte";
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
  import Friends, { type FriendMatch } from "./chapters/Friends.svelte";
  import Taste from "./chapters/Taste.svelte";
  import Bingo from "./chapters/Bingo.svelte";
  import Story from "./components/Story.svelte";
  import Feedback from "./components/Feedback.svelte";
  import SavedData from "./components/SavedData.svelte";
  import { chromeIntent, inAppBrowser, isTouchDevice, platform } from "./lib/device";
  import { siteOrigin } from "./lib/site";

  const STORAGE_KEY = "year-in-books:library:v1";
  /** The name typed on the home page, kept while someone goes off to Goodreads for their export. */
  const NAME_KEY = "year-in-books:name";
  const EXPORT_URL = "https://www.goodreads.com/review/import";
  const COFFEE_URL = "https://buymeacoffee.com/gerardasbeq";
  const thisYear = new Date().getFullYear();

  let library = $state.raw<Library | null>(null);
  let name = $state("");
  /** A year, or "all" for every book ever read. */
  let year = $state<number | "all">(thisYear);
  let fileError = $state<"" | "empty" | "notExport" | "noBooks" | "noYears" | "unreadable">("");
  let dragging = $state(false);
  let saved = $state(false);

  let loading = $state(false);
  let stage = $state<Stage | { key: "opening" } | null>(null);
  let fraction = $state(0);
  let error = $state<"" | "buildFailed" | "sharedFailed">("");
  let data = $state.raw<RecapData | null>(null);
  let recap = $state.raw<Recap | null>(null);
  let shared = $state(false);

  let example = $state(false);
  /** The reader deleted their saved data from this recap; keep showing the confirmation. */
  let deletedHere = $state(false);

  // Phones get their own export steps; apps like Instagram get a nudge to open a real browser.
  const device = platform();
  const inApp = inAppBrowser();
  let guide = $state<"phone" | "computer">(isTouchDevice() ? "phone" : "computer");
  let sentLink = $state(false);
  let copiedPage = $state(false);

  let shareState = $state<"idle" | "working" | "done" | "error">("idle");
  let shareProblem = $state<"" | "rate_limited" | "too_big">("");
  let shareUrl = $state("");
  let copied = $state(false);

  const CHAPTERS = [
    ["glance", "glance"],
    ["rhythm", "rhythm"],
    ["critic", "critic"],
    ["books", "books"],
    ["authors", "authors"],
    ["languages", "languages"],
    ["genres", "genres"],
    ["reviews", "reviews"],
    ["to-read", "toRead"],
    ["taste", "taste"],
    ["bingo", "bingo"],
    ["awards", "awards"],
    ["friends", "friends"],
  ] as const;
  type ChapterId = (typeof CHAPTERS)[number][0];
  /** The chapters this recap shows (How your taste changed needs All years), numbered in order. */
  const visible = $derived(
    CHAPTERS.filter(([id]) => (id === "taste" ? !!recap?.taste : id === "friends" || !!data?.books.length))
  );
  const nOf = (id: ChapterId) => visible.findIndex(([c]) => c === id) + 1;
  let storyOpen = $state(false);
  let friendMatch = $state.raw<FriendMatch | null>(null);

  const stageText = $derived(
    !stage ? "" : stage.key === "books" ? t().loading.books(stage.done, stage.total) : stage.key === "authors" ? t().loading.authors : stage.key === "writing" ? t().loading.writing : t().loading.opening
  );
  function setTitle() {
    if (data?.all) document.title = t().all.title(data.user.name);
    else if (data) document.title = shared ? t().app.titleShared(data.user.name, data.year) : t().app.titleMine(data.user.name, data.year);
    else document.title = t().app.brand;
  }
  async function changeLang(l: Lang) {
    await setLang(l);
    setTitle();
  }

  /** Keeps the library on this device so the recap reopens without the file. False if it couldn't. */
  function remember(lib: Library, n: string): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: n, library: lib }));
      return true;
    } catch {
      /* storage full or blocked: the recap still works, it just won't survive a reload */
      return false;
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

  /** "Delete my saved data": removes the library and name from this browser but keeps the recap on screen. */
  function deleteSavedData() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(NAME_KEY);
    } catch {}
    saved = false;
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    fileError = "";
    try {
      const lib = readGoodreadsExport(await file.text());
      if (!lib.years.length) {
        fileError = "noYears";
        return;
      }
      library = lib;
      year = lib.years.includes(thisYear) ? thisYear : lib.years[0];
      saved = remember(lib, name);
      deletedHere = false;
      history.pushState(null, "", "/recap");
      await show();
    } catch (e) {
      fileError = e instanceof CsvError ? e.code : "unreadable";
    }
  }

  async function show() {
    if (!library) return;
    loading = true;
    error = "";
    data = null;
    recap = null;
    shared = false;
    example = false;
    shareState = "idle";
    fraction = 0;
    try {
      const d = await buildRecap(library, year, name.trim() || null, (s, f) => {
        stage = s;
        fraction = f;
      });
      recap = computeRecap(d);
      data = d;
      setTitle();
    } catch {
      error = "buildFailed";
    } finally {
      loading = false;
    }
  }

  async function showShared(id: string) {
    loading = true;
    stage = { key: "opening" };
    fraction = 0.5;
    error = "";
    try {
      const d = await loadShared(id);
      recap = computeRecap(d);
      data = d;
      shared = true;
      example = false;
      setTitle();
    } catch {
      error = "sharedFailed";
    } finally {
      loading = false;
    }
  }

  /** The made-up reader behind "See an example" (public/example.json, built by npm run make-example). */
  async function showExample() {
    loading = true;
    stage = { key: "opening" };
    fraction = 0.5;
    error = "";
    try {
      const res = await fetch("/example.json");
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as RecapData;
      recap = computeRecap(d);
      data = d;
      shared = true;
      example = true;
      setTitle();
    } catch {
      error = "buildFailed";
    } finally {
      loading = false;
    }
  }

  function openExample(e: MouseEvent) {
    e.preventDefault();
    history.pushState(null, "", "/example");
    onRoute();
  }

  function saveName() {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {}
  }

  /** Opens the phone's share sheet (or copies the link) so the page can be finished on a computer. */
  async function sendToSelf() {
    const url = `${siteOrigin()}/`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t().app.brand, text: t().home.sendText, url });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return;
      }
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    sentLink = true;
  }

  async function copyPageLink() {
    await navigator.clipboard?.writeText(location.href).catch(() => {});
    copiedPage = true;
    setTimeout(() => (copiedPage = false), 2500);
  }

  const heroParts = $derived(
    !data ? ["", "", ""] : data.all ? t().all.hero(data.user.name) : [t().app.hero(data.user.name)[0], String(data.year), t().app.hero(data.user.name)[1]]
  );

  function changeYear(y: number | "all") {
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
    if (location.pathname === "/example") {
      showExample();
      return;
    }
    const stored = recall();
    if (stored) {
      library = stored.library;
      name = stored.name ?? "";
      saved = true;
    } else if (!name) {
      try {
        name = localStorage.getItem(NAME_KEY) ?? "";
      } catch {}
    }
    if (location.pathname.startsWith("/recap") && library) {
      year = year === "all" || library.years.includes(year) ? year : library.years[0];
      if (!data || shared) show();
    } else {
      data = null;
      recap = null;
      shared = false;
      example = false;
      error = "";
      setTitle();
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
    shareProblem = "";
    try {
      const g = (recap ?? computeRecap(data)).glance;
      const title = data.all ? t().all.title(data.user.name) : t().app.titleShared(data.user.name, data.year);
      const description = t().app.previewDesc(t().common.books(g.books), t().common.pages(g.pages));
      const id = await shareRecap(data, { title, description });
      shareUrl = `${siteOrigin()}/r/${id}`;
      shareState = "done";
      await navigator.clipboard?.writeText(shareUrl).then(() => (copied = true)).catch(() => {});
      setTimeout(() => (copied = false), 2500);
    } catch (e) {
      shareProblem = e instanceof LoadError && (e.code === "rate_limited" || e.code === "too_big") ? e.code : "";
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

{#snippet langPicker(id: string)}
  <label class="visually-hidden" for={id}>{t().common.language}</label>
  <select {id} class="lang" value={i18n.lang} onchange={(e) => changeLang((e.currentTarget as HTMLSelectElement).value as Lang)}>
    {#each LANGS as l}<option value={l}>{LANG_NAMES[l]}</option>{/each}
  </select>
{/snippet}

{#key i18n.lang}
{#if !data && !loading}
  <div class="home-lang">{@render langPicker("lang-home")}</div>
  <main class="home">
    <div class="home-shelf" aria-hidden="true">
      {#each Array.from({ length: 22 }) as _, i}
        <span style:background={CLOTH[(i * 7) % CLOTH.length]} style:height="{90 + ((i * 37) % 70)}px" style:width="{16 + ((i * 13) % 18)}px"></span>
      {/each}
    </div>
    {#if inApp}
      <aside class="inapp">
        <p class="inapp-title">{t().home.inAppTitle}</p>
        <p>{t().home.inAppText(inApp)}</p>
        <p>{t().home.inAppHow}</p>
        <div class="inapp-actions">
          {#if device === "android"}<a class="btn" href={chromeIntent(location.href)}>{t().home.inAppChrome}</a>{/if}
          <button class="btn ghost" onclick={copyPageLink}>{copiedPage ? t().app.linkCopied : t().home.inAppCopy}</button>
        </div>
      </aside>
    {/if}
    <h1 class="serif">{t().home.title}</h1>
    <p class="intro">{t().home.intro}</p>
    <p class="see-example"><a class="btn ghost" href="/example" onclick={openExample}>{t().home.example}</a></p>

    {#if error}<p class="error">{t().app[error]}</p>{/if}

    {#if saved && library}
      <div class="again">
        <button class="btn" onclick={() => { history.pushState(null, "", "/recap"); onRoute(); }}>{t().home.openLast}</button>
        <button class="btn ghost" onclick={forget}>{t().home.useOther}</button>
      </div>
    {:else}
      <div class="guide-switch" role="group" aria-label={t().home.guideLabel}>
        <button class:on={guide === "phone"} aria-pressed={guide === "phone"} onclick={() => (guide = "phone")}>{t().home.onPhone}</button>
        <button class:on={guide === "computer"} aria-pressed={guide === "computer"} onclick={() => (guide = "computer")}>{t().home.onComputer}</button>
      </div>
      {#if guide === "phone"}
        <ol class="steps phone-steps">
          <li>
            {t().home.phoneStep1}
            <a class="btn open-goodreads" href={EXPORT_URL} target="_blank" rel="noopener">{t().home.phoneOpen}</a>
            <span class="tip">{t().home.phoneTipApp} {t().home.phoneTipDesktop[device]}</span>
          </li>
          <li>
            {t().home.phoneStep2[0]}<strong>{t().home.phoneStep2[1]}</strong>{t().home.phoneStep2[2]}
            {#if t().home.phoneSave[device]}<span class="tip">{t().home.phoneSave[device]}</span>{/if}
          </li>
          <li>{t().home.phoneStep3[device]}</li>
        </ol>
        <p class="send">
          <span>{t().home.sendTitle}</span>
          <button class="btn ghost" onclick={sendToSelf}>{t().home.sendButton}</button>
        </p>
        {#if sentLink}<p class="small muted send-note">{t().home.sendCopied}</p>{/if}
      {:else}
        <ol class="steps">
          <li>{t().home.step1[0]}<a href={EXPORT_URL} target="_blank" rel="noopener">{t().home.step1[1]}</a>{t().home.step1[2]}</li>
          <li>{t().home.step2[0]}<strong>{t().home.step2[1]}</strong>{t().home.step2[2]}</li>
          <li>{t().home.step3}</li>
        </ol>
      {/if}

      <label class="name">
        <span>{t().home.nameLabel}</span>
        <input bind:value={name} oninput={saveName} placeholder={t().home.namePlaceholder} autocomplete="given-name" />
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
        <span class="serif dropTitle">{t().home.dropTitle}</span>
        {#if guide === "phone"}
          <span>{t().home.dropTextTouch[0]}<code>goodreads_library_export.csv</code>{t().home.dropTextTouch[1]}</span>
        {:else}
          <span>{t().home.dropText[0]}<code>goodreads_library_export.csv</code>{t().home.dropText[1]}</span>
        {/if}
      </label>
      {#if fileError}<p class="error">{t().home.errors[fileError]}</p>{/if}
    {/if}

    <p class="small muted fine">{t().home.privacy}</p>
    <p class="small"><a class="coffee-link" href={COFFEE_URL} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M11.5 3.5c-.6.8-.6 1.7 0 2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> {t().support.small}</a></p>
  </main>
{/if}

{#if loading}
  <main class="loading" aria-live="polite">
    <div class="fill-shelf" aria-hidden="true">
      {#each Array.from({ length: 24 }) as _, i}
        <span class:on={i < Math.round(fraction * 24)} style:--c={CLOTH[(i * 7) % CLOTH.length]} style:height="{70 + ((i * 37) % 55)}px"></span>
      {/each}
    </div>
    <p class="serif stage">{stageText}…</p>
    <p class="small muted">{t().loading.note}</p>
  </main>
{/if}

{#if data && recap}
  <header class="bar">
    <a href="/" class="brand serif" onclick={(e) => { e.preventDefault(); goHome(); }}>{t().app.brand}</a>
    <div class="bar-actions">
      {@render langPicker("lang-bar")}
      {#if shared}
        <a class="btn ghost" href="/">{t().app.makeOwn}</a>
      {:else if library}
        <label class="visually-hidden" for="year-switch">{t().common.year}</label>
        <select id="year-switch" value={data.all ? "all" : String(data.year)} onchange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; changeYear(v === "all" ? "all" : Number(v)); }}>
          <option value="all">{t().all.option}</option>
          {#each library.years as y}<option value={String(y)}>{y}</option>{/each}
        </select>
        <button class="btn" onclick={share} disabled={shareState === "working"}>
          {shareState === "working" ? t().app.creatingLink : shareState === "done" ? (copied ? t().app.linkCopied : t().app.shared) : t().app.share}
        </button>
      {/if}
    </div>
  </header>

  <main class="recap">
    {#if example}
      <p class="notice example-note">{t().home.exampleNote} <a href="/" onclick={(e) => { e.preventDefault(); goHome(); }}>{t().app.makeOwn}</a></p>
    {/if}
    {#if shareState === "done"}
      <p class="notice share-note">{data.all ? t().all.shareNote : t().app.shareNote(data.year)} <a href={shareUrl}>{shareUrl}</a></p>
    {:else if shareState === "error"}
      <p class="notice">{shareProblem === "rate_limited" ? t().app.shareLimited : shareProblem === "too_big" ? t().app.shareTooBig : t().app.shareError}</p>
    {/if}

    <section class="hero">
      <h1 class="serif">
        {#if heroParts[0]}<span class="who">{heroParts[0]}</span>{/if}
        <span class="year" class:num={!data.all}>{heroParts[1]}</span>
        {#if heroParts[2]}<span class="who">{heroParts[2]}</span>{/if}
      </h1>
      <p class="hero-sub">{data.all ? t().all.heroSub(data.books.length) : t().app.heroSub(data.books.length)}</p>
      {#if data.books.length}
        <Shelf books={data.books} year={data.all ? null : data.year} />
        <button class="btn story-btn" onclick={() => (storyOpen = true)}>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="5" y="2.5" width="10" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8" /><path d="M9 7.5v5l3.6-2.5z" fill="currentColor" /></svg>
          {t().story.open}
        </button>
      {:else}
        <p class="error">{t().app.noBooks(data.year)}</p>
      {/if}
    </section>

    {#if data.enrichment.books !== "ok"}
      <p class="notice">{data.enrichment.books === "failed" ? t().app.enrichFailed : t().app.enrichPartial}</p>
    {/if}

    <nav class="contents" aria-label="Contents">
      <p class="serif ctitle">{t().app.contents}</p>
      <ol>
        {#each visible as [id, key], i}
          <li><a href="#{id}"><span class="cn num">{i + 1}</span><span class="ct">{t().titles[key]}</span></a></li>
        {/each}
      </ol>
    </nav>

    {#if !data.all && !shared && library && library.years.length > 1}
      <p class="taste-hint">{t().taste.hint} <button class="btn ghost" onclick={() => { changeYear("all"); scrollTo({ top: 0 }); }}>{t().taste.hintButton}</button></p>
    {/if}

    {#if data.books.length}
      <Glance {recap} {data} n={nOf("glance")} />
      <Rhythm {recap} {data} n={nOf("rhythm")} />
      <Critic {recap} {data} n={nOf("critic")} />
      <Books {recap} {data} n={nOf("books")} />
      <Authors {recap} {data} n={nOf("authors")} />
      <Languages {recap} {data} n={nOf("languages")} />
      <Genres {recap} {data} n={nOf("genres")} />
      <Reviews {recap} {data} n={nOf("reviews")} />
      <ToRead {recap} {data} n={nOf("to-read")} />
      {#if recap.taste}<Taste {recap} {data} n={nOf("taste")} />{/if}
      <Bingo {recap} {data} n={nOf("bingo")} />
      <Awards {recap} {data} n={nOf("awards")} />
    {/if}
    <Friends {data} n={nOf("friends")} onmatch={(m) => (friendMatch = m)} />

    {#if storyOpen && data.books.length}<Story {recap} {data} friend={friendMatch} onclose={() => (storyOpen = false)} />{/if}

    <aside class="support" aria-labelledby="support-title">
      <div>
        <h2 id="support-title" class="serif">{t().support.title}</h2>
        <p>{t().support.text}</p>
      </div>
      <a class="btn coffee" href={COFFEE_URL} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M11.5 3.5c-.6.8-.6 1.7 0 2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> {t().support.button}</a>
    </aside>

    <Feedback year={data.all ? "all" : data.year} />

    {#if !shared && (saved || deletedHere)}
      <SavedData ondelete={() => { deleteSavedData(); deletedHere = true; }} />
    {/if}

    <footer>
      <p>{t().app.footer}</p>
    </footer>
  </main>
{/if}
{/key}

<style>
  /* Home */
  .home { width: var(--page); margin: 0 auto; padding: clamp(3rem, 10vh, 7rem) 0 4rem; max-width: 900px; }
  .home-shelf { display: flex; align-items: flex-end; gap: 2px; border-bottom: 10px solid var(--ink); padding: 0 4px; margin-bottom: 2.5rem; max-width: 520px; overflow: hidden; }
  .home-shelf span { flex: none; border-radius: 3px 3px 1px 1px; box-shadow: var(--spine-shade); }
  h1 { margin: 0; }
  .home h1 { font-size: clamp(2.6rem, 7.5vw, 5.4rem); line-height: 0.98; font-weight: 760; letter-spacing: -0.025em; font-variation-settings: "opsz" 72; max-width: 13ch; }
  .intro { font-size: 1.15rem; max-width: 48ch; margin: 1.5rem 0 2rem; color: var(--ink-2); }
  .steps { margin: 0 0 1.75rem; padding-inline-start: 1.3rem; max-width: 56ch; display: grid; gap: 0.45rem; }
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
  .see-example { margin: -0.75rem 0 2rem; }
  .guide-switch { display: inline-flex; margin-bottom: 1.25rem; border: 2px solid var(--ink); }
  .guide-switch button { padding: 0.5rem 1rem; border: 0; background: transparent; font-weight: 600; cursor: pointer; }
  .guide-switch button + button { border-inline-start: 2px solid var(--ink); }
  .guide-switch button.on { background: var(--ink); color: var(--paper); }
  .phone-steps { gap: 1rem; }
  .open-goodreads { display: flex; justify-content: center; margin: 0.6rem 0 0.5rem; max-width: 22rem; }
  .tip { display: block; margin-top: 0.35rem; font-size: 0.88rem; color: var(--ink-2); }
  .send { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: -0.5rem 0 1.75rem; color: var(--ink-2); }
  .send .btn { padding: 0.4rem 0.9rem; font-size: 0.9rem; }
  .send-note { margin: 0 0 1.25rem; max-width: 48ch; }
  .inapp { margin: 0 0 2rem; padding: 1rem 1.25rem; background: var(--white); border: 3px solid var(--ink); border-inline-start-width: 12px; border-inline-start-color: var(--red); max-width: 40rem; }
  .inapp p { margin: 0 0 0.5rem; }
  .inapp-title { font-weight: 700; font-size: 1.15rem; }
  .inapp-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
  .example-note { margin-bottom: 1.5rem; }
  .error { color: var(--error); max-width: 60ch; }
  .fine { margin-top: 2rem; max-width: 62ch; }

  /* Loading */
  .loading { width: var(--page); margin: 0 auto; padding: 22vh 0 4rem; max-width: 640px; }
  .fill-shelf { display: flex; align-items: flex-end; gap: 3px; border-bottom: 10px solid var(--ink); padding: 0 4px; height: 140px; }
  .fill-shelf span { flex: 1; border-radius: 3px 3px 1px 1px; background: var(--stock); transition: background 0.3s, transform 0.3s; transform: scaleY(0.92); transform-origin: bottom; }
  .fill-shelf span.on { background: var(--c); transform: none; }
  .stage { font-size: 1.4rem; margin: 1.5rem 0 0.3rem; }

  /* Recap */
  .bar { position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.7rem max(1.25rem, (100vw - 1080px) / 2); background: var(--bar-bg); backdrop-filter: blur(8px); border-bottom: 1px solid var(--rule); }
  .brand { font-weight: 700; font-style: italic; color: var(--ink); text-decoration: none; font-size: 1.05rem; white-space: nowrap; }
  .bar-actions { display: flex; gap: 0.5rem; align-items: center; }
  .bar select, .lang { padding: 0.45rem 0.8rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  .home-lang { position: absolute; top: 1rem; right: max(1.25rem, (100vw - 1080px) / 2); }
  @media (max-width: 560px) {
    .bar { flex-wrap: wrap; row-gap: 0.45rem; padding-block: 0.55rem; }
    .bar-actions { gap: 0.35rem; width: 100%; }
    /* A select is as wide as its longest option ("Bahasa Indonesia"); keep both on one line. */
    .bar-actions select { min-width: 0; flex: 0 1 auto; max-width: 8.5rem; text-overflow: ellipsis; }
    /* A long Share label ("Κοινοποίηση") may squeeze the language menu, but the year stays readable. */
    .bar-actions #year-switch { min-width: 6rem; }
    .bar-actions .btn { margin-inline-start: auto; }
  }
  .bar .btn { padding: 0.45rem 0.9rem; font-size: 0.9rem; white-space: nowrap; }
  @media (max-width: 420px) { .brand { font-size: 0.95rem; } .bar { padding-inline: 1rem; } }

  .recap { width: var(--page); margin: 0 auto; }
  .hero { padding: clamp(2.5rem, 7vw, 5rem) 0 3.5rem; }
  .hero h1 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.3em; font-variation-settings: "opsz" 72; letter-spacing: -0.03em; line-height: 0.9; }
  .who { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 760; }
  .year { font-size: clamp(2.4rem, 7vw, 5.5rem); font-weight: 300; font-style: italic; color: var(--c1); }
  .hero-sub { color: var(--ink-2); margin: 1rem 0 2.5rem; max-width: 52ch; }

  .notice { padding: 0.9rem 1.1rem; border-radius: var(--radius-m); background: var(--notice-bg); border-inline-start: 4px solid var(--c2); max-width: 62ch; }
  .share-note { background: var(--note-bg); border-inline-start-color: var(--c3); margin-top: 1.5rem; overflow-wrap: anywhere; }

  .story-btn { margin-top: 2rem; display: inline-flex; align-items: center; gap: 0.5rem; }
  .taste-hint { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; margin: -1.5rem 0 3rem; color: var(--ink-2); }
  .taste-hint .btn { padding: 0.4rem 0.9rem; font-size: 0.88rem; }
  .contents { margin: 0 0 1rem; padding: 2rem 0 3rem; border-top: 1.5px solid var(--ink); }
  .ctitle { font-style: italic; font-size: 1.05rem; color: var(--ink-2); margin: 0 0 1rem; }
  .contents ol { list-style: none; padding: 0; margin: 0; columns: 2 300px; column-gap: 3rem; }
  .contents li { break-inside: avoid; }
  .contents a { display: flex; gap: 0.9rem; align-items: baseline; padding: 0.45rem 0; border-bottom: 1px dotted var(--rule); color: var(--ink); text-decoration: none; }
  .contents a:hover .ct { text-decoration: underline; }
  .cn { min-width: 1.4rem; color: var(--ink-3); font-size: 0.9rem; }
  .ct { font-family: var(--serif); font-size: 1.1rem; }

  .support { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.25rem 2.5rem; margin: 0 0 3rem; padding: 1.75rem 2rem; border-radius: var(--radius-m); background: var(--white); box-shadow: inset 0 0 0 1.5px var(--rule); }
  .support h2 { margin: 0 0 0.35rem; font-size: 1.5rem; font-weight: 700; }
  .support p { margin: 0; max-width: 52ch; color: var(--ink-2); }
  .coffee { display: inline-flex; align-items: center; gap: 0.5rem; white-space: nowrap; }
  .coffee-link { display: inline-flex; align-items: center; gap: 0.4rem; }
  footer { border-top: 1.5px solid var(--ink); padding: 2rem 0 4rem; color: var(--ink-2); font-size: 0.88rem; }
  footer p { max-width: 70ch; margin: 0; }
</style>

