// Author facts from Wikidata (gender, birth/death, citizenship, writing languages).
// Authors are matched by their Goodreads author ID first (Wikidata property P2963),
// which is exact. Authors without that link fall back to an exact name match on
// humans, picking the best-known one; those results are marked matchedBy: "name".

import type { AuthorInfo, Gender } from "../shared/types";

const ENDPOINT = "https://query.wikidata.org/sparql";
const USER_AGENT = "goodreads-recap/1.0 (https://github.com/GerardAsbert/goodreads-recap)";

const GENDERS: Record<string, Gender> = {
  Q6581097: "male",
  Q2449503: "male", // trans man
  Q6581072: "female",
  Q1052281: "female", // trans woman
  Q48270: "non-binary",
  Q12964198: "non-binary", // genderqueer
  Q18116794: "non-binary", // genderfluid
  Q505371: "non-binary", // agender
};

type Binding = Record<string, { type: string; value: string } | undefined>;

/** Wikidata answered with an error status (429 means "slow down", with Retry-After in seconds). */
export class WikidataError extends Error {
  constructor(public status: number, public retryAfter: number | null) {
    super(`Wikidata ${status}`);
  }
}
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const lit = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const qid = (uri: string) => uri.slice(uri.lastIndexOf("/") + 1);

async function sparql(query: string, fetchFn: FetchLike): Promise<Binding[]> {
  const res = await fetchFn(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/sparql-results+json",
      "User-Agent": USER_AGENT,
    },
    body: new URLSearchParams({ query }).toString(),
  });
  if (!res.ok) throw new WikidataError(res.status, Number(res.headers.get("Retry-After")) || null);
  const json = (await res.json()) as { results?: { bindings?: Binding[] } };
  return json.results?.bindings ?? [];
}

/** "H.G. Wells" -> ["H.G. Wells", "H. G. Wells"] */
export function nameVariants(name: string): string[] {
  const clean = name.replace(/\s+/g, " ").trim();
  const spaced = clean.replace(/\b([A-Z])\.(?=[A-Z])/g, "$1. ");
  const tight = clean.replace(/\b([A-Z])\. (?=[A-Z]\.)/g, "$1.");
  return [...new Set([clean, spaced, tight])];
}

async function resolveByGoodreadsId(ids: string[], fetchFn: FetchLike): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const rows = await sparql(
    `SELECT ?gr ?item WHERE { VALUES ?gr { ${ids.map(lit).join(" ")} } ?item wdt:P2963 ?gr . }`,
    fetchFn
  );
  for (const r of rows) if (r.gr && r.item && !out.has(r.gr.value)) out.set(r.gr.value, qid(r.item.value));
  return out;
}

async function resolveByName(people: { key: string; name: string }[], fetchFn: FetchLike): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (people.length === 0) return out;
  const langs = ["en", "mul", "es", "ca", "fr", "de", "it", "pt"];
  const values = people
    .flatMap((p) => nameVariants(p.name).flatMap((v) => langs.map((l) => `(${lit(v)}@${l} ${lit(p.key)})`)))
    .join(" ");
  const rows = await sparql(
    `SELECT ?key ?item ?sl WHERE { VALUES (?name ?key) { ${values} } ?item rdfs:label ?name ; wdt:P31 wd:Q5 ; wikibase:sitelinks ?sl . }`,
    fetchFn
  );
  const best = new Map<string, { item: string; sl: number }>();
  for (const r of rows) {
    if (!r.key || !r.item) continue;
    const sl = Number(r.sl?.value ?? 0);
    const cur = best.get(r.key.value);
    if (!cur || sl > cur.sl) best.set(r.key.value, { item: qid(r.item.value), sl });
  }
  for (const [k, v] of best) out.set(k, v.item);
  return out;
}

