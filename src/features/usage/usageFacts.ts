/**
 * 📈 USAGEGRAPH (J, 11 Dec 2026), the numbers behind the one usage graph, pure (no imports beyond types) so
 * tests/usagegraph.mjs reads them with no page:
 * - "as well as tokens of the past 10 min have it do an avg of tokens per min of its active run time": `activeMs`,
 *   `perMinute`.
 * - "i need a slower time chart because this one took tokens so fast": `SPANS`, the clock's span J picks.
 * - "group the same function or make each turn a list or infograph of what it did in order": `turnGroups`.
 * - "group chats by model and effort to see correlations and kits and such": `byModelEffort`.
 */

/** A gap between two steps longer than this is idle (waiting on J or asleep), not run time. */
export const IDLE_GAP_MS = 5 * 60_000;
/** One step alone, or the first of a run, counts this much run time (a request takes about this long). */
const STEP_MS = 20_000;

/** How long a chat actually ran: the gaps between its steps, each idle gap left out. */
export function activeMs(ats: number[], idle = IDLE_GAP_MS): number {
  const t = ats.filter((a) => a > 0).sort((a, b) => a - b);
  if (!t.length) return 0;
  let ms = STEP_MS;
  for (let i = 1; i < t.length; i++) { const g = t[i]! - t[i - 1]!; ms += g > idle ? STEP_MS : g; }
  return ms;
}

/** Tokens a minute of run time; 0 with no run time. */
export function perMinute(tokens: number, ms: number): number {
  return ms > 0 ? tokens / (ms / 60_000) : 0;
}

/** "42 min", "3 h 5 min". */
export function minutesWords(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

/** The spans of the clock J picks between: a longer span is a slower chart. `null` is everything the feed holds. */
export const SPANS = [
  { id: "10m", label: "10 min", ms: 10 * 60_000 },
  { id: "1h", label: "1 hour", ms: 60 * 60_000 },
  { id: "6h", label: "6 hours", ms: 6 * 60 * 60_000 },
  { id: "all", label: "Whole day", ms: null },
] as const;
export type SpanId = (typeof SPANS)[number]["id"];
export const isSpan = (v: unknown): v is SpanId => SPANS.some((s) => s.id === v);

/** One step as the token feed gives it. */
export interface FactStep { at: number; tokens: number; kind: "think" | "tool" | "reply"; what: string; turn: number }
/** A run of steps doing the same kind of thing, in order: "Read ×4", with their tokens and a few of their names. */
export interface StepGroup { tool: string; n: number; tokens: number; thought: number; names: string[]; from: number; to: number }

/** The tool a step used: "Read" from "Read: gemini-report.txt"; "Reply" for a reply; "Step" when nothing is said. */
export function toolOf(s: Pick<FactStep, "kind" | "what">): string {
  if (s.kind === "reply" && !s.what) return "Reply";
  const head = (s.what || "").split(/[:(]/)[0]!.trim();
  return head ? head.slice(0, 24) : s.kind === "reply" ? "Reply" : "Step";
}
/** What a step touched, after its tool: "gemini-report.txt". */
const nameOf = (s: Pick<FactStep, "what">) => { const i = (s.what || "").indexOf(":"); return i < 0 ? "" : s.what.slice(i + 1).trim().slice(0, 60); };

/** One turn's steps, in order, with each run of the same tool folded into one group. */
export function turnGroups(steps: FactStep[]): StepGroup[] {
  const out: StepGroup[] = [];
  for (const s of steps) {
    const tool = toolOf(s), last = out[out.length - 1], name = nameOf(s);
    if (last && last.tool === tool) {
      last.n += 1; last.tokens += s.tokens; last.to = s.at;
      if (s.kind === "think") last.thought += 1;
      if (name && last.names.length < 3 && !last.names.includes(name)) last.names.push(name);
    } else out.push({ tool, n: 1, tokens: s.tokens, thought: s.kind === "think" ? 1 : 0, names: name ? [name] : [], from: s.at, to: s.at });
  }
  return out;
}

/** The colour of a kind of step on the turn's strip: reading, changing, running, asking others, replying. */
export function toolColour(tool: string): string {
  const t = tool.toLowerCase();
  if (/^(read|grep|glob|ls|cat|find|webfetch|websearch|get_page|read_)/.test(t)) return "#5fe1ff";
  if (/^(edit|write|multiedit|notebookedit)/.test(t)) return "#7dff8a";
  if (/^(bash|powershell|monitor|run)/.test(t)) return "#ffb454";
  if (/^(agent|task|skill|sendmessage|start_session|workflow)/.test(t)) return "#ff5fd2";
  if (t === "reply") return "#cdbfff";
  return "#a99fc4";
}

/** A chat in the grouping by model and effort. */
export interface ModelChat { id: string; label: string; emoji: string; colour: string; tokens: number | null; model?: string; effort?: string; kit?: string; kind: "coordinator" | "lane" }
export interface ModelRow { key: string; model: string; effort: string; chats: ModelChat[]; tokens: number; avg: number; kits: string[] }

/** "Opus 5.5" from "claude-opus-5-5"; the model as given when it is already a name. */
export function modelName(m: string | undefined): string {
  if (!m) return "Model not known";
  const x = /^claude-([a-z]+)-(\d+)-(\d+)/i.exec(m);
  return x ? `${x[1]![0]!.toUpperCase()}${x[1]!.slice(1)} ${x[2]}.${x[3]}` : m;
}

/** Past chats grouped by model and effort (not by coordinator): biggest spend first, each with its chats' average. */
export function byModelEffort(chats: ModelChat[]): ModelRow[] {
  const rows = new Map<string, ModelRow>();
  for (const c of chats) {
    const model = modelName(c.model), effort = c.effort || "effort not known", key = `${model} · ${effort}`;
    const r = rows.get(key) ?? { key, model, effort, chats: [], tokens: 0, avg: 0, kits: [] };
    r.chats.push(c);
    r.tokens += c.tokens ?? 0;
    for (const k of (c.kit ?? "").split(/[,+\s]+/).filter(Boolean)) if (!r.kits.includes(k)) r.kits.push(k);
    rows.set(key, r);
  }
  for (const r of rows.values()) {
    const measured = r.chats.filter((c) => c.tokens !== null);
    r.avg = measured.length ? r.tokens / measured.length : 0;
    r.chats.sort((a, b) => (b.tokens ?? 0) - (a.tokens ?? 0));
  }
  return [...rows.values()].sort((a, b) => b.tokens - a.tokens);
}
