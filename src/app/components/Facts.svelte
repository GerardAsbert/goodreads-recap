<script lang="ts">
  // A row of headline figures: big serif number, short caption.
  let { items }: { items: { value: string; label: string; sub?: string }[] } = $props();
</script>

<dl class="facts">
  {#each items as it}
    <div>
      <dt>{it.label}</dt>
      <dd class="serif num" dir="auto">{it.value}</dd>
      {#if it.sub}<dd class="sub">{it.sub}</dd>{/if}
    </div>
  {/each}
</dl>

<style>
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 1.5rem 2rem;
    margin: 0;
  }
  div { display: flex; flex-direction: column; border-inline-start: 3px solid var(--ink); padding-inline-start: 0.85rem; }
  dt { order: 2; color: var(--ink-2); font-size: 0.92rem; }
  dd { margin: 0; }
  dd.serif { order: 1; font-size: clamp(2rem, 4.4vw, 2.9rem); line-height: 1.05; font-weight: 700; font-variation-settings: "opsz" 60; letter-spacing: -0.01em; }
  .sub { order: 3; color: var(--ink-3); font-size: 0.82rem; margin-top: 0.2rem; }
</style>
