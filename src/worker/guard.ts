// Keeps the site polite to the services it reads from.
//
// Cooldown: when Goodreads or Wikidata starts refusing (403, 429, 503, or a bot check
// instead of a book page), the Worker stops asking them for a few minutes instead of
// letting every new visitor retry. A few refusals in a minute in one Worker instance
// start the cooldown; it's shared through KV so every instance sees it within about
// a minute, and each instance also remembers it locally.

export type Upstream = "goodreads" | "wikidata";

/** Refusals within a minute (in one Worker instance) that start a cooldown. */
const STRIKES: Record<Upstream, number> = { goodreads: 3, wikidata: 2 };
/** How long a cooldown lasts, in seconds (KV's shortest expiry is 60). */
export const COOLDOWN_SECONDS = 180;
/** How long an instance trusts its last look at KV before reading it again. */
const RECHECK_MS = 15_000;

const strikes: Record<Upstream, number[]> = { goodreads: [], wikidata: [] };
const coolUntil: Record<Upstream, number> = { goodreads: 0, wikidata: 0 };
const checkedAt: Record<Upstream, number> = { goodreads: 0, wikidata: 0 };

const key = (u: Upstream) => `cooldown:${u}`;

/** True while `upstream` is cooling down. */
export async function isCooling(kv: KVNamespace | undefined, upstream: Upstream, now = Date.now()): Promise<boolean> {
  if (coolUntil[upstream] > now) return true;
  if (!kv || now - checkedAt[upstream] < RECHECK_MS) return false;
  checkedAt[upstream] = now;
  const until = Number((await kv.get(key(upstream)).catch(() => null)) ?? 0);
  if (until > now) coolUntil[upstream] = until;
  return until > now;
}

/** Starts a cooldown right away (e.g. Wikidata answered 429). */
export async function startCooldown(kv: KVNamespace | undefined, upstream: Upstream, seconds = COOLDOWN_SECONDS, now = Date.now()) {
  const until = now + Math.max(seconds, 60) * 1000;
  if (coolUntil[upstream] >= until) return;
  coolUntil[upstream] = until;
  strikes[upstream] = [];
  await kv?.put(key(upstream), String(until), { expirationTtl: Math.max(seconds, 60) }).catch(() => {});
}

/** Records one refusal; enough of them within a minute start a cooldown. */
export async function noteRefusal(kv: KVNamespace | undefined, upstream: Upstream, now = Date.now()) {
  const recent = strikes[upstream].filter((t) => now - t < 60_000);
  recent.push(now);
  strikes[upstream] = recent;
  if (recent.length >= STRIKES[upstream]) await startCooldown(kv, upstream, COOLDOWN_SECONDS, now);
}

/** Statuses that mean "you're asking too much" rather than "this book doesn't exist". */
export const isRefusal = (status: number) => status === 403 || status === 429 || status === 503;

/** Seconds from a Retry-After header, if it has a usable number. */
export function retryAfterSeconds(res: Response): number | null {
  const n = Number(res.headers.get("Retry-After"));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 3600) : null;
}

/** For tests: forget every strike and cooldown in this instance. */
export function resetGuard() {
  for (const u of ["goodreads", "wikidata"] as const) {
    strikes[u] = [];
    coolUntil[u] = 0;
    checkedAt[u] = 0;
  }
}
