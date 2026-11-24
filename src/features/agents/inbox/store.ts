"use client";
/**
 * 📨 INBOX: what the inbox holds and which view is open in the space right of the panel. Nothing opens on its own
 * (J, 18 Nov: only his press): `open` and `folder` change from a press on the C-number head and nowhere else.
 *
 * 🗂️ HEADER (J, 23 Nov): one view at a time in that space: a Questions & guides tab, Pictures, or one build's folder.
 */
import { create } from "zustand";
import { EMPTY, readInbox, type Inbox, type ShelfKey } from "./inbox";

interface InboxState {
  inbox: Inbox;
  /** The inbox view open right of the panel, or null. */
  open: ShelfKey | null;
  /** The build folder open right of the panel (its area's name), or null. Never both `open` and `folder`. */
  folder: string | null;
  /** The guide open whole (its place in the list), and the picture open bigger (its path). */
  guide: number | null;
  picture: string | null;
}
export const useInbox = create<InboxState>(() => ({ inbox: EMPTY, open: null, folder: null, guide: null, picture: null }));

let last = "";
/** The Helper's read, each time the feed is read (`feed.ts`); the same words again change nothing. A read without one (an older Helper) keeps what was there. */
export function setInbox(raw: unknown) {
  if (raw === undefined || raw === null) return;
  const text = JSON.stringify(raw);
  if (text === last) return;
  last = text;
  useInbox.setState({ inbox: readInbox(raw) });
}
/** A press on an inbox view (a head button or a tab): that view, or shut when it was open. Guides open the newest guide whole. */
export function pressShelf(key: ShelfKey, toggle = true) {
  useInbox.setState((s) => (toggle && s.open === key ? { open: null, guide: null, picture: null } : { open: key, folder: null, guide: key === "guides" && s.inbox.guides.length ? 0 : null, picture: null }));
}
/** A press on a build folder in the head: its view, or shut when it was open. */
export function pressFolder(area: string) {
  useInbox.setState((s) => (s.folder === area ? { folder: null } : { folder: area, open: null, guide: null, picture: null }));
}
export const closeInbox = () => useInbox.setState({ open: null, folder: null, guide: null, picture: null });
