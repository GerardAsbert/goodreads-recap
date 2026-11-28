<script lang="ts">
  // A library catalogue card, used for the year's "awards".
  import type { Book } from "../../shared/types";
  import Cover from "./Cover.svelte";
  let { title, why, book, note }: { title: string; why: string; book: Book; note?: string } = $props();
</script>

<article class="card">
  <div class="text">
    <p class="why">{why}</p>
    <h3 class="serif">{title}</h3>
    <p class="book serif"><a href={book.url} target="_blank" rel="noopener">{book.title}</a></p>
    <p class="by">{book.author}</p>
    {#if note}<p class="note">{note}</p>{/if}
  </div>
  <Cover {book} width={58} />
  <span class="hole" aria-hidden="true"></span>
</article>

<style>
  .card {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 1rem;
    padding: 1.1rem 1.2rem 1.9rem;
    background:
      linear-gradient(var(--c2), var(--c2)) 0 2.6rem / 100% 1.5px no-repeat,
      repeating-linear-gradient(to bottom, transparent 0 1.45rem, rgb(45 93 180 / 0.13) 1.45rem calc(1.45rem + 1px)) 0 2.7rem / 100% calc(100% - 3.6rem) no-repeat,
      #fffdf8;
    border-radius: 4px;
    box-shadow: 0 1px 0 var(--rule), 0 10px 24px -14px rgb(24 35 63 / 0.35);
  }
  .why { margin: 0 0 0.9rem; font-size: 0.8rem; color: var(--ink-2); }
  h3 { margin: 0 0 0.2rem; font-size: 1.35rem; font-weight: 720; font-style: italic; line-height: 1.1; }
  .book { margin: 0.35rem 0 0; font-size: 1rem; line-height: 1.3; }
  .book a { color: var(--ink); text-decoration-color: var(--rule); }
  .by { margin: 0.2rem 0 0; font-size: 0.85rem; color: var(--ink-2); }
  .note { margin: 0.35rem 0 0; font-size: 0.88rem; font-weight: 600; color: var(--stamp); }
  .hole { position: absolute; bottom: 0.55rem; left: 50%; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--paper); box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.25); }
</style>
