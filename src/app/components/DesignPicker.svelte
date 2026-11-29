<script lang="ts">
  // A small floating menu to switch between the site's four designs.
  import { DESIGNS, design, setDesign, type DesignId } from "../lib/design.svelte";
  import { t } from "../i18n/index.svelte";
</script>

<div class="picker no-capture">
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <circle cx="6" cy="7" r="3.2" fill="var(--c2)" /><rect x="10" y="3.8" width="6.4" height="6.4" fill="var(--c1)" />
    <path d="M10 17.5l3.4-6 3.4 6z" fill="var(--c3)" /><circle cx="6" cy="14" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5" />
  </svg>
  <label for="design-switch">{t().common.design}</label>
  <select id="design-switch" value={design.id} onchange={(e) => setDesign(e.currentTarget.value as DesignId)}>
    {#each DESIGNS as d}<option value={d.id}>{d.name}</option>{/each}
  </select>
</div>

<style>
  .picker {
    position: fixed;
    z-index: 20;
    bottom: 1rem;
    inset-inline-start: 1rem;
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 0.4rem 0.35rem 0.75rem;
    border-radius: 999px;
    background: var(--white);
    color: var(--ink);
    box-shadow: 0 0 0 1.5px var(--rule), var(--shadow-pop);
    font-size: 0.85rem;
    font-weight: 600;
  }
  label { white-space: nowrap; }
  select { padding: 0.3rem 0.6rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--paper); color: var(--ink); font-weight: 600; }
  @media (max-width: 560px) { label { display: none; } .picker { bottom: 0.75rem; inset-inline-start: 0.75rem; } }
  @media print { .picker { display: none; } }
</style>
