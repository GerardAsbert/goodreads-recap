<script lang="ts">
  // At the end of the reader's own recap: what this browser keeps between visits, and a button
  // to delete it. The recap on screen stays until the page is closed or reloaded.
  import { t } from "../i18n/index.svelte";

  let { ondelete }: { ondelete: () => void } = $props();

  let step = $state<"idle" | "confirm" | "done">("idle");

  function confirmDelete() {
    ondelete();
    step = "done";
  }
</script>

<aside class="saved-data" aria-labelledby="saved-data-title">
  <h2 id="saved-data-title" class="serif">{t().savedData.title}</h2>
  {#if step === "done"}
    <p class="done" role="status">{t().savedData.done}</p>
  {:else}
    <p>{t().savedData.text}</p>
    <p class="small muted">{t().savedData.shared}</p>
    {#if step === "confirm"}
      <p class="confirm" role="alert">{t().savedData.confirm}</p>
      <div class="actions">
        <button class="btn danger" onclick={confirmDelete}>{t().savedData.yes}</button>
        <button class="btn ghost" onclick={() => (step = "idle")}>{t().savedData.cancel}</button>
      </div>
    {:else}
      <div class="actions">
        <button class="btn ghost" onclick={() => (step = "confirm")}>{t().savedData.button}</button>
      </div>
    {/if}
  {/if}
</aside>

<style>
  .saved-data { margin: 0 0 3rem; padding: 1.5rem 2rem; border: 3px solid var(--ink); }
  h2 { margin: 0 0 0.5rem; font-size: 1.25rem; font-weight: 700; }
  p { margin: 0 0 0.6rem; max-width: 64ch; color: var(--ink-2); }
  .confirm { margin-top: 0.9rem; font-weight: 600; color: var(--ink); }
  .done { margin: 0; font-weight: 600; color: var(--ink); }
  .actions { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.9rem; }
  .saved-data .btn.danger { background: var(--red); border-color: var(--red); color: #fff; }
  @media (max-width: 560px) {
    .saved-data { padding: 1.25rem; }
  }
</style>
