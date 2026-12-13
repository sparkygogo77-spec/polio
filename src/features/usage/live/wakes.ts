/**
 * ⏰ WAKEWHY (J, 12 Dec 2026: "tell me if my chats are now using a watcher or system that is forcing them to wake up super
 * often as i see in the usage graph"): what woke a chat, which command it was, what that cost, and how often. Pure, so
 * tests/wakewhy.mjs reads it with no page. The causes come from each transcript (helper/feeds/tokens.ts).
 */
import { tok, type TokenTurn } from "../../agents/graph/tokenLay.ts";

export type WakeTurn = Pick<TokenTurn, "n" | "at" | "by" | "wake"> & Partial<Pick<TokenTurn, "tokens" | "steps" | "first" | "read" | "idle">>;
export type WakeChat = { id: string; label: string; emoji: string; colour: string; kind: "coordinator" | "lane"; runBy?: string | null; steps: { at: number; tokens: number; turn: number }[]; turns: WakeTurn[] };
export type Cause = "test" | "build" | "command" | "wait" | "watch" | "helper" | "report" | "coordinator" | "message" | "alarm" | "merge" | "app";
/** `word` for a key, `what` for a sentence ("woke because …"). */
export const CAUSE: Record<Cause, { word: string; what: string; ink: string }> = {
  test: { word: "a test finished", what: "a test it left running finished", ink: "#7dffb0" },
  build: { word: "a build finished", what: "a build it left running finished", ink: "#ff9f5a" },
  command: { word: "a command finished", what: "a command it left running finished", ink: "#5cc8ff" },
  wait: { word: "its wait ended", what: "a wait it set itself ended", ink: "#ff8a8a" },
  watch: { word: "its watcher", what: "a watcher it set itself saw a change", ink: "#ff5fa8" },
  helper: { word: "its helper finished", what: "a helper it started finished", ink: "#c9a0ff" },
  report: { word: "another chat finished", what: "another chat finished a turn", ink: "#ffe45c" },
  coordinator: { word: "the coordinator", what: "the coordinator sent it a message", ink: "#ff7ae0" },
  message: { word: "another chat's message", what: "another chat sent it a message", ink: "#8fa2ff" },
  alarm: { word: "its own alarm", what: "its own alarm rang", ink: "#ffc46b" },
  merge: { word: "a merge", what: "a merge went through", ink: "#4ee0d0" },
  app: { word: "the app", what: "the app sent it a note", ink: "#d8d0ee" },
};

/** A wake is a turn no person started; the first message another chat wrote to start it is not one. */
export const isWake = (t: WakeTurn | undefined): boolean => !!t && t.by !== "J" && t.wake?.kind !== "start";
type Who = (id: string) => Pick<WakeChat, "label" | "emoji" | "kind"> | undefined;
export function causeOf(t: WakeTurn, who: Who): Cause {
  const w = t.wake;
  if (w?.kind === "job") return w.job ?? "command";
  if (w?.kind === "message") return w.from.some((f) => who(f)?.kind === "coordinator") ? "coordinator" : "message";
  return w?.kind === "report" || w?.kind === "merge" || w?.kind === "alarm" ? w.kind : "app";
}
/** "a test it left running failed: Run the page tests" · "another chat finished a turn: 🧪 ALFA" */
export function whyOf(t: WakeTurn, who: Who): string {
  if (t.by === "J") return "your message";
  if (t.wake?.kind === "start") return "the chat that started it";
  const c = causeOf(t, who), w = t.wake, names = (w?.from ?? []).map((f) => who(f)).filter((x) => !!x).map((x) => `${x!.emoji} ${x!.label}`);
  const what = w?.ended === "failed" ? CAUSE[c].what.replace(/finished$|ended$/, "failed") : w?.ended === "stopped" ? CAUSE[c].what.replace(/finished$|ended$/, "was stopped") : CAUSE[c].what;
  const which = names.length ? names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "") : w?.cmd ?? "";
  return which ? `${what}: ${which}` : what;
}
/** What the turn cost; an older Helper sends no sum, so the steps are added up. */
export const costOf = (c: Pick<WakeChat, "steps">, t: WakeTurn) => t.tokens || c.steps.reduce((a, s) => a + (s.turn === t.n ? s.tokens : 0), 0);
/** "read 412k again to wake, 1.9M in the whole turn" */
export function costWords(c: Pick<WakeChat, "steps">, t: WakeTurn): string {
  const all = tok(costOf(c, t));
  return t.first ? `read ${tok(t.first)} again to wake${t.read ? `, ${tok(t.read)} over the turn` : ""} · ${all} in all` : `${all} in all`;
}
export const IDLE_WORDS = "only looked, then went back to waiting";

