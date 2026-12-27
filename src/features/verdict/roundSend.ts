"use client";
/**
 * 🎚 RATESEND: the one road a round's ratings take to its chat: his press on Send. The picks (every 10) go first, the way
 * a pick always went; when they are not taken nothing else goes and the drafts stay. Take it back undoes the whole Send.
 */
import { create } from "zustand";
import { restoreSmall } from "@/core/keepSmall";
import { readLanes, unanswerHere } from "@/features/agents/feed";
import { scaleScore } from "@/features/rounds/rates";
import { noteSent } from "@/features/markup/model/noteWords";
import { clearDrafts, restoreDrafts, setTookBack, useDrafts } from "./drafts";
import { draftWords, picksOf, rowsOf, takeBackNote, type Draft, type DraftRow } from "./draftRules";
import { levelOfScore, type Verdict } from "./verdictRules";
import { isList, rowsIn } from "./outbox";
import { dropOutbox, postPlain, putVerdicts, save, sendVerdict, tickedOf, useTicked, useVerdicts } from "./verdictStore";

/** Saves the picks (by question, `round` or `round/set`); says why when they were not taken (words that start with "Not"). */
export type OnPicks = (picks: Record<string, string[]>, note: string) => Promise<string>;
export interface RoundSend { id: string; title?: string; /** Several may win (every 10 is a pick); else the newest 10. */ several?: boolean; onPicks?: OnPicks }
export interface SentRound { id: string; title: string; at: number; said: string; rows: { question: string; option: string; draft: Draft; was: Verdict | null }[] }

const KEY = "polio.round.sent", ROUNDS_MAX = 40;
const stored = (): string | null => { try { return typeof window === "undefined" ? null : localStorage.getItem(KEY); } catch { return null; } };
/**
 * Two tabs write this list, so the stored list is the list: a change reads it again and touches its own round only.
 * `unkept` are rounds the small store does not hold (it was full); `back` when a round that was taken back had been sent,
 * so that Send never returns and a later one of the same round still counts.
 */
const unkept = new Map<string, SentRound>(), back = new Map<string, number>();
/** The newest Send of each round. One already on screen stays the same object: the rating panels take a new one for a new Send. */
function join(rows: readonly SentRound[], shown: readonly SentRound[] = []): SentRound[] {
  const all = new Map<string, SentRound>();
  for (const r of [...shown.filter((s) => rows.some((x) => x.id === s.id && x.at === s.at)), ...rows]) {
    const had = all.get(r.id);
    if (r.at > (back.get(r.id) ?? -1) && (!had || r.at > had.at)) all.set(r.id, r);
  }
  return [...all.values()].sort((a, b) => a.at - b.at).slice(-ROUNDS_MAX);
}
export const useSentRounds = create<{ list: SentRound[]; busy: string }>()(() => ({ list: join(rowsIn<SentRound>(stored())), busy: "" }));
function roundsNow(): SentRound[] {
  const raw = stored(), shown = useSentRounds.getState().list;
  return join([...(isList(raw) ? rowsIn<SentRound>(raw) : shown), ...unkept.values()], shown);
}
/* The big store tells no other tab of a change: rounds only it has, and rounds taken back, are said out loud. */
const tabs = typeof window !== "undefined" && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(KEY) : null;
function keep(list: SentRound[]) {
  save(KEY, list, unkept);
  if (unkept.size) tabs?.postMessage({ rows: [...unkept.values()] });
  useSentRounds.setState({ list });
}
/** Rounds from the big store or the other tab, shown here and kept with this tab's next change. */
function takeIn(rows: SentRound[]) {
  for (const r of join([...unkept.values(), ...rows])) unkept.set(r.id, r);
  useSentRounds.setState({ list: roundsNow() });
}
if (typeof window !== "undefined") {
  restoreSmall(KEY, (t) => takeIn(rowsIn<SentRound>(t)));
  window.addEventListener?.("storage", (e) => { if (e.key === KEY && isList(e.newValue)) useSentRounds.setState({ list: roundsNow() }); });
  if (tabs) tabs.onmessage = (e: MessageEvent<{ rows?: SentRound[]; back?: { id: string; at: number } } | null>) => {
    if (e.data?.back) back.set(e.data.back.id, e.data.back.at);
    takeIn(rowsIn<SentRound>(JSON.stringify(e.data?.rows ?? [])));
  };
}

