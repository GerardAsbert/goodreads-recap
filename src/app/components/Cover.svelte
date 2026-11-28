<script lang="ts">
  import type { Book } from "../../shared/types";
  import { clothFor, coverSrc } from "../lib/ui.svelte";

  let { book, width = 64, link = true }: { book: Book; width?: number; link?: boolean } = $props();
  let failed = $state(false);
  const src = $derived(coverSrc(book.cover));
</script>

<svelte:element
  this={link ? "a" : "div"}
  href={link ? book.url : undefined}
  target={link ? "_blank" : undefined}
  rel={link ? "noopener" : undefined}
  class="cover"
  style:width="{width}px"
  style:--cloth={clothFor(book.bookId)}
  aria-label={link ? `${book.title} on Goodreads` : undefined}
>
  {#if src && !failed}
    <img {src} alt="Cover of {book.title}" loading="lazy" onerror={() => (failed = true)} />
  {:else}
    <span class="fallback serif">{book.title}</span>
  {/if}
</svelte:element>

<style>
  .cover {
    display: block;
    flex: none;
    aspect-ratio: 2 / 3;
    border-radius: 2px 4px 4px 2px;
    overflow: hidden;
    background: var(--cloth);
    box-shadow: inset 3px 0 0 rgb(0 0 0 / 0.18), 0 1px 2px rgb(24 35 63 / 0.25);
    text-decoration: none;
  }
  img { width: 100%; height: 100%; object-fit: cover; }
  .fallback {
    display: flex; align-items: flex-end; height: 100%;
    padding: 12% 10% 10% 16%;
    color: white; font-size: clamp(0.5rem, 0.16em + 0.5rem, 0.72rem); line-height: 1.1; font-weight: 600;
    overflow: hidden;
  }
</style>