async function details(items: string[], fetchFn: FetchLike): Promise<Map<string, Omit<AuthorInfo, "key" | "matchedBy">>> {
  const out = new Map<string, Omit<AuthorInfo, "key" | "matchedBy">>();
  if (items.length === 0) return out;
  const query = `
SELECT ?item (SAMPLE(?lbl) AS ?label) (SAMPLE(?g) AS ?gender) (MIN(?b) AS ?birth) (MIN(?d) AS ?death)
  (GROUP_CONCAT(DISTINCT ?cinfo; separator="|") AS ?countries)
  (GROUP_CONCAT(DISTINCT ?wl; separator="|") AS ?wlangs)
  (GROUP_CONCAT(DISTINCT ?sl; separator="|") AS ?slangs)
WHERE {
  VALUES ?item { ${items.map((q) => `wd:${q}`).join(" ")} }
  OPTIONAL { ?item rdfs:label ?lbl . FILTER(LANG(?lbl) = "en") }
  OPTIONAL { ?item wdt:P21 ?g }
  OPTIONAL { ?item wdt:P569 ?b }
  OPTIONAL { ?item wdt:P570 ?d }
  OPTIONAL {
    ?item wdt:P27 ?c . ?c rdfs:label ?cl . FILTER(LANG(?cl) = "en")
    OPTIONAL { ?c wdt:P299 ?ciso }
    OPTIONAL { ?c wdt:P297 ?ca2 }
    BIND(CONCAT(?cl, "@", COALESCE(?ciso, ""), "@", COALESCE(?ca2, "")) AS ?cinfo)
  }
  OPTIONAL { ?item wdt:P6886 ?w . ?w rdfs:label ?wl . FILTER(LANG(?wl) = "en") }
  OPTIONAL { ?item wdt:P1412 ?s . ?s rdfs:label ?sl . FILTER(LANG(?sl) = "en") }
} GROUP BY ?item`;
  const rows = await sparql(query, fetchFn);
  const year = (v?: string) => {
    const m = v?.match(/^(-?\d{1,4})-/);
    return m ? Number(m[1]) : null;
  };
  const split = (v?: string) => (v ? v.split("|").filter(Boolean) : []);
  for (const r of rows) {
    if (!r.item) continue;
    const id = qid(r.item.value);
    const g = r.gender?.value ? qid(r.gender.value) : null;
    const writing = split(r.wlangs?.value);
    const spoken = split(r.slangs?.value);
    out.set(id, {
      wikidataId: id,
      label: r.label?.value ?? null,
      gender: g ? GENDERS[g] ?? "other" : null,
      birthYear: year(r.birth?.value),
      deathYear: year(r.death?.value),
      countries: split(r.countries?.value).map((c) => {
        const [name, iso, alpha2] = c.split("@");
        return { name, iso: iso || null, alpha2: alpha2 || null };
      }),
      languages: [...new Set([...writing, ...spoken])],
    });
  }
  return out;
}

/**
 * Looks up authors. `goodreadsId` may be null when only the name is known.
 * Returns one AuthorInfo per input, keyed by goodreadsId (or "name:<name>").
 */
export async function lookupAuthors(
  authors: { goodreadsId: string | null; name: string }[],
  fetchFn: FetchLike = fetch
): Promise<AuthorInfo[]> {
  const keyOf = (a: { goodreadsId: string | null; name: string }) => a.goodreadsId ?? `name:${a.name}`;
  const byId = await resolveByGoodreadsId(
    authors.map((a) => a.goodreadsId).filter((x): x is string => !!x),
    fetchFn
  );
  const missing = authors.filter((a) => !(a.goodreadsId && byId.has(a.goodreadsId)));
  const byName = await resolveByName(missing.map((a) => ({ key: keyOf(a), name: a.name })), fetchFn);

  const itemFor = new Map<string, { item: string; how: AuthorInfo["matchedBy"] }>();
  for (const a of authors) {
    const k = keyOf(a);
    const viaId = a.goodreadsId ? byId.get(a.goodreadsId) : undefined;
    if (viaId) itemFor.set(k, { item: viaId, how: "goodreads-id" });
    else if (byName.has(k)) itemFor.set(k, { item: byName.get(k)!, how: "name" });
  }
  const info = await details([...new Set([...itemFor.values()].map((v) => v.item))], fetchFn);

  return authors.map((a) => {
    const k = keyOf(a);
    const hit = itemFor.get(k);
    const d = hit ? info.get(hit.item) : undefined;
    return {
      key: k,
      matchedBy: d ? hit!.how : null,
      wikidataId: d?.wikidataId ?? null,
      label: d?.label ?? null,
      gender: d?.gender ?? null,
      birthYear: d?.birthYear ?? null,
      deathYear: d?.deathYear ?? null,
      countries: d?.countries ?? [],
      languages: d?.languages ?? [],
    };
  });
}
