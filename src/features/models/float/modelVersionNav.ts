/**
 * 🧹 WAVE22 (J: "my versions are merged with the rounds that combined them fix these the ratings should be ther for some of
 * the early versions of each model, make everything navigatable by the model before versions").
 *
 * A round that combined several models (a mammoth and a 1911 in one round) put all their takes in one list of "versions".
 * Here each take is read for the model it is (its file or name: `neon_gun_1911_v3.glb` is the 1911, version 3) and the
 * list becomes model first, then that model's versions, newest first. Nothing is dropped: an early version keeps its own
 * round and option, so the rating J gave it is found where it always was.
 *
 * Pure: no React, no DOM. Tested by `tests/builder-ui-wave22.mjs`.
 */

/** The least a version needs to be sorted: where its rating lives (round + key) and what it is (name / url / label). */
export interface NavVersion { round: string; key: string; label?: string; name?: string; url?: string; title?: string; at?: string; current?: boolean }

export interface ModelFamily<V extends NavVersion = NavVersion> {
  /** The model's own key: "mammoth", "1911", "m16a2". */
  id: string;
  /** For a person: "Mammoth", "1911". */
  label: string;
  /** This model's versions, newest first, each with its number. */
  versions: { v: V; n: number }[];
  /** The version in view is one of these. */
  current: boolean;
}

/** Who made it, what kind of file: not the model's name. */
const NOISE = new Set(["neon", "astra", "opus", "fable", "dot", "codex", "claude", "gun", "guns", "model", "models", "blocky", "voxel", "monarch", "take", "final", "new", "glb", "gltf", "card", "rig", "held"]);
const VERSION = /^(?:v|ver|version|take|t|r|rev|round|pass)(\d+)$/i;

const base = (s: string) => {
  /* the Helper's model URL carries the file in its query: /projects/model?project=lanterns&path=models%2Fmammoth_v4.glb */
  const inQuery = /[?&](?:path|file|glb|url)=([^&#]+)/i.exec(s);
  if (inQuery) { try { s = decodeURIComponent(inQuery[1]!); } catch { s = inQuery[1]!; } }
  const noQuery = s.split(/[?#]/)[0] ?? "";
  const file = noQuery.split(/[\\/]/).pop() ?? noQuery;
  let plain = file; try { plain = decodeURIComponent(file); } catch { /* a lone % */ }
  return plain.replace(/\.(glb|gltf|fbx|obj|vox|json|png|jpe?g|webp)$/i, "");
};

/** The model a take is and its version number when its name or file says one ("mammoth v4", "neon_gun_1911_v3.glb"). */
export function familyOf(text: string): { id: string; version: number | null } {
  const words = base(text).toLowerCase().replace(/([a-z])(v\d+)\b/g, "$1 $2").split(/[\s_\-.·,:()[\]]+/).filter(Boolean);
  let version: number | null = null;
  const kept: string[] = [];
  for (const w of words) {
    const m = VERSION.exec(w);
    if (m) { version = Number(m[1]); continue; }
    if (NOISE.has(w)) continue;
    kept.push(w);
  }
  /* "mammoth 2" with nothing else numbered: a lone trailing number after a word is its version */
  if (version == null && kept.length > 1 && /^\d{1,2}$/.test(kept[kept.length - 1]!) && /[a-z]/.test(kept[kept.length - 2]!)) version = Number(kept.pop());
  return { id: kept.join("-") || words.join("-") || "model", version };
}

/** The best text a version has to say which model it is: its file first, then its name, then its label. */
export function versionText(v: NavVersion): string {
  for (const s of [v.url, v.name, v.label]) if (s && familyOf(s).id !== "model") return s;
  return v.url || v.name || v.label || v.key;
}

const nice = (id: string) => id.split("-").map((w) => (/^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");

/**
 * The versions grouped model first. `list` is newest first (as the drawer has it); each model keeps that order, and a
 * version with no number of its own is numbered by its place (the oldest is v1). The model in view comes first, then the
 * others in the order they were first seen.
 */
export function groupByModel<V extends NavVersion>(list: readonly V[]): ModelFamily<V>[] {
  const by = new Map<string, { v: V; version: number | null; at: number }[]>();
  list.forEach((v, at) => {
    const f = familyOf(versionText(v));
    const row = by.get(f.id) ?? [];
    row.push({ v, version: f.version, at });
    by.set(f.id, row);
  });
  const out: ModelFamily<V>[] = [];
  for (const [id, rows] of by) {
    const count = rows.length;
    const numbered = rows.map((r, i) => ({ v: r.v, n: r.version ?? count - i, at: r.at }));
    /* newest first: a bigger number first; the same number keeps the list's own order */
    numbered.sort((a, b) => (b.n - a.n) || (a.at - b.at));
    out.push({ id, label: nice(id), versions: numbered.map(({ v, n }) => ({ v, n })), current: rows.some((r) => !!r.v.current) });
  }
  const first = out.findIndex((f) => f.current);
  if (first > 0) out.unshift(...out.splice(first, 1));
  return out;
}

/** The model to show: the one J picked if it is still there, else the one in view, else the first. */
export function pickFamily<V extends NavVersion>(families: readonly ModelFamily<V>[], wanted: string | null): ModelFamily<V> | null {
  return families.find((f) => f.id === wanted) ?? families.find((f) => f.current) ?? families[0] ?? null;
}

/** One step through a model's versions from the one at `key` (round:key), wrapping round. */
export function stepVersion<V extends NavVersion>(family: ModelFamily<V>, at: string | null, by: number): V | null {
  const list = family.versions;
  if (!list.length) return null;
  const i = list.findIndex(({ v }) => `${v.round}:${v.key}` === at);
  const from = i < 0 ? (by > 0 ? -1 : 0) : i;
  return list[(((from + by) % list.length) + list.length) % list.length]!.v;
}

/** The rating of each version, found by its own round and key: an early version keeps the score it was given. */
export function ratingsOf<V extends NavVersion>(family: ModelFamily<V>, scoreOf: (v: V) => number | undefined): { n: number; score: number | undefined }[] {
  return family.versions.map(({ v, n }) => ({ n, score: scoreOf(v) }));
}
