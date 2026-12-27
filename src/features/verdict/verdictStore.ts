"use client";
/**
 * 👍 VERDICT: J's verdicts, kept in this browser (every place that shows the same option reads the same one) and sent to
 * the coordinator as a `verdict` press in console-presses.json. A Pick also answers the question through
 * `POST /lanes/answer`, the same door Choose used, so it closes in Questions, the question bar and the C-Panel.
 * An older Helper that does not know the `verdict` press gets the same thing as a note.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { fitSmall, restoreSmall, saveSmall } from "@/core/keepSmall";
import { iteratePress, iterateNote, addTag, moveTag, removeTag, giveVerdict, pickAnswer, tagsLine, tagsOrSeed, verdictNote, verdictPress, type Level, type Tag, type Verdict, type Verdicts } from "./verdictRules";
import { isList, iterateRow, joinRows, keepSent, leftIds, OUTBOX_KEY, outgoing, putRow, rowsIn, saysNotKept, SENT_KEY, sendOne, stillWaiting, type Outgoing, type SentRow, type Step } from "./outbox";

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

/** The Helper itself may wait 4 s for its file, so a shorter wait here sent a rating that had landed again (deskstore.ts waits as long). */
const POST_MS = 12_000;
async function post(path: string, body: Record<string, unknown>): Promise<Step> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), POST_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok !== false) return { ok: true };
    /* Not paired (401) or refused by the origin check: the Helper never looked at the press, so the note would fail too. */
    if (r.status === 401 || r.status === 403) return { ok: false, reached: false, says: `Not sent yet: the Helper on your PC refused this page (${r.status}). Kept here; it goes again on its own.` };
    return { ok: false, reached: true, says: `Not sent: ${j?.error ?? `the Helper answered ${r.status}`}. Kept here; it goes again on its own.` };
  } catch {
    if (stop.signal.aborted) return { ok: false, reached: false, says: "Not sent yet: the Helper is slow to answer. Kept here; it goes again on its own." };
    return { ok: false, reached: false, says: "Not sent yet: the Helper isn't answering. Kept here; it goes again on its own when it is back." };
  } finally { clearTimeout(timer); }
}

/* ❓ QFIX item 6: the outbox (sent again until it lands) and what landed today (`outbox.ts`). */
const store = (k: string) => { try { return typeof window === "undefined" ? null : localStorage.getItem(k); } catch { return null; } };
/** Rows the small store does not hold as they are now, the ids that are over, and when J last took an option back. */
const mine = { [OUTBOX_KEY]: new Map<string, Outgoing>(), [SENT_KEY]: new Map<string, SentRow>() }, gone = new Set<string>(), takenAt = new Map<string, number>();
const sentNow = () => joinRows(rowsIn<SentRow>(store(SENT_KEY)), mine[SENT_KEY].values()).sort((a, b) => a.at - b.at);
const waitingNow = () => stillWaiting(joinRows(rowsIn<Outgoing>(store(OUTBOX_KEY)), mine[OUTBOX_KEY].values(), gone), sentNow());
export const useVerdictLog = create<{ outbox: Outgoing[]; sent: SentRow[]; sending: boolean }>()(() => ({ outbox: waitingNow(), sent: sentNow(), sending: false }));
/** Shows both lists as they are stored now, writing nothing. */
const showLog = () => useVerdictLog.setState({ outbox: waitingNow(), sent: sentNow() });
/** Stores a list whole, or what fits of it; `unkept` is then the rows the small store does not hold as they are. */
export function save<T extends { id: string }>(key: string, rows: T[], unkept: Map<string, T>) {
  const text = JSON.stringify(rows);
  try {
    /* No room for all of it: at least the rows that are over leave the small store, so no other tab sends them again. */
    if (!fitSmall(localStorage, key, text)) {
      const held = new Set(rowsIn(store(key)).map((r) => r.id));
      fitSmall(localStorage, key, JSON.stringify(rows.filter((r) => held.has(r.id))));
    }
  } catch { /* storage is shut */ }
  saveSmall(key, text);
  const held = new Map(rowsIn(store(key)).map((r) => [r.id, JSON.stringify(r)]));
  unkept.clear();
  for (const r of rows) if (held.get(r.id) !== JSON.stringify(r)) unkept.set(r.id, r);
}
const saveWaiting = (rows: Outgoing[]) => { save(OUTBOX_KEY, rows, mine[OUTBOX_KEY]); tellUnkept(OUTBOX_KEY); showLog(); };
const saveSent = (row: SentRow) => { save(SENT_KEY, keepSent(sentNow(), row), mine[SENT_KEY]); tellUnkept(SENT_KEY); showLog(); };
/**
 * The big store tells no other tab of a change, so the ids that are over are said out loud. So are the rows only the big
 * store has: a tab that did not know them would clear them there with its next save that fits the small store.
 */
