/**
 * 📊 USAGEPANES (J, 9 Dec 2026: "condense all the information onto single panels and assign them to each chat pane
 * associately and a one button in the c panel that shows all of their usage at once extending out to the right of
 * the c panel"): what one chat's usage card says, worked out from its steps (the TOKENGRAPH feed) and its memory and
 * CPU (the Helper's /lanes/load). Pure: no React, no fetch, so a test runs it with node alone.
 */
import type { TokenChat } from "../agents/graph/tokenLay";

/** A chat that spent this much in the last 10 minutes glows on its card (the race's spike line). */
export const CARD_SPIKE_TOKENS = 2_000_000;
export const CARD_RECENT_MS = 10 * 60_000;
/** A chat whose last step is this old reads "quiet". */
export const CARD_QUIET_MS = 20 * 60_000;

export interface CardLoad { mb: number | null; cpu: number | null }
export interface CardFacts {
  has: boolean;
  total: number;
  recent: number;
  spiking: boolean;
  quiet: boolean;
  turns: number;
  steps: number;
  byJ: number;
  woke: number;
  thinks: number;
  upMs: number;
  idleMs: number;
  last: string;
  mb: number | null;
  cpu: number | null;
}

export function cardFacts(c: TokenChat | null | undefined, load: CardLoad | null | undefined, now: number): CardFacts {
  const mb = load?.mb ?? null, cpu = load?.cpu ?? null;
  if (!c || !c.steps.length) return { has: false, total: 0, recent: 0, spiking: false, quiet: true, turns: 0, steps: 0, byJ: 0, woke: 0, thinks: 0, upMs: 0, idleMs: 0, last: "", mb, cpu };
  const first = c.steps[0]!.at, lastAt = c.steps.reduce((a, s) => Math.max(a, s.at), 0);
  const recent = c.steps.filter((s) => s.at > now - CARD_RECENT_MS).reduce((a, s) => a + s.tokens, 0);
  const lastStep = c.steps[c.steps.length - 1]!;
  return {
    has: true,
    total: c.total || c.steps.reduce((a, s) => a + s.tokens, 0),
    recent,
    spiking: recent >= CARD_SPIKE_TOKENS,
    quiet: now - lastAt > CARD_QUIET_MS,
    turns: c.turns.length,
    steps: c.steps.length,
    byJ: c.turns.filter((t) => t.by === "J").length,
    woke: c.turns.filter((t) => t.by === "wake" && t.wake?.kind !== "start").length,
    thinks: c.steps.filter((s) => s.kind === "think").length,
    upMs: Math.max(0, lastAt - first),
    idleMs: Math.max(0, now - lastAt),
    last: lastStep.what.replace(/^said: /, "") || (lastStep.kind === "think" ? "thinking" : ""),
    mb, cpu,
  };
}

/** The card's line: cumulative tokens over the chat's own time, as an SVG polyline in a w×h box, and where turns start. */
export function cardSpark(c: TokenChat | null | undefined, w: number, h: number): { line: string; turnXs: number[]; thinkPts: [number, number][] } {
  if (!c || !c.steps.length) return { line: "", turnXs: [], thinkPts: [] };
  const t0 = c.steps[0]!.at, t1 = Math.max(t0 + 1, c.steps[c.steps.length - 1]!.at);
  const total = Math.max(1, c.steps.reduce((a, s) => a + s.tokens, 0));
  const X = (at: number) => +(((at - t0) / (t1 - t0)) * w).toFixed(1);
  const Y = (cum: number) => +(h - (cum / total) * (h - 2) - 1).toFixed(1);
  let cum = 0, turn = -1;
  const pts: string[] = [`0,${h}`], turnXs: number[] = [], thinkPts: [number, number][] = [];
  for (const s of c.steps) {
    if (s.turn !== turn) { turn = s.turn; turnXs.push(X(s.at)); }
    cum += s.tokens;
    const p: [number, number] = [X(s.at), Y(cum)];
    pts.push(`${p[0]},${p[1]}`);
    if (s.kind === "think") thinkPts.push(p);
  }
  return { line: pts.join(" "), turnXs, thinkPts };
}

/** "3h 10m", "12m", "40s". */
export function spanWords(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60), r = m % 60;
  return h < 48 ? `${h}h${r ? ` ${r}m` : ""}` : `${Math.round(h / 24)}d`;
}

/** The order the cards stand in: the coordinator first, then its chats as the panel lists them; working ones are not moved. */
export function cardOrder<T extends { id: string }>(chats: T[], only: string | null): T[] {
  const seen = new Set<string>();
  const out = chats.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  return only ? out.filter((c) => c.id === only) : out;
}
