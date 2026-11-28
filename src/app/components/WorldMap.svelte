<script lang="ts">
  // Choropleth world map. `values` is keyed by ISO 3166-1 numeric code ("724" = Spain).
  import { geoEqualEarth, geoPath } from "d3-geo";
  import { feature } from "topojson-client";
  import type { Topology, GeometryCollection } from "topojson-specification";
  import world from "world-atlas/countries-110m.json";
  import { tooltip, esc } from "../lib/ui.svelte";

  let { values, describe }: { values: Map<string, number>; describe?: (iso: string, name: string, v: number) => string } = $props();

  const W = 960, H = 470;
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const countries = (feature(topo, topo.objects.countries) as any).features.filter((f: any) => f.properties.name !== "Antarctica");
  const projection = geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: countries } as any);
  const path = geoPath(projection);
  const shapes = countries.map((f: any) => ({ id: String(f.id).padStart(3, "0"), name: f.properties.name as string, d: path(f) ?? "" }));

  const max = $derived(Math.max(1, ...values.values()));
  const steps = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];
  const fill = (v: number | undefined) => (v ? steps[Math.min(steps.length - 1, Math.floor(((v - 1) / Math.max(max - 1, 1)) * (steps.length - 1) + 0.0001))] : "var(--seq-0)");
</script>

<svg viewBox="0 0 {W} {H}" class="map" role="img" aria-label="World map">
  {#each shapes as s (s.id + s.name)}
    {@const v = values.get(s.id)}
    <path d={s.d} fill={fill(v)} class:on={!!v} use:tooltip={v ? (describe ? describe(s.id, s.name, v) : `<b>${esc(s.name)}</b><br>${v}`) : ""} />
  {/each}
</svg>
{#if max > 1}
  <div class="scale small muted" aria-hidden="true">
    <span>1</span>{#each steps as c}<i style:background={c}></i>{/each}<span>{max}</span>
  </div>
{/if}

<style>
  .map { width: 100%; height: auto; display: block; }
  path { stroke: var(--paper); stroke-width: 0.6; }
  path.on:hover { stroke: var(--ink); stroke-width: 1.5; }
  .scale { display: flex; align-items: center; gap: 3px; margin-top: 0.4rem; }
  .scale i { width: 26px; height: 8px; border-radius: 2px; }
  .scale span { margin: 0 0.3rem; }
</style>
