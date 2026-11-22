"use client";
/**
 * 📨 INBOX, PIECE TWO: J'S OWN ARRANGEMENT OF THE QUESTION CARD (J, 21 Nov 2026: "im going to try and import that
 * as an interface and create messages how i want to receive them").
 *
 * The card picked onto a board is a picture with a named part over each of its own parts. What J does to those
 * parts there is read back as the card's design, and every later question is drawn with it:
 *   · the parts in the order they stand on the board, top to bottom (drag Options above the question, say);
 *   · a part he deleted is left off the card.
 * It is the arrangement only: colours, type and sizes are the card's own until a design can carry them
 * (handovers/open/inbox.md says what that needs). The reply line is never left off with the options also gone, so
 * a question can always be answered. Kept per browser; "Back to the default" clears it.
 */
import { create } from "zustand";

/** The card's parts that can be moved or left off, in the default order. */
export const CARD_PARTS = ["from", "question", "whole", "background", "options", "pick", "reply"] as const;
export type CardPart = (typeof CARD_PARTS)[number];
/** What each part is called on the board when picked (its `data-label` in InboxCard.tsx). */
export const PART_NAMES: Record<CardPart, string> = { from: "Who asks", question: "Question", whole: "What, why, how", background: "Background", options: "Options", pick: "The coordinator's pick", reply: "Type an answer" };

/** What the pick mark on an option is called when picked. */
export const PICK_MARK = "Pick mark";

export interface CardDesign { order: CardPart[]; hidden: CardPart[]; at: number }
const KEY = "polio.inbox.design";

/** A design as kept, or null when it is not one. */
export function readDesign(raw: unknown): CardDesign | null {
  const r = raw as Partial<CardDesign> | null;
  if (!r || !Array.isArray(r.order) || !Array.isArray(r.hidden)) return null;
  const known = (v: unknown): v is CardPart => (CARD_PARTS as readonly string[]).includes(v as string);
  const order = [...new Set(r.order.filter(known))];
  for (const p of CARD_PARTS) if (!order.includes(p)) order.push(p);
  let hidden = [...new Set(r.hidden.filter(known))];
  if (hidden.includes("options") && hidden.includes("reply")) hidden = hidden.filter((p) => p !== "reply");
  return { order, hidden, at: typeof r.at === "number" ? r.at : 0 };
}

/** The parts to draw, in order. */
export const partsOf = (d: CardDesign | null): CardPart[] => (d ? d.order.filter((p) => !d.hidden.includes(p)) : [...CARD_PARTS]);

interface BoardPart { id: string; label?: string; y: number; x: number; featureId?: string; hooks?: Record<string, string> | null }
/**
 * The design J made on the open board, or null when no picked question card is on it. The newest picked card
 * counts. A part is known by the name it was picked with (`data-name`), so renaming it on the board changes nothing.
 * The background and the pick line are only on a card whose question had them: the pick line is left off when the
 * card was picked with one and it is gone; the background is never left off.
 */
export function designFromBoard(nodes: readonly BoardPart[], now = Date.now()): CardDesign | null {
  const names = new Map(Object.entries(PART_NAMES).map(([k, v]) => [v, k as CardPart]));
  const cards = nodes.filter((n) => n.hooks?.["data-pick-key"] && /InboxCard\.tsx/.test(n.hooks["data-code"] ?? "") && /^Question:/.test(n.hooks["data-iface-pick"] ?? ""));
  const card = cards[cards.length - 1];
  if (!card) return null;
  const key = card.hooks!["data-pick-key"];
  const here = nodes.filter((n) => n.hooks?.["data-in"] === key);
  const at = new Map<CardPart, BoardPart>();
  for (const n of here) { const p = names.get(n.hooks?.["data-name"] ?? ""); if (p && !at.has(p)) at.set(p, n); }
  /* The pick line is only on a card whose question had a pick: its mark on the picked option says it did. */
  const was: CardPart[] = here.some((n) => n.hooks?.["data-name"] === PICK_MARK) ? ["pick"] : [];
  const order = [...at.entries()].sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x).map(([p]) => p);
  /* Left off: a part the card always has, or had when picked, that is no longer on the board. */
  const always: CardPart[] = ["from", "question", "options", "reply"];
  const hidden = CARD_PARTS.filter((p) => !at.has(p) && (always.includes(p) || was.includes(p)));
  return readDesign({ order, hidden, at: now });
}

const load = (): CardDesign | null => { try { return readDesign(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return null; } };
export const useCardDesign = create<{ design: CardDesign | null; loaded: boolean }>(() => ({ design: null, loaded: false }));
/** Read what this browser kept, once the page is up. */
export function loadDesign() { if (!useCardDesign.getState().loaded) useCardDesign.setState({ design: load(), loaded: true }); }
export function keepDesign(d: CardDesign | null) {
  try { if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY); } catch { /* this page still has it */ }
  useCardDesign.setState({ design: d, loaded: true });
}
/** In words, for the line under the Questions head. */
export function designWords(d: CardDesign): string {
  const order = partsOf(d).map((p) => PART_NAMES[p].toLowerCase()).join(", ");
  return `${order}${d.hidden.length ? `; left off: ${d.hidden.map((p) => PART_NAMES[p].toLowerCase()).join(", ")}` : ""}`;
}
