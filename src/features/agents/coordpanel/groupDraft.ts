/**
 * 💬 The group chat's message box (J: "my prompts were leaving"): one press sends once, and what he typed is still there
 * after a tab switch, a closed panel or a reload. The rules only; `useKeptDraft` in QuestionInChat.tsx uses them. Pure; tests/osw7-chat-keep.mjs runs it in node.
 */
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
export type GroupBox<S> = AnswerBox<S, KeptReply>;

/** The box as it is kept: only words he typed, never a suggested answer. "" when there is nothing of his. */
export function draftOf<S>(box: GroupBox<S>, to: string): string {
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

export const boxOf = <S>(kept: KeptDraft | null): GroupBox<S> => ({ ...emptyBox<S, KeptReply>(), text: kept?.text ?? "", reply: kept?.reply ?? null });

/** Whether words that come back late may go in: only while the box and its recipient are still as they opened (`first`). */
export const stillAsOpened = <S>(box: GroupBox<S>, to: string, first: KeptDraft | null): boolean =>
  !box.on && !box.aside.length && box.text === (first?.text ?? "") && (box.reply?.id ?? "") === (first?.reply?.id ?? "") && to === (first?.to ?? "all");

/** A kept recipient that is no longer in the list is the whole group again. An empty list is not read yet. */
export const recipientStill = (to: string, ids: readonly string[]): string => (to === "all" || !ids.length || ids.includes(to) ? to : "all");

/** `sent` went out after its panel was shut: the same words kept or brought back since are done with, any others stay. */
export function landedLater<S>(box: GroupBox<S>, sent: GroupBox<S>): GroupBox<S> {
  /* He pressed another suggestion since: it stays. By its question and letter, as a reopened panel holds new objects. */
  if (box.on && !(box.on.fill.id === sent.on?.fill.id && box.on.fill.key === sent.on.fill.key)) {
    const aside = box.aside.filter((h) => h.on || h.text !== sent.text || h.reply?.id !== sent.reply?.id);
    return aside.length === box.aside.length ? box : { ...box, aside };
  }
  return draftOf(box, "") === draftOf(sent, "") ? boxOf(readDraft(draftOf(sentBox(sent, sent), ""))) : box;
}
