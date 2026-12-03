<script lang="ts">
  // The year's books stacked into a pile, next to the everyday object it's compared with, to scale.
  import type { Book } from "../../shared/types";
  import { STACK_THINGS, type StackThing } from "../stats";

  let { books, cm, thing, pile = "#fff", object = "#000", cut }: {
    books: Book[];
    cm: number;
    thing: StackThing;
    pile?: string;
    object?: string;
    /** The card's background, for holes (windows, a doorway). */
    cut: string;
  } = $props();

  const W = 84, H = 34, GROUND = H - 1.2;
  const thingCm = $derived(STACK_THINGS.find((t) => t[0] === thing)![1]);
  /** Units per cm: whichever is taller, pile or object, fills the height. */
  const s = $derived((GROUND - 2) / Math.max(cm, thingCm));

  // Same arithmetic as stackHeight(), book by book, so the pile adds up to `cm`.
  const typical = $derived.by(() => {
    const ps = books.map((b) => b.pages).filter((p): p is number => !!p).sort((a, b) => a - b);
    return ps.length ? ps[Math.floor(ps.length / 2)] : 300;
  });
  const hash = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const slabs = $derived.by(() => {
    const raw = books.map((b) => ({ id: b.bookId, h: (b.pages || typical) * 0.0065 + (/hardcover|tapa dura|library binding|leather/i.test(b.format ?? "") ? 0.5 : 0.1) }));
    const total = raw.reduce((a, r) => a + r.h, 0) || 1;
    let y = GROUND;
    return raw.map((r) => {
      const h = (r.h / total) * cm * s;
      const k = hash(r.id);
      const w = 15 + (k % 7);
      const slab = { x: 15 - w / 2 + ((k >> 3) % 5) - 2, y: y - h, w, h };
      y -= h;
      return slab;
    });
  });
  /** Slabs thinner than this blur into one block; draw the gaps only when they show. */
  const gaps = $derived(slabs.length && Math.min(...slabs.map((x) => x.h)) > 0.9);

  // Silhouettes, each drawn standing on y=100 and 100 units tall.
  const WIDTH: Record<StackThing, number> = { mug: 80, cat: 72, hydrant: 60, table: 160, guitar: 40, child: 36, adult: 36, doorway: 50, hoop: 72, giraffe: 74, house: 90 };
  const oh = $derived(thingCm * s);
  const k = $derived(oh / 100);
  const ow = $derived(WIDTH[thing] * k);
  const ox = $derived(Math.min(W - ow, 36 + Math.max(0, (W - 36 - ow) / 2)));
</script>

<svg viewBox="0 0 {W} {H}" class="pile" aria-hidden="true">
  {#each slabs as b}
    <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={pile} stroke={gaps ? cut : "none"} stroke-width="0.25" />
  {/each}
  <g transform="translate({ox} {GROUND - oh}) scale({k})" fill={object}>
    {#if thing === "mug"}
      <circle cx="60" cy="55" r="18" fill="none" stroke={object} stroke-width="9" />
      <rect x="0" y="20" width="60" height="80" rx="4" />
    {:else if thing === "cat"}
      <path d="M58 96 Q82 92 72 58" fill="none" stroke={object} stroke-width="7" stroke-linecap="round" />
      <path d="M10 100 Q10 46 35 46 Q60 46 60 100 Z" />
      <circle cx="35" cy="32" r="17" />
      <polygon points="20,24 23,4 34,17" /><polygon points="36,17 47,4 50,24" />
    {:else if thing === "hydrant"}
      <path d="M15 22 Q30 0 45 22 Z" />
      <rect x="12" y="20" width="36" height="7" /><rect x="16" y="27" width="28" height="65" />
      <rect x="3" y="44" width="13" height="13" /><rect x="44" y="44" width="13" height="13" />
      <rect x="10" y="92" width="40" height="8" />
    {:else if thing === "table"}
      <rect x="0" y="0" width="160" height="9" /><rect x="10" y="9" width="9" height="91" /><rect x="141" y="9" width="9" height="91" />
    {:else if thing === "guitar"}
      <rect x="17" y="8" width="6" height="44" /><rect x="13" y="0" width="14" height="12" rx="2" />
      <circle cx="20" cy="54" r="14" /><circle cx="20" cy="80" r="20" />
      <circle cx="20" cy="64" r="5" fill={cut} />
    {:else if thing === "child"}
      <circle cx="18" cy="10" r="9" />
      <path d="M6 22 L30 22 L33 62 L3 62 Z" /><rect x="8" y="62" width="8" height="38" /><rect x="20" y="62" width="8" height="38" />
    {:else if thing === "adult"}
      <circle cx="18" cy="8" r="7.5" />
      <path d="M5 18 L31 18 L33 58 L3 58 Z" /><rect x="8" y="58" width="8" height="42" /><rect x="20" y="58" width="8" height="42" />
    {:else if thing === "doorway"}
      <rect x="0" y="0" width="50" height="100" />
      <rect x="7" y="7" width="36" height="93" fill={cut} />
      <rect x="11" y="11" width="28" height="89" />
      <circle cx="33" cy="58" r="2.6" fill={cut} />
    {:else if thing === "hoop"}
      <rect x="8" y="20" width="5" height="80" /><rect x="8" y="20" width="22" height="4" />
      <rect x="28" y="4" width="5" height="32" /><rect x="33" y="26" width="24" height="3" />
      <polygon points="35,29 55,29 51,42 39,42" fill="none" stroke={object} stroke-width="1.6" />
    {:else if thing === "giraffe"}
      <rect x="14" y="60" width="5" height="40" /><rect x="24" y="60" width="5" height="40" />
      <rect x="46" y="60" width="5" height="40" /><rect x="56" y="60" width="5" height="40" />
      <rect x="10" y="45" width="54" height="19" rx="7" />
      <polygon points="50,50 60,50 68,9 60,7" />
      <rect x="58" y="2" width="16" height="9" rx="4" /><rect x="61" y="0" width="2" height="4" /><rect x="66" y="0" width="2" height="4" />
    {:else if thing === "house"}
      <polygon points="0,30 45,0 90,30" /><rect x="6" y="30" width="78" height="70" />
      {#each [38, 58] as y}{#each [16, 40, 64] as x}<rect {x} {y} width="10" height="12" fill={cut} />{/each}{/each}
      <rect x="16" y="78" width="10" height="12" fill={cut} /><rect x="64" y="78" width="10" height="12" fill={cut} />
      <rect x="38" y="80" width="14" height="20" fill={cut} />
    {/if}
  </g>
  <rect x="0" y={GROUND} width={W} height="1.2" fill={pile} />
</svg>

<style>
  .pile { display: block; width: 100%; height: auto; overflow: visible; }
</style>
