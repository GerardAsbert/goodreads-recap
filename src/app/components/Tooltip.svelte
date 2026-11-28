<script lang="ts">
  import { tip } from "../lib/ui.svelte";
  let w = $state(0);
  const left = $derived(Math.min(Math.max(tip.x - w / 2, 8), (typeof window !== "undefined" ? window.innerWidth : 1000) - w - 8));
</script>

{#if tip.show}
  <div class="tip" role="tooltip" bind:clientWidth={w} style:left="{left}px" style:top="{tip.y - 12}px">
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
    background: var(--ink);
    color: var(--paper);
    border-radius: 6px;
    font-size: 0.82rem;
    line-height: 1.35;
    pointer-events: none;
    box-shadow: 0 6px 18px rgb(24 35 63 / 0.25);
  }
  .tip :global(b) { font-weight: 650; }
  .tip :global(.dim) { color: #b8c1d6; }
</style>
