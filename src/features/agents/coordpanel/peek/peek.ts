/**
 * 🛰 WORKPEEK: the plain rules behind a chat's background work and its task peek (no imports, so tests/workpeek.mjs runs
 * them under Node). The shapes are the Helper's (helper/server/peek.ts).
 */
export type PeekState = "running" | "done" | "failed" | "stopped";
export interface PeekAgent { id: string; label: string; state: PeekState; doing: string; started: number; at: number }
export interface PeekPhase { title: string; agents: PeekAgent[] }
export interface PeekRun { id: string; kind: "workflow" | "helpers"; name: string; line: string; state: PeekState; started: number; ended?: number; phases: PeekPhase[]; next: string[] }
export interface PeekCommand { id: string; words: string; state: PeekState; started: number; ended?: number }
export interface PeekRead { now: number; runs: PeekRun[]; commands: PeekCommand[] }

export const STATE_WORD: Record<PeekState, string> = { running: "Running", done: "Done", failed: "Failed", stopped: "Stopped" };
export const STATE_INK: Record<PeekState, string> = { running: "#4da3ff", done: "#5fe08a", failed: "#ff6b7a", stopped: "#c9a2ff" };

/** An answer of the Helper's, or null when it is anything else (an older Helper, a page of words). */
export function readPeek(v: unknown): PeekRead | null {
  const o = v as { ok?: unknown; now?: unknown; runs?: unknown; commands?: unknown } | null;
  return o && typeof o === "object" && o.ok === true && Array.isArray(o.runs) && Array.isArray(o.commands) ? { now: Number(o.now) || 0, runs: o.runs as PeekRun[], commands: o.commands as PeekCommand[] } : null;
}
export const agentsOf = (r: PeekRun): PeekAgent[] => r.phases.flatMap((p) => p.agents);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** How many things run now: a workflow's agents, the helpers, the commands. */
export const runningIn = (r: PeekRead | null | undefined): number => (r ? r.runs.reduce((n, x) => n + agentsOf(x).filter((a) => a.state === "running").length, 0) + r.commands.filter((c) => c.state === "running").length : 0);
export function runWords(r: PeekRun): string {
  const all = agentsOf(r), on = all.filter((a) => a.state === "running").length;
  return r.state === "running" ? (on ? `${count(on, "agent")} running` : "Between phases") : `${count(all.length, "agent")} · ${STATE_WORD[r.state].toLowerCase()}`;
}
export const phaseCount = (p: PeekPhase): string => `${p.agents.filter((a) => a.state === "done").length}/${p.agents.length}`;

/** The task list's one line: the step it is on, else the next one waiting, else that all is done. */
export function stepNow(items: readonly { content: string; status: string }[]): { words: string; state: string } | null {
  if (!items.length) return null;
  const at = items.find((x) => x.status === "in_progress") ?? items.find((x) => x.status === "pending");
  return at ? { words: at.content, state: at.status } : { words: `All ${items.length} done`, state: "completed" };
}

/** Which boxes are open, kept by chat; the coordinator's share one key, so the next coordinator opens the same way. */
export type OpenMap = Record<string, boolean>;
export const keepOpen = (m: OpenMap, key: string, on: boolean, max = 60): OpenMap => { const { [key]: _was, ...rest } = m; return Object.fromEntries([...Object.entries(rest), [key, on] as const].slice(-max)); };
