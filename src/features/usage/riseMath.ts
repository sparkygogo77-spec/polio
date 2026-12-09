/**
 * 📈 TOKENRISE (J, 8 Dec 2026: "a graph page where the icons of the chats rise according to their tokens but their all
 * moving in time in accordance to eachother … it should grow icon size based on how heavy it is on my pc by GB or MB …
 * when a chat is done its left behind and stopped and i have one continuous stream and each phase of coordiantors is
 * marked somehow"): the numbers behind the race, pure (no imports) so tests/tokenrise-*.mjs read them with no page.
 *
 * One shared clock (x, first step → now) and one shared token scale (y). A working chat's icon rides at "now" at the
 * height of its running total; a finished chat's icon stays where its last step left it. The icon's size follows the
 * chat's memory on this PC. Each coordinator's stretch is a band on the clock.
 */

export interface RiseStep { at: number; tokens: number }
export interface RiseChat {
  id: string; label: string; emoji: string; colour: string;
  kind: "coordinator" | "lane"; runBy: string | null;
  /** Still working (the usage read says live); false = finished, left where it stopped. */
  live: boolean;
  /** Its programs' memory on this PC in MB, null when none is running (or the Helper is not there). */
  mb: number | null;
  steps: RiseStep[];
}
export interface Stretch { id: string; label: string; colour: string; from: number; to: number | null }

export interface RiseIcon {
  id: string; x: number; y: number; r: number; total: number; done: boolean; spike: number;
  /** The trail behind the icon: its running total step by step (and on to now while it works). */
  trail: { x: number; y: number }[];
}
export interface RiseBand { id: string; label: string; colour: string; x0: number; x1: number; row: number }
export interface RiseLay { t0: number; t1: number; top: number; icons: RiseIcon[]; bands: RiseBand[] }

/** How long "spiking" looks back: tokens spent in the last 10 minutes. */
export const SPIKE_MS = 10 * 60_000;
/** A chat is spiking when it spent this much in the last 10 minutes. */
export const SPIKE_TOKENS = 2_000_000;
const MIN_R = 9, MAX_R = 40;

/** Icon radius from memory: 9 px with nothing measured, then by the square root of MB (area follows memory), 40 px cap.
 *  100 MB → 14, 400 MB → 19, 1 GB → 25, 2 GB → 32, 4 GB+ → 40. */
export function iconR(mb: number | null): number {
  if (mb === null || !(mb > 0)) return MIN_R;
  return Math.min(MAX_R, Math.round((MIN_R + 0.5 * Math.sqrt(mb)) * 10) / 10);
}

/** "640 MB", "1.4 GB". */
export function memWords(mb: number | null): string {
  if (mb === null) return "not running on this PC";
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1)} GB` : `${Math.round(mb)} MB`;
}

export const totalOf = (c: Pick<RiseChat, "steps">) => c.steps.reduce((a, s) => a + s.tokens, 0);
export const spentLately = (c: Pick<RiseChat, "steps">, now: number, ms = SPIKE_MS) => c.steps.filter((s) => s.at > now - ms).reduce((a, s) => a + s.tokens, 0);

/** Lay every chat out in a w × h box. */
export function riseLay(chats: RiseChat[], stretches: Stretch[], w: number, h: number, now: number): RiseLay {
  const ats = chats.flatMap((c) => c.steps.map((s) => s.at)).filter((t) => t > 0);
  const t0 = ats.length ? Math.min(...ats) : now - 3600_000;
  const t1 = Math.max(now, ats.length ? Math.max(...ats) : now, t0 + 60_000);
  const top = Math.max(1, ...chats.map(totalOf));
  const pad = MAX_R; /* room so the biggest icon at the top or the right edge stays in the box */
  const X = (t: number) => ((t - t0) / (t1 - t0)) * (w - pad);
  const Y = (v: number) => h - (v / top) * (h - pad);
  const icons: RiseIcon[] = chats.map((c) => {
    const steps = [...c.steps].sort((a, b) => a.at - b.at);
    let cum = 0;
    const trail = [{ x: X(steps[0]?.at ?? t0), y: h }];
    for (const s of steps) { cum += s.tokens; trail.push({ x: X(s.at), y: Y(cum) }); }
    const done = !c.live;
    const last = trail[trail.length - 1]!;
    if (!done) trail.push({ x: X(t1), y: last.y });
    const end = trail[trail.length - 1]!;
    return { id: c.id, x: end.x, y: end.y, r: iconR(c.mb), total: cum, done, spike: spentLately(c, now), trail };
  });
  /* Working icons share the "now" edge: where two would sit on each other, the later steps one icon-width back (the
     height, which is its tokens, never moves). */
  const riders = icons.filter((i) => !i.done).sort((a, b) => a.y - b.y);
  const placed: RiseIcon[] = [];
  for (const i of riders) {
    let x = i.x;
    for (let guard = 0; guard < 40; guard++) {
      const hit = placed.find((p) => Math.hypot(p.x - x, p.y - i.y) < p.r + i.r + 2);
      if (!hit) break;
      x = hit.x - hit.r - i.r - 2;
    }
    i.x = x;
    placed.push(i);
  }
  /* Coordinator stretches: a band each on the clock; a stretch that overlaps the one before goes on a second row. */
  const bands: RiseBand[] = [];
  const sorted = [...stretches].filter((s) => (s.to ?? now) >= t0 && s.from <= t1).sort((a, b) => a.from - b.from);
  const rowEnds: number[] = [];
  for (const s of sorted) {
    const x0 = Math.max(0, X(s.from)), x1 = Math.min(w - pad, X(s.to ?? t1));
    let row = rowEnds.findIndex((e) => e <= x0 + 0.5);
    if (row < 0) { row = rowEnds.length; rowEnds.push(0); }
    rowEnds[row] = x1;
    bands.push({ id: s.id, label: s.label, colour: s.colour, x0, x1: Math.max(x1, x0 + 2), row });
  }
  return { t0, t1, top, icons, bands };
}

/** The view J swaps between: every chat at once, or one chat alone (◀ ▶ to the next). */
export type RiseView = "all" | "one";
/** The next chat in the one-chat view, `dir` +1 or -1, wrapping round. */
export function stepChat(ids: string[], cur: string | null, dir: 1 | -1): string | null {
  if (!ids.length) return null;
  const i = cur ? ids.indexOf(cur) : -1;
  return ids[(((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir) % ids.length + ids.length) % ids.length] ?? null;
}
