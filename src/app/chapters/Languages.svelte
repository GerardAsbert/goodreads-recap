<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import HBars from "../components/HBars.svelte";
  import Split from "../components/Split.svelte";
  import { pct } from "../lib/ui.svelte";

  let { recap, data }: { recap: Recap; data: RecapData } = $props();
  const l = $derived(recap.languages);
  const share = $derived(l.known ? l.translated / l.known : null);
  const maxFlow = $derived(Math.max(1, ...l.flows.map((f) => f.count)));
</script>

<Chapter n={6} id="languages" title="Languages and translation">
  {#snippet lead()}
    {#if l.readIn.length}
      You read in <strong>{l.readIn.length} {l.readIn.length === 1 ? "language" : "languages"}</strong>{#if share != null}, and <strong>{pct(share)}</strong> of your books were translations{/if}.
    {:else}
      The language of each edition couldn't be loaded from Goodreads this time.
    {/if}
  {/snippet}

  {#if l.readIn.length}
    <div class="two">
      <Figure title="The language you read in" note="The language of the edition on your shelf.">
        <HBars data={l.readIn.map(([lang, n]) => ({ label: lang, value: n }))} color="var(--c1)" />
      </Figure>
      {#if l.known}
        <Figure title="Original or translated" note="Estimated by comparing your edition's language with the languages the author writes in (Wikidata).">
          <Split parts={[{ label: "Read in the original", value: l.inOriginal, color: "var(--c1)" }, { label: "Translated", value: l.translated, color: "var(--c2)" }]} />
        </Figure>
      {/if}
    </div>
  {/if}

  {#if l.flows.length}
    <Figure title="Where your translations came from">
      <ul class="flows">
        {#each l.flows as f}
          <li>
            <span class="from">{f.from}</span>
            <span class="arrow" style:--w="{(f.count / maxFlow) * 100}%" aria-hidden="true"><i></i></span>
            <span class="to">{f.to}</span>
            <span class="n num">{f.count}</span>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if l.originals.length > 1}
    <Figure title="Original languages of everything you read">
      <HBars data={l.originals.map(([lang, n]) => ({ label: lang, value: n }))} color="var(--c4)" />
    </Figure>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .flows { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6rem; max-width: 640px; }
  .flows li { display: grid; grid-template-columns: 8rem 1fr 8rem 2rem; align-items: center; gap: 0.75rem; }
  .from { text-align: right; }
  .arrow { position: relative; height: 12px; }
  .arrow i { position: absolute; left: 0; top: 50%; height: 4px; width: var(--w); min-width: 24px; transform: translateY(-50%); background: var(--c2); border-radius: 2px; }
  .arrow i::after { content: ""; position: absolute; right: -2px; top: 50%; transform: translateY(-50%); border: 6px solid transparent; border-left: 9px solid var(--c2); border-right: 0; }
  .n { font-weight: 650; text-align: right; }
  @media (max-width: 560px) { .flows li { grid-template-columns: 5.5rem 1fr 5.5rem 1.5rem; gap: 0.4rem; font-size: 0.9rem; } }
</style>