const tabs = typeof window !== "undefined" && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(OUTBOX_KEY) : null;
if (tabs) tabs.onmessage = (e: MessageEvent<unknown>) => {
  if (Array.isArray(e.data)) for (const id of e.data) gone.add(String(id));
  else {
    const said = e.data as { key?: unknown; rows?: unknown } | null, text = JSON.stringify(said?.rows ?? []);
    if (said?.key === OUTBOX_KEY) takeWaiting(text); else if (said?.key === SENT_KEY) takeSent(text); else return;
  }
  showLog();
};
function tellUnkept(key: typeof OUTBOX_KEY | typeof SENT_KEY) { if (mine[key].size) tabs?.postMessage({ key, rows: [...mine[key].values()] }); }
function over(ids: string[]) {
  if (!ids.length) return;
  for (const id of ids) gone.add(id);
  tabs?.postMessage(ids);
  saveWaiting(waitingNow());
}
/** The rows the small store had no room for, unless they landed or were taken back meanwhile. */
function takeSent(t: string) { for (const r of joinRows(rowsIn<SentRow>(t), mine[SENT_KEY].values())) mine[SENT_KEY].set(r.id, r); }
function takeWaiting(t: string) {
  const late = rowsIn<Outgoing>(t).filter((o) => o.at > (takenAt.get(tickedKey(o.question, o.option)) ?? -1));
  for (const r of joinRows(late, mine[OUTBOX_KEY].values(), gone)) mine[OUTBOX_KEY].set(r.id, r);
}
function joinBig() {
  restoreSmall(SENT_KEY, (t) => { takeSent(t); showLog(); });
  restoreSmall(OUTBOX_KEY, (t) => { takeWaiting(t); showLog(); });
}
/** Whether a reload would find the row: in the small store, else in the big one (its write may still be under way). */
async function isKept(id: string): Promise<boolean> {
  if (rowsIn(store(OUTBOX_KEY)).some((r) => r.id === id)) return true;
  if (typeof indexedDB === "undefined") return false;
  let found = false;
  for (let i = 0; i < 10 && !found; i++) {
    restoreSmall(OUTBOX_KEY, (t) => { found ||= rowsIn(t).some((r) => r.id === id); });
    await new Promise((ok) => setTimeout(ok, 50));
  }
  return found;
}
const verdictBody = (o: Outgoing) => o.iterate ? iteratePress(o.question, o.option, o.tags) : verdictPress(o.question, o.option, o.level, o.words, o.tags, o.score, o.more);
const noteBody = (o: Outgoing) => ({ kind: "note", target: o.question, text: o.iterate ? iterateNote(o.option, o.tags) : verdictNote(o.option, o.level, o.words, o.tags, o.score, o.more) });
const answerOf = (o: Outgoing) => ({ id: o.question, answer: [pickAnswer(o.option, o.words), tagsLine(o.tags)].filter(Boolean).join("\n") });
const press = (b: Record<string, unknown>) => post("/lanes/press", b);
const answerPost = (b: Record<string, unknown>) => post("/lanes/answer", b);

/** One row through the Helper; what is left goes (back) in the outbox, what landed in the day's list. */
const flying = new Set<string>();
async function deliver(id: string): Promise<string> {
  /* One row is never on its way twice (a press and the outbox's resend at the same moment would write it twice). */
  if (flying.has(id)) return "";
  flying.add(id);
  try {
    if (!(await hold())) return ""; /* another tab is sending: it takes this row too, or the next resend does */
    let r: Awaited<ReturnType<typeof sendOne>>;
    try {
      const o = waitingNow().find((x) => x.id === id);
      if (!o) { showLog(); return ""; } /* another tab sent it, or J took it back */
      r = await sendOne(o, press, answerOf, answerPost, verdictBody, noteBody, Date.now());
      const still = waitingNow().some((x) => x.id === id);
      if (r.left && still) saveWaiting(putRow(waitingNow(), r.left));
      if (r.sent) saveSent(r.sent);
      if (!r.left) over([id]);
      if (!still) return "";
    } finally { letGo(); }
    if (!r.left || (await isKept(id))) return r.says;
    const says = saysNotKept(r.says), now = waitingNow().find((x) => x.id === id);
    if (now) saveWaiting(putRow(waitingNow(), { ...now, last: says }));
    return says;
  } finally { flying.delete(id); }
}

