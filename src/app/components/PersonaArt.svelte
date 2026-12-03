<script lang="ts">
  // One Bauhaus composition per reading title, drawn along the bottom of the persona story card.
  // Shapes come from the page's three colours (red, white, black) on the blue card.
  import type { PersonaId } from "../stats";

  let { id }: { id: PersonaId | "steadyReader" } = $props();
  const R = "var(--red)", W = "#fff", K = "#000";
  // A point on the loyal fan's orbit.
  const orbit = (deg: number, r = 36) => [46 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)];
  const fan = orbit(-40);
</script>

<svg viewBox="0 0 100 80" class="persona-art" aria-hidden="true">
  {#if id === "timeTraveller"}
    <!-- An hourglass and a clock. -->
    <rect x="38" y="8" width="48" height="5" fill={W} /><rect x="38" y="73" width="48" height="5" fill={W} />
    <polygon points="42,13 82,13 62,43" fill={K} /><polygon points="62,43 42,73 82,73" fill={K} />
    <polygon points="55,63 69,63 62,52" fill={R} />
    <circle cx="18" cy="40" r="14" fill={R} />
    <path d="M18 40 V30 M18 40 H26" stroke={W} stroke-width="2.6" stroke-linecap="round" />
  {:else if id === "polyglot"}
    <!-- Three speech bubbles talking over each other. -->
    <circle cx="72" cy="52" r="20" fill={K} /><polygon points="82,68 96,80 74,72" fill={K} />
    <circle cx="34" cy="48" r="22" fill={R} /><polygon points="20,64 12,80 34,68" fill={R} />
    <circle cx="57" cy="30" r="15" fill={W} /><polygon points="64,42 72,52 56,44" fill={W} />
  {:else if id === "harshCritic"}
    <!-- A sharp triangle and ratings that shrink. -->
    <polygon points="6,10 66,10 36,74" fill={K} />
    <rect x="62" y="20" width="32" height="7" fill={W} /><rect x="62" y="33" width="20" height="7" fill={W} /><rect x="62" y="46" width="8" height="7" fill={W} />
    <circle cx="80" cy="66" r="9" fill={R} />
  {:else if id === "generousHeart"}
    <!-- Round, warm shapes. -->
    <circle cx="62" cy="46" r="30" fill={R} />
    <path d="M8 80 A27 27 0 0 1 62 80 Z" fill={W} />
    <circle cx="20" cy="26" r="8" fill={K} /><circle cx="92" cy="12" r="5" fill={W} />
  {:else if id === "brickLifter"}
    <!-- A wall of bricks with a ball balanced on top. -->
    <rect x="4" y="66" width="44" height="14" fill={K} /><rect x="50" y="66" width="44" height="14" fill={W} />
    <rect x="16" y="50" width="44" height="14" fill={W} /><rect x="62" y="50" width="30" height="14" fill={K} />
    <rect x="8" y="34" width="46" height="14" fill={K} />
    <rect x="24" y="18" width="34" height="14" fill={W} />
    <circle cx="44" cy="8" r="9" fill={R} />
  {:else if id === "seriesDevotee"}
    <!-- The same shape again and again, up to the next instalment. -->
    {#each [0, 1, 2, 3] as i}<rect x={6 + i * 19} y="36" width="15" height="15" fill={W} />{/each}
    <rect x="82" y="36" width="15" height="15" fill={R} />
    <rect x="6" y="57" width="91" height="4" fill={K} />
    <circle cx="13.5" cy="22" r="4" fill={K} />
  {:else if id === "explorer"}
    <!-- A compass. -->
    <circle cx="46" cy="42" r="30" fill="none" stroke={W} stroke-width="5" />
    <rect x="44" y="6" width="4" height="72" fill={K} /><rect x="10" y="40" width="72" height="4" fill={K} />
    <polygon points="46,14 54,42 38,42" fill={R} /><polygon points="46,70 54,42 38,42" fill={W} />
    <rect x="76" y="58" width="18" height="18" fill={K} />
  {:else if id === "indieScout"}
    <!-- One find among many. -->
    <path d="M0 80 V44 A36 36 0 0 1 36 80 Z" fill={K} />
    {#each [0, 1, 2, 3] as r}{#each [0, 1, 2, 3, 4, 5] as c}
      {#if !(r === 1 && c === 4)}<circle cx={24 + c * 13} cy={14 + r * 13} r="2.3" fill={W} />{/if}
    {/each}{/each}
    <circle cx="76" cy="27" r="6" fill={R} />
  {:else if id === "speedReader"}
    <!-- Speed lines behind a moving ball. -->
    <rect x="4" y="26" width="34" height="5" fill={W} /><rect x="14" y="40" width="40" height="5" fill={W} /><rect x="2" y="54" width="28" height="5" fill={W} />
    <circle cx="60" cy="42" r="18" fill={K} />
    <circle cx="74" cy="42" r="18" fill={R} />
  {:else if id === "marathoner"}
    <!-- A running track. -->
    <path d="M8 80 A42 42 0 0 1 92 80" fill="none" stroke={W} stroke-width="5" />
    <path d="M19 80 A31 31 0 0 1 81 80" fill="none" stroke={K} stroke-width="5" />
    <path d="M30 80 A20 20 0 0 1 70 80" fill="none" stroke={R} stroke-width="5" />
    <circle cx="50" cy="80" r="8" fill={W} />
  {:else if id === "loyalFan"}
    <!-- A small moon that keeps coming back to the same planet. -->
    <circle cx="46" cy="50" r="36" fill="none" stroke={W} stroke-width="2.4" />
    <circle cx="46" cy="50" r="24" fill={K} />
    <circle cx={fan[0]} cy={fan[1]} r="8" fill={R} />
    <rect x="80" y="64" width="14" height="14" fill={W} />
  {:else}
    <!-- Steady reader: circle, square and triangle, balanced on one line. -->
    <rect x="4" y="72" width="92" height="4" fill={W} />
    <circle cx="20" cy="56" r="16" fill={R} />
    <rect x="42" y="42" width="30" height="30" fill={K} />
    <polygon points="76,72 96,72 86,40" fill={W} />
  {/if}
</svg>

<style>
  .persona-art { display: block; width: 100%; height: auto; overflow: visible; }
</style>
