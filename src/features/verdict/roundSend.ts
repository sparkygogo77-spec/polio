"use client";
/**
 * 🎚 RATESEND: the one road a round's ratings take to its chat: his press on Send. The picks (every 10) go first, the way
 * a pick always went; when they are not taken nothing else goes and the drafts stay. Take it back undoes the whole Send.
 */
import { create } from "zustand";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { readLanes, unanswerHere } from "@/features/agents/feed";
import { scaleScore } from "@/features/rounds/rates";
import { noteSent } from "@/features/markup/model/noteWords";
import { clearDrafts, restoreDrafts, setTookBack, useDrafts } from "./drafts";
import { draftWords, picksOf, rowsOf, takeBackNote, type Draft, type DraftRow } from "./draftRules";
import { levelOfScore, type Verdict } from "./verdictRules";
import { dropOutbox, postPlain, putVerdicts, sendVerdict, tickedOf, useTicked, useVerdicts } from "./verdictStore";

/** Saves the picks (by question, `round` or `round/set`); says why when they were not taken (words that start with "Not"). */
export type OnPicks = (picks: Record<string, string[]>, note: string) => Promise<string>;
export interface RoundSend { id: string; title?: string; /** Several may win (every 10 is a pick); else the newest 10. */ several?: boolean; onPicks?: OnPicks }
export interface SentRound { id: string; title: string; at: number; said: string; rows: { question: string; option: string; draft: Draft; was: Verdict | null }[] }

const KEY = "polio.round.sent";
const read = (): SentRound[] => { if (typeof window === "undefined") return []; try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const useSentRounds = create<{ list: SentRound[]; busy: string }>()(() => ({ list: read(), busy: "" }));
const keep = (list: SentRound[]) => { useSentRounds.setState({ list }); saveSmall(KEY, JSON.stringify(list)); };
if (typeof window !== "undefined") restoreSmall(KEY, (t) => { try { useSentRounds.setState({ list: JSON.parse(t) as SentRound[] }); } catch { /* none */ } });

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
    keep([...useSentRounds.getState().list.filter((x) => x.id !== id), sent].slice(-40));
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
  keep(useSentRounds.getState().list.filter((x) => x.id !== id));
  unanswerHere(id);
  window.dispatchEvent(new CustomEvent(TOOK_BACK_EVENT, { detail: id }));
  void readLanes();
  return "";
}
