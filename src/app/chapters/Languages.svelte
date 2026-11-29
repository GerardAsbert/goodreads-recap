<script lang="ts">
  import type { Recap } from "../stats";
  import type { RecapData } from "../api";
  import Chapter from "../components/Chapter.svelte";
  import Figure from "../components/Figure.svelte";
  import HBars from "../components/HBars.svelte";
  import Split from "../components/Split.svelte";
  import Lead from "./Lead.svelte";
  import { t, num, languageName } from "../i18n/index.svelte";
  import { booksTip } from "../lib/tips";

  let { recap, n }: { recap: Recap; data: RecapData; n: number } = $props();
  const l = $derived(recap.languages);
  const L = $derived(t().languages);
  const share = $derived(l.known ? l.translated / l.known : null);
  const maxFlow = $derived(Math.max(1, ...l.flows.map((f) => f.count)));
</script>

<Chapter {n} id="languages" title={t().titles.languages}>
  {#snippet lead()}{#if l.readIn.length}<Lead parts={L.lead(l.readIn.length, share)} />{:else}{L.leadNone}{/if}{/snippet}

  {#if l.readIn.length}
    <div class="two">
      <Figure title={L.readIn} note={L.readInNote}>
        <HBars data={l.readIn.map(([lang, n]) => ({ label: languageName(lang), value: n }))} color="var(--c1)" />
      </Figure>
      {#if l.known}
        <Figure title={L.originalOr} note={L.originalOrNote}>
          <Split parts={[{ label: L.original, value: l.inOriginal, color: "var(--c1)" }, { label: L.translated, value: l.translated, color: "var(--c2)" }]} />
        </Figure>
      {/if}
    </div>
  {/if}

  {#if l.flows.length}
    <Figure title={L.flows}>
      <ul class="flows">
        {#each l.flows as f}
          <li>
            <span class="from">{languageName(f.from)}</span>
            <span class="arrow" style:--w="{(f.count / maxFlow) * 100}%" aria-hidden="true"><i></i></span>
            <span class="to">{languageName(f.to)}</span>
            <span class="n num">{num(f.count)}</span>
          </li>
        {/each}
      </ul>
    </Figure>
  {/if}

  {#if l.originals.length > 1}
    <Figure title={L.originals}>
      <HBars data={l.originals.map(([lang, n]) => ({ label: languageName(lang), value: n, tip: booksTip(languageName(lang), l.originalBooks[lang]) }))} color="var(--c4)" />
    </Figure>
  {/if}
</Chapter>

<style>
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 2rem 3rem; align-items: start; }
  .flows { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6rem; max-width: 640px; }
  .flows li { display: grid; grid-template-columns: 8rem 1fr 8rem 2rem; align-items: center; gap: 0.75rem; }
  .from { text-align: end; }
  .arrow { position: relative; height: 12px; }
  .arrow i { position: absolute; inset-inline-start: 0; top: 50%; height: 4px; width: var(--w); min-width: 24px; transform: translateY(-50%); background: var(--c2); border-radius: 2px; }
  .arrow i::after { content: ""; position: absolute; inset-inline-end: -2px; top: 50%; transform: translateY(-50%); border: 6px solid transparent; border-inline-start: 9px solid var(--c2); border-inline-end: 0; }
  .n { font-weight: 650; text-align: end; }
  @media (max-width: 560px) { .flows li { grid-template-columns: 5.5rem 1fr 5.5rem 1.5rem; gap: 0.4rem; font-size: 0.9rem; } }
</style>
