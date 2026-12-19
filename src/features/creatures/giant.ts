/**
 * Shared boss/giant-scale model rules (E2541 / Item 04).
 * Import-free so Node tests (`tests/mini-actors-e2541.mjs`, `tests/sizechart.mjs`, `tests/mobset.mjs`)
 * and browser code share the exact same classification, scale, and arrival-filter rules.
 */

export type GiantMeta = { giant?: boolean; scale?: number };

export const ARRIVAL_CAP = 3.2;

const GIANT_IDS = [
  ["godzilla", /(?:^|[^a-z])(godzilla|gojira|kaiju)(?:[^a-z]|$)/i],
  ["kong", /(?:^|[^a-z])kong(?:[^a-z]|$)/i],
  ["cthulhu", /(?:^|[^a-z])cthulhu(?:[^a-z]|$)/i],
  ["megalodon", /(?:^|[^a-z])megalodon(?:[^a-z]|$)/i],
  ["kraken", /(?:^|[^a-z])kraken(?:[^a-z]|$)/i],
  ["behemoth", /(?:^|[^a-z])behemoth(?:[^a-z]|$)/i],
  ["titanoboa", /(?:^|[^a-z])titanoboa(?:[^a-z]|$)/i],
  ["titan", /(?:^|[^a-z])titan(?:[^a-z]|$)/i],
] as const;

export type GiantId = (typeof GIANT_IDS)[number][0];

const GIANT_NAMES: Record<GiantId, string> = {
  godzilla: "Godzilla",
  kong: "Kong",
  cthulhu: "Cthulhu",
  megalodon: "Megalodon",
  kraken: "Kraken",
  behemoth: "Behemoth",
  titanoboa: "Titanoboa",
  titan: "Titan",
};

/** Decoded library path or URL path, handling Helper `?path=` query strings and nested encoding. */
export function decodedPathOf(url: string): string {
  let s = url || "";
  try {
    const u = new URL(s, "http://x");
    const p = u.searchParams.get("path");
    if (p) s = p;
  } catch { /* keep raw string */ }
  for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(s); i++) {
    try {
      const next = decodeURIComponent(s);
      if (next === s) break;
      s = next;
    } catch { break; }
  }
  return s.split(/[?#]/)[0] ?? s;
}

/** Bare filename stem (lower-cased, no folder, query, or 3D extension). */
export function basenameOf(url: string): string {
  const path = decodedPathOf(url);
  return (path.split(/[\\/]/).pop() ?? path).replace(/\.(glb|gltf|blend|bbmodel)$/i, "").toLowerCase();
}

/** Canonical giant/boss species id detected from the file's own name first, then its display label. */
export function giantSpeciesId(name: string, url = ""): GiantId | null {
  const file = url ? basenameOf(url) : "";
  if (file) {
    for (const [id, re] of GIANT_IDS) if (re.test(file)) return id;
  }
  if (name) {
    for (const [id, re] of GIANT_IDS) if (re.test(name)) return id;
  }
  return null;
}

/** Human-readable display name for a giant species id. */
export function giantDisplayName(id: string): string | null {
  return (GIANT_NAMES as Record<string, string | undefined>)[id] ?? null;
}

/** True for boss/giant-scale models by explicit metadata (`giant: true` or `scale >= 2`) or name/filename. */
export function isGiantModel(name: string, url = "", meta?: GiantMeta): boolean {
  if (meta?.giant === true) return true;
  if (typeof meta?.scale === "number" && Number.isFinite(meta.scale) && meta.scale >= 2) return true;
  return giantSpeciesId(name, url) !== null;
}

/**
 * Scale multiplier for `RoundStand.layGround()`.
 * Giant/boss models are never shrunk down to miniature `ARRIVAL_CAP` (3.2-block) figurines.
 */
export function arrivalScale(longestSide: number, arriving: boolean, giant: boolean): number {
  if (!arriving || giant) return 1;
  const big = Math.max(longestSide, 1e-3);
  return big > ARRIVAL_CAP ? ARRIVAL_CAP / big : 1;
}

/** Auto-spawned ambient round arrival should stay off when the user opened a single giant/boss model. */
export function shouldAutoGreet(name: string, url = "", meta?: GiantMeta): boolean {
  return !isGiantModel(name, url, meta);
}

/** Stable normalized asset identity preserving folder & optional project namespace (so /one/sheep.glb !== /two/sheep.glb). */
export function assetIdentityOf(url: string): { key: string; project: string; path: string } {
  const path = decodedPathOf(url).replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+/, "").trim().toLowerCase();
  let project = "";
  try {
    const u = new URL(url, "http://x");
    const p = u.searchParams.get("project");
    if (p) project = p.trim().toLowerCase();
  } catch { /* ignore */ }
  const key = path ? (project ? `${project}:${path}` : path) : url.trim().toLowerCase();
  return { key, project, path };
}

export type ArrivalCandidate = { name: string; url: string; giant?: boolean; scale?: number };

/**
 * Filters auto-arrival showcase items so:
 * 1. The sandbox's own opened model is never duplicated as a miniature arrival clone.
 * 2. Repeated references to the exact same asset path collapse to at most one actor,
 *    while distinct models sharing a filename (e.g. `/one/sheep.glb` vs `/two/sheep.glb`) are both preserved.
 * 3. Giant/boss-scale models are excluded from auto-spawned miniature packs unless `allowGiants` is explicitly true.
 */
export function selectArrivalActors<T extends ArrivalCandidate>(
  items: readonly T[],
  opts: { mainUrl?: string; mainName?: string; allowGiants?: boolean } = {},
): { actors: T[]; skippedMain: number; skippedDupes: number; skippedGiants: number } {
  const seen = new Set<string>();
  const main = opts.mainUrl ? assetIdentityOf(opts.mainUrl) : null;
  const actors: T[] = [];
  let skippedMain = 0;
  let skippedDupes = 0;
  let skippedGiants = 0;
  for (const item of items) {
    const id = assetIdentityOf(item.url);
    const sameAsMain =
      !!main &&
      (id.key === main.key ||
        (!!main.path && id.path === main.path && (!main.project || !id.project || main.project === id.project)));
    if (sameAsMain) { skippedMain++; continue; }
    if (seen.has(id.key)) { skippedDupes++; continue; }
    if (!opts.allowGiants && isGiantModel(item.name, item.url, item)) { skippedGiants++; continue; }
    seen.add(id.key);
    actors.push(item);
  }
  return { actors, skippedMain, skippedDupes, skippedGiants };
}
