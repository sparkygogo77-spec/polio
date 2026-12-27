/**
 * 💬 The group chat's message box (J: "my prompts were leaving"): one press sends once, and what he typed is still there
 * after a tab switch, a closed panel or a reload. tests/osw7-chat-keep.mjs runs it in node.
 */
import * as React from "react";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { emptyBox, sentBox, typedWords, type AnswerBox } from "../askRow";

/** Lets one send through at a time. Held outside React's state, which is too late for two quick presses. */
export function sendGate() {
  let on = false;
  const watching = new Set<() => void>();
  const set = (now: boolean) => { on = now; watching.forEach((f) => f()); };
  return {
    busy: () => on,
    subscribe: (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; },
    /** Runs `send`, or gives undefined without running it while another is under way. Opens again however it ends. */
    async run<T>(send: () => Promise<T>): Promise<T | undefined> {
      if (on) return undefined;
      set(true);
      try { return await send(); } finally { set(false); }
    },
  };
}

export const DRAFT_KEY = "polio.groupchat.draft.v1";
/** What the box needs of the message he replies to; the feed has the rest. `fromId` and `to` say who the reply goes to. */
export type KeptReply = { id: string; text: string; fromId: string; to: string };
export type KeptDraft = { text: string; reply: KeptReply | null; to: string };
type Box<S> = AnswerBox<S, KeptReply>;

/** The box as it is kept: only words he typed, never a suggested answer. "" when there is nothing of his. */
export function draftOf<S>(box: Box<S>, to: string): string {
  const text = typedWords(box), r = box.reply ?? box.aside.findLast((h) => h.reply)?.reply ?? null;
  if (!text && !r) return "";
  return JSON.stringify({ text, reply: r && { id: r.id, text: r.text, fromId: r.fromId, to: r.to }, to } satisfies KeptDraft);
}

/** A kept draft read back; null when there is none or it cannot be read. */
export function readDraft(raw: string | null | undefined): KeptDraft | null {
  let o: { text?: unknown; reply?: Record<string, unknown> | null; to?: unknown } | null;
  try { o = JSON.parse(raw || "null"); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : ""), r = o.reply;
  const reply = r && typeof r === "object" && r.id && typeof r.id === "string" && typeof r.text === "string" ? { id: r.id, text: r.text, fromId: str(r.fromId), to: str(r.to) } : null;
  const text = str(o.text);
  return text.trim() || reply ? { text, reply, to: str(o.to) || "all" } : null;
}

export const boxOf = <S>(kept: KeptDraft | null): Box<S> => ({ ...emptyBox<S, KeptReply>(), text: kept?.text ?? "", reply: kept?.reply ?? null });

/** Whether words that come back late may go in: only while the box and its recipient are still as they opened (`first`). */
export const stillAsOpened = <S>(box: Box<S>, to: string, first: KeptDraft | null): boolean =>
  !box.on && !box.aside.length && box.text === (first?.text ?? "") && (box.reply?.id ?? "") === (first?.reply?.id ?? "") && to === (first?.to ?? "all");

/** A kept recipient that is no longer in the list is the whole group again. An empty list is not read yet. */
export const recipientStill = (to: string, ids: readonly string[]): string => (to === "all" || !ids.length || ids.includes(to) ? to : "all");

/** `sent` went out after its panel was shut: the same words kept or brought back since are done with, any others stay. */
export function landedLater<S>(box: Box<S>, sent: Box<S>): Box<S> {
  return draftOf(box, "") === draftOf(sent, "") ? boxOf(readDraft(draftOf(sentBox(sent, sent), ""))) : box;
}

/** The chat on the page now, for a message that lands after the panel it was sent from was shut. */
let onPage: ((sent: Box<unknown>) => void) | null = null;

/** Keeps the box over a tab switch, a closed panel and a reload. Gives what to call with the box that went out. */
export function useKeptDraft<S>({ box, setBox, to, setTo, people }: {
  box: Box<S>; setBox: React.Dispatch<React.SetStateAction<Box<S>>>; to: string; setTo: React.Dispatch<React.SetStateAction<string>>; people: readonly { id: string }[];
}): (sent: Box<S>) => void {
  const now = React.useRef({ box, to });
  React.useEffect(() => { now.current = { box, to }; });
  const [loaded, ready] = React.useState(false);
  const [check, setCheck] = React.useState<string | null>(null);
  const saved = React.useRef("");
  React.useEffect(() => {
    let here = true, raw = "";
    const put = (k: KeptDraft) => { setBox(boxOf(k)); setTo(k.to); setCheck(k.to); };
    try { raw = window.localStorage.getItem(DRAFT_KEY) ?? ""; } catch { /* storage is shut */ }
    const first = readDraft(raw);
    if (first) put(first);
    saved.current = first ? draftOf(boxOf(first), first.to) : "";
    restoreSmall(DRAFT_KEY, (text) => {
      const late = readDraft(text);
      if (here && late && stillAsOpened(now.current.box, now.current.to, first)) put(late);
    });
    ready(true);
    const land = (sent: Box<unknown>) => setBox((b) => landedLater(b, sent as Box<S>));
    onPage = land;
    return () => { here = false; if (onPage === land) onPage = null; };
  }, [setBox, setTo]);
  /* Not before the first read, or the empty box would wipe the kept words; and nothing is written until something changed. */
  const text = draftOf(box, to);
  React.useEffect(() => {
    if (!loaded || text === saved.current) return;
    saved.current = text;
    saveSmall(DRAFT_KEY, text);
  }, [text, loaded]);
  React.useEffect(() => {
    if (check === null || !people.length) return;
    setCheck(null);
    setTo((cur) => (cur === check ? recipientStill(cur, people.map((p) => p.id)) : cur));
  }, [check, people, setTo]);
  const open = React.useRef(false);
  React.useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  return React.useCallback((sent) => {
    if (open.current) return setBox((b) => sentBox(b, sent));
    if (onPage) return onPage(sent as Box<unknown>);
    try {
      const kept = readDraft(window.localStorage.getItem(DRAFT_KEY));
      if (kept) saveSmall(DRAFT_KEY, draftOf(landedLater(boxOf<S>(kept), sent), kept.to));
    } catch { /* storage is shut */ }
  }, [setBox]);
}
