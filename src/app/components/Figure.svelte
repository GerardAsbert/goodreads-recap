<script lang="ts">
  import type { Snippet } from "svelte";
  let { title, note, children, wide = false }: { title: string; note?: string; children: Snippet; wide?: boolean } = $props();
</script>

<figure class:wide>
  <figcaption>
    <span class="t">{title}</span>
    {#if note}<span class="note">{note}</span>{/if}
  </figcaption>
  {@render children()}
</figure>

<style>
  figure { margin: 0; min-width: 0; }
  figcaption { display: flex; flex-direction: column; gap: 0.15rem; margin-bottom: 1rem; max-width: var(--measure); }
  .t { font-weight: 650; font-size: 1.02rem; }
  .note { color: var(--ink-2); font-size: 0.88rem; }
</style>
