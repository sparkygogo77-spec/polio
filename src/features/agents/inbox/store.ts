"use client";
/**
 * 📨 INBOX: what the shelf holds and which of its pages is open. Nothing opens on its own (J, 18 Nov: only his
 * press): `open` changes from a press on the shelf and nowhere else.
 */
import { create } from "zustand";
import { EMPTY, readInbox, type Inbox, type ShelfKey } from "./inbox";

interface InboxState {
  inbox: Inbox;
  /** The shelf page showing over the chats, or null. */
  open: ShelfKey | null;
  /** The guide open whole (its place in the list), and the picture open bigger (its path). */
  guide: number | null;
  picture: string | null;
}
export const useInbox = create<InboxState>(() => ({ inbox: EMPTY, open: null, guide: null, picture: null }));

let last = "";
/** The Helper's read, each time the feed is read (`feed.ts`); the same words again change nothing. A read without one (an older Helper) keeps what was there. */
export function setInbox(raw: unknown) {
  if (raw === undefined || raw === null) return;
  const text = JSON.stringify(raw);
  if (text === last) return;
  last = text;
  useInbox.setState({ inbox: readInbox(raw) });
}
/** A press on a shelf jump: that page, or shut when it was open. The Guides jump opens the newest guide whole, Pictures the newest picture. */
export function pressShelf(key: ShelfKey) {
  useInbox.setState((s) => (s.open === key ? { open: null, guide: null, picture: null } : { open: key, guide: key === "guides" && s.inbox.guides.length ? 0 : null, picture: null }));
}
export const closeInbox = () => useInbox.setState({ open: null, guide: null, picture: null });
