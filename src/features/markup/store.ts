"use client";
/**
 * Whether J is marking up the Builder (✍️ MARKUP). Nothing here is kept: a mark-up lives until it is sent or left.
 *
 * 🧰 MBAR (J, 2026-11-17: "markups should have its entire toolbar put above the textbox of the coordinator terminal
 * response box"): the tool row lives in the Agents panel, above the coordinator's message box. So Mark up opens the
 * panel when it is closed (and gives the site panel back when Mark up is left, so the board ends where it began),
 * the words typed in the message box are the mark-up's note (`words`), and a Send from the row clears them (`sentAt`).
 */
import { create } from "zustand";
import { closeDock, useAgents } from "@/features/agents/store";
import { freeze, unfreeze } from "./freeze";

/** `sent`: ✍️ WORDS: what the tool row's last Send carried, whole (J's words and every edit's line and note), so the
 *  Agents panel shows J what went, as he reads his chats there (J, 18 Nov 2026). */
/** 🧱 SANDFIX2 (J, 7 Dec): two Mark ups, kept apart. `builder`: marks on the Builder (its panels, buttons, layout), sent as `markup`.
 *  `model`: the sandbox's own, marks on the models and the world, drawn and sent by the model's panel (`markup-model`); the Builder's tool row stays away. */
export type MarkMode = "builder" | "model";
export const useMarkup = create<{ on: boolean; mode: MarkMode; openedDock: boolean; words: string; sentAt: number; sent: string }>(() => ({ on: false, mode: "builder", openedDock: false, words: "", sentAt: 0, sent: "" }));
/* 🖍️ MARKUP4 Part 1 (J, 24 Nov 2026: "markup also shouldnt force the coordinator page open i cant mark the side
   panel"): Mark up opens over the screen as it is. The tool row lives in the Add bar; with the coordinator panel
   already open, it sits above that panel's message box as before. `openedDock` stays false (kept for closeMarkup). */
export const openMarkup = (mode: MarkMode = "builder") => {
  if (useMarkup.getState().on) { if (useMarkup.getState().mode !== mode) useMarkup.setState({ mode }); return; }
  /* 🧊 FREEZE: before the layer is drawn, so a hover popup under the pointer has not left yet. */
  freeze();
  useMarkup.setState({ on: true, mode, openedDock: false });
};
export const closeMarkup = () => {
  const a = useAgents.getState();
  if (useMarkup.getState().openedDock && a.open && !a.manager && !a.action) closeDock();
  useMarkup.setState({ on: false, mode: "builder", openedDock: false });
  unfreeze();
};
export const toggleMarkup = () => (useMarkup.getState().on ? closeMarkup() : openMarkup());
/** The words in the coordinator's message box, as J types them: the note a Send from the tool row carries. */
export const setMarkupWords = (words: string) => { if (useMarkup.getState().words !== words) useMarkup.setState({ words }); };
/** The tool row's Send went: the message box clears the words it carried. */
export const markSent = (sent = "") => useMarkup.setState({ sentAt: Date.now(), words: "", sent });

/**
 * 🪟 BEZEL (J, 23 Nov: "these notes … should all be managed and typed within the console terminal"): a mark's note is
 * typed in the coordinator's bottom box. `askNote(id)` asks the panel to open its box and the prompt to put the caret
 * in that mark's line (`first`: a key J already pressed, so it is not lost).
 */
export const useNoteAsk = create<{ id: number | null; first: string; at: number }>(() => ({ id: null, first: "", at: 0 }));
/* Keys typed before the line has the caret add up, so a quick typist loses none. */
export const askNote = (id: number, first = "") => useNoteAsk.setState((s) => ({ id, first: s.id === id ? s.first + first : first, at: Date.now() }));
export const noteAsked = () => useNoteAsk.setState({ id: null, first: "" });

/**
 * 🪟 BEZEL (J, 23 Nov: "make that a button when prompting to confirm i need iteration attempts of various degrees"):
 * off, 1, 3 or 5 attempts; on, every Send carries one plain line asking for them.
 */
/* 💬 QHUB6 (J, 29 Nov 19:11: "when i click iterations the options should be 3 6 or 9"): off, 3, 6 or 9. */
export type Iterations = 0 | 3 | 6 | 9;
export const ITERATIONS: Iterations[] = [0, 3, 6, 9];
export const useIterations = create<{ n: Iterations; at: number }>(() => ({ n: 0, at: 0 }));
export const iterLine = (n: Iterations) => (n ? `Iterations wanted: ${n} attempts, from close to bold` : "");
/** The words with the Iterations line under them (alone when there are no words), or the words as they are. */
export const withIterations = (words: string, n: Iterations = useIterations.getState().n) => (n ? `${words ? `${words}

` : ""}${iterLine(n)}` : words);

/**
 * 🪟 BEZEL part 3 (J, 23 Nov: "compress all the edit boxes into the singular +x button that on hover or press should
 * show/access each edit stacked vertically"): the stack of edits over the panel's line. Open while the +N key or the
 * stack is pointed at (`hover`), or until pressed again (`pinned`).
 */
export const useEditStack = create<{ hover: boolean; pinned: boolean }>(() => ({ hover: false, pinned: false }));
let leaving: ReturnType<typeof setTimeout> | null = null;
export const pointStack = (on: boolean) => {
  if (leaving) { clearTimeout(leaving); leaving = null; }
  if (on) useEditStack.setState({ hover: true });
  else leaving = setTimeout(() => { leaving = null; useEditStack.setState({ hover: false }); }, 280);
};
