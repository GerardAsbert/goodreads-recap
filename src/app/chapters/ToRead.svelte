<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import Facts from "../components/Facts.svelte";
  import Cover from "../components/Cover.svelte";
  import Stamp from "../components/Stamp.svelte";
  import BookLine from "../components/BookLine.svelte";
  import Lead from "./Lead.svelte";
  import { t, num, genreName } from "../i18n/index.svelte";
  import type { NextReason } from "../stats/extras";

  let { recap, data, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const r = $derived(recap.toRead);
  const L = $derived(t().toRead);
  const N = $derived(t().next);
  const reasonText = (r: NextReason) =>
    r.kind === "series" ? N.series(r.series, r.after)
    : r.kind === "author" ? N.author(r.author, r.avg, r.count)
    : r.kind === "genre" ? N.genre(genreName(r.genre), r.count, r.avg)
    : r.kind === "loved" ? N.loved(r.avg)
    : N.waiting(t().date(r.since, true));
  const leadParts = $derived(
    data.all && r.toReadTotal ? t().all.toReadLead(r.toReadTotal) : r.net == null ? [L.fallback] : r.net > 0 ? L.grew(r.net, r.added ?? 0, r.read) : r.net < 0 ? L.shrank(r.read, r.added ?? 0) : L.even(r.read)
  );
</script>

<Chapter {n} id="to-read" title={t().titles.toRead}>
  {#snippet lead()}<Lead parts={leadParts} />{/snippet}

  <Facts items={[
    ...(r.added != null ? [{ value: num(r.added), label: L.added(data.year) }] : []),
    ...(r.toReadTotal != null ? [{ value: num(r.toReadTotal), label: L.waiting }] : []),
    { value: num(r.patient), label: L.patient },
  ]} />

  {#if r.waits.length}
    <Figure title={L.wait} note={L.waitNote}>
      <ul class="waits">
        {#each r.waits as w, i}
          <li>
            <BookLine book={w.book}>{L.addedOn(t().date(w.book.dateAdded, true))}</BookLine>
            <Stamp tilt={i % 2 ? 3 : -3}>{L.waited(w.days)}</Stamp>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if r.longestWait}
    {@const w = r.longestWait}
    <Figure title={L.nudge}>
      <div class="nudge">
        <Cover book={w.book} width={84} />
        <div class="nudge-text">
          <p class="nudge-title serif"><a href={w.book.url} target="_blank" rel="noopener">{w.book.title}</a></p>
          <p class="muted small">{w.book.author}</p>
          <p class="small">{L.nudgeSince(t().date(w.book.dateAdded, true))}</p>
          <p class="nudge-hint serif">{L.nudgeText}</p>
        </div>
        <Stamp tilt={-4}>{L.stillWaiting(w.days)}</Stamp>
      </div>
    </Figure>
  {/if}

  {#if recap.readNext.length}
    <Figure title={N.title} note={N.note}>
      <ol class="next">
        {#each recap.readNext as pick, i}
          <li>
            <span class="rank serif num" aria-hidden="true">{i + 1}</span>
            <Cover book={pick.book} width={60} />
            <div class="pick">
              <p class="pick-title serif"><a href={pick.book.url} target="_blank" rel="noopener">{pick.book.title}</a></p>
              <p class="small muted">{pick.book.author}</p>
              <ul class="why">{#each pick.reasons as reason}<li>{reasonText(reason)}</li>{/each}</ul>
            </div>
          </li>
        {/each}
      </ol>
    </Figure>
  {/if}

  {#if r.dnf && r.dnf.length}
    <Figure title={L.dnf} note={L.dnfNote}>
      <div class="covers">{#each r.dnf as b}<Cover book={b} width={56} />{/each}</div>
    </Figure>
  {/if}

  {#if r.favShelf && r.favourites.length}
    <Figure title={L.favourites(r.favShelf.name)} note={L.favouritesNote}>
      <div class="covers">{#each r.favourites as b}<Cover book={b} width={72} />{/each}</div>
    </Figure>
  {/if}
</Chapter>

<style>
  .waits { list-style: none; padding: 0; margin: 0; display: grid; gap: 1.2rem; max-width: 40rem; }
  .waits li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 1rem; }
  @media (max-width: 480px) { .waits li { grid-template-columns: 1fr; justify-items: start; } }
  .nudge { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 1.1rem; align-items: center; max-width: 40rem; }
  .nudge p { margin: 0; }
  .nudge-text { display: grid; gap: 0.2rem; }
  .nudge-title { font-weight: 650; font-size: 1.2rem; line-height: 1.2; }
  .nudge-title a { color: var(--ink); text-decoration: none; }
  .nudge-title a:hover { text-decoration: underline; }
  .nudge-hint { font-style: italic; margin-top: 0.35rem !important; }
  @media (max-width: 480px) { .nudge { grid-template-columns: auto minmax(0, 1fr); } .nudge :global(.stamp) { grid-column: 1 / -1; justify-self: start; } }
  .next { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: 1.4rem 2.5rem; }
  .next > li { display: grid; grid-template-columns: 1.6rem auto minmax(0, 1fr); gap: 0.9rem; align-items: start; }
  .rank { font-size: 1.6rem; font-style: italic; font-weight: 300; color: var(--c1); line-height: 1; padding-top: 0.1rem; }
  .pick p { margin: 0; }
  .pick-title { font-weight: 650; font-size: 1.08rem; line-height: 1.2; }
  .pick-title a { color: var(--ink); text-decoration: none; }
  .pick-title a:hover { text-decoration: underline; }
  .why { list-style: none; margin: 0.45rem 0 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.86rem; }
  .why li { position: relative; padding-inline-start: 1.1rem; }
  .why li::before { content: ""; position: absolute; inset-inline-start: 0.1rem; top: 0.42em; width: 0.45rem; height: 0.25rem; border-left: 2px solid var(--c3); border-bottom: 2px solid var(--c3); transform: rotate(-45deg); }
  .covers { display: flex; flex-wrap: wrap; gap: 0.75rem; }
</style>
