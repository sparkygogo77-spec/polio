/**
 * 🎬 LIVE RENDERS (J, 1 Dec: "can you make the render live viewable and happening through the helper visually into my
 * builder workspace?"): what the "Live renders" tile shows, read from the Helper's GET /lanes/renders.
 * Import-free on purpose: `node tests/renders.mjs` checks it with no server.
 */

export type RenderRow = { lane: string; what: string; frame: number | null; frames: number | null; minutes: number; v: number | null; updated: number };

/** While a job runs the tile asks this often (a few times a second at most). */
export const POLL_RUNNING_MS = 500;
/** With none running, one small question this often; nothing else runs. */
export const POLL_IDLE_MS = 15_000;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

/** The Helper's answer as rows, anything odd dropped. */
export function rowsOf(body: unknown): RenderRow[] {
  const list = body && typeof body === "object" ? (body as { renders?: unknown }).renders : null;
  const out: RenderRow[] = [];
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    if (typeof x.lane !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(x.lane)) continue;
    out.push({ lane: x.lane, what: typeof x.what === "string" ? x.what.slice(0, 120) : "", frame: num(x.frame), frames: num(x.frames) || null, minutes: num(x.minutes) ?? 0, v: num(x.v), updated: num(x.updated) ?? 0 });
  }
  return out;
}

/** How long until the next look: quick while something runs, slow when nothing does, never while the tab is hidden or the tile shut. */
export const nextPoll = (rows: RenderRow[], visible: boolean, open: boolean): number | null => (!open || !visible ? null : rows.length ? POLL_RUNNING_MS : POLL_IDLE_MS);

/** The picture's address; `v` changes only when the job wrote a new frame, so the browser fetches only then. */
export const pictureOf = (origin: string, r: RenderRow): string | null => (r.v === null ? null : `${origin}/lanes/renders/${encodeURIComponent(r.lane)}.png?v=${r.v}`);

/** "frame 12 of 48 · 7 min", "frame 3 · 1 min", "just started". */
export function progressOf(r: RenderRow): string {
  const f = r.frame === null ? "" : r.frames ? `frame ${r.frame} of ${r.frames}` : `frame ${r.frame}`;
  const m = r.minutes < 1 ? "just started" : `${r.minutes} min`;
  return f ? `${f} · ${m}` : m;
}

/** How far along, 0..1, or null when the job did not say how many frames. */
export const shareOf = (r: RenderRow): number | null => (r.frame !== null && r.frames ? Math.max(0, Math.min(1, r.frame / r.frames)) : null);
