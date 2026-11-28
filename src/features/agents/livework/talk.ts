/**
 * 👾 LIVEWORK: a press on a chat's cursor puts that chat in the C-Panel's prompt line (the one place to type, taste
 * rule 1): the line then says "Say something to 👾 LIVEWORK about this" and Enter sends it to that chat.
 * Kept apart from the layer so the panel reads it without loading the layer.
 */
import { create } from "zustand";

export interface LiveTalk { chat: string | null; file: string; focus: number }
export const useLiveTalk = create<LiveTalk>(() => ({ chat: null, file: "", focus: 0 }));

/** Address this chat about this file; a second press on the same chat lets it go. */
export function talkTo(chat: string, file: string) {
  useLiveTalk.setState((s) => (s.chat === chat && s.file === file ? { chat: null, file: "", focus: s.focus } : { chat, file, focus: s.focus + 1 }));
}
export function stopTalk() { useLiveTalk.setState({ chat: null, file: "" }); }
