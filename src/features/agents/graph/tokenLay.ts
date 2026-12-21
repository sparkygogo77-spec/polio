/**
 * 📈 TOKENGRAPH: the numbers behind the one live token graph and each pane's token line, pure (no imports) so
 * tests/tokengraph-*.mjs read them with no page.
 *
 * Every chat is one line on one shared clock (so lines line up across chats) and one shared token scale: each step
 * (one request) lifts the line by what it cost, so a bump is a step, a thinking bump is a step that thought first, a
 * run of bumps is a turn, and the line's end is the chat's total.
 */

export type StepKind = "think" | "tool" | "reply";
export interface TokenStep { at: number; tokens: number; out: number; kind: StepKind; what: string; turn: number; /** 📊 USAGELINES: the files it changed (absent from an older Helper). */ files?: { f: string; add: number; gone: number }[] }
/** 🕸 CHATGRAPH: what woke a turn and which chats it came from (helper/feeds/tokens.ts; absent on an older Helper). */
export type WakeKind = "report" | "message" | "merge" | "job" | "alarm" | "start" | "other";
/** ⏰ WAKEWHY: `job`, `cmd`, `ended`: which command's end woke it (absent on an older Helper, as are a turn's first, read and idle). */
export interface TurnWake { kind: WakeKind; from: string[]; job?: "build" | "test" | "wait" | "watch" | "helper" | "command"; cmd?: string; ended?: "ok" | "failed" | "stopped" }
export interface TokenTurn { n: number; at: number; by: "J" | "wake"; tokens: number; steps: number; wake?: TurnWake; first?: number; read?: number; idle?: boolean }
export interface TokenChat { id: string; total: number; out: number; at: number; turns: TokenTurn[]; steps: TokenStep[] }
export type TokensRead = { ok: true; now: number; chats: TokenChat[] } | { ok: false; error: string };
export type ChatName = { label: string; emoji: string; colour: string };

