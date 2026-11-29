/**
 * 🧪 SANDBOX (J, 29 Nov 2026: "i would want these things or models immediately put for use in my sandbox that i play in
 * to test with a checkmark for everything i havent tested yet"). Every take in the Lanterns library is a case to try in
 * Play: situational variants (webswing Z1 high anchor / Z2 level / Z3 low wall) are listed side by side, never a choice.
 * A tick per take for "tested", unticked by default, kept in this browser. No three.js and no React here (Node tests).
 */
export type TakeFile = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type Take = { id: string; name: string; path: string; glb: string | null; at: number };
export type TakeSeries = { name: string; takes: Take[] };

const TICKS = "polio.playtest.tested.v1";

/** The series a take belongs to: its folder plus its name without the last variant part (webswing_z_z1 → webswing_z). */
export function seriesOf(path: string, name: string): string {
  const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "loose";
  const base = name.replace(/_(?:[a-z]?\d+[a-z]?\d*|[a-z])$/i, "");
  return `${dir}/${base || name}`;
}

/** One take per model (its .glb when there is one, else its .blend), grouped into series, newest series first. */
export function takesOf(files: readonly TakeFile[]): TakeSeries[] {
  const by = new Map<string, Take>();
  for (const f of files) {
    const id = `${f.path.slice(0, f.path.lastIndexOf("/") + 1)}${f.name}`.toLowerCase();
    const was = by.get(id);
    const glb = f.ext === "glb" ? f.path : was?.glb ?? null;
    by.set(id, { id, name: f.name, path: glb ?? was?.path ?? f.path, glb, at: Math.max(f.at, was?.at ?? 0) });
  }
  const series = new Map<string, Take[]>();
  for (const t of by.values()) { const s = seriesOf(t.path, t.name); (series.get(s) ?? series.set(s, []).get(s)!).push(t); }
  return [...series.entries()]
    .map(([name, takes]) => ({ name, takes: takes.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) }))
    .sort((a, b) => Math.max(...b.takes.map((t) => t.at)) - Math.max(...a.takes.map((t) => t.at)));
}

export function testedTakes(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(TICKS) ?? "[]") as string[]); } catch { return new Set(); }
}
export function tickTake(id: string, on: boolean): Set<string> {
  const s = testedTakes();
  if (on) s.add(id); else s.delete(id);
  try { localStorage.setItem(TICKS, JSON.stringify([...s])); } catch { /* private window */ }
  return s;
}
/** The next take not yet ticked, after `from` (round the list), for "Next untested". */
export function nextUntested(series: readonly TakeSeries[], tested: ReadonlySet<string>, from: string | null): Take | null {
  const all = series.flatMap((s) => s.takes).filter((t) => t.glb);
  const i = from ? all.findIndex((t) => t.id === from) : -1;
  for (let k = 1; k <= all.length; k++) { const t = all[(i + k) % all.length]!; if (!tested.has(t.id)) return t; }
  return null;
}

/** A set's still parts become blocks you stand on: each box rounded out to whole blocks; parts too big to be a block set (a planet) stay looks only. */
export type SetBox = { min: [number, number, number]; max: [number, number, number] };
export function blocksOf(boxes: readonly SetBox[], most = 96): SetBox[] {
  const out: SetBox[] = [];
  for (const b of boxes) {
    const min = b.min.map((v) => Math.floor(v + 1e-3)) as SetBox["min"], max = b.max.map((v) => Math.ceil(v - 1e-3)) as SetBox["max"];
    if (max.some((v, i) => v - min[i]! > most || v - min[i]! < 1)) continue;
    out.push({ min, max });
  }
  return out;
}
