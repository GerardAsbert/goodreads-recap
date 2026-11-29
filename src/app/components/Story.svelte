<script lang="ts">
  import { siteHost } from "../lib/site";
  // Story mode: the recap as a few phone-sized cards (9:16) you can tap through and save as images.
  import { onMount, tick } from "svelte";
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import { MONTHS } from "../stats/util";
  import { yearPalette, type YearPalette, type ColourName } from "../lib/palette";
  import { clothFor } from "../lib/ui.svelte";
  import { t, num, pct, genreName } from "../i18n/index.svelte";
  import Cover from "./Cover.svelte";
  import Lead from "../chapters/Lead.svelte";

  let { recap, data, onclose }: { recap: Recap; data: RecapData; onclose: () => void } = $props();
  const S = $derived(t().story);
  const C = $derived(t().colours);
  const nameOf = (n: ColourName) => C.name(n.tone ? C.tones[n.tone] : null, C.hues[n.hue]);

  let palette = $state.raw<YearPalette | null>(null);
  const finishOrder = $derived([...data.books].sort((a, b) => (a.sessions.at(-1)?.finished ?? "").localeCompare(b.sessions.at(-1)?.finished ?? "")));

  const g = $derived(recap.glance);
  const fives = $derived(data.books.filter((b) => (b.rating ?? 0) >= 5));
  const favourites = $derived(fives.length ? fives : [...data.books].filter((b) => b.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 6));
  const busiestMonth = $derived(recap.rhythm.busiest);
  const authors = $derived(recap.authors);
  const knownGender = $derived(authors.genderBooks.female + authors.genderBooks.male + authors.genderBooks["non-binary"]);
  const langs = $derived(recap.languages);
  const persona = $derived(t().awards.personas[recap.persona.main.id]);
  const host = siteHost();

  type CardId = "intro" | "numbers" | "rhythm" | "favourites" | "genres" | "authors" | "languages" | "colour" | "bingo" | "persona" | "outro";
  const cards = $derived(
    ([
      "intro",
      "numbers",
      (data.all ? g.years.length > 1 : !!busiestMonth) && "rhythm",
      favourites.length && "favourites",
      recap.genres.top.length >= 2 && "genres",
      authors.countries.length && knownGender >= 3 && "authors",
      langs.readIn.length && langs.known >= 3 && "languages",
      palette && palette.strip.length >= 3 && "colour",
      "bingo",
      "persona",
      "outro",
    ] as (CardId | false | 0)[]).filter((c): c is CardId => !!c)
  );
  let index = $state(0);
  const current = $derived(cards[Math.min(index, cards.length - 1)]);
  const go = (d: number) => (index = Math.max(0, Math.min(cards.length - 1, index + d)));

  let card: HTMLElement;
  let closeBtn: HTMLButtonElement;
  let saving = $state<"" | "one" | { i: number; n: number }>("");

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn?.focus();
    yearPalette(finishOrder).then((p) => (palette = p));
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  });

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") onclose();
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
  }

  // Tap the left third to go back, anywhere else to go on; swipe either way.
  let startX = 0, startY = 0;
  const down = (e: PointerEvent) => ((startX = e.clientX), (startY = e.clientY));
  function up(e: PointerEvent) {
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1);
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      const r = card.getBoundingClientRect();
      go(e.clientX - r.left < r.width / 3 ? -1 : 1);
    }
  }

  let capturing = $state(false);
  async function capture(): Promise<File> {
    capturing = true;
    await tick();
    await new Promise((r) => setTimeout(r, 60));
    await Promise.all([...card.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));
    const { domToBlob } = await import("modern-screenshot");
    const blob = await domToBlob(card, { scale: 1080 / card.offsetWidth, backgroundColor: null }).finally(() => (capturing = false));
    const who = (data.user.name ?? "my").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return new File([blob], `${who}-${data.all ? "reading" : data.year}-story-${index + 1}.png`, { type: "image/png" });
  }
  function download(file: File) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const phone = () => matchMedia("(pointer: coarse)").matches;

  async function saveOne() {
    saving = "one";
    try {
      const file = await capture();
      if (phone() && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else download(file);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") alert(t().chapter.saveError);
    } finally {
      saving = "";
    }
  }

  async function saveAll() {
    const start = index;
    const files: File[] = [];
    try {
      for (let i = 0; i < cards.length; i++) {
        saving = { i: i + 1, n: cards.length };
        index = i;
        await new Promise((r) => setTimeout(r, 120));
        files.push(await capture());
      }
      if (phone() && navigator.canShare?.({ files })) await navigator.share({ files });
      else
        for (const f of files) {
          download(f);
          await new Promise((r) => setTimeout(r, 400));
        }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") alert(t().chapter.saveError);
    } finally {
      index = start;
      saving = "";
    }
  }

  const spines = $derived(finishOrder.slice(0, 60));
</script>

<svelte:window onkeydown={onKey} />

<div class="overlay" role="dialog" aria-modal="true" aria-label={t().story.open}>
  <div class="frame">
    <div class="top">
      <div class="progress" aria-hidden="true">
        {#each cards as _, i}<span class:done={i <= index}></span>{/each}
      </div>
      <button class="icon" bind:this={closeBtn} onclick={onclose} aria-label={S.close}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      </button>
    </div>

    <div class="stage">
    <button class="icon nav prev" onclick={() => go(-1)} disabled={index === 0} aria-label={S.prev}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="card theme-{current}" class:capturing bind:this={card} onpointerdown={down} onpointerup={up} aria-live="polite">
      <div class="inner">
      <p class="brand serif"><span>{data.all ? t().all.option : data.year} · {t().app.brand}</span>{#if current !== "outro"}<span class="site">{host}</span>{/if}</p>

      {#if current === "intro"}
        <div class="body intro">
          <h2 class="serif hero">
            {#if data.all}{@const h = t().all.hero(data.user.name)}{h[0].trim()} <em>{h[1].trim()}</em> {h[2].trim()}
            {:else}{@const h = t().app.hero(data.user.name)}{h[0]} <em>{data.year}</em> {h[1]}{/if}
          </h2>
          <p class="sub hint">{S.hint}</p>
        </div>
        <div class="spines" aria-hidden="true">
          {#each spines as b, i}<span style:background={clothFor(b.bookId)} style:height="{40 + ((b.pages ?? 300) / 10) % 45 + (i % 3) * 6}%"></span>{/each}
        </div>
      {:else if current === "numbers"}
        <div class="body numbers">
          <p class="big serif num">{num(g.books)}</p>
          <p class="unit">{S.books(g.books)}</p>
          <p class="mid serif num">{num(g.pages)}</p>
          <p class="unit">{S.pages(g.pages)}</p>
          <p class="mid serif num">{num(g.hours)}</p>
          <p class="unit">{S.hours}</p>
        </div>
      {:else if current === "rhythm"}
        {@const bars = data.all ? g.years.map((y) => ({ label: `’${String(y.year).slice(2)}`, v: y.books })) : recap.rhythm.perMonth.map((m, i) => ({ label: t().monthsShort[i].slice(0, 1), v: m.books }))}
        {@const max = Math.max(1, ...bars.map((b) => b.v))}
        <div class="body">
          <p class="say serif">
            {#if data.all && g.busiestYear}<Lead parts={t().all.rhythmLead(g.busiestYear.year, g.busiestYear.books)} />
            {:else if busiestMonth}<Lead parts={S.month(t().months[MONTHS.indexOf(busiestMonth.label)], busiestMonth.books)} />{/if}
          </p>
          <div class="bars" aria-hidden="true">
            {#each bars as b}<span class="bar"><i style:height="{(b.v / max) * 100}%" class:top={b.v === max}></i><small>{b.label}</small></span>{/each}
          </div>
        </div>
      {:else if current === "favourites"}
        <div class="body">
          <p class="say serif">{S.favourites(fives.length)}</p>
          <div class="covers" class:many={favourites.length > 4}>
            {#each favourites.slice(0, 9) as b}<Cover book={b} width={200} link={false} />{/each}
          </div>
        </div>
      {:else if current === "genres"}
        <div class="body">
          <p class="say serif">{S.genres}</p>
          <ol class="ranked">
            {#each recap.genres.top.slice(0, 3) as [name, count], i}
              <li><span class="rank serif">{i + 1}</span><span class="gname serif">{genreName(name)}</span><span class="gcount num">{t().common.books(count)}</span></li>
            {/each}
          </ol>
          {#if recap.genres.variety != null}<p class="sub">{S.variety(t().genres.variety(recap.genres.variety))}</p>{/if}
        </div>
      {:else if current === "authors"}
        <div class="body">
          <p class="big serif num">{num(authors.countries.length)}</p>
          <p class="say serif"><Lead parts={S.authors(authors.countries.length, pct(authors.genderBooks.female / knownGender))} /></p>
        </div>
      {:else if current === "languages"}
        <div class="body">
          <p class="big serif num">{num(langs.readIn.length)}</p>
          <p class="say serif"><Lead parts={S.languages(langs.readIn.length, pct(langs.translated / langs.known))} /></p>
        </div>
      {:else if current === "colour" && palette}
        <div class="body">
          <p class="say serif"><Lead parts={t().palette.mostly(nameOf(palette.swatches[0].name))} /></p>
          <div class="colours" aria-hidden="true">{#each palette.strip as s}<span style:background={s.colour}></span>{/each}</div>
          <div class="swatches" aria-hidden="true">{#each palette.swatches.slice(0, 5) as w}<span style:background={w.colour} style:flex-grow={Math.max(w.share, 0.08)}></span>{/each}</div>
        </div>
      {:else if current === "bingo"}
        {@const parts = S.bingo(recap.bingo.filled, recap.bingo.bingos)}
        <div class="body">
          <p class="say serif">{t().titles.bingo}</p>
          <div class="minibingo" aria-hidden="true">
            {#each recap.bingo.squares as s}<span class:on={s.filled} class:line={s.inBingo} class:free={s.id === "free"}></span>{/each}
          </div>
          <p class="mid serif">{parts[0]}</p>
          <p class="unit">{parts[1]}</p>
        </div>
      {:else if current === "persona"}
        <div class="body">
          <p class="sub">{data.all ? S.personaAll : S.persona}</p>
          <p class="persona serif">{persona[0]}</p>
          <p class="say serif small-say">{persona[1]}</p>
        </div>
      {:else if current === "outro"}
        <div class="body outro">
          <p class="sub">{S.outro}</p>
          <p class="host serif">{host}</p>
          <p class="sub">{S.outroSub}</p>
        </div>
      {/if}
      </div>
    </div>
    <button class="icon nav next" onclick={() => go(1)} disabled={index === cards.length - 1} aria-label={S.next}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    </div>

    {#if current === "outro"}<p class="coffee-note"><a href="https://buymeacoffee.com/gerardasbeq" target="_blank" rel="noopener">☕ {t().support.small}</a></p>{/if}

    <div class="controls">
      <button class="btn light" onclick={saveOne} disabled={!!saving}>{saving === "one" ? S.saving : S.save}</button>
      <button class="btn ghost light-ghost" onclick={saveAll} disabled={!!saving}>{typeof saving === "object" ? S.savingAll(saving.i, saving.n) : S.shareAll}</button>
    </div>
  </div>
</div>

<style>
  .overlay { position: fixed; inset: 0; z-index: 50; background: #222; display: grid; place-items: center; overscroll-behavior: contain; }
  .frame { --w: min(100vw, calc((100dvh - 7rem) * 9 / 16), 480px); width: var(--w); display: grid; gap: 0.6rem; }
  .top { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0.75rem; padding: 0 0.5rem; }
  .progress { display: flex; gap: 4px; }
  .progress span { flex: 1; height: 3px; background: rgb(255 255 255 / 0.25); }
  .progress span.done { background: white; }
  .icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 0; background: rgb(255 255 255 / 0.1); color: white; cursor: pointer; }
  .icon:hover:not(:disabled) { background: rgb(255 255 255 / 0.2); }
  .icon:disabled { opacity: 0.3; cursor: default; }
  .controls { display: flex; justify-content: center; align-items: center; gap: 0.5rem; padding: 0 0.5rem; flex-wrap: wrap; }
  .controls .btn { padding: 0.5rem 1rem; font-size: 0.88rem; }
  .light { background: white; color: var(--ink); border-color: white; }
  .controls .light-ghost { background: transparent; color: white; border-color: rgb(255 255 255 / 0.45); }
  .controls .light-ghost:hover:not(:disabled), .controls .light:hover:not(:disabled) { background: var(--accent); border-color: var(--accent); color: white; }
  .stage { position: relative; }
  .nav { position: absolute; top: 50%; translate: 0 -50%; }
  .nav.prev { right: calc(100% + 1rem); }
  .nav.next { left: calc(100% + 1rem); }
  @media (max-width: 640px) { .nav { display: none; } }
  @media (max-width: 480px) { .frame { --w: min(100vw, calc((100dvh - 7.5rem) * 9 / 16)); } }

  /* The card itself: everything inside is sized in container units so the saved image matches. */
  .card {
    position: relative;
    width: var(--w);
    aspect-ratio: 9 / 16;
    container-type: inline-size;
    overflow: hidden;
    user-select: none;
    touch-action: pan-y;
    cursor: pointer;
    background: var(--bg);
    color: var(--fg);
  }
  /* Padding lives here, not on the card, so cqw always means 1% of the full card width. */
  .inner { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; padding: 9cqw 8cqw; }
  /* Same three colours as the page: paper, blue and black cards, with red as the accent. */
  .theme-intro, .theme-rhythm, .theme-authors, .theme-colour { --bg: var(--paper); --fg: #000; --soft: #3d3d3d; --hl: var(--blue); --bar: #000; }
  .theme-numbers, .theme-languages, .theme-persona { --bg: var(--blue); --fg: #fff; --soft: rgb(255 255 255 / 0.8); --hl: #fff; }
  .theme-favourites, .theme-bingo, .theme-outro { --bg: #000; --fg: #fff; --soft: rgb(255 255 255 / 0.72); --hl: #fff; }
  .theme-genres { --bg: var(--red); --fg: #fff; --soft: rgb(255 255 255 / 0.85); --hl: #fff; }
  .theme-intro { --hl: #000; }
  .theme-outro { --hl: var(--red); }
  /* The recurring red circle, on the first card and the persona card. */
  .theme-intro::before, .theme-persona::before {
    content: "";
    position: absolute;
    border-radius: 50%;
    background: var(--red);
  }
  .theme-intro::before { width: 52cqw; height: 52cqw; top: 14cqw; inset-inline-end: -12cqw; }
  .theme-persona::before { width: 60cqw; height: 60cqw; bottom: -18cqw; inset-inline-end: -18cqw; }

  .brand { margin: 0; display: flex; justify-content: space-between; gap: 3cqw; font-size: 3.6cqw; font-style: italic; font-weight: 600; color: var(--soft); }
  /* The site's address on every card except the last, which shows it large. */
  .brand .site { font-style: normal; font-weight: 700; color: var(--fg); }
  .body { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 2cqw; min-height: 0; }
  .body p { margin: 0; }
  .hero { margin: 0; font-size: 12.5cqw; line-height: 0.95; font-weight: 700; letter-spacing: -0.01em; text-transform: uppercase; }
  .hero em { font-style: normal; font-weight: 300; color: var(--hl); }
  .sub { font-size: 4.3cqw; color: var(--soft); line-height: 1.35; }
  .big { font-size: 30cqw; line-height: 0.9; font-weight: 700; letter-spacing: -0.03em; }
  .mid { font-size: 15cqw; line-height: 0.95; font-weight: 700; margin-top: 4cqw !important; }
  .unit { font-size: 5cqw; color: var(--soft); }
  .say { font-size: 8cqw; line-height: 1.15; font-weight: 420; }
  .say :global(strong) { font-weight: 700; color: var(--hl); }
  .small-say { font-size: 5.6cqw; color: var(--soft); }
  .persona { font-size: 13cqw; line-height: 1; font-weight: 700; font-style: italic; color: var(--hl); margin: 2cqw 0 4cqw !important; }
  .spines { display: flex; align-items: flex-end; gap: 0.6cqw; height: 34cqw; border-bottom: 2.6cqw solid #000; margin: 0 -2cqw; }
  .spines span { flex: 1; box-shadow: inset 0 0 0 0.4cqw #000; }
  .bars { display: flex; align-items: flex-end; gap: 1.4cqw; height: 55cqw; margin-top: 8cqw; }
  .bar { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 1.5cqw; }
  .bar i { width: 100%; min-height: 0.8cqw; background: var(--bar, #fff); }
  .bar i.top { background: var(--red); }
  .bar small { font-size: 3.2cqw; color: var(--soft); }
  .covers { display: grid; grid-template-columns: repeat(2, 1fr); gap: 3cqw; margin-top: 5cqw; }
  .covers.many { grid-template-columns: repeat(3, 1fr); }
  .covers :global(.cover) { width: 100% !important; box-shadow: 1.5cqw 1.5cqw 0 rgb(255 255 255 / 0.9); }
  .covers :global(.fallback) { font-size: 3.4cqw; }
  .ranked { list-style: none; margin: 6cqw 0 4cqw; padding: 0; display: grid; gap: 5cqw; }
  .ranked li { display: grid; grid-template-columns: 9cqw 1fr; align-items: baseline; column-gap: 3cqw; }
  .rank { font-size: 9cqw; font-weight: 300; color: var(--soft); }
  .gname { font-size: 10cqw; font-weight: 700; line-height: 1; text-transform: uppercase; }
  .gcount { grid-column: 2; font-size: 4.2cqw; color: var(--soft); }
  .colours { display: flex; height: 40cqw; overflow: hidden; margin-top: 6cqw; border: 0.6cqw solid #000; }
  .colours span { flex: 1 1 0; min-width: 0; }
  .swatches { display: flex; gap: 1.5cqw; height: 12cqw; margin-top: 3cqw; }
  .swatches span { flex-basis: 0; box-shadow: inset 0 0 0 0.6cqw #000; }
  .minibingo { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2cqw; width: 70%; margin: 6cqw 0 4cqw; }
  .minibingo span { aspect-ratio: 1; box-shadow: inset 0 0 0 0.6cqw rgb(255 255 255 / 0.35); }
  .minibingo span.on { background: var(--blue); box-shadow: none; }
  .minibingo span.line { background: var(--red); border-radius: 50%; }
  .minibingo span.free { background: #fff; }
  .outro { align-items: flex-start; }
  .capturing .hint { visibility: hidden; }
  .coffee-note { margin: 0; text-align: center; font-size: 0.88rem; }
  .coffee-note a { color: #fff; }
  .host { font-size: 10cqw; font-weight: 700; color: var(--hl); overflow-wrap: anywhere; line-height: 1.05; }
  @media (prefers-reduced-motion: no-preference) { .card:not(.capturing) .body { animation: in 0.25s ease-out; } }
  @keyframes in { from { opacity: 0; transform: translateY(1.5cqw); } }
</style>
