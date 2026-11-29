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
  import { t, num } from "../i18n/index.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const r = $derived(recap.toRead);
  const L = $derived(t().toRead);
  const leadParts = $derived(
    data.all && r.toReadTotal ? t().all.toReadLead(r.toReadTotal) : r.net == null ? [L.fallback] : r.net > 0 ? L.grew(r.net, r.added ?? 0, r.read) : r.net < 0 ? L.shrank(r.read, r.added ?? 0) : L.even(r.read)
  );
</script>

<Chapter n={9} id="to-read" title={t().titles.toRead}>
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
  .covers { display: flex; flex-wrap: wrap; gap: 0.75rem; }
</style>
