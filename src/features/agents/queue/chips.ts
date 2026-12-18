/**
 * 🧭 COORDFLOW (J, 8 Dec 2026: "I want another button that lets me put in model chips for where to send and queue the
 * prompts or briefs for, allowing an immmediate start with the model and ofcourse delegating it appropriate amount of
 * tasks that doesnt require us to start too many chats but also doesnt reach alimit so quick that it has to start 1 or
 * even 2 more"; and "make sure the chats that the tasks start are … usefully mixed to make sure we arent starting chats
 * when a single could do both in one turn"):
 *
 * the queue line's model chips. J puts in a chip per model he wants work to go to; every prepared brief is packed into
 * runs (one run = one chat: two briefs of the same kind share a chat, never more, so a chat neither idles nor runs out
 * of room) and each run is dealt to a chip: the chip of the model its brief asked for, else the chip with the least
 * work. ▶ on a chip starts its next run at once on that chip's model. Import-free, so `tests/coordflow.mjs` runs it.
 */
import { appLink, codeOf, startPrompt, type QueueChat } from "./queue.ts";

/** The models a chip can be (the Helper's press models, the same four as everywhere). */
export const CHIP_MODELS = ["Opus 5.5", "Sonnet 5.5", "Fable 5.2", "Haiku 5.5"] as const;
export const CHIPS_KEY = "polio.queue.modelChips";

/** At most this many briefs share one chat: two jobs in one chat, never a third (it would run out of room). */
export const PER_CHAT = 2;

export type Run = QueueChat[];
const kindOf = (x: QueueChat) => (x.kit || "builder-lane").replace(/^kit-/, "").replace(/\s.*$/, "");
const modelOf = (x: QueueChat) => (x.model ?? "").toLowerCase().replace(/\s.*$/, "");

/**
 * Prepared briefs packed into runs: a follow-on rides with the brief it follows; otherwise two briefs of the same kit
 * (and the same model, when both name one) share a run. The order J sees them in is kept.
 */
export function packRuns(prepared: readonly QueueChat[], per = PER_CHAT): Run[] {
  const runs: Run[] = [];
  const runOf = new Map<string, Run>();
  for (const x of prepared) {
    // A dispatcher must not be packed together with the worker it launches.
    if (kindOf(x) === "coordinator") { runs.push([x]); continue; }
    const lead = x.after ? runOf.get(x.after.toUpperCase()) : undefined;
    const fits = (r: Run) => r.length < per && kindOf(r[0]!) === kindOf(x) && (!modelOf(r[0]!) || !modelOf(x) || modelOf(r[0]!) === modelOf(x));
    const run = lead && lead.length < per ? lead : runs.find(fits);
    if (run) run.push(x);
    else runs.push([x]);
    runOf.set(codeOf(x), run ?? runs[runs.length - 1]!);
  }
  return runs;
}

/** Which chip a run goes to: the chip of the model its first brief asked for, else the chip with the fewest briefs. */
export function dealRuns(runs: readonly Run[], chips: readonly string[]): Map<string, Run[]> {
  const out = new Map<string, Run[]>(chips.map((c) => [c, []]));
  if (!chips.length) return out;
  const load = (c: string) => (out.get(c) ?? []).reduce((a, r) => a + r.length, 0);
  for (const r of runs) {
    const asked = modelOf(r[0]!);
    const own = asked ? chips.find((c) => c.toLowerCase().startsWith(asked)) : undefined;
    const to = own ?? [...chips].sort((a, b) => load(a) - load(b))[0]!;
    out.get(to)!.push(r);
  }
  return out;
}

/** The first message of a run's chat on the chip's model: one brief as the queue writes it; two, done in one chat. */
export function runPrompt(run: Run, model: string): string {
  const one = (x: QueueChat) => startPrompt({ ...x, model, effort: x.effort || "medium" });
  if (run.length === 1) return one(run[0]!);
  const codes = run.map(codeOf);
  return [
    `You are one chat for ${run.length} lanes of Polio (${run.map((x) => `${x.emoji ?? "🧩"} ${codeOf(x)}`).join(", ")}), packed together by the selected model chip so one chat does both instead of two chats. Do them in order, each to its own Done, in this one chat.`,
    "",
    ...run.flatMap((x, i) => [`Job ${i + 1} of ${run.length}:`, one(x), ""]),
    `When a job is done and handed over, go straight on to the next (${codes.join(" then ")}) without waiting.`,
  ].join("\n");
}

/** The app's new-chat link for a run, its words typed in (J presses Send there). */
export const runLink = (run: Run, model: string) => appLink(runPrompt(run, model));

/** The chip's hover: its model, what waits on it and how many chats that is. */
export function chipWords(model: string, runs: readonly Run[]): string {
  const jobs = runs.reduce((a, r) => a + r.length, 0);
  if (!jobs) return `${model}: nothing queued here yet`;
  return `${model}: ${jobs} brief${jobs === 1 ? "" : "s"} in ${runs.length} chat${runs.length === 1 ? "" : "s"} · next ${runs[0]!.map(codeOf).join(" + ")} · ▶ queues it through Neon for ${model}`;
}

/** The chips J put in, read back (unknown words dropped, each once). */
export function readChips(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? "[]") as unknown;
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && (CHIP_MODELS as readonly string[]).includes(x)))] : [];
  } catch { return []; }
}
