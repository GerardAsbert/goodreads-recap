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
  burma: "104", myanmar: "104", "east timor": "626", "timor-leste": "626", "vatican city": "380", catalonia: "724", catalunya: "724", "cataluña": "724", "basque country": "724", "país basc": "724", "país vasco": "724", euskadi: "724",
};

const byName = new Map<string, string>();
for (const g of (world as any).objects.countries.geometries) byName.set(String(g.properties.name).toLowerCase(), String(g.id).padStart(3, "0"));

export function countryIso(name: string | null | undefined): string | null {
  if (!name) return null;
  const n = name.trim().toLowerCase();
  return ALIASES[n] ?? byName.get(n) ?? byName.get(n.replace(/^the /, "")) ?? null;
}

const nameById = new Map<string, string>();
for (const g of (world as any).objects.countries.geometries) nameById.set(String(g.id).padStart(3, "0"), String(g.properties.name));

let localNames: Map<string, string> | null = null;
/** Country names in Spanish and Catalan (plus English official names) -> ISO numeric, from the browser's region list. */
function localIso(name: string): string | null {
  if (!localNames) {
    localNames = new Map();
    try {
      const en = new Intl.DisplayNames(["en"], { type: "region" });
      const others = ["es", "ca"].map((l) => new Intl.DisplayNames([l], { type: "region" }));
      for (let a = 65; a <= 90; a++)
        for (let b = 65; b <= 90; b++) {
          const code = String.fromCharCode(a, b);
          const iso = countryIso(en.of(code));
          if (!iso) continue;
          for (const dn of others) {
            const local = dn.of(code);
            if (local && local !== code) localNames.set(local.toLowerCase(), iso);
          }
        }
    } catch {
      /* very old browser: English names only */
    }
  }
  return localNames.get(name.trim().toLowerCase()) ?? null;
}

/** True when a setting is a whole country ("Spain", "España"), not a place inside one. */
export function isCountryName(name: string): boolean {
  const n = name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  return !!(countryIso(n) ?? localIso(n));
}

/**
 * Which real country a Goodreads setting is in. Goodreads gives a country for most settings, but not
 * for the ones that are a country themselves ("Spain"), so the setting's own name is tried too:
 * whole, then the part after the last comma ("Seville, Spain"), in English, Spanish or Catalan.
 * Returns null for settings with no real country, which are usually invented places.
 */
export function placeCountry(p: { name: string; country: string | null }): { iso: string | null; name: string } | null {
  if (p.country) return { iso: countryIso(p.country), name: p.country };
  const whole = p.name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  for (const c of [whole, whole.split(",").at(-1)!.trim()]) {
    const iso = countryIso(c) ?? localIso(c);
    if (iso) return { iso, name: nameById.get(iso) ?? c };
  }
  return null;
}
