/**
 * 🗳 ROUNDTIDY: two rules of the question boxes in the chat panes.
 *   · Tags (J, 9 Dec: "tags shouldnt open UNLESS i click an option and only then only one set of tags open at once"):
 *     one Judge row with its tags open in the whole Builder, the option last pressed; a press on another option (in any
 *     pane) moves it there, a second press on the same option puts it away.
 *   · Auto send (J, 9 Dec: "when all of the options are mark it should be auto sent"): `autoAnswer` is the answer that goes
 *     by itself once every option is judged (Pick, Bad attempt or Try again) or every option is ticked; else "".
 * Pure state and words (zustand only), so node tests import it straight.
 */
import { create } from "zustand";

type Judge = "pick" | "bad" | "again";

const useOpen = create<{ box: string; key: string }>()(() => ({ box: "", key: "" }));

/** A press on option `key` of box `box`: its tags open and every other set shuts; pressed again, they shut. */
export function openTags(box: string, key: string) {
  const o = useOpen.getState();
  useOpen.setState(o.box === box && o.key === key ? { box: "", key: "" } : { box, key });
}
export const closeTags = () => useOpen.setState({ box: "", key: "" });
/** The option of this box whose tags are open, or null. */
export const useTagsOpen = (box: string): string | null => useOpen((s) => (s.box === box && s.key ? s.key : null));
export const tagsOpenNow = () => ({ ...useOpen.getState() });

/** The answer to send by itself: the picks ("B, D") once every option is judged or ticked, "all judged" when none is a Pick. */
export function autoAnswer(keys: readonly string[], ticked: readonly string[], marks: Readonly<Record<string, Judge | undefined>>): string {
  if (!keys.length) return "";
  const allTicked = keys.every((k) => ticked.includes(k));
  const allJudged = keys.every((k) => !!marks[k]);
  if (!allTicked && !allJudged) return "";
  const picks = keys.filter((k) => ticked.includes(k) || marks[k] === "pick").map((k) => k.toUpperCase());
  return picks.length ? picks.join(", ") : "all judged";
}

/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec: "i already mentioned only one questionlist open at a time for all chat panes"): one chat's
 * question list open in the whole Builder. Opening one shuts the one that was open; none is open until J opens one.
 */
const useList = create<{ chat: string }>()(() => ({ chat: "" }));
export const openList = (chat: string) => useList.setState({ chat });
export const shutList = (chat: string) => { if (useList.getState().chat === chat) useList.setState({ chat: "" }); };
export const useListOpen = (chat: string): boolean => useList((s) => s.chat === chat);
export const listOpenNow = () => useList.getState().chat;
