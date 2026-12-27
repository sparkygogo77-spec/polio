"use client";
/**
 * QUOTE, part B: select words in a chat's messages, press Comment, type under the quote, Send.
 *
 *   · `QuoteButton`: one small Comment button at the selection, inside the message void (`[data-message-void]`) or a
 *     chat's pane in "Every chat" (`[data-manager-pane]`). No note boxes pinned on the text;
 *   · `QuoteComposer`: the draft at the foot of the panel. Each quote on `>` lines with a place to type under it;
 *     one Send, one message per chat through the same "say" press the panes use (`/lanes/press`, kind "say").
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { MessageSquareQuote, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { useLive, usePrivate } from "../feed";
import { askerName } from "../manager";
import { post } from "./MessageVoid";
import { sendRefused } from "./connect";
import { addQuote, dropQuote, reloadQuotes, sendQuotes, setNote, setPics, useQuotes, DRAFT_KEY, type SendOne } from "./quote";
import { picSrc, readPicture } from "../park/park";
import { pressWithPictures } from "../park/promptPictures";
import { LinePicture } from "./LinePicture";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
/* 💬 COORDCHAT (J, 11 Dec: "select parts of its prompt to make notes on"): a question's words too, for the chat that asks. */
const SOURCES = "[data-small-ask-chat], [data-message-void], [data-manager-pane]";
const SELECTABLE = "[data-message-void] [data-void-text], [data-message-void] [data-chat-line], [data-message-void] [data-small-ask-title], [data-message-void] [data-small-ask-more], [data-manager-pane] [data-manager-line], [data-manager-pane] [data-manager-pane-past] li, [data-manager-pane] [data-manager-pane-question] { user-select: text; -webkit-user-select: text; cursor: text; }";

/** Which chat a node's words belong to, and its name as the feed has it. */
function chatOf(node: Node | null): { chat: string; name: string } | null {
  const el = (node && (node.nodeType === 1 ? (node as Element) : node.parentElement))?.closest(SOURCES);
  if (!el) return null;
  const chat = el.getAttribute("data-small-ask-chat") || el.getAttribute("data-message-void") || el.getAttribute("data-manager-pane") || "";
  if (!chat) return null;
  const feed = useLive.getState().lanes.feed;
  const row = feed?.coordinators.flatMap((c) => c.chats).find((x) => x.id === chat);
  return { chat, name: row ? askerName(row, usePrivate.getState().on) : chat };
}

