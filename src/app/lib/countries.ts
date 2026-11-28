// Country name → ISO 3166-1 numeric code, using the map's own country names plus common aliases.
import world from "world-atlas/countries-110m.json";

const ALIASES: Record<string, string> = {
  "united states": "840", usa: "840", "u.s.": "840", america: "840",
  england: "826", scotland: "826", wales: "826", "northern ireland": "826", britain: "826", "great britain": "826", uk: "826",
  "czech republic": "203", russia: "643", "soviet union": "643", ussr: "643",
  "south korea": "410", "north korea": "408", korea: "410",
  "the netherlands": "528", holland: "528", "ivory coast": "384", "côte d'ivoire": "384",
  "democratic republic of the congo": "180", "republic of the congo": "178", "bosnia and herzegovina": "070",
  "dominican republic": "214", "central african republic": "140", "south sudan": "728", eswatini: "748", swaziland: "748",
  burma: "104", myanmar: "104", "east timor": "626", "timor-leste": "626", "vatican city": "380", catalonia: "724", "basque country": "724",
};

const byName = new Map<string, string>();
for (const g of (world as any).objects.countries.geometries) byName.set(String(g.properties.name).toLowerCase(), String(g.id).padStart(3, "0"));

export function countryIso(name: string | null | undefined): string | null {
  if (!name) return null;
  const n = name.trim().toLowerCase();
  return ALIASES[n] ?? byName.get(n) ?? byName.get(n.replace(/^the /, "")) ?? null;
}
