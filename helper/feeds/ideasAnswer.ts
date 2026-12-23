/**
 * 🧾 IDEAS (J, 23 Dec 2026: "some ideas are getting lost"): one answer to one of J's own notes, put in
 * handovers/note-answers.json as a row the Builder and the ledger read: `{ n, at, answer, done, answeredAt, by }`. Used by
 * POST /lanes/answer, by Polio Studio while Helper is off, and by the `ideas.answer` tool.
 *
 * The whole read, edit and swap is under the coordinators' own `<file>.lock`. A file that cannot be read is never written
 * over, and `at` must be the time of a note J really sent, so an answer can't be filed where nobody would see it.
 */
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { retryBusy, withFileLock } from "../server/fileLock.ts";
import { isIdeaRow } from "./ideasLedger.ts";

export const IDEA_ANSWER_MAX = 2000;
export interface IdeaAnswerRow { n: number; at: string; answer: string; done: boolean; answeredAt: string; by: string }
export type IdeaAnswered = ({ ok: true; /** The same answer was already there; nothing was written. */ already?: true } & IdeaAnswerRow) | { ok: false; status: number; error: string };

/** A note's answer names the note by its time; a question's names it by `id` (lanes.ts#answerLanes). */
export const isIdeaAnswer = (b: unknown): boolean => !!b && typeof b === "object" && "at" in b && !("id" in b);

const no = (status: number, error: string): IdeaAnswered => ({ ok: false, status, error });
const bare = (raw: string) => raw.replace(/^\uFEFF/, "");

export function answerIdea(handovers: string, body: unknown, now = new Date(), who = "J"): IdeaAnswered {
  const b = (body ?? {}) as { at?: unknown; answer?: unknown; done?: unknown; by?: unknown };
  if (typeof b.at !== "string" || !b.at || typeof b.answer !== "string") return no(400, "it is {at, answer, done}: the note's own time and the words");
  if (b.done !== undefined && typeof b.done !== "boolean") return no(400, "`done` is true or false");
  if (b.by !== undefined && typeof b.by !== "string") return no(400, "`by` is a name");
  const at = b.at, answer = b.answer.trim(), done = b.done === true, by = (b.by ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || who;
  if (!answer) return no(400, "the answer is empty");
  if (answer.length > IDEA_ANSWER_MAX) return no(400, `an answer is at most ${IDEA_ANSWER_MAX} characters`);

  let presses: unknown;
  try { presses = JSON.parse(bare(readFileSync(join(handovers, "console-presses.json"), "utf8"))); }
  catch (e) { return (e as NodeJS.ErrnoException).code === "ENOENT" ? no(404, "J's notes are not on this PC") : no(409, "J's notes are being written just now: try again"); }
  /* C122 Fable Low: any press at that time passed (a star, a Stop key, a button), and its answer was saved where the
     ledger never shows it. Only a row the ledger lists as a note can be answered. */
  if (!Array.isArray(presses) || !presses.some((p) => (p as { at?: unknown } | null)?.at === at && isIdeaRow(p))) return no(404, "J sent no note at that time: use `at` exactly as ideas.list gives it");

  const file = join(handovers, "note-answers.json");
  try { return withFileLock(file, () => write(file, { at, answer, done, by }, now)); }
  catch (e) { return no(503, `the answer was not saved: ${(e as Error).message}`); }
}

function write(file: string, said: Pick<IdeaAnswerRow, "at" | "answer" | "done" | "by">, now: Date): IdeaAnswered {
  let raw = "";
  try { raw = readFileSync(file, "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
  let all: Record<string, unknown>;
  try { all = raw ? (JSON.parse(bare(raw)) as Record<string, unknown>) : { notes: [] }; } catch { return no(409, "note-answers.json is being written just now: try again"); }
  if (!all || typeof all !== "object" || Array.isArray(all) || (all.notes !== undefined && !Array.isArray(all.notes))) return no(409, "note-answers.json is not in its usual shape, so it was left alone");
  const notes = ((all.notes as unknown[] | undefined) ?? []) as (Partial<IdeaAnswerRow> | null)[];
  /* A press sent twice (the first reply never arrived) is one answer. */
  const same = notes.findLast((x) => x?.at === said.at);
  if (same && same.answer === said.answer && same.done === said.done && same.by === said.by && Number.isInteger(same.n)) return { ok: true, already: true, ...(same as IdeaAnswerRow) };
  const n = notes.reduce((m, x) => Math.max(m, Number.isInteger(Number(x?.n)) ? Number(x!.n) : 0), 0) + 1;
  const row: IdeaAnswerRow = { n, at: said.at, answer: said.answer, done: said.done, answeredAt: now.toISOString(), by: said.by };
  let out = JSON.stringify({ ...all, notes: [...notes, row] }, null, /^\uFEFF?\{\r?\n([ \t]+)/.exec(raw)?.[1] ?? 1);
  if (raw.includes("\r\n")) out = out.replace(/\n/g, "\r\n");
  if (!raw || raw.endsWith("\n")) out += raw.includes("\r\n") ? "\r\n" : "\n";
  const tmp = `${file}.${process.pid}-${Date.now()}.tmp`;
  try { writeFileSync(tmp, out); retryBusy(() => renameSync(tmp, file)); }
  catch (e) { try { unlinkSync(tmp); } catch { /* keep the first error */ } throw e; }
  return { ok: true, ...row };
}
