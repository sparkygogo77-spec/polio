/**
 * 💬 QHUB4 Part 4 (J's Builder send 29 Nov 06:56: "should be able to delete questions here"): Delete on a question in
 * Questions & guides. The card goes at once and shows Undo for a few seconds; only then is the delete press sent
 * (the coordinator closes the row in the feed, with a backup). Hidden ids share the coordinator panel's list
 * (`polio.manager.deleted`), so the question leaves the panel too.
 */
import { create } from "zustand";
import { HELPER_ORIGIN } from "../context";

export const UNDO_MS = 6000;
const KEY = "polio.manager.deleted";
const readHidden = (): Record<string, true> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
const keepHidden = (m: Record<string, true>) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* this visit only */ } };

export const useDismissed = create<{ hidden: Record<string, true>; waiting: Record<string, true>; titles: Record<string, string> }>(() => ({ hidden: typeof window === "undefined" ? {} : readHidden(), waiting: {}, titles: {} }));
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Hide `id` now; after `wait` ms (unless undone) run `send`, the press that tells the coordinator. */
export function dismissQuestion(id: string, send: () => void, wait = UNDO_MS) {
  useDismissed.setState((s) => { const hidden = { ...s.hidden, [id]: true as const }; keepHidden(hidden); return { hidden, waiting: { ...s.waiting, [id]: true } }; });
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => {
    timers.delete(id);
    useDismissed.setState((s) => { const waiting = { ...s.waiting }; delete waiting[id]; return { waiting }; });
    send();
  }, wait));
}

/** Undo while it waits: the card comes back and nothing is sent. False once the press has gone. */
export function undoDismiss(id: string): boolean {
  const t = timers.get(id);
  if (!t) return false;
  clearTimeout(t); timers.delete(id);
  useDismissed.setState((s) => { const hidden = { ...s.hidden }, waiting = { ...s.waiting }; delete hidden[id]; delete waiting[id]; keepHidden(hidden); return { hidden, waiting }; });
  return true;
}

/**
 * 🏠 HOMEFIX item 3 (J, 2 Dec 03:47: "i should be able to delete questions anywhere i see them"): the one Delete every
 * question and round uses, wherever it shows (the coordinator panel, its stack, the chat's line, takes by round, a
 * mod's Questions). Gone at once everywhere (one hidden list), Undo for a few seconds (`UndoDeletes`), then the press.
 */
export function deleteQuestion(id: string, title = "") {
  if (title) useDismissed.setState((s) => ({ titles: { ...s.titles, [id]: title } }));
  dismissQuestion(id, () => {
    void fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "delete", target: id }) }).catch(() => undefined);
  });
}

/** Forget hidden ids the feed no longer has (the coordinator closed them); ids still waiting on Undo stay. */
export function keepHiddenOnly(there: Set<string>) {
  const s = useDismissed.getState();
  const hidden = Object.fromEntries(Object.entries(s.hidden).filter(([id]) => there.has(id) || s.waiting[id])) as Record<string, true>;
  if (Object.keys(hidden).length === Object.keys(s.hidden).length) return;
  keepHidden(hidden);
  useDismissed.setState({ hidden });
}
