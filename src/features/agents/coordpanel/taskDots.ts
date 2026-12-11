/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "I want to see this list of thinking in the coordinator pane and i want to see it
 * hovering over this coordinator bar as a floating dotted list of its tasks to complete … instead of having them all be
 * prepared to merge instead maybe make the merge job one of these tasks so it can be the final one i press to put
 * everything together?"): what the dotted list over the coordinator's bar reads. Import-free, so
 * `tests/coordflow.mjs` runs it with no server.
 *
 * The list is the coordinator's own task list (its update_plan calls, read by helper/feeds/tokens.ts beside its token
 * steps), then one last dot that is always the merge: J presses it to merge everything ready, as the final task.
 */

export type PlanState = "pending" | "in_progress" | "completed";
export interface PlanItem { content: string; status: PlanState }
export interface ChatPlan { at: number; items: PlanItem[]; done: boolean }
/** The few fields of a token chat the dots read (graph/tokenLay.ts's TokenChat with the feed's plan). */
export interface PlanChat { id: string; at: number; steps: { at: number; what: string; kind: string }[]; plan?: ChatPlan }
/** The few fields of a merges[] line the merge dot reads. */
export interface MergeLike { n: number; title: string; state: string }

export interface Dot { key: string; words: string; state: PlanState; merge?: boolean }

/** How long a finished list stays up after the chat's wrap-up (then the bar shows only the merge dot). */
export const DONE_KEEP_MS = 20 * 60_000;

export const readyMerges = (merges: readonly MergeLike[] | null | undefined) => (merges ?? []).filter((m) => m.state === "ready");

/** The merge dot's words: what pressing it puts together. */
export function mergeWords(merges: readonly MergeLike[] | null | undefined): string {
  const n = readyMerges(merges).length;
  return n ? `Merge everything · ${n} ready` : "Merge everything · none ready yet";
}

/** The dots: the chat's own tasks (a finished list only for a while after it ended), and the merge last. */
export function dotsOf(chat: PlanChat | null | undefined, merges: readonly MergeLike[] | null | undefined, now = Date.now()): Dot[] {
  const plan = chat?.plan;
  const keep = plan && plan.items.length && (!plan.done || now - plan.at < DONE_KEEP_MS);
  const own: Dot[] = keep ? plan.items.map((x, i) => ({ key: `t${i}`, words: x.content, state: x.status })) : [];
  return [...own, { key: "merge", words: mergeWords(merges), state: "pending", merge: true }];
}

/** "3 of 7 done" for the list's head; the merge dot is not counted (it is J's). */
export function doneWords(dots: readonly Dot[]): string {
  const own = dots.filter((d) => !d.merge);
  return own.length ? `${own.filter((d) => d.state === "completed").length} of ${own.length} done` : "no task list yet";
}

/** What the chat is doing now: its newest step's own short words, while that step is under 10 minutes old. */
export function nowWords(chat: PlanChat | null | undefined, now = Date.now()): string {
  const s = chat?.steps.at(-1);
  if (!s || now - s.at > 10 * 60_000) return "";
  const w = s.what.replace(/^said: /, "");
  return s.kind === "think" ? `thinking · ${w}`.replace(/ · $/, "") : w;
}

/** The press the merge dot leaves for the coordinator (the same door every press uses, POST /lanes/press). */
export function mergePress(coordId: string, merges: readonly MergeLike[] | null | undefined) {
  const ready = readyMerges(merges);
  const list = ready.length ? ready.map((m) => `${m.n} ${m.title}`).join("; ") : "none marked ready: merge whatever is green in handovers/MERGE-QUEUE.md";
  return {
    kind: "continue",
    target: coordId,
    text: `J pressed Merge, the last task on your list: merge everything ready now, one at a time, then the live check (${list}).`.slice(0, 1900),
  };
}
