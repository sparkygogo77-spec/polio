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
import { closeDock, openDock, useAgents } from "@/features/agents/store";

/** `sent`: ✍️ WORDS: what the tool row's last Send carried, whole (J's words and every edit's line and note), so the
 *  Agents panel shows J what went, as he reads his chats there (J, 18 Nov 2026). */
export const useMarkup = create<{ on: boolean; openedDock: boolean; words: string; sentAt: number; sent: string }>(() => ({ on: false, openedDock: false, words: "", sentAt: 0, sent: "" }));
export const openMarkup = () => {
  if (useMarkup.getState().on) return;
  const opened = !useAgents.getState().open;
  if (opened) openDock();
  useMarkup.setState({ on: true, openedDock: opened });
};
export const closeMarkup = () => {
  const a = useAgents.getState();
  if (useMarkup.getState().openedDock && a.open && !a.manager && !a.action) closeDock();
  useMarkup.setState({ on: false, openedDock: false });
};
export const toggleMarkup = () => (useMarkup.getState().on ? closeMarkup() : openMarkup());
/** The words in the coordinator's message box, as J types them: the note a Send from the tool row carries. */
export const setMarkupWords = (words: string) => { if (useMarkup.getState().words !== words) useMarkup.setState({ words }); };
/** The tool row's Send went: the message box clears the words it carried. */
export const markSent = (sent = "") => useMarkup.setState({ sentAt: Date.now(), words: "", sent });