/** The selection, when it lies inside one chat's words (not in a box J types in). */
function readSelection(): { chat: string; name: string; text: string; x: number; y: number } | null {
  const s = typeof window === "undefined" ? null : window.getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const text = s.toString();
  if (!text.trim()) return null;
  const a = chatOf(s.anchorNode), b = chatOf(s.focusNode);
  if (!a || !b || a.chat !== b.chat) return null;
  const inBox = (n: Node | null) => !!(n && (n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest("textarea, input, [contenteditable]"));
  if (inBox(s.anchorNode)) return null;
  const r = s.getRangeAt(0).getBoundingClientRect();
  return { ...a, text, x: r.left + r.width / 2, y: r.top };
}

export function QuoteButton() {
  const [at, setAt] = React.useState<ReturnType<typeof readSelection>>(null);
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const look = () => { if (t) clearTimeout(t); t = setTimeout(() => setAt(readSelection()), 60); };
    document.addEventListener("selectionchange", look);
    window.addEventListener("scroll", look, true);
    return () => { document.removeEventListener("selectionchange", look); window.removeEventListener("scroll", look, true); if (t) clearTimeout(t); };
  }, []);
  /* The chats' words can always be selected, whatever block they sit in (molten blocks are select-none). */
  const css = <style data-quote-selectable="">{SELECTABLE}</style>;
  if (!at) return css;
  const x = Math.max(8, Math.min(at.x - 44, window.innerWidth - 100)), y = Math.max(8, at.y - 34);
  return <>{css}{createPortal(
    <button type="button" data-quote-comment={at.chat} aria-label={`Comment on the words from ${at.name}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => { if (addQuote(at.chat, at.name, at.text)) { window.getSelection()?.removeAllRanges(); setAt(null); requestAnimationFrame(() => { const all = document.querySelectorAll<HTMLTextAreaElement>("[data-quote-note]"); all[all.length - 1]?.focus(); }); } }}
      style={{ position: "fixed", left: x, top: y, zIndex: 80, height: 26, padding: "0 10px", display: "inline-flex", alignItems: "center", gap: 5, borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: "#04121c", background: "#9fe3ff", border: "1px solid #fff", boxShadow: "0 2px 10px rgba(0,0,0,.6)", fontFamily: mono }}>
      <MessageSquareQuote style={{ width: 13, height: 13 }} /> Comment
    </button>,
    document.body,
  )}</>;
}

/** The "say" press, as the panes send it; a 401 is kept so the draft can say "not paired". */
/* 🖼 PROMPTPICS2: a comment takes pasted or dropped pictures; they go with its chat's message. */
const takePictures = async (id: string, list: FileList) => {
  for (const f of [...list]) {
    const p = f.type.startsWith("image/") ? await readPicture(f) : null;
    if (p) setPics(id, [...(useQuotes.getState().items.find((q) => q.id === id)?.pics ?? []), { ...p, line: 0 }]);
  }
};
const hasPicture = (list: FileList) => [...list].some((f) => f.type.startsWith("image/"));

export const sayPress: SendOne = async (chat, text, pics = []) => {
  const r = await post(`${HELPER_ORIGIN}/lanes/press`, pressWithPictures({ kind: "say", target: chat, text }, pics), true);
  return r.ok ? { ok: true } : r;
};

export function QuoteComposer({ send = sayPress }: { send?: SendOne }) {
  const items = useQuotes((s) => s.items);
  const says = useQuotes((s) => s.says);
  const busy = useQuotes((s) => s.busy);
  React.useEffect(() => {
    reloadQuotes();
    const other = (e: StorageEvent) => { if (e.key === DRAFT_KEY) reloadQuotes(); };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);
  if (!items.length && !says) return null;
  const chats = new Set(items.map((q) => q.chat)).size;
  return (
    <section data-quote-composer={items.length} aria-label="Comments on the chats' words" className="flex shrink-0 flex-col gap-1.5 px-2 py-2"
      style={{ maxHeight: "45%", overflowY: "auto", borderTop: "1px solid rgba(159,227,255,.45)", background: "#05020b", fontFamily: mono, color: "#f6f1ff" }}>
      {items.map((q) => (
        <div key={q.id} data-quote-item={q.chat} className="flex flex-col gap-1" style={{ borderLeft: "2px solid #9fe3ff", paddingLeft: 7 }}>
          <span className="flex items-start gap-1">
            <span data-quote-text="" className="min-w-0 flex-1 whitespace-pre-wrap" style={{ fontSize: 11.5, color: "#c9d6e6", overflowWrap: "anywhere" }}>{q.quote.split("\n").map((l) => `> ${l}`).join("\n")}</span>
            <span style={{ fontSize: 10, color: "#8f9ab0" }}>{q.name}</span>
            <button type="button" data-quote-drop={q.id} aria-label="Take this quote out" onClick={() => dropQuote(q.id)} style={{ color: "#c9d6e6" }}><X style={{ width: 12, height: 12 }} /></button>
          </span>
          <textarea data-quote-note={q.id} aria-label={`Your comment on the words from ${q.name}`} rows={2} value={q.note}
            onPaste={(e) => { if (hasPicture(e.clipboardData.files)) { e.preventDefault(); void takePictures(q.id, e.clipboardData.files); } }}
            onDragOver={(e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); }}
            onDrop={(e) => { if (hasPicture(e.dataTransfer.files)) { e.preventDefault(); e.stopPropagation(); void takePictures(q.id, e.dataTransfer.files); } }}
            onChange={(e) => setNote(q.id, e.target.value)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}
            style={{ resize: "vertical", minHeight: 36, padding: "4px 7px", borderRadius: 6, border: "1px solid rgba(159,227,255,.4)", background: "#000", color: "#fff", font: `12px ${mono}` }} />
          {q.pics?.length ? <span className="flex flex-wrap gap-1">{q.pics.map((p, i) => <LinePicture key={i} src={picSrc(p)} n={i + 1} edge="rgba(159,227,255,.5)" onDelete={() => setPics(q.id, q.pics!.filter((_, k) => k !== i))} />)}</span> : null}
        </div>
      ))}
      <span className="flex flex-wrap items-center justify-end gap-2">
        <span data-quote-says="" role="status" className="mr-auto" style={{ fontSize: 10.5, color: says.startsWith("Kept") || says.includes("Kept in the draft") ? "#ffc9c9" : "#a9b6c8" }}>{says || (chats > 1 ? `One message to each of ${chats} chats` : "")}</span>
        {items.length ? (
          <button type="button" data-quote-send="" disabled={busy} onClick={() => void sendQuotes(send, sendRefused)}
            style={{ height: 26, padding: "0 12px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: "#04121c", background: "#9fe3ff", opacity: busy ? 0.5 : 1 }}>{busy ? "Sending…" : "Send"}</button>
        ) : null}
      </span>
    </section>
  );
}