/** 1234 → "1.2k", 5_918_051 → "5.9M". */
export function tok(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}k`;
  return String(Math.round(n));
}

export interface Pt { x: number; y: number; i: number; cum: number }
export interface Line { id: string; pts: Pt[]; total: number; turnStarts: number[] }
export interface Lay { t0: number; t1: number; top: number; lines: Line[]; total: number }

const amount = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, n)) : 0;

// Preserve the source index for hover details. Distinct requests can share a millisecond.
function orderedSteps(steps: TokenStep[]) {
  const sorted = steps.map((step, i) => ({ step, i }))
    .filter(({ step }) => Number.isFinite(step?.at) && step.at >= 0 && step.at <= Number.MAX_SAFE_INTEGER)
    .sort((a, b) => a.step.at - b.step.at || amount(a.step.tokens) - amount(b.step.tokens) ||
      amount(a.step.out) - amount(b.step.out) || a.step.turn - b.step.turn);
  const seen = new Set<string>();
  return sorted.filter(({ step: s }, i) => {
    if (s.at !== sorted[i - 1]?.step.at && s.at !== sorted[i + 1]?.step.at) return true;
    const key = JSON.stringify([s.at, s.turn, s.kind, s.what, s.tokens, s.out, s.files]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ step, i }) => ({ i, step: { ...step, tokens: amount(step.tokens), out: amount(step.out) } }));
}

export function cleanChat(chat: TokenChat): TokenChat {
  const steps = orderedSteps(chat.steps ?? []).map(row => row.step);
  return { ...chat, steps, turns: (chat.turns ?? []).map(t => ({ ...t, tokens: amount(t.tokens) })),
    total: Number.isFinite(chat.total) && chat.total >= 0 ? chat.total : steps.reduce((sum, s) => sum + s.tokens, 0),
    out: amount(chat.out) };
}

/** Where every step of every chat sits in a w × h box: x on one clock from the first step to `now`, y the running total. */
export function lay(chats: TokenChat[], w: number, h: number, now: number): Lay {
  const series = chats.map(c => ({ id: c.id, rows: orderedSteps(c.steps) }));
  let first = Infinity, last = amount(now), top = 1;
  for (const { rows } of series) {
    if (!rows.length) continue;
    first = Math.min(first, rows[0]!.step.at);
    last = Math.max(last, rows[rows.length - 1]!.step.at);
    top = Math.max(top, rows.reduce((sum, row) => sum + row.step.tokens, 0));
  }
  const t0 = Number.isFinite(first) ? first : last - 3600_000;
  const t1 = Math.max(last, t0 + 60_000);
  const X = (t: number) => Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) * amount(w);
  const Y = (v: number) => Math.max(0, 1 - v / top) * amount(h);
  const lines = series.map((c) => {
    let cum = 0, turn = -1;
    const pts: Pt[] = [], turnStarts: number[] = [];
    c.rows.forEach(({ step: s, i }) => {
      if (s.turn !== turn) { turn = s.turn; turnStarts.push(pts.length); }
      cum += s.tokens;
      pts.push({ x: X(s.at), y: Y(cum), i, cum });
    });
    return { id: c.id, pts, total: cum, turnStarts };
  });
  return { t0, t1, top, lines, total: lines.reduce((a, l) => a + l.total, 0) };
}

/** The bump nearest a point, within `r` pixels; null when none is that close. */
export function nearest(l: Lay, x: number, y: number, r = 12): { id: string; i: number } | null {
  let best: { id: string; i: number } | null = null, d = r * r;
  for (const line of l.lines) for (const p of line.pts) {
    const e = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (e <= d) { d = e; best = { id: line.id, i: p.i }; }
  }
  return best;
}

/** What a bump is, in words: whose, which turn, what the step did (and whether it thought first), its tokens. */
export function bumpWords(c: TokenChat, i: number, name?: ChatName): string {
  const s = c.steps[i];
  if (!s) return "";
  const t = c.turns.find((x) => x.n === s.turn);
  const did = s.what || (s.kind === "reply" ? "a reply" : "a step");
  const head = `${name ? `${name.emoji} ${name.label}`.trim() : c.id} · turn ${s.turn}${t ? (t.by === "J" ? " (J's message)" : " (a wake)") : ""}`;
  const step = `${s.kind === "think" ? "Thinking, then " : ""}${did}`;
  const nums = `${tok(s.tokens)} tokens this step (${tok(s.out)} written${s.kind === "think" ? ", thinking included" : ""})`;
  const sums = `${t ? `turn ${tok(t.tokens)} in ${t.steps} steps · ` : ""}chat ${tok(c.total)}`;
  return [head, step, nums, sums].join("\n");
}

/** The chat's turns as bars: tokens and step counts, oldest first. */
export const turnBars = (c: TokenChat) => c.turns.map((t) => ({ n: t.n, tokens: t.tokens, steps: t.steps, by: t.by }));

/** How fast the chat spends now: tokens in the last `ms` of steps before `now`. */
export const spentWithin = (c: TokenChat, now: number, ms = 10 * 60_000) => c.steps.filter((s) => s.at > now - ms).reduce((a, s) => a + s.tokens, 0);

/** The six looks of a pane's token line (TOKENGRAPH round 1), in the order the round shows them. */
export const LOOKS = ["spark", "turns", "ring", "strip", "pulse", "rate"] as const;
export type Look = (typeof LOOKS)[number];
export const LOOK_WORDS: Record<Look, string> = {
  spark: "A small line of its running total, the total beside it",
  turns: "A bar a turn, as tall as that turn's tokens",
  ring: "A ring filled by its share of every chat's tokens today",
  strip: "One strip cut into its turns, each as wide as its tokens",
  pulse: "Its last 24 steps as ticks, thinking steps bright",
  rate: "The total and how much it spent in the last 10 minutes",
};
export const isLook = (v: unknown): v is Look => typeof v === "string" && (LOOKS as readonly string[]).includes(v);
