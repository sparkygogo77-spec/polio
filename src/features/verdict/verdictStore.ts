"use client";
/**
 * 👍 VERDICT: J's verdicts, kept in this browser (every place that shows the same option reads the same one) and sent to
 * the coordinator as a `verdict` press in console-presses.json. A Pick also answers the question through
 * `POST /lanes/answer`, the same door Choose used, so it closes in Questions, the question bar and the C-Panel.
 * An older Helper that does not know the `verdict` press gets the same thing as a note.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { iteratePress, iterateNote, addTag, moveTag, removeTag, giveVerdict, pickAnswer, tagsLine, tagsOrSeed, verdictNote, verdictPress, type Level, type Tag, type Verdict, type Verdicts } from "./verdictRules";
import { iterateRow, keepSent, OUTBOX_KEY, outgoing, readList, SENT_KEY, sendOne, type Outgoing, type SentRow, type Step } from "./outbox";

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
  saveSmall(TAGS_KEY, JSON.stringify(tags));
}
function keepTags(tags: Tag[]) {
  useTags.setState({ tags });
  saveSmall(TAGS_KEY, JSON.stringify(tags));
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

/**
 * ⭐ RATE10 (J, 11 Dec: "make sure my tags save for each option when i add them"): the tags ticked on each option, kept
 * in this browser per question and option, so they are there again when he comes back to it (they used to be cleared
 * after every press and whenever another option came up).
 */
const TICKED_KEY = "polio.verdict.ticked", TICKED_MAX = 600;
const tickedKey = (question: string, option: string) => `${question}\u0001${option}`;
function readTicked(): Record<string, Tag[]> {
  if (typeof window === "undefined") return {};
  try { const v = JSON.parse(localStorage.getItem(TICKED_KEY) ?? "null"); return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, Tag[]>) : {}; } catch { return {}; }
}
export const useTicked = create<{ all: Record<string, Tag[]> }>()(() => ({ all: readTicked() }));
const NONE: Tag[] = [];
export const tickedOf = (all: Record<string, Tag[]>, question: string, option: string): Tag[] => all[tickedKey(question, option)] ?? NONE;
export function setTicked(question: string, option: string, tags: readonly Tag[]) {
  const all = { ...useTicked.getState().all };
  const k = tickedKey(question, option);
  delete all[k];
  if (tags.length) all[k] = tags.map((t) => ({ name: t.name, means: t.means }));
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - TICKED_MAX))) delete all[old];
  useTicked.setState({ all });
  saveSmall(TICKED_KEY, JSON.stringify(all));
}

/** 🧺 LEFTOVERS: J's repeated phrases the Helper found in console-presses.json (set by the lanes read). */
export const useTagWords = create<{ words: string[] }>()(() => ({ words: [] }));
export function setTagWords(raw: unknown) {
  const words = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && x.length <= 60).slice(0, 12) : [];
  if (words.join("|") !== useTagWords.getState().words.join("|")) useTagWords.setState({ words });
}

export const useVerdicts = create<{ all: Verdicts }>()(() => ({ all: read() }));

function keep(all: Verdicts) {
  useVerdicts.setState({ all });
  saveSmall(KEY, JSON.stringify(all));
}

/** Pure merge: brings in remote ratings from Polio Helper (local <-> online Builder sync) when newer, skipping pending outbox items. */
export function mergeRemoteVerdicts(local: Verdicts, remote: Verdicts, pendingKeys: ReadonlySet<string> = new Set()): { next: Verdicts; changed: boolean } {
  let changed = false;
  let next: Verdicts = local;
  for (const [q, opts] of Object.entries(remote)) {
    if (!opts || typeof opts !== "object") continue;
    for (const [opt, rv] of Object.entries(opts)) {
      if (!rv || typeof rv !== "object" || (rv.level !== "pick" && rv.level !== "bad" && rv.level !== "again")) continue;
      if (pendingKeys.has(`${q}\u0001${opt}`)) continue;
      const cur = next[q]?.[opt];
      const curAt = cur?.at ? Date.parse(cur.at) : 0;
      const remAt = rv.at ? Date.parse(rv.at) : 0;
      const take =
        !cur ||
        (Number.isFinite(remAt) && (!Number.isFinite(curAt) || remAt > curAt)) ||
        (cur.score == null && rv.score != null && (!Number.isFinite(curAt) || !Number.isFinite(remAt) || remAt >= curAt));
      if (!take) continue;
      if (cur && cur.level === rv.level && cur.words === rv.words && cur.score === rv.score && cur.at === rv.at) continue;
      if (next === local) next = { ...local };
      next[q] = { ...(next[q] ?? {}), [opt]: { level: rv.level, words: typeof rv.words === "string" ? rv.words : "", at: typeof rv.at === "string" ? rv.at : "", ...(typeof rv.score === "number" ? { score: rv.score } : {}) } };
      changed = true;
    }
  }
  return { next, changed };
}