export interface CauseSum { cause: Cause; n: number; tokens: number; idle: number }
export interface WakeSum { wakes: number; tokens: number; wakeTokens: number; idle: number; idleTokens: number; by: CauseSum[] }
export interface ChatWakes extends WakeSum { id: string; label: string; emoji: string; colour: string; /** Wakes in the last hour, most common cause first. */ hour: number; hourBy: CauseSum[]; /** The most it woke in any one hour of the day. */ worst: number }
export const DAY_MS = 24 * 3600_000, HOUR_MS = 3600_000;
const share = (a: number, b: number) => (b > 0 ? a / b : 0);
/** "33%", "1.6%" */
export const pct = (a: number, b: number) => { const p = share(a, b) * 100; return `${p >= 10 || p === 0 ? Math.round(p) : p < 0.1 ? "<0.1" : Math.round(p * 10) / 10}%`; };

function add(by: CauseSum[], cause: Cause, n: number, tokens: number, idle: number) {
  const had = by.find((b) => b.cause === cause);
  if (had) { had.n += n; had.tokens += tokens; had.idle += idle; } else by.push({ cause, n, tokens, idle });
}
const order = (by: CauseSum[]) => by.sort((a, b) => b.n - a.n || b.tokens - a.tokens);

/** Every chat's wakes over the last day, and the day's: the chats that woke most in the last hour first, then the costliest. */
export function wakeFacts(chats: WakeChat[], now: number): { day: WakeSum; chats: ChatWakes[] } {
  const ids = new Map(chats.map((c) => [c.id, c])), who: Who = (id) => ids.get(id);
  const day: WakeSum = { wakes: 0, tokens: 0, wakeTokens: 0, idle: 0, idleTokens: 0, by: [] };
  const out = chats.map((c) => {
    const s: ChatWakes = { id: c.id, label: c.label, emoji: c.emoji, colour: c.colour, wakes: 0, tokens: 0, wakeTokens: 0, idle: 0, idleTokens: 0, by: [], hour: 0, hourBy: [], worst: 0 };
    const at: number[] = [];
    for (const t of c.turns) {
      if (t.at < now - DAY_MS) continue;
      const cost = costOf(c, t);
      s.tokens += cost;
      if (!isWake(t)) continue;
      const cause = causeOf(t, who), idle = t.idle ? 1 : 0;
      s.wakes++; s.wakeTokens += cost; s.idle += idle; s.idleTokens += idle * cost;
      add(s.by, cause, 1, cost, idle);
      at.push(t.at);
      if (t.at > now - HOUR_MS) { s.hour++; add(s.hourBy, cause, 1, cost, idle); }
    }
    at.sort((a, b) => a - b);
    for (let i = 0, j = 0; j < at.length; j++) { while (at[j]! - at[i]! >= HOUR_MS) i++; s.worst = Math.max(s.worst, j - i + 1); }
    order(s.by); order(s.hourBy);
    day.wakes += s.wakes; day.tokens += s.tokens; day.wakeTokens += s.wakeTokens; day.idle += s.idle; day.idleTokens += s.idleTokens;
    for (const b of s.by) add(day.by, b.cause, b.n, b.tokens, b.idle);
    return s;
  });
  order(day.by);
  return { day, chats: out.filter((s) => s.wakes).sort((a, b) => b.hour - a.hour || b.wakeTokens - a.wakeTokens) };
}

/** More wakes in an hour than this and the chat is named across the top. J can change it there. */
export const LIMIT = 6;
/** "woke 9 times in the last hour: 7 a test finished, 2 its wait ended" */
export const oftenWords = (c: ChatWakes) => `woke ${c.hour} times in the last hour: ${c.hourBy.slice(0, 3).map((b) => `${b.n}× ${CAUSE[b.cause].word}`).join(", ")}`;
