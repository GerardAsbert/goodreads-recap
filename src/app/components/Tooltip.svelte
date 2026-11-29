<script lang="ts">
  import { tip } from "../lib/ui.svelte";
  let w = $state(0);
  let h = $state(0);
  const left = $derived(Math.min(Math.max(tip.x - w / 2, 8), (typeof window !== "undefined" ? window.innerWidth : 1000) - w - 8));
  // Above the pointer when it fits, otherwise below it.
  const above = $derived(tip.y - 12 - h >= 8);
</script>

{#if tip.show}
  <div class="tip" class:below={!above} role="tooltip" bind:clientWidth={w} bind:clientHeight={h} style:left="{left}px" style:top="{above ? tip.y - 12 : tip.yBelow}px">
    {@html tip.html}
  </div>
{/if}

<style>
  .tip {
    position: fixed;
    z-index: 50;
    transform: translateY(-100%);
    max-width: 280px;
    padding: 0.55rem 0.7rem;
    background: var(--tip-bg);
    color: var(--tip-fg);
    border-radius: 6px;
    font-size: 0.82rem;
    line-height: 1.35;
    pointer-events: none;
    box-shadow: var(--shadow-pop);
  }
  .tip.below { transform: none; }
  .tip :global(b) { font-weight: 650; }
  .tip :global(.dim) { color: var(--tip-dim); }
</style>
