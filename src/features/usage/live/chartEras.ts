/**
 * 🧭 FABLEPANEL (J, 16 Dec 2026), the live chart's eras and names, pure so tests read them with no page:
 *   · "lets group timelines of the graph by turns of coordinators gemini or claude well call gemini G1 starting now, so the
 *     eras will be colored in the background very dark": each coordinator's time is one era, from its first step to the
 *     next coordinator's; Claude coordinators keep their own name (C92), Gemini ones are G1, G2 … in the order they began;
 *   · "find the best longest most consistent turn to put the name of the chat along the line … and dont change it": each
 *     line's name stands on the middle of its longest turn, tilted along the line; once chosen the place is kept.
 */
import { uAt, type Clock, type LiveChat, type LiveLine } from "./liveMath.ts";

export interface Era { id: string; label: string; colour: string; from: number; to: number; gemini: boolean }

/** Zoom changes the scale only. Pointer inspection takes priority over keyboard focus. */
export function lineAppearance(id: string, pointed?: string, keyboard?: string) {
  const active = pointed ?? keyboard;
  return { showName: active === id, opacity: active === undefined || active === id ? 1 : 0.32 };
}

/** A line's buttons show while it is inspected. Out of sight they still take the Tab key (display or visibility would stop it), but no pointer. */
export const controlLook = (shown: boolean): { opacity: number; pointerEvents?: "none" } => (shown ? { opacity: 1 } : { opacity: 0, pointerEvents: "none" });

/** Try both sides of the pointer and leave room for nearby end icons. */
export function namePopup(x: number, y: number, width: number, height: number, icons: ChartIcon[] = []) {
  const maxWidth = Math.max(0, Math.min(210, width - 12));
  const left = Math.max(6, Math.min(width - maxWidth - 6, x - maxWidth / 2));
  const tops = [y - 44, y + 20, 4, height - 28].filter(t => t >= 4 && t <= height - 28 && (t > y || t + 24 < y));
  for (const top of tops) {
    const row = icons.filter(p => p.y + p.r >= top && p.y - p.r <= top + 24);
    const starts = [left, ...row.flatMap(p => [p.x - p.r - maxWidth - 2, p.x + p.r + 2])];
    for (const start of starts.sort((a, b) => Math.abs(a - left) - Math.abs(b - left))) {
      if (start >= 6 && start + maxWidth <= width - 6 && row.every(p => p.x + p.r < start || p.x - p.r > start + maxWidth))
        return { left: start, top, maxWidth, height: 24 };
    }
  }
  return { left, top: tops[0] ?? 4, maxWidth, height: 24 };
}

export type ChartIcon = { x: number; y: number; r: number };

/** Keep the true endpoint when free, otherwise search outward in icon-sized rings. */
export function iconPosition(point: ChartIcon, placed: ChartIcon[], width: number, height: number) {
  const { x, y, r } = point;
  const step = 2 * r + 2;
  for (let ring = 0; ring <= Math.ceil(Math.max(width, height) / step); ring++) {
    for (let i = 0; i < Math.max(1, 8 * ring); i++) {
      const angle = i * Math.PI / (4 * ring || 1);
      const a = Math.max(r, Math.min(width - r, x - Math.cos(angle) * ring * step));
      const b = Math.max(r, Math.min(height - r, y - Math.sin(angle) * ring * step));
      if (placed.every(p => (p.x - a) ** 2 + (p.y - b) ** 2 >= (r + p.r + 1) ** 2)) return { x: a, y: b, r };
    }
  }
  return point;
}

/** A coordinator runs on Gemini when its model says so. */
export const isGemini = (model: string | undefined) => /gemini/i.test(model ?? "");

/** One era per coordinator, in the order they began; each runs to the next one's start (the last to `end`). */
export function erasOf(chats: (Pick<LiveChat, "id" | "label" | "colour" | "kind" | "steps"> & { model?: string })[], clock: Clock, end = clock.end): Era[] {
  const coords = chats.filter((c) => c.kind === "coordinator" && c.steps.length).sort((a, b) => a.steps[0]!.at - b.steps[0]!.at);
  let g = 0;
  const out: Era[] = [];
  for (const c of coords) {
    const from = uAt(clock, c.steps[0]!.at), gem = isGemini(c.model);
    const label = gem ? `G${++g}` : c.label;
    const last = out[out.length - 1];
    /* Two coordinators that began together share no sliver: the later one takes the era. */
    if (last && from - last.from < 1000) out.pop();
    out.push({ id: c.id, label, colour: c.colour, from, to: end, gemini: gem });
  }
  for (let k = 0; k < out.length - 1; k++) out[k]!.to = out[k + 1]!.from;
  return out;
}

/** A turn's stretch along one line: uptime from, to; `cum` at both ends. */
export interface TurnSpan { chat: string; turn: number; from: number; to: number; cumFrom: number; cumTo: number }

/** Every turn of a line, as the stretch of uptime its steps cover. */
export function turnSpans(l: Pick<LiveLine, "pts">, turnOf: (chat: string, i: number) => number | undefined): TurnSpan[] {
  const out: TurnSpan[] = [];
  for (const p of l.pts) {
    const t = turnOf(p.chat, p.i);
    if (t === undefined) continue;
    const last = out[out.length - 1];
    if (last && last.chat === p.chat && last.turn === t) { last.to = p.u; last.cumTo = p.cum; }
    else out.push({ chat: p.chat, turn: t, from: p.u, to: p.u, cumFrom: p.cum, cumTo: p.cum });
  }
  return out;
}

/**
 * Where a line's name stands: on its longest turn (ties: the newer), at a place along it. `taken` are other names' spots in
 * screen pixels; the spot moves along the turn (middle first, then either side) until it is clear of them by `gap`.
 */
export function nameSpot(spans: TurnSpan[], px: (u: number) => number, py: (cum: number) => number, taken: { x: number; y: number }[] = [], gap = { x: 175, y: 16 }): number | null {
  if (!spans.length) return null;
  /* The longest turn first (ties: the newer); when every place on it is taken, the next longest, and so on. */
  const order = [...spans].sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.from - a.from);
  /* Names lie along their lines, so two on one slope clash by distance, not by height alone. */
  const clash = (x: number, y: number) => taken.some((t) => Math.hypot(t.x - x, ((t.y - y) * gap.x) / (gap.y * 3)) < gap.x);
  for (const s of order.slice(0, 4)) {
    const len = s.to - s.from;
    const cumAt = (u: number) => (len ? s.cumFrom + ((u - s.from) / len) * (s.cumTo - s.cumFrom) : s.cumFrom);
    for (const f of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
      const u = s.from + len * f;
      if (!clash(px(u), py(cumAt(u)))) return u;
    }
  }
  const best = order[0]!;
  return best.from + (best.to - best.from) * 0.5;
}

/** The tilt of a line at a place on screen, in degrees, kept readable (never steeper than `most`). */
export function tiltAt(x0: number, y0: number, x1: number, y1: number, most = 38): number {
  if (Math.abs(x1 - x0) < 0.5) return 0;
  const deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return Math.max(-most, Math.min(most, deg));
}
