<script lang="ts">
  import { siteHost } from "../lib/site";
  // Story mode: the recap as a few phone-sized cards (9:16) you can tap through and save as images.
  import { onMount, tick } from "svelte";
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import { MONTHS, pubYear, maxBy } from "../stats/util";
  import { yearPalette, type YearPalette, type ColourName } from "../lib/palette";
  import { clothFor } from "../lib/ui.svelte";
  import { t, num, pct, stars, genreName, countryName, endonym } from "../i18n/index.svelte";
  import type { FriendMatch } from "../chapters/Friends.svelte";
  import Cover from "./Cover.svelte";
  import StoryMap from "./StoryMap.svelte";
  import Pile from "./Pile.svelte";
  import PersonaArt from "./PersonaArt.svelte";
  import Lead from "../chapters/Lead.svelte";

  let { recap, data, friend = null, onclose }: { recap: Recap; data: RecapData; friend?: FriendMatch | null; onclose: () => void } = $props();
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

  // Authors map: every author country in blue, the most common one in red.
  const authorFills = $derived(new Map(authors.countries.filter((c) => c.iso).map((c, i) => [c.iso!, i === 0 ? "var(--red)" : "var(--blue)"])));
  const topCountry = $derived(authors.countries[0] ?? null);

  // Places map: a dot per country the stories are set in, bigger for more books.
  const settings = $derived(recap.genres.settingCountries);
  const settingDots = $derived.by(() => {
    const max = Math.max(1, ...settings.map((c) => c.books.length));
    return settings.map((c) => ({ iso: c.iso, r: 9 + 22 * Math.sqrt(c.books.length / max), fill: "var(--red)", ring: "#000" }));
  });
  const realPlaces = $derived(recap.genres.placeNames.filter((p) => p.real && !settings.some((c) => c.name === p.name)).slice(0, 5));
  const invented = $derived(recap.genres.placeNames.filter((p) => !p.real));

  // Languages, each written in its own name and sized by how much you read in it.
  const langWords = $derived.by(() => {
    const rows = langs.readIn.filter(([l]) => l).slice(0, 5) as [string, number][];
    const top = rows[0]?.[1] ?? 1;
    return rows.map(([l, n]) => {
      const word = endonym(l);
      // Big for the main language, smaller for the rest, and never wider than the card.
      const size = Math.min(18 * Math.sqrt(n / top), 84 / (word.length * 0.6));
      return { word, n, size: Math.max(size, 6.5) };
    });
  });

  // The pile of books, as tall as it would really be next to an everyday object.
  const stackLabel = $derived(g.stackCm >= 100 ? `${num(g.stackCm / 100, 2)} m` : `${num(Math.round(g.stackCm))} cm`);
  const stackCompare = $derived(t().glance.compare(g.stackComparison.kind, g.stackComparison.ratio, t().glance.things[g.stackComparison.thing]));

  // Hot take: the book where you and the Goodreads crowd disagreed most.
  const take = $derived.by(() => {
    const c = recap.critic;
    const best = maxBy([c.lovedMore, c.lovedLess].filter((x): x is NonNullable<typeof x> => !!x), (x) => Math.abs(x.diff));
    return best && Math.abs(best.diff) >= 0.75 ? best : null;
  });

  // Time machine: when each book was first published, on a scale that gives old centuries less room.
  const timeline = $derived.by(() => {
    const now = data.all ? new Date().getUTCFullYear() : data.year;
    const dated = data.books
      .map((b) => ({ b, y: pubYear(b, data.details[b.bookId]?.firstPublished) }))
      .filter((x): x is { b: (typeof data.books)[number]; y: number } => x.y != null && x.y <= now);
    if (dated.length < 3) return null;
    const ys = dated.map((d) => d.y);
    const oldest = dated.reduce((a, d) => (d.y < a.y ? d : a));
    const newest = dated.reduce((a, d) => (d.y > a.y ? d : a));
    if (newest.y - oldest.y < 20) return null;
    const ageMax = Math.sqrt(now - oldest.y + 1);
    const x = (y: number) => 100 * (1 - Math.sqrt(now - y + 1) / ageMax);
    // Stack the dots in columns; shrink them until the tallest column fits.
    let d = 4, cols: number[] = [];
    for (let i = 0; i < 6; i++) {
      cols = new Array(Math.ceil(100 / d) + 1).fill(0);
      for (const y of ys) cols[Math.min(cols.length - 1, Math.round(x(y) / d))]++;
      if (Math.max(...cols) * d <= 46) break;
      d *= 0.82;
    }
    const seen = new Array(cols.length).fill(0);
    const dots = [...ys].sort((a, b) => a - b).map((y) => {
      const c = Math.min(cols.length - 1, Math.round(x(y) / d));
      return { cx: Math.min(100 - d / 2, Math.max(d / 2, c * d)), cy: 50 - d / 2 - seen[c]++ * d, y };
    });
    const ticks = [-500, 0, 1000, 1500, 1800, 1900, 1950, 2000]
      .filter((y) => y > oldest.y && y < now - 5)
      .map((y) => ({ y, x: x(y) }))
      .filter((tk, i, all) => all.slice(i + 1).every((o) => o.x - tk.x > 14) && tk.x > 12 && tk.x < 86);
    return { dots, d, oldest, newest, span: newest.y - oldest.y, ticks, now };
  });
  /** books.decade() already writes negative years as "500 BC". */
  const yearLabel = (y: number) => (y < 0 ? t().books.decade(y) : String(y));

  // Publishing house of the year: its name as big as fits, its covers, the runners-up, the indie share.
  const houseTop = $derived(recap.publishers?.top ?? null);
  const houseSize = $derived(houseTop ? Math.max(7.5, Math.min(15, 84 / (houseTop.name.length * 0.56))) : 15);

  type CardId = "intro" | "numbers" | "rhythm" | "favourites" | "hottake" | "genres" | "house" | "authors" | "places" | "languages" | "time" | "colour" | "bingo" | "friend" | "persona" | "outro";
  const cards = $derived(
    ([
      "intro",
      "numbers",
      (data.all ? g.years.length > 1 : !!busiestMonth) && "rhythm",
      favourites.length && "favourites",
      take && "hottake",
      recap.genres.top.length >= 2 && "genres",
      houseTop && "house",
      authors.countries.length && knownGender >= 3 && "authors",
      settings.length >= 2 && "places",
      langs.readIn.length && langs.known >= 3 && "languages",
      timeline && "time",
      palette && palette.strip.length >= 3 && "colour",
      "bingo",
      friend && friend.shared.length > 0 && "friend",
      "persona",
      "outro",
    ] as (CardId | false | 0 | null | undefined)[]).filter((c): c is CardId => !!c)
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
          <div class="pair">
            <div><p class="mid serif num">{num(g.pages)}</p><p class="unit">{S.pages(g.pages)}</p></div>
            <div><p class="mid serif num">{num(g.hours)}</p><p class="unit">{S.hours}</p></div>
          </div>
          <div class="pile"><Pile books={data.books} cm={g.stackCm} thing={g.stackComparison.thing} cut="var(--blue)" /></div>
          <p class="pile-cap"><strong class="serif">{stackLabel}</strong> {t().glance.stack}</p>
          <p class="unit">{stackCompare}</p>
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
          <div class="covers" class:many={favourites.length > 2}>
            {#each favourites.slice(0, 6) as b}<Cover book={b} width={200} link={false} />{/each}
          </div>
        </div>
      {:else if current === "hottake" && take}
        {@const b = take.book}
        <div class="body hottake">
          <p class="say serif">{take.diff > 0 ? t().critic.lovedIt : t().critic.everyoneButYou}</p>
          <div class="take">
            <div class="take-cover"><Cover book={b} width={240} link={false} /></div>
            <div class="take-meta">
              <p class="take-title serif">{b.title}</p>
              <p class="unit">{b.author}</p>
            </div>
          </div>
          <div class="versus">
            {#each [[t().friends.you, b.rating!, true], ["Goodreads", b.avgRating!, false]] as [who, r, mine]}
              <div class="vs-row" class:mine>
                <span class="vs-who">{who}</span>
                <span class="vs-track"><i style:width="{(Number(r) / 5) * 100}%"></i></span>
                <span class="vs-val serif num">{stars(Number(r), mine ? undefined : 2)}</span>
              </div>
            {/each}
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
      {:else if current === "house" && houseTop}
        {@const pub = recap.publishers!}
        <div class="body house">
          <p class="sub">{data.all ? S.houseAll : S.house}</p>
          <p class="house-name serif" style:font-size="{houseSize}cqw">{houseTop.name}</p>
          <p class="unit">{num(houseTop.books.length)} {S.books(houseTop.books.length)}</p>
          <div class="house-covers">{#each houseTop.books.slice(0, 4) as b}<Cover book={b} width={160} link={false} />{/each}</div>
          {#if pub.houses.length > 1}
            <ol class="runners">
              {#each pub.houses.slice(1, 3) as h, i}<li><span class="num rank">{i + 2}</span><span class="rn">{h.name}</span><span class="num">{num(h.books.length)}</span></li>{/each}
            </ol>
          {/if}
          {#if pub.indieShare != null}
            <div class="indie-bar"><i style:width="{pub.indieShare * 100}%"></i></div>
            <p class="unit"><Lead parts={S.indieLine(pct(pub.indieShare))} /></p>
          {/if}
        </div>
      {:else if current === "authors"}
        <div class="body">
          <p class="say serif"><Lead parts={S.authors(authors.countries.length, pct(authors.genderBooks.female / knownGender))} /></p>
          <div class="map"><StoryMap fills={authorFills} land="#dcdad3" stroke="var(--paper)" /></div>
          {#if topCountry}
            <p class="map-key"><i class="key-dot"></i>{countryName(topCountry.name, topCountry.alpha2)}: {t().common.authors(topCountry.authors.length)}</p>
          {/if}
        </div>
      {:else if current === "places"}
        <div class="body">
          <p class="say serif"><Lead parts={S.places(settings.length)} /></p>
          <div class="map"><StoryMap dots={settingDots} land="#3a3a3a" stroke="#000" /></div>
          {#if realPlaces.length}<p class="chips">{#each realPlaces as p}<span>{p.name}</span>{/each}</p>{/if}
          {#if invented.length}
            <p class="unit invented">{S.invented(invented.length)}</p>
            <p class="chips made-up">{#each invented.slice(0, 4) as p}<span>{p.name}</span>{/each}</p>
          {/if}
        </div>
      {:else if current === "languages"}
        <div class="body">
          <ul class="langs">
            {#each langWords as w, i}
              <li class:first={i === 0}><span class="lang-word serif" style:font-size="{w.size}cqw">{w.word}</span><span class="lang-n num">{num(w.n)}</span></li>
            {/each}
          </ul>
          <p class="say serif small-say"><Lead parts={S.languages(langs.readIn.length, pct(langs.translated / langs.known))} /></p>
        </div>
      {:else if current === "time" && timeline}
        {@const tl = timeline}
        <div class="body">
          <p class="say serif"><Lead parts={S.span(tl.span)} /></p>
          <svg class="timeline" viewBox="-2 0 104 62" aria-hidden="true">
            {#each tl.dots as dot}<circle cx={dot.cx} cy={dot.cy} r={tl.d * 0.42} fill={dot.y === tl.oldest.y || dot.y === tl.newest.y ? "#000" : "#fff"} />{/each}
            <rect x="-2" y="50" width="104" height="1.4" fill="#fff" />
            {#each tl.ticks as tk}
              <rect x={tk.x - 0.3} y="50" width="0.6" height="3" fill="#fff" />
              <text x={tk.x} y="58" text-anchor="middle">{tk.y}</text>
            {/each}
          </svg>
          <div class="ends">
            <div><p class="unit">{t().books.oldest}</p><p class="end-year serif num">{yearLabel(tl.oldest.y)}</p><p class="end-title">{tl.oldest.b.title}</p></div>
            <div class="newest"><p class="unit">{t().books.newest}</p><p class="end-year serif num">{yearLabel(tl.newest.y)}</p><p class="end-title">{tl.newest.b.title}</p></div>
          </div>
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
      {:else if current === "friend" && friend}
        {@const f = friend}
        <div class="body friend">
          <svg class="ring" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="50" fill="none" stroke="rgb(255 255 255 / 0.3)" stroke-width="12" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="12" stroke-dasharray="{(f.score / 100) * 314.2} 314.2" transform="rotate(-90 60 60)" />
            <text x="60" y="71" text-anchor="middle" class="serif">{t().friends.ringLabel(f.score)}</text>
          </svg>
          <p class="say serif"><Lead parts={t().friends.lead(f.me, f.them, f.score, f.verdict)} /></p>
          <div class="shared">{#each f.shared.slice(0, 4) as b}<Cover book={b} width={160} link={false} />{/each}</div>
          <p class="unit"><Lead parts={t().friends.common(f.shared.length, f.me, f.mine, f.them, f.theirs)} /></p>
        </div>
      {:else if current === "persona"}
        <div class="body persona-body">
          <p class="sub">{data.all ? S.personaAll : S.persona}</p>
          <p class="persona serif">{persona[0]}</p>
          <p class="say serif small-say">{persona[1]}</p>
        </div>
        <div class="art"><PersonaArt id={recap.persona.main.id} /></div>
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
  /*
    Padding lives here, not on the card, so cqw always means 1% of the full card width.
    Instagram draws its own bar over the top of a story (progress, name) and its reply box over the
    bottom, so text stays out of the top 13% and bottom 15% of the card (the card is 177.8cqw tall).
    Only decoration goes in those strips.
  */
  .card { --safe-top: 23cqw; --safe-bottom: 27cqw; }
  .inner { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; padding: var(--safe-top) 8cqw var(--safe-bottom); }
  /* The intro's shelf of spines is decoration, so it may sit lower. */
  .theme-intro .inner { padding-bottom: 12cqw; }
  /* Same three colours as the page: paper, blue and black cards, with red as the accent. */
  .theme-intro, .theme-rhythm, .theme-authors, .theme-colour, .theme-hottake { --bg: var(--paper); --fg: #000; --soft: #3d3d3d; --hl: var(--blue); --bar: #000; }
  .theme-numbers, .theme-languages, .theme-persona, .theme-house { --bg: var(--blue); --fg: #fff; --soft: rgb(255 255 255 / 0.8); --hl: #fff; }
  .theme-favourites, .theme-bingo, .theme-outro, .theme-places { --bg: #000; --fg: #fff; --soft: rgb(255 255 255 / 0.72); --hl: #fff; }
  .theme-genres, .theme-time, .theme-friend { --bg: var(--red); --fg: #fff; --soft: rgb(255 255 255 / 0.85); --hl: #fff; }
  .theme-hottake { --hl: var(--red); }
  .theme-intro { --hl: #000; }
  .theme-outro { --hl: var(--red); }
  /* The recurring red circle on the first card. (The persona card has its own shapes.) */
  .theme-intro::before {
    content: "";
    position: absolute;
    border-radius: 50%;
    background: var(--red);
  }
  .theme-intro::before { width: 52cqw; height: 52cqw; top: 14cqw; inset-inline-end: -12cqw; }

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
  .minibingo { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2cqw; width: 60%; margin: 5cqw 0 3cqw; }
  .minibingo span { aspect-ratio: 1; box-shadow: inset 0 0 0 0.6cqw rgb(255 255 255 / 0.35); }
  .minibingo span.on { background: var(--blue); box-shadow: none; }
  .minibingo span.line { background: var(--red); border-radius: 50%; }
  .minibingo span.free { background: #fff; }
  .outro { align-items: flex-start; }

  /* Numbers: pages and hours side by side, then the pile of books next to an everyday object. */
  .numbers .big { font-size: 19cqw; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 4cqw; }
  .pair .mid { font-size: 10cqw; margin-top: 2cqw !important; }
  .numbers .pile { margin-top: 5cqw; }
  .pile-cap { margin-top: 2cqw !important; font-size: 4.6cqw; color: var(--soft); }
  .pile-cap strong { font-size: 7.5cqw; font-weight: 700; color: var(--fg); }

  /* Hot take: the cover, then you against the Goodreads average. */
  .hottake .say { font-size: 7.4cqw; }
  .take { display: grid; grid-template-columns: 34cqw 1fr; gap: 5cqw; align-items: end; margin-top: 5cqw; }
  .take-cover :global(.cover) { width: 100% !important; box-shadow: 1.6cqw 1.6cqw 0 #000; }
  .take-title { font-size: 6.2cqw; font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .versus { display: grid; gap: 3.5cqw; margin-top: 8cqw; }
  .vs-row { display: grid; grid-template-columns: 25cqw 1fr 16cqw; align-items: center; gap: 3cqw; font-size: 4.4cqw; }
  .vs-who { font-weight: 600; }
  .vs-track { height: 4.4cqw; background: #e4e2db; }
  .vs-track i { display: block; height: 100%; background: #000; }
  .mine .vs-track i { background: var(--red); }
  .vs-val { font-size: 6cqw; font-weight: 700; text-align: end; }

  /* Publishing house of the year. */
  .house-name { font-weight: 700; line-height: 0.98; letter-spacing: -0.02em; margin: 1.5cqw 0 1.5cqw !important; overflow-wrap: anywhere; }
  .house-covers { display: flex; gap: 3cqw; margin: 4cqw 0 4cqw; }
  .house-covers :global(.cover) { width: 16cqw !important; box-shadow: 1.2cqw 1.2cqw 0 #000; }
  .runners { list-style: none; margin: 0 0 4cqw; padding: 0; display: grid; gap: 1.2cqw; font-size: 4.6cqw; }
  .runners li { display: grid; grid-template-columns: 6cqw 1fr auto; gap: 2cqw; align-items: baseline; padding-bottom: 1.2cqw; border-bottom: 0.4cqw solid rgb(255 255 255 / 0.3); }
  .runners .num { font-size: inherit; font-weight: 600; font-family: var(--sans); line-height: 1.2; }
  .runners .rank { color: var(--soft); }
  .runners .rn { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .indie-bar { height: 3cqw; background: rgb(255 255 255 / 0.25); margin-bottom: 2cqw; }
  .indie-bar i { display: block; height: 100%; background: #fff; }

  /* Maps. */
  .map { margin: 5cqw -3cqw 2cqw; }
  .map-key { display: flex; align-items: center; gap: 2cqw; font-size: 4.4cqw; color: var(--soft); }
  .key-dot { flex: none; width: 3.2cqw; height: 3.2cqw; border-radius: 50%; background: var(--red); }
  .chips { display: flex; flex-wrap: wrap; gap: 1.6cqw; font-size: 3.9cqw; line-height: 1.2; }
  .chips span { padding: 0.9cqw 2.4cqw; border: 0.5cqw solid rgb(255 255 255 / 0.55); }
  .chips.made-up span { background: var(--red); border-color: var(--red); font-style: italic; }
  .invented { margin-top: 3cqw !important; font-size: 4.4cqw; }

  /* Languages, each in its own name. */
  .langs { list-style: none; margin: 0 0 6cqw; padding: 0; display: grid; gap: 1.5cqw; }
  .langs li { display: flex; align-items: baseline; justify-content: space-between; gap: 3cqw; padding-bottom: 1.5cqw; border-bottom: 0.5cqw solid rgb(255 255 255 / 0.35); }
  .lang-word { font-weight: 700; line-height: 1; letter-spacing: -0.01em; overflow-wrap: anywhere; color: var(--soft); }
  .langs li.first .lang-word { color: #fff; }
  .lang-n { flex: none; font-size: 4.4cqw; color: var(--soft); }

  /* Time machine: one dot per book on a line from the oldest to now. */
  .timeline { width: 100%; height: auto; margin-top: 6cqw; overflow: visible; direction: ltr; }
  .timeline text { font-size: 4px; fill: #fff; font-family: var(--sans); }
  .ends { display: flex; justify-content: space-between; gap: 6cqw; margin-top: 3cqw; direction: ltr; }
  .ends > div { max-width: 46%; }
  .ends p { unicode-bidi: plaintext; }
  .ends .newest { text-align: right; }
  .end-year { font-size: 9cqw; font-weight: 700; line-height: 1; margin: 0.5cqw 0 1cqw !important; }
  .end-title { font-size: 4.2cqw; line-height: 1.25; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

  /* Friend match. */
  .friend .ring { width: 40cqw; height: 40cqw; margin-bottom: 3cqw; }
  .friend .ring text { font-size: 28px; font-weight: 700; fill: #fff; font-family: var(--sans); }
  .friend .say { font-size: 7cqw; }
  .shared { display: flex; gap: 3cqw; margin: 5cqw 0 3cqw; }
  .shared :global(.cover) { width: 18cqw !important; box-shadow: 1.2cqw 1.2cqw 0 #000; }

  /* Persona: text at the top, its shapes along the bottom (decoration may run into the safe strip). */
  .persona-body { justify-content: flex-start; padding-top: 4cqw; }
  .art { position: absolute; inset-inline: 0; bottom: 0; z-index: -1; }
  .capturing .hint { visibility: hidden; }
  .coffee-note { margin: 0; text-align: center; font-size: 0.88rem; }
  .coffee-note a { color: #fff; }
  .host { font-size: 10cqw; font-weight: 700; color: var(--hl); overflow-wrap: anywhere; line-height: 1.05; }
  @media (prefers-reduced-motion: no-preference) { .card:not(.capturing) .body { animation: in 0.25s ease-out; } }
  @keyframes in { from { opacity: 0; transform: translateY(1.5cqw); } }
</style>