/**
 * One tab sends at a time, or each would post the same waiting row. Sends of this tab share the lock, so a new press
 * never waits for an earlier one. Without `navigator.locks` every tab sends, as before.
 */
let holds = 0, locked = false, open = () => {}, asking: Promise<boolean> | null = null, freed: Promise<unknown> = Promise.resolve();
async function hold(): Promise<boolean> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  holds++;
  if (locked || !locks) return true;
  asking ??= freed.then(() => new Promise<boolean>((ok) => {
    freed = locks.request(OUTBOX_KEY, { ifAvailable: true }, (lock) => {
      locked = !!lock;
      ok(locked);
      return lock ? new Promise<void>((done) => { open = done; }) : undefined;
    }).catch(() => ok(true)); /* locks are shut here: send as before */
  })).finally(() => { asking = null; });
  const mayGo = await asking;
  if (!mayGo) holds--;
  return mayGo;
}
function letGo() { if (!--holds && locked) { locked = false; open(); } }

/** Sends every row still waiting, oldest first; stops at the first that does not land (the Helper is still away). */
export async function flushVerdicts(): Promise<number> {
  if (useVerdictLog.getState().sending) return useVerdictLog.getState().outbox.length;
  useVerdictLog.setState({ sending: true });
  try {
    /* Read again after each one: another tab may have added a row, or taken one. */
    const tried = new Set<string>();
    for (;;) {
      const o = waitingNow().sort((a, b) => a.at - b.at).find((x) => !tried.has(x.id));
      if (!o) break;
      tried.add(o.id);
      if (await deliver(o.id)) break;
    }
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
  saveWaiting([...waitingNow(), o]);
  return deliver(o.id);
}

if (typeof window !== "undefined") {
  const again = () => { if (useVerdictLog.getState().outbox.length) void flushVerdicts(); };
  setInterval(again, 15_000);
  window.addEventListener("focus", () => { joinBig(); again(); });
  window.addEventListener("online", again);
  setTimeout(again, 3000);
  (window as unknown as { __verdicts?: unknown }).__verdicts = { log: () => useVerdictLog.getState(), flush: flushVerdicts };
}

/** 🎚 RATESEND: one press through the Helper; "" when it landed, else why not (never kept to go later). */
export async function postPlain(body: Record<string, unknown>): Promise<string> { const r = await post("/lanes/press", body); return r.ok ? "" : r.says.replace(/ ?Kept here;.*$/, ""); }
/** 🎚 RATESEND: rows taken back before they left never leave; the options read as they did before that Send. */
export function dropOutbox(rows: readonly { question: string; option: string }[]) {
  const keys = new Set(rows.map((r) => tickedKey(r.question, r.option)));
  for (const k of keys) takenAt.set(k, Date.now());
  over(waitingNow().filter((o) => keys.has(tickedKey(o.question, o.option))).map((o) => o.id));
}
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
  saveWaiting([...waitingNow(), o]);
  return deliver(o.id);
}

if (typeof window !== "undefined") {
  restoreSmall(TAGS_KEY, (t) => { try { useTags.setState({ tags: tagsOrSeed(JSON.parse(t) as Tag[]) }); } catch { /* none */ } });
  restoreSmall(TICKED_KEY, (t) => { try { useTicked.setState({ all: JSON.parse(t) as Record<string, Tag[]> }); } catch { /* none */ } });
  restoreSmall(KEY, (t) => { try { useVerdicts.setState({ all: JSON.parse(t) as Verdicts }); } catch { /* none */ } });
  joinBig();
  window.addEventListener("storage", (e) => {
    if (e.key !== OUTBOX_KEY && e.key !== SENT_KEY) return;
    if (e.newValue !== null && !isList(e.newValue)) {
      /* Unreadable: what is shown stays, and the next change here writes it back. */
      const s = useVerdictLog.getState();
      for (const o of s.outbox) mine[OUTBOX_KEY].set(o.id, o);
      for (const r of s.sent) mine[SENT_KEY].set(r.id, r);
    } else if (e.key === OUTBOX_KEY) for (const id of leftIds(e.oldValue, e.newValue)) gone.add(id);
    showLog();
  });
  window.addEventListener("storage", (e) => { if (e.key === KEY) useVerdicts.setState({ all: read() }); if (e.key === TAGS_KEY) useTags.setState({ tags: readTags() }); if (e.key === TICKED_KEY) useTicked.setState({ all: readTicked() }); });
}
