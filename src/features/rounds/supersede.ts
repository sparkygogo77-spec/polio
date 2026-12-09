/**
 * 🗳 ROUNDTIDY (J, 9 Dec 2026: "there are a ton of the same redundant designs fed to me when we have updated questions,
 * the old ones should automatically go away if there is a new one, the design models should be seperate if the
 * animations cross compatibile"): an open round leaves the feed once a newer round of the same chat replaces it.
 *
 * Two kinds, each replaced only by its own kind:
 *   · a design (or any round that is not a set of clips) goes when a newer design of the same chat names it in
 *     `linked` and carries the same name with a higher number ("godzilla3-2" linked to "godzilla3-1"). A different
 *     question about it ("wasp-1-stinger" linked to "wasp-1") is not a new take, so both stay.
 *   · an animations round (two or more options, each on its own clip) goes when a newer animations round of the same
 *     chat plays at least half of its clips: the clips carry over to the new body, so the old list is the same list.
 * A round J already answered (`chosen`) is never touched; an open question that belongs to a round that went goes with it.
 * Pure (no imports): `lanes.ts` uses it when it reads the feed, and node tests import it straight.
 */

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const open = (r: Row) => { const c = r.chosen; return !(typeof c === "string" ? c.trim() : c && typeof c === "object" ? Object.keys(c).length : c); };
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const timeOf = (r: Row) => { const t = Date.parse(str(r.at)); return Number.isFinite(t) ? t : 0; };

/** The clips a round plays, when it is an animations round (two or more options on different clips); else none. */
export function clipsOf(r: Row): string[] {
  const opts = Array.isArray(r.options) ? (r.options as Row[]) : [];
  const clips = [...new Set(opts.map((o) => str(o?.clip)).filter(Boolean))];
  return clips.length >= 2 ? clips : [];
}

/** "godzilla3-2" → { stem: "godzilla3", n: 2 }; an id that does not end in a number has no take number. */
export function takeOf(id: string): { stem: string; n: number } | null {
  const m = /^(.*?)-(\d+)$/.exec(id.trim());
  return m ? { stem: m[1] ?? "", n: Number(m[2]) } : null;
}

/** Ids of the open rounds a newer round replaces, each with the id of the round that replaces it. */
export function supersededRounds(rows: unknown): Map<string, string> {
  const out = new Map<string, string>();
  if (!Array.isArray(rows)) return out;
  const all = (rows as Row[]).filter((r) => r && typeof r.id === "string");
  for (const old of all) {
    if (!open(old)) continue;
    const id = str(old.id), lane = flat(str(old.lane)), at = timeOf(old), clips = clipsOf(old), take = takeOf(id);
    const newer = all.filter((y) => y !== old && flat(str(y.lane)) === lane && (timeOf(y) > at || (timeOf(y) === at && (takeOf(str(y.id))?.n ?? 0) > (take?.n ?? 0))));
    let by: Row | undefined;
    if (clips.length) {
      const need = Math.ceil(clips.length / 2);
      by = newer.find((y) => { const c = clipsOf(y); return c.length && clips.filter((x) => c.includes(x)).length >= need; });
    } else if (take) {
      by = newer.find((y) => { const t = takeOf(str(y.id)); return !clipsOf(y).length && str(y.linked) === id && !!t && t.stem === take.stem && t.n > take.n; });
    }
    if (by) out.set(id, str(by.id));
  }
  /* A chain (1 → 2 → 3): each points at the newest that replaces it. */
  for (const [k, v] of out) { let to = v, guard = 0; while (out.has(to) && guard++ < 50) to = out.get(to)!; out.set(k, to); }
  return out;
}

/** The feed's `iterations[]` and `decisions[]` with the replaced open rounds (and their open questions) left out. */
export function dropSuperseded(iterations: unknown, decisions: unknown): { iterations: unknown; decisions: unknown; gone: Map<string, string> } {
  const gone = supersededRounds(iterations);
  if (!gone.size) return { iterations, decisions, gone };
  const its = (iterations as Row[]).filter((r) => !(r && typeof r.id === "string" && gone.has(str(r.id))));
  const ds = Array.isArray(decisions) ? (decisions as Row[]).filter((d) => !(d && (gone.has(str(d.iteration)) || gone.has(str(d.id))) &&!str(d.answer) && d.closed !== true)) : decisions;
  return { iterations: its, decisions: ds, gone };
}
