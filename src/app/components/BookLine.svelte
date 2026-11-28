<script lang="ts">
  // A book with its cover and a one-line note, for "the longest", "your fastest", etc.
  import type { Book } from "../../shared/types";
  import type { Snippet } from "svelte";
  import Cover from "./Cover.svelte";
  let { book, label, children }: { book: Book; label?: string; children?: Snippet } = $props();
</script>

<div class="line">
  <Cover {book} width={46} />
  <div>
    {#if label}<p class="label">{label}</p>{/if}
    <p class="title serif"><a href={book.url} target="_blank" rel="noopener">{book.title}</a></p>
    <p class="meta">{book.author}{#if children}<span class="extra">{@render children()}</span>{/if}</p>
  </div>
</div>

<style>
  .line { display: flex; gap: 0.85rem; align-items: center; min-width: 0; }
  p { margin: 0; }
  .label { font-size: 0.8rem; color: var(--ink-2); margin-bottom: 0.1rem; }
  .title { font-weight: 650; line-height: 1.2; }
  .title a { color: var(--ink); text-decoration: none; }
  .title a:hover { text-decoration: underline; }
  .meta { font-size: 0.86rem; color: var(--ink-2); }
  .extra { display: block; color: var(--ink); font-weight: 550; }
</style>
