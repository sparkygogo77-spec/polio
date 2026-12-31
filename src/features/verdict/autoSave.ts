"use client";
/**
 * ⭐ RATEPANEL (J, 15 Dec 2026, note 27: "always save regardless once ive made a decision on it but you dont have to update
 * immediately so its not laggy if im cliccking fast"): a score J gives an option is saved on its own, a moment after his
 * last press, all the scores of that moment in one go. A 10 is a pick: it waits for the round's Send, which closes the
 * round, so rating never closes a round under him.
 */
import { clearDrafts, fromOtherTab, setDraft, useDrafts } from "./drafts";
import type { Drafts } from "./draftRules";
import { levelOfScore } from "./verdictRules";
import { sendVerdict, tickedOf, useTicked } from "./verdictStore";

/** How long after the last press the batch goes. */
export const SAVE_AFTER_MS = 1200;

export interface SaveRow { question: string; option: string; score: number; words: string }
/** The drafts that save on their own: a score from 1 to 9 (a 10 is a pick and waits for Send). */
export function savable(all: Drafts): SaveRow[] {
  const out: SaveRow[] = [];
  for (const [question, opts] of Object.entries(all)) for (const [option, d] of Object.entries(opts ?? {})) {
    const score = Number(d?.score);
    if (Number.isInteger(score) && score >= 1 && score <= 9) out.push({ question, option, score, words: d?.words ?? "" });
  }
  return out;
}

// Zustand notifies synchronously. Only skip recovery for the rows being removed
// by this clear, never for the duration of the network requests.
let clearing: readonly SaveRow[] = [];
export function recoverDraftOnClear(question: string, option: string, sendingRound: () => boolean) {
  return useDrafts.subscribe((next, prev) => {
    /* 🧹 DUPEGUARD: another tab took the draft because it sent it. Putting it back here sent it again, back and forth, for as long as both were open. */
    if (fromOtherTab()) return;
    const was = prev.all[question]?.[option];
    if (!was || next.all[question]?.[option] || sendingRound()) return;
    if (clearing.some(r => r.question === question && r.option === option)) return;
    setDraft(question, option, was);
  });
}

let timer: ReturnType<typeof setTimeout> | null = null, saving = false;
async function flush() {
  timer = null;
  if (saving) { timer = setTimeout(() => void flush(), SAVE_AFTER_MS); return; }
  const rows = savable(useDrafts.getState().all);
  if (!rows.length) return;
  saving = true;
  try {
    /* Off the drafts first, so a press during the send starts a new draft instead of being wiped with this one. */
    clearing = rows;
    try { clearDrafts(rows); } finally { clearing = []; }
    for (const r of rows) await sendVerdict(r.question, r.option, levelOfScore(r.score), r.words, { answer: false, score: r.score, several: true, tags: tickedOf(useTicked.getState().all, r.question, r.option) });
  } finally { saving = false; }
}

if (typeof window !== "undefined") {
  let was = useDrafts.getState().all;
  useDrafts.subscribe((s) => {
    if (s.all === was) return;
    was = s.all;
    if (fromOtherTab()) return; /* 🧹 DUPEGUARD: one press, one save: the tab he pressed in sends it */
    if (!savable(s.all).length) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void flush(), SAVE_AFTER_MS);
  });
  window.addEventListener("pagehide", () => { if (timer) { clearTimeout(timer); void flush(); } });
}
