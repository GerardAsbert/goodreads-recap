<script lang="ts">
  // Renders a translated sentence given as parts: odd-indexed parts are bold.
  let { parts }: { parts: string[] } = $props();
</script>

{#each parts as p, i}{#if i % 2 === 1}<strong>{p}</strong>{:else}{p}{/if}{/each}