/** Hydrates ratings saved on another Builder origin (e.g. local 39883 <-> online polio-two.vercel.app) via Polio Helper. */
export function syncRemoteVerdicts(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const pending = new Set(useVerdictLog.getState().outbox.map((o) => `${o.question}\u0001${o.option}`));
  const { next, changed } = mergeRemoteVerdicts(useVerdicts.getState().all, raw as Verdicts, pending);
  if (changed) keep(next);
}

async function post(path: string, body: Record<string, unknown>): Promise<Step> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok !== false) return { ok: true };
    /* Not paired (401) or refused by the origin check: the Helper never looked at the press, so the note would fail too. */
    if (r.status === 401 || r.status === 403) return { ok: false, reached: false, says: `Not sent yet: the Helper on your PC refused this page (${r.status}). Kept here; it goes again on its own.` };
    return { ok: false, reached: true, says: `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}. Kept here; it goes again on its own.` };
  } catch {
    return { ok: false, reached: false, says: "Not sent yet: the Helper isn't answering. Kept here; it goes again on its own when it is back." };
  } finally { clearTimeout(timer); }
}

/* ❓ QFIX item 6: the outbox (sent again until it lands) and what landed today (`outbox.ts`). */
const store = (k: string) => { try { return typeof window === "undefined" ? null : localStorage.getItem(k); } catch { return null; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* this page only */ } };
export const useVerdictLog = create<{ outbox: Outgoing[]; sent: SentRow[]; sending: boolean }>()(() => ({ outbox: readList<Outgoing>(store(OUTBOX_KEY)), sent: readList<SentRow>(store(SENT_KEY)), sending: false }));
const setLog = (p: { outbox?: Outgoing[]; sent?: SentRow[] }) => { useVerdictLog.setState(p); if (p.outbox) save(OUTBOX_KEY, p.outbox); if (p.sent) save(SENT_KEY, p.sent); };
const verdictBody = (o: Outgoing) => o.iterate ? iteratePress(o.question, o.option, o.tags) : verdictPress(o.question, o.option, o.level, o.words, o.tags, o.score, o.more);
const noteBody = (o: Outgoing) => ({ kind: "note", target: o.question, text: o.iterate ? iterateNote(o.option, o.tags) : verdictNote(o.option, o.level, o.words, o.tags, o.score, o.more) });
const answerOf = (o: Outgoing) => ({ id: o.question, answer: [pickAnswer(o.option, o.words), tagsLine(o.tags)].filter(Boolean).join("\n") });
const press = (b: Record<string, unknown>) => post("/lanes/press", b);
const answerPost = (b: Record<string, unknown>) => post("/lanes/answer", b);

/** One row through the Helper; what is left goes (back) in the outbox, what landed in the day's list. */
const flying = new Set<string>();
async function deliver(o: Outgoing): Promise<string> {
  /* One row is never on its way twice (a press and the outbox's resend at the same moment would write it twice). */
  if (flying.has(o.id)) return "";
  flying.add(o.id);
  const r = await sendOne(o, press, answerOf, answerPost, verdictBody, noteBody, Date.now()).finally(() => flying.delete(o.id));
  const s = useVerdictLog.getState();
  const rest = s.outbox.filter((x) => x.id !== o.id);
  setLog({ outbox: r.left ? [...rest, r.left] : rest, ...(r.sent ? { sent: keepSent(s.sent, r.sent) } : {}) });
  return r.says;
}

