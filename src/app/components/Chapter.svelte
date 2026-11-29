<script lang="ts">
  import { siteHost } from "../lib/site";
  import { tick, type Snippet } from "svelte";
  import { t } from "../i18n/index.svelte";

  let {
    n,
    id,
    title,
    lead,
    children,
    shareName = "my-year-in-books",
  }: { n: number; id: string; title: string; lead?: Snippet; children: Snippet; shareName?: string } = $props();

  let el: HTMLElement;
  let saving = $state(false);
  let capturing = $state(false);
  const host = siteHost();

  async function saveImage() {
    saving = true;
    // Shows the site's name and address at the foot of the saved image, so a shared picture
    // says where it came from.
    capturing = true;
    await tick();
    try {
      const { domToBlob } = await import("modern-screenshot");
      // The image gets its own margins; widen it by the same amount so nothing is cut off.
      const [top, side, bottom] = [56, 56, 40];
      const cs = getComputedStyle(el);
      const inner = el.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.borderTopWidth);
      const blob = await domToBlob(el, {
        scale: 2,
        width: el.offsetWidth + side * 2,
        height: Math.ceil(inner) + top + bottom,
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#fff",
        style: { padding: `${top}px ${side}px ${bottom}px`, borderTop: "none" },
        filter: (node) => !(node instanceof Element && node.classList.contains("no-capture")),
      });
      const file = new File([blob], `${shareName}-${id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ files: [file], title });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") alert(t().chapter.saveError);
    } finally {
      saving = false;
      capturing = false;
    }
  }
</script>

<section class="chapter" class:capturing {id} bind:this={el} aria-labelledby="{id}-title">
  <header>
    <p class="number serif">{t().chapter.n(n)}</p>
    <h2 id="{id}-title" class="serif">{title}</h2>
    <button class="save no-capture" onclick={saveImage} disabled={saving} aria-label={t().chapter.saveLabel(n)}>
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14v2.5h12V14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      {saving ? t().chapter.saving : t().chapter.save}
    </button>
  </header>
  {#if lead}<div class="lead serif">{@render lead()}</div>{/if}
  <div class="body">{@render children()}</div>
  <p class="signature" aria-hidden="true"><span>{t().app.brand}</span><span class="site">{host}</span></p>
</section>

<style>
  .signature { display: none; }
  .capturing .signature {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    margin: 2.5rem 0 0;
    padding-top: 0.9rem;
    border-top: 3px solid var(--ink);
    font-size: 0.95rem;
    font-weight: 600;
    font-style: italic;
  }
  .signature .site { font-style: normal; font-weight: 700; }
  .chapter {
    position: relative;
    padding: clamp(3rem, 8vw, 6rem) 0 clamp(2.5rem, 6vw, 4rem);
    border-top: 1.5px solid var(--ink);
    scroll-margin-top: 6rem;
  }
  header {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: end;
    column-gap: 1rem;
    margin-bottom: 1.5rem;
  }
  .number {
    grid-column: 1;
    margin: 0 0 0.25rem;
    font-style: italic;
    font-size: 1.05rem;
    color: var(--ink-2);
  }
  h2 {
    grid-column: 1;
    margin: 0;
    font-size: clamp(2.3rem, 6.2vw, 4.4rem);
    line-height: 0.98;
    font-weight: 750;
    font-variation-settings: "opsz" 72;
    letter-spacing: -0.02em;
  }
  .save {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: start;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.8rem;
    border-radius: 999px;
    border: 1.5px solid var(--rule);
    background: transparent;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--ink-2);
    cursor: pointer;
  }
  .save:hover { border-color: var(--ink); color: var(--ink); }
  .lead {
    max-width: 30ch;
    margin: 0 0 2.5rem;
    font-size: clamp(1.45rem, 3.2vw, 2.1rem);
    line-height: 1.22;
    font-weight: 420;
    font-variation-settings: "opsz" 36;
  }
  .lead :global(strong) { font-weight: 720; }
  .body { display: grid; gap: clamp(2.25rem, 5vw, 3.5rem); }
  @media (max-width: 560px) {
    header { grid-template-columns: 1fr; }
    .save { grid-column: 1; grid-row: auto; justify-self: start; margin-top: 1rem; }
  }
</style>
