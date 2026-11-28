<script lang="ts">
  import { onMount } from "svelte";
  import { loadYear, LoadError, type YearData } from "./api";
  import { parseUserInput } from "../shared/user";
  import { finishedYears } from "../shared/year";
  import type { Book } from "../shared/types";

  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 2006 }, (_, i) => thisYear - i);

  let input = $state("");
  let year = $state(thisYear);
  let inputError = $state("");

  let loading = $state(false);
  let progress = $state("");
  let error = $state("");
  let data = $state<YearData | null>(null);
  let copied = $state(false);

  // Shareable route: /u/<userId>/<year>
  function readRoute(): { id: string; year: number } | null {
    const m = location.pathname.match(/^\/u\/(\d+)(?:\/(\d{4}))?\/?$/);
    return m ? { id: m[1], year: m[2] ? Number(m[2]) : thisYear } : null;
  }

  async function show(id: string, y: number) {
    loading = true;
    error = "";
    data = null;
    try {
      data = await loadYear(id, y, (page, found) => {
        progress = page === 1 ? "Opening your shelf…" : `Reading page ${page} (${found} books so far)…`;
      });
    } catch (e) {
      error = e instanceof LoadError ? e.message : "Something went wrong. Please try again.";
    } finally {
      loading = false;
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const id = parseUserInput(input);
    if (!id) {
      inputError = "Paste your Goodreads profile link, like goodreads.com/user/show/12345678-your-name";
      return;
    }
    inputError = "";
    history.pushState(null, "", `/u/${id}/${year}`);
    show(id, year);
  }

  function goHome() {
    history.pushState(null, "", "/");
    data = null;
    error = "";
  }

  function onRoute() {
    const r = readRoute();
    if (r) {
      year = r.year;
      input ||= r.id;
      show(r.id, r.year);
    } else {
      data = null;
      error = "";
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
    setTimeout(() => (copied = false), 1500);
  }

  function lastFinished(b: Book, y: number): string {
    return b.sessions.map((s) => s.finished ?? "").filter((d) => d.startsWith(String(y))).sort().at(-1) ?? "";
  }

  function fmtDate(iso: string): string {
    if (!iso) return "";
    const [yy, mm, dd] = iso.split("-").map(Number);
    const d = new Date(Date.UTC(yy, (mm || 1) - 1, dd || 1));
    return d.toLocaleDateString("en-GB", { day: dd ? "numeric" : undefined, month: mm ? "short" : undefined, year: "numeric", timeZone: "UTC" });
  }

  const sorted = $derived(
    data ? [...data.books].sort((a, b) => lastFinished(b, data!.year).localeCompare(lastFinished(a, data!.year))) : []
  );

  const stats = $derived.by(() => {
    if (!data) return null;
    const bs = data.books;
    const withPages = bs.filter((b) => b.pages);
    const rated = bs.filter((b) => b.rating);
    const authors = new Map<string, number>();
    for (const b of bs) authors.set(b.author, (authors.get(b.author) ?? 0) + 1);
    const topAuthor = [...authors.entries()].sort((a, b) => b[1] - a[1])[0];
    const longest = withPages.sort((a, b) => b.pages! - a.pages!)[0];
    return {
      books: bs.length,
      pages: withPages.reduce((s, b) => s + b.pages!, 0),
      missingPages: bs.length - withPages.length,
      avgRating: rated.length ? rated.reduce((s, b) => s + b.rating!, 0) / rated.length : null,
      topAuthor: topAuthor && topAuthor[1] > 1 ? topAuthor : null,
      longest,
    };
  });
</script>

<main>
  <header>
    <button class="brand" onclick={goHome}>Your year in books</button>
  </header>

  {#if !data && !loading}
    <section class="intro">
      <h1>A deeper recap of your reading year</h1>
      <p>Paste your Goodreads profile link. Your profile needs to be public.</p>
      <form onsubmit={submit}>
        <input
          bind:value={input}
          placeholder="goodreads.com/user/show/12345678-your-name"
          aria-label="Goodreads profile link"
          autocomplete="off"
        />
        <select bind:value={year} aria-label="Year">
          {#each years as y}<option value={y}>{y}</option>{/each}
        </select>
        <button type="submit">Show my year</button>
      </form>
      {#if inputError}<p class="error">{inputError}</p>{/if}
      {#if error}<p class="error">{error}</p>{/if}
    </section>
  {/if}

  {#if loading}
    <p class="status">{progress}</p>
  {/if}

  {#if data && stats}
    <section class="summary">
      <h1>{data.user.name ?? "Your"} · {data.year}</h1>
      <div class="tiles">
        <div><strong>{stats.books}</strong><span>books</span></div>
        <div><strong>{stats.pages.toLocaleString("en")}</strong><span>pages{stats.missingPages ? `*` : ""}</span></div>
        <div><strong>{stats.avgRating?.toFixed(2) ?? "–"}</strong><span>average rating</span></div>
      </div>
      {#if stats.missingPages}<p class="note">* {stats.missingPages} book(s) have no page count on Goodreads.</p>{/if}
      {#if stats.longest}<p>Longest: <em>{stats.longest.title}</em> ({stats.longest.pages} pages)</p>{/if}
      {#if stats.topAuthor}<p>Most read author: {stats.topAuthor[0]} ({stats.topAuthor[1]} books)</p>{/if}
      <div class="actions">
        <button onclick={copyLink}>{copied ? "Link copied!" : "Copy link to this recap"}</button>
        <a href={data.user.profileUrl} target="_blank" rel="noopener">Goodreads profile ↗</a>
      </div>
    </section>

    <ol class="books">
      {#each sorted as b (b.reviewId)}
        <li>
          {#if b.cover}
            <img src={b.cover} alt="" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = "hidden")} />
          {:else}<div class="nocover"></div>{/if}
          <div>
            <a href={b.url} target="_blank" rel="noopener" class="title">{b.title}</a>
            {#if b.series}<span class="series">{b.series.name} #{b.series.number}</span>{/if}
            <div class="meta">
              {b.author}
              {#if b.pages} · {b.pages} p.{/if}
              {#if b.rating} · ★ {b.rating}{/if}
              · finished {fmtDate(lastFinished(b, data.year))}
              {#if finishedYears(b).length > 1} · reread{/if}
            </div>
          </div>
        </li>
      {/each}
    </ol>
    {#if data.books.length === 0}
      <p class="status">No books with a "date read" in {data.year} on this shelf.</p>
    {/if}
  {/if}
</main>
