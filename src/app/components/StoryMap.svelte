<script lang="ts" module>
  // A small static world map for the story cards: no tooltips, flat colours, sized by its container.
  import { geoArea, geoEqualEarth, geoPath } from "d3-geo";
  import { feature } from "topojson-client";
  import type { Topology, GeometryCollection } from "topojson-specification";
  import world from "world-atlas/countries-110m.json";

  export const MAP_W = 960, MAP_H = 470;
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const features = (feature(topo, topo.objects.countries) as any).features.filter((f: any) => f.properties.name !== "Antarctica");
  const projection = geoEqualEarth().fitExtent([[2, 2], [MAP_W - 2, MAP_H - 2]], { type: "FeatureCollection", features } as any);
  const path = geoPath(projection);

  /** The mainland of a country (its largest polygon), so France's dot isn't pulled towards French Guiana. */
  function mainland(f: any) {
    if (f.geometry.type !== "MultiPolygon") return f;
    let best = f.geometry.coordinates[0], bestArea = -1;
    for (const coords of f.geometry.coordinates) {
      const a = geoArea({ type: "Polygon", coordinates: coords });
      if (a > bestArea) (best = coords), (bestArea = a);
    }
    return { type: "Feature", geometry: { type: "Polygon", coordinates: best } };
  }

  export const SHAPES = features.map((f: any) => ({
    id: String(f.id).padStart(3, "0"),
    d: path(f) ?? "",
    area: path.area(f),
    centre: path.centroid(mainland(f)) as [number, number],
  }));
  export const SHAPE_BY_ID = new Map<string, (typeof SHAPES)[number]>(SHAPES.map((s: (typeof SHAPES)[number]) => [s.id, s]));
</script>

<script lang="ts">
  let {
    fills = new Map(),
    dots = [],
    land,
    stroke,
    tiny = 7,
  }: {
    /** Fill colour per ISO numeric code. */
    fills?: Map<string, string>;
    /** Circles at a country's centre, radius in map units (the map is 960 wide). */
    dots?: { iso: string; r: number; fill: string; ring?: string }[];
    land: string;
    stroke: string;
    /** Filled countries too small to see get a dot of this radius instead. */
    tiny?: number;
  } = $props();

  const placed = $derived(dots.filter((d) => SHAPE_BY_ID.has(d.iso)).sort((a, b) => b.r - a.r));
  const small = $derived([...fills].filter(([iso]) => (SHAPE_BY_ID.get(iso)?.area ?? Infinity) < 40));
</script>

<svg viewBox="0 0 {MAP_W} {MAP_H}" class="story-map" aria-hidden="true">
  {#each SHAPES as s (s.id + s.d.length)}
    <path d={s.d} fill={fills.get(s.id) ?? land} stroke={stroke} stroke-width="1.2" />
  {/each}
  {#each small as [iso, fill]}
    {@const c = SHAPE_BY_ID.get(iso)!.centre}
    <circle cx={c[0]} cy={c[1]} r={tiny} {fill} stroke={stroke} stroke-width="2" />
  {/each}
  {#each placed as d}
    {@const c = SHAPE_BY_ID.get(d.iso)!.centre}
    <circle cx={c[0]} cy={c[1]} r={d.r} fill={d.fill} stroke={d.ring ?? stroke} stroke-width="3" />
  {/each}
</svg>

<style>
  .story-map { display: block; width: 100%; height: auto; }
</style>