/** Pictures on an option's words wait here too: each goes when the round is sent. */
const pictures = new Map<string, () => Promise<string>>();
export const pictureKey = (question: string, option: string) => `${question}\u0001${option}`;
export function waitPictures(key: string, go: (() => Promise<string>) | null) { if (go) pictures.set(key, go); else pictures.delete(key); }

/** The plain road: a choose press for each pick. */
const plainPicks = (id: string): OnPicks => async (picks, note) => {
  for (const keys of Object.values(picks)) for (const k of keys) { const why = await postPlain({ kind: "choose", target: id, option: k }); if (why) return why; }
  return note ? postPlain({ kind: "note", target: id, text: note }) : "";
};
const refused = (says: string) => /^(Not|Off|Kept here|The Helper|Pick at least)/.test(says);

/** Sends every draft of the round. "" when it went, else why not (the drafts are still there). */
export async function sendRound({ id, title = id, several = true, onPicks }: RoundSend, note = ""): Promise<string> {
  const words = note.trim();
  if (useSentRounds.getState().busy || (!rowsOf(useDrafts.getState().all, id).length && !words)) return "";
  useSentRounds.setState({ busy: id });
  try {
    for (const r of rowsOf(useDrafts.getState().all, id)) { const go = pictures.get(pictureKey(r.question, r.option)); if (go) { const why = await go(); if (why) return why; } }
    const rows: DraftRow[] = rowsOf(useDrafts.getState().all, id), picks = picksOf(rows, several), before = useVerdicts.getState().all;
    if (Object.keys(picks).length) { const says = await (onPicks ?? plainPicks(id))(picks, words); if (refused(says)) return /^Not/.test(says) ? says : `Not sent: ${says}`; }
    else if (words) { const why = await postPlain({ kind: "note", target: id, text: words }); if (why) return why; }
    setTookBack(id, false);
    const sent: SentRound = { id, title, at: Date.now(), said: [draftWords(rows, several), words].filter(Boolean).join(". "), rows: rows.map(({ question, option, ...draft }) => ({ question, option, draft, was: before[question]?.[option] ?? null })) };
    let waits = "";
    for (const r of rows) {
      const was = before[r.question]?.[r.option], score = r.score ?? was?.score, by = scaleScore(r.question, r.option);
      const level = picks[r.question]?.includes(r.option) ? "pick" : r.score ? levelOfScore(r.score) : was?.level ?? (by ? levelOfScore(by) : "again");
      waits = (await sendVerdict(r.question, r.option, level, r.words ?? was?.words ?? "", { answer: false, score, several, tags: tickedOf(useTicked.getState().all, r.question, r.option) })) || waits;
    }
    clearDrafts(rows);
    noteSent([...rows.map((r) => r.words ?? ""), words]); /* 🖍 MARKNOTES: his words stay in the C-Panel's list as sent notes */
    keep([...roundsNow().filter((x) => x.id !== id), sent].slice(-ROUNDS_MAX));
    void readLanes();
    return waits ? "Sent. The Helper on your PC is away: it arrives when it is back." : "";
  } finally { useSentRounds.setState({ busy: "" }); }
}

export const TOOK_BACK_EVENT = "polio:took-back";
/** Takes the last Send of a round back: its chat is told, the marks are drafts again, the round is open again. */
export async function takeBack(id: string): Promise<string> {
  const s = useSentRounds.getState().list.find((x) => x.id === id);
  if (!s) return "";
  const why = await postPlain({ kind: "note", target: id, text: takeBackNote(s.title, s.said) });
  if (why) return `Not taken back: ${why.replace(/^Not sent( yet)?: /, "")}`;
  dropOutbox(s.rows);
  putVerdicts(s.rows);
  restoreDrafts(s.rows);
  setTookBack(id, true);
  back.set(id, s.at);
  tabs?.postMessage({ back: { id, at: s.at } });
  keep(roundsNow());
  unanswerHere(id);
  window.dispatchEvent(new CustomEvent(TOOK_BACK_EVENT, { detail: id }));
  void readLanes();
  return "";
}