/** Sends every row still waiting, oldest first; stops at the first that does not land (the Helper is still away). */
export async function flushVerdicts(): Promise<number> {
  if (useVerdictLog.getState().sending) return useVerdictLog.getState().outbox.length;
  useVerdictLog.setState({ sending: true });
  try {
    for (const o of [...useVerdictLog.getState().outbox].sort((a, b) => a.at - b.at)) if (await deliver(o)) break;
  } finally { useVerdictLog.setState({ sending: false }); }
  return useVerdictLog.getState().outbox.length;
}

/** ⭐ RATEPLUS: what an option's scales, reasons and parts say; `rounds/rates.ts` fills it in (no import back). */
let moreOf: (question: string, option: string) => string = () => "";
export const setMoreOf = (f: typeof moreOf) => { moreOf = f; };

/**
 * Gives J's verdict on one option and sends it. Returns "" when it went, else the words to show (it stays in the outbox
 * and goes again on its own). The verdict is kept in this browser either way, so the buttons show it. `answer: false`
 * for a round's take (its pick goes through the round).
 */
export async function sendVerdict(question: string, option: string, level: Level, words: string, opts: { answer?: boolean; tags?: readonly Tag[]; score?: number; /** ⭐ RATEPLUS: the option's scales, reasons and parts (left out: as they are kept now). */ more?: string; /** 🎚 RATESEND: other picks of the question stay. */ several?: boolean } = {}): Promise<string> {
  keep(giveVerdict(useVerdicts.getState().all, question, option, level, words, undefined, opts.score, opts.several));
  const score = useVerdicts.getState().all[question]?.[option]?.score;
  const o = outgoing(question, option, level, words, opts.tags ?? [], opts.answer !== false, Date.now(), score, opts.more ?? moreOf(question, option));
  setLog({ outbox: [...useVerdictLog.getState().outbox, o] });
  return deliver(o);
}

if (typeof window !== "undefined") {
  const again = () => { if (useVerdictLog.getState().outbox.length) void flushVerdicts(); };
  setInterval(again, 15_000);
  window.addEventListener("focus", again);
  window.addEventListener("online", again);
  setTimeout(again, 3000);
  (window as unknown as { __verdicts?: unknown }).__verdicts = { log: () => useVerdictLog.getState(), flush: flushVerdicts };
}

/** 🎚 RATESEND: one press through the Helper; "" when it landed, else why not (never kept to go later). */
export async function postPlain(body: Record<string, unknown>): Promise<string> { const r = await post("/lanes/press", body); return r.ok ? "" : r.says.replace(/ ?Kept here;.*$/, ""); }
/** 🎚 RATESEND: rows taken back before they left never leave; the options read as they did before that Send. */
export const dropOutbox = (rows: readonly { question: string; option: string }[]) => setLog({ outbox: useVerdictLog.getState().outbox.filter((o) => !rows.some((r) => r.question === o.question && r.option === o.option)) });
export function putVerdicts(rows: readonly { question: string; option: string; was: Verdict | null }[]) {
  const all = { ...useVerdicts.getState().all };
  for (const r of rows) {
    const m = { ...(all[r.question] ?? {}) };
    if (r.was) m[r.option] = r.was; else delete m[r.option];
    if (Object.keys(m).length) all[r.question] = m; else delete all[r.question];
  }
  keep(all);
}

/** 🎯 ROUNDS3: "3 new + polish this": one press on a picked option; returns "" when it went, else the words to show. */
export async function sendIterate(question: string, option: string, tags: readonly Tag[] = []): Promise<string> {
  const o = iterateRow(question, option, tags, Date.now());
  setLog({ outbox: [...useVerdictLog.getState().outbox, o] });
  return deliver(o);
}

if (typeof window !== "undefined") {
  restoreSmall(TAGS_KEY, (t) => { try { useTags.setState({ tags: tagsOrSeed(JSON.parse(t) as Tag[]) }); } catch { /* none */ } });
  restoreSmall(TICKED_KEY, (t) => { try { useTicked.setState({ all: JSON.parse(t) as Record<string, Tag[]> }); } catch { /* none */ } });
  restoreSmall(KEY, (t) => { try { useVerdicts.setState({ all: JSON.parse(t) as Verdicts }); } catch { /* none */ } });
  window.addEventListener("storage", (e) => { if (e.key === KEY) useVerdicts.setState({ all: read() }); if (e.key === TAGS_KEY) useTags.setState({ tags: readTags() }); if (e.key === TICKED_KEY) useTicked.setState({ all: readTicked() }); });
}
