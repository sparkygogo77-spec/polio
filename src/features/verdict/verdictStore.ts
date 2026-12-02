"use client";
/**
 * 👍 VERDICT: J's verdicts, kept in this browser (every place that shows the same option reads the same one) and sent to
 * the coordinator as a `verdict` press in console-presses.json. A Pick also answers the question through
 * `POST /lanes/answer`, the same door Choose used, so it closes in Questions, the question bar and the C-Panel.
 * An older Helper that does not know the `verdict` press gets the same thing as a note.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { addTag, moveTag, removeTag, giveVerdict, pickAnswer, tagsLine, tagsOrSeed, verdictNote, verdictPress, type Level, type Tag, type Verdicts } from "./verdictRules";

const KEY = "polio.verdicts", TAGS_KEY = "polio.verdict.tags";

function readTags(): Tag[] {
  if (typeof window === "undefined") return tagsOrSeed(null);
  try { return tagsOrSeed(JSON.parse(localStorage.getItem(TAGS_KEY) ?? "null") as Tag[] | null); } catch { return tagsOrSeed(null); }
}
/** 🏷 J's tags, offered as chips on every prompt line (seeded with "life stages"). */
export const useTags = create<{ tags: Tag[] }>()(() => ({ tags: readTags() }));
/** Keeps a new (or changed) tag for every later prompt. */
export function keepTag(tag: Tag) {
  const tags = addTag(useTags.getState().tags, tag);
  useTags.setState({ tags });
  try { localStorage.setItem(TAGS_KEY, JSON.stringify(tags)); } catch { /* this page only */ }
}
function keepTags(tags: Tag[]) {
  useTags.setState({ tags });
  try { localStorage.setItem(TAGS_KEY, JSON.stringify(tags)); } catch { /* this page only */ }
}
/** 🗂 SHELF (J, 1 Dec: "allow me to delete tags too"): a tag off every later prompt. */
export const dropTag = (name: string) => keepTags(removeTag(useTags.getState().tags, name));
/** 🗂 SHELF: a tag moved to another place among the chips. */
export const placeTag = (name: string, to: number) => keepTags(moveTag(useTags.getState().tags, name, to));
/** The ticked tags' words for any prompt that sends plain text (a note, a new chat). */
export { tagsLine };

function read(): Verdicts {
  if (typeof window === "undefined") return {};
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "null") as Verdicts | null) ?? {}; } catch { return {}; }
}

export const useVerdicts = create<{ all: Verdicts }>()(() => ({ all: read() }));

function keep(all: Verdicts) {
  useVerdicts.setState({ all });
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* this page only */ }
}

type Reply = { ok: true } | { ok: false; says: string; unknown?: boolean };
async function post(path: string, body: Record<string, unknown>): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok !== false) return { ok: true };
    const error = j?.error ?? `the Helper answered ${r.status}`;
    return { ok: false, says: `Not sent: ${error}.`, unknown: /does not know the press/.test(error) };
  } catch {
    return { ok: false, says: "Kept here: the Helper isn't running, so the coordinator has not got it yet." };
  } finally { clearTimeout(timer); }
}

/**
 * Gives J's verdict on one option and sends it. Returns "" when it went, else the words to show. The verdict is kept in
 * this browser either way, so the buttons show it. `answer: false` for a round's take (its pick goes through the round).
 */
export async function sendVerdict(question: string, option: string, level: Level, words: string, opts: { answer?: boolean; tags?: readonly Tag[] } = {}): Promise<string> {
  const tags = opts.tags ?? [];
  keep(giveVerdict(useVerdicts.getState().all, question, option, level, words));
  let r = await post("/lanes/press", verdictPress(question, option, level, words, tags));
  if (!r.ok && r.unknown) r = await post("/lanes/press", { kind: "note", target: question, text: verdictNote(option, level, words, tags) });
  if (!r.ok) return r.says;
  if (level === "pick" && opts.answer !== false) {
    const a = await post("/lanes/answer", { id: question, answer: [pickAnswer(option, words), tagsLine(tags)].filter(Boolean).join("\n") });
    if (!a.ok) return a.says;
  }
  return "";
}

/** Takes J's verdict off an option (kept in this browser only: the coordinator has the rows it was sent). */
export function clearVerdict(question: string, option: string) {
  keep(giveVerdict(useVerdicts.getState().all, question, option, null));
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === KEY) useVerdicts.setState({ all: read() }); if (e.key === TAGS_KEY) useTags.setState({ tags: readTags() }); });
}
