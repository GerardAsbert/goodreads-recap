<script lang="ts">
  import type { Snippet } from "svelte";
  let { children, tilt = -3 }: { children: Snippet; tilt?: number } = $props();
</script>

<span class="stamp" style:--tilt="{tilt}deg">{@render children()}</span>

<style>
  .stamp {
    display: inline-block;
    padding: 0.15em 0.55em;
    border: 2px solid var(--stamp);
    outline: 1px solid var(--stamp);
    outline-offset: 2px;
    border-radius: 3px;
    color: var(--stamp);
    font-family: var(--sans);
    font-weight: 700;
    letter-spacing: 0.02em;
    transform: rotate(var(--tilt));
    white-space: nowrap;
    mix-blend-mode: multiply;
  }
</style>
