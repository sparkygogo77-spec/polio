"use client";
/**
 * QUOTE, part B (J, 2026-11-15: "Add the ability to make comments on parts of the text"): the draft J builds by
 * selecting words in a chat's messages and pressing Comment, as he does in the desktop app.
 *
 *   · each quote keeps the chat it was selected in, and its own comment under it;
 *   · the draft is kept in this browser (it survives closing the panel and a reload);
 *   · Send makes one message per chat, its quotes in the order J made them: `> quote` then the comment.
 */
import { create } from "zustand";
import type { LinePic } from "../park/park";

export interface Quote { id: string; chat: string; name: string; quote: string; note: string; pics?: LinePic[] }
export const DRAFT_KEY = "polio.agents.quoteDraft";

const read = (): Quote[] => {
  try { const v = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "[]"); return Array.isArray(v) ? (v as Quote[]).filter((q) => q && typeof q.chat === "string" && typeof q.quote === "string") : []; } catch { return []; }
};
const write = (v: Quote[]) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch { /* kept for this visit only */ } };

export const useQuotes = create<{ items: Quote[]; says: string; busy: boolean }>(() => ({ items: typeof window === "undefined" ? [] : read(), says: "", busy: false }));
const set = (items: Quote[]) => { write(items); useQuotes.setState({ items }); };

/** A selection's words, tidied: runs of spaces and blank lines closed up, ends trimmed. */
export const tidyQuote = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");

export function addQuote(chat: string, name: string, quote: string): Quote | null {
  const words = tidyQuote(quote);
  if (!chat || !words) return null;
  const q: Quote = { id: `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, chat, name: name || chat, quote: words, note: "" };
  set([...useQuotes.getState().items, q]);
  useQuotes.setState({ says: "" });
  return q;
}
export const setNote = (id: string, note: string) => set(useQuotes.getState().items.map((q) => (q.id === id ? { ...q, note } : q)));
export const setPics = (id: string, pics: LinePic[]) => set(useQuotes.getState().items.map((q) => (q.id === id ? { ...q, pics } : q)));
export const dropQuote = (id: string) => set(useQuotes.getState().items.filter((q) => q.id !== id));
export const clearQuotes = () => set([]);
/** Read again from this browser (a reload, or another tab). */
export const reloadQuotes = () => useQuotes.setState({ items: read() });

/** One quote as the chat receives it: each quoted line behind `> `, then the comment. */
export const quoteText = (q: Pick<Quote, "quote" | "note">) => [...q.quote.split("\n").map((l) => `> ${l}`), ...(q.note.trim() ? [q.note.trim()] : [])].join("\n");

/** The draft as messages: one per chat, in the order its first quote was made, its quotes in J's order. */
export function messagesOf(items: Quote[]): { chat: string; name: string; text: string; ids: string[] }[] {
  const by = new Map<string, { chat: string; name: string; parts: string[]; ids: string[] }>();
  for (const q of items) {
    const m = by.get(q.chat) ?? { chat: q.chat, name: q.name, parts: [], ids: [] };
    m.parts.push(quoteText(q)); m.ids.push(q.id);
    by.set(q.chat, m);
  }
  return [...by.values()].map((m) => ({ chat: m.chat, name: m.name, text: m.parts.join("\n\n"), ids: m.ids }));
}

export type SendOne = (chat: string, text: string, pics?: LinePic[]) => Promise<{ ok: true } | { ok: false; says: string; status?: number }>;
/**
 * Send the draft: one message per chat. What went is taken off the draft; what failed stays, with why.
 * Returns the words to show.
 */
export async function sendQuotes(send: SendOne, onRefused?: () => void): Promise<string> {
  const items = useQuotes.getState().items;
  if (!items.length || useQuotes.getState().busy) return useQuotes.getState().says;
  useQuotes.setState({ busy: true, says: "" });
  const gone = new Set<string>(); const fails: string[] = []; const sent: string[] = [];
  for (const m of messagesOf(items)) {
    const r = await send(m.chat, m.text, items.filter((q) => m.ids.includes(q.id)).flatMap((q) => q.pics ?? []));
    if (r.ok) { m.ids.forEach((id) => gone.add(id)); sent.push(m.name); continue; }
    if (r.status === 401) onRefused?.();
    fails.push(`${m.name}: ${r.status === 401 ? "not sent, this browser is not paired with your PC. Press Pair at the top of the panel." : r.says}`);
  }
  set(useQuotes.getState().items.filter((q) => !gone.has(q.id)));
  const says = [sent.length ? `Sent to ${sent.join(" and ")}: read on its next turn.` : "", fails.length ? `Kept in the draft. ${fails.join(" ")}` : ""].filter(Boolean).join(" ");
  useQuotes.setState({ busy: false, says });
  return says;
}
