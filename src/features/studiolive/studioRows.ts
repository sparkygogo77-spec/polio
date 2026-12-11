/**
 * 🎛 STUDIO (J, 10 Dec: "if i can see iterations and the agent looking at parts of model i want to see it in my builder"):
 * what the Studio tab's model side shows, read from the Helper's GET /lanes/studio (helper/server/studio.ts).
 * Import-free on purpose: `node tests/studio.mjs` checks it with no server.
 */

export type Look = { part: string; box: [number, number, number, number] | null };
export type StudioIter = { n: number; at: number; what: string; look: Look | null; v: number };
export type StudioLane = {
  lane: string; what: string; look: Look | null; running: boolean;
  frame: number | null; frames: number | null; v: number | null; updated: number; iters: StudioIter[];
};

/** While a chat works the tab asks this often; with none working, rarely. Hidden tab: never. */
export const POLL_WORKING_MS = 1_000;
export const POLL_IDLE_MS = 10_000;

const LANE_RE = /^[A-Za-z0-9_-]{1,40}$/;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const frac = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null);
const words = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");

export function lookOf(v: unknown): Look | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { part?: unknown; box?: unknown };
  const part = words(o.part, 80);
  let box: Look["box"] = null;
  if (Array.isArray(o.box) && o.box.length === 4) {
    const [x = null, y = null, w = null, h = null] = o.box.map(frac);
    if (x !== null && y !== null && w !== null && h !== null && w > 0 && h > 0) box = [x, y, w, h];
  }
  return part || box ? { part, box } : null;
}

/** The Helper's answer as lanes, anything odd dropped. */
export function lanesOf(body: unknown): StudioLane[] {
  const list = body && typeof body === "object" ? (body as { lanes?: unknown }).lanes : null;
  const out: StudioLane[] = [];
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    if (typeof x.lane !== "string" || !LANE_RE.test(x.lane)) continue;
    const iters: StudioIter[] = [];
    for (const i of Array.isArray(x.iters) ? x.iters : []) {
      if (!i || typeof i !== "object") continue;
      const y = i as Record<string, unknown>;
      const n = num(y.n), v = num(y.v);
      if (n === null || v === null) continue;
      iters.push({ n, v, at: num(y.at) ?? v, what: words(y.what), look: lookOf(y.look) });
    }
    out.push({
      lane: x.lane, what: words(x.what), look: lookOf(x.look), running: x.running === true,
      frame: num(x.frame), frames: num(x.frames) || null, v: num(x.v), updated: num(x.updated) ?? 0, iters,
    });
  }
  return out;
}

export const nextPoll = (lanes: StudioLane[], visible: boolean): number | null => (!visible ? null : lanes.some((l) => l.running) ? POLL_WORKING_MS : POLL_IDLE_MS);

/** The newest picture's address (`v` moves only when the chat wrote a new one, so the browser fetches only then). */
export const latestOf = (origin: string, l: StudioLane): string | null => (l.v === null ? null : `${origin}/lanes/studio/${encodeURIComponent(l.lane)}/latest.png?v=${l.v}`);
export const iterPicOf = (origin: string, l: StudioLane, it: StudioIter): string => `${origin}/lanes/studio/${encodeURIComponent(l.lane)}/${it.n}.png?v=${it.v}`;

/** What the big picture shows: a pinned iteration, else the newest (live). */
export function shownOf(origin: string, l: StudioLane, pinned: number | null): { src: string | null; look: Look | null; what: string; iter: StudioIter | null } {
  const it = pinned === null ? null : l.iters.find((i) => i.n === pinned) ?? null;
  if (it) return { src: iterPicOf(origin, l, it), look: it.look, what: it.what, iter: it };
  const last = l.iters.at(-1) ?? null;
  const src = latestOf(origin, l) ?? (last ? iterPicOf(origin, l, last) : null);
  return { src, look: l.look ?? (l.running ? null : last?.look ?? null), what: l.what || last?.what || "", iter: null };
}

/** "working · frame 3 of 8", "iteration 7 of 7", "finished 12 min ago". */
export function stateOf(l: StudioLane, now = Date.now()): string {
  if (l.running) return l.frame !== null && l.frames ? `working · frame ${l.frame} of ${l.frames}` : "working";
  const m = Math.max(0, Math.round((now - l.updated) / 60_000));
  return m < 1 ? "finished just now" : m < 60 ? `finished ${m} min ago` : `finished ${Math.round(m / 60)} h ago`;
}

/** The lane to show: J's pick while it is listed, else the first working one, else the newest. */
export const pickLane = (lanes: StudioLane[], picked: string | null): StudioLane | null =>
  lanes.find((l) => l.lane === picked) ?? lanes.find((l) => l.running) ?? lanes[0] ?? null;
