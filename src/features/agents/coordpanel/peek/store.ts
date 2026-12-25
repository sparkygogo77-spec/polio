"use client";
/**
 * 🛰 WORKPEEK: the Helper's read of one chat's background work, asked only while that chat's box is on screen: every 2.5 s
 * while something runs, every 10 s while nothing does, never while the page is hidden. Two boxes on one chat share a read.
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../context";
import { keepOpen, readPeek, runningIn, type OpenMap, type PeekRead } from "./peek";

export const FAST_MS = 2500, SLOW_MS = 10_000;
type Got = { read: PeekRead | null; /** Asked and not answered: no Helper, or one from before this. */ none: boolean };
export const usePeek = create<{ byChat: Record<string, Got> }>(() => ({ byChat: {} }));

/** A Helper that takes the call and never answers is given up on after this, so a read always settles. */
const ASK_WAIT_MS = 8000;
const ask = async (query: string, signal?: AbortSignal): Promise<unknown> => {
  const late = AbortSignal.timeout(ASK_WAIT_MS);
  const r = await fetch(`${HELPER_ORIGIN}/lanes/peek?${query}`, { cache: "no-store", signal: signal ? AbortSignal.any([signal, late]) : late });
  return r.ok ? await r.json() : null;
};
interface Watch { users: number; stop: () => void }
const watches = new Map<string, Watch>();
function watch(chat: string): Watch {
  let gone = false, t = 0, inFlight = false, /** The page came back mid-read: read again as soon as that one settles. */ again = false;
  const halt = new AbortController();
  const pull = async () => {
    if (!document.hidden) {
      let read: PeekRead | null = null;
      inFlight = true;
      try { read = readPeek(await ask(`chat=${encodeURIComponent(chat)}`, halt.signal)); } catch { /* the Helper is off or older: said in the box */ } finally { inFlight = false; }
      if (gone) return;
      usePeek.setState((s) => ({ byChat: { ...s.byChat, [chat]: { read: read ?? s.byChat[chat]?.read ?? null, none: !read } } }));
    }
    if (!gone) t = window.setTimeout(pull, again ? 100 : runningIn(usePeek.getState().byChat[chat]?.read) ? FAST_MS : SLOW_MS);
    again = false;
  };
  const seen = () => { if (document.hidden) return; if (inFlight) again = true; else { window.clearTimeout(t); t = window.setTimeout(pull, 100); } };
  document.addEventListener("visibilitychange", seen);
  void pull();
  return { users: 0, stop: () => { gone = true; halt.abort(); window.clearTimeout(t); document.removeEventListener("visibilitychange", seen); usePeek.setState((s) => { const { [chat]: _shut, ...byChat } = s.byChat; return { byChat }; }); } };
}
export function usePeeking(chat: string): Got | undefined {
  React.useEffect(() => {
    const w = watches.get(chat) ?? watch(chat);
    watches.set(chat, w); w.users += 1;
    return () => { w.users -= 1; if (!w.users) { watches.delete(chat); w.stop(); } };
  }, [chat]);
  return usePeek((s) => s.byChat[chat]);
}
/** One agent's last words and its result; read again when its record grew (`at`). */
export function useAgentWords(chat: string, agent: string, at: number): { words: string; result: string } | null | "none" {
  const [v, setV] = React.useState<{ words: string; result: string } | null | "none">(null);
  React.useEffect(() => {
    const halt = new AbortController();
    ask(`chat=${encodeURIComponent(chat)}&agent=${encodeURIComponent(agent)}`, halt.signal).then((j) => {
      if (halt.signal.aborted) return;
      const o = j as { ok?: boolean; words?: string; result?: string } | null;
      setV(o?.ok ? { words: o.words ?? "", result: o.result ?? "" } : "none");
    }).catch(() => { if (!halt.signal.aborted) setV((was) => was ?? "none"); });
    return () => halt.abort();
  }, [chat, agent, at]);
  return v;
}

/* ------------------------------------------------------------ what is open, kept in this browser */

const KEY = "polio.workpeek.v1";
interface Open { tasks: OpenMap; work: OpenMap; loaded: boolean }
export const usePeekOpen = create<Open>(() => ({ tasks: {}, work: {}, loaded: false }));
export function loadOpen() {
  if (usePeekOpen.getState().loaded) return;
  let v: Partial<Open> = {};
  try { v = (JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}) as Partial<Open>; } catch { /* as if never opened */ }
  usePeekOpen.setState({ loaded: true, tasks: { ...v.tasks }, work: { ...v.work } });
}
export function setOpen(which: "tasks" | "work", key: string, on: boolean) {
  usePeekOpen.setState((s) => ({ [which]: keepOpen(s[which], key, on) }) as Partial<Open>);
  const { tasks, work } = usePeekOpen.getState();
  try { localStorage.setItem(KEY, JSON.stringify({ tasks, work })); } catch { /* this visit only */ }
}
