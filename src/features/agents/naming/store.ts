/**
 * 🏷️ NAMETAG: the naming cards open now. A Builder press opens one at once (`openNaming`); a coordinator's naming row
 * opens one when the feed brings it (`NamingLayer`). A card a coordinator opened is remembered once answered or gone,
 * so the next read of the feed does not open it again.
 */
import { create } from "zustand";
import { SEEN_KEY, type NamingAsk } from "./names";

type Naming = { cards: NamingAsk[] };
export const useNaming = create<Naming>(() => ({ cards: [] }));

const seen = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const wasSeen = (key: string) => seen().includes(key);
function markSeen(key: string) { try { localStorage.setItem(SEEN_KEY, JSON.stringify([key, ...seen().filter((k) => k !== key)].slice(0, 200))); } catch { /* still closes */ } }

/** Open a card (never twice for the same chat or press). */
export function openNaming(ask: NamingAsk) {
  if (wasSeen(ask.key)) return;
  useNaming.setState((s) => (s.cards.some((c) => c.key === ask.key) ? s : { cards: [...s.cards, ask] }));
}
export function closeNaming(key: string) {
  markSeen(key);
  useNaming.setState((s) => ({ cards: s.cards.filter((c) => c.key !== key) }));
}
