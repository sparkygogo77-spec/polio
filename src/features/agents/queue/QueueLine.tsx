"use client";
import { guidance, guidedLink, useChoices, removed } from "./choices";
/**
 * 🚀 STARTER (J, 6 Dec 2026: "i need it in a status line i asked be in the top c panel a while ago why is it missing"):
 * one line at the very top of the C-Panel: how many chats are prepared, and every prepared chat as a small box with
 * Start. A pane shows Stop while its chat works, and "next: …" with Start when it finished with a follow-on prepared
 * (`PaneQueue`).
 *
 * 🔀 STARTSWAP (J, 7 Dec: "I want the start card page to be a one button swap that turns all the chat panes into the
 * start cards by most recent in the bottom like in claude"; 21:21: "remove the 0 working of 5 count … give it the sonnet
 * icon and display that expanded information on hover … i want each of these prepared to start chats to be colored how
 * they would in the chat pane"): the line's ⇅ button swaps every column's panes for its start cards (`StartCards`), and
 * back; each box and card wears its chat's colour as its pane does (a very dark ground of the colour round its icon), the
 * model is its mark (`ModelIcon`), and every word more is on the hover (`InfoTip`, the look of the part it opens from).
 *
 * 🚀 STARTPAGE (J, 11 Dec: "put all my start cards in its own page away from chat panes"): the cards live on the Start
 * page (`start/StartPage`), not in boxes along this line; the line keeps the count, the page's button and the model chips.
 *
 * Start opens the desktop app's own new-chat link with the chat's start line typed in (J presses Send there; no
 * coordinator turn). On a phone the link cannot reach the PC: Start copies "start <CODE>" and opens the coordinator's
 * chat in the Claude app (`start/phone.ts`). Each card wears its number, for "start 3 7 12" by hand.
 */
import * as React from "react";
import { NameThumb } from "../naming/NameThumb";
import { HELPER_ORIGIN } from "../context";
import { post } from "../panel/MessageVoid";
import { NextIcon } from "./next/NextCard";
import type { NextFeed } from "./next/next";
import { useChatColour } from "../chatTone";
import { iconOf } from "../chatLook";
import { PANE_DEEP, paneFill } from "../panel/paneFill";
import { ModelIcon } from "../icons";
import { InfoTip } from "./InfoTip";
import { ModelChips } from "./ModelChips";
import { onPhone, readDoor, startOnPhone } from "./start/phone";
import { setStartSwap, useStartSwap } from "./start/swap";
import { codeOf, followOns, isWorkingChat, modelKind, modelWords, pickWords, preparedOf, preparedWords, startCardsOf, startLink, stopPress, type QueueChat, type QueueFeed } from "./queue";

/** "Opus 5.5" medium → "O5.5M" (J: small letter codes). Kept for the words of a hover; the boxes show the mark. */
export const modelCode = (model?: string, effort?: string) => (model ? `${model.trim()[0] ?? ""}${(/\d+(\.\d+)?/.exec(model) ?? [""])[0]}${(effort?.trim()[0] ?? "").toUpperCase()}` : "");

export const go: React.CSSProperties = { height: 16, padding: "0 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 800, color: "#06210f", background: "#5dff9c", border: "none", cursor: "pointer", flexShrink: 0 };
const START_HOW = "Start opens a new chat in the app with its brief; press Send there";

type Said = Record<string, string>;
/** The feed the top line was last drawn with, for every pane's slot (panes are drawn far from the feed). */
let shared: QueueFeed | null = null;
const hear = new Set<() => void>();
const share = (f: QueueFeed | null) => { if (f !== shared) { shared = f; hear.forEach((h) => h()); } };
const useShared = () => React.useSyncExternalStore((h) => { hear.add(h); return () => { hear.delete(h); }; }, () => shared, () => null);

/** One press of Start: the app's link on the PC; on a phone the copied words and the coordinator's chat. Returns the words the button shows. */
export async function startChat(x: QueueChat): Promise<string> {
  if (!onPhone()) {
    window.location.href = guidedLink(startLink(x),[x]);
    return pickWords(x.model, x.effort);
  }
  return startOnPhone([codeOf(x)],guidance([x]));
}

/** What a prepared chat's hover says: what it is for, its model in words, and how Start works. */
const aboutWords = (x: QueueChat, said?: string) => [x.title, modelWords(x.model, x.effort), said ? `Started: ${said}` : START_HOW].filter(Boolean).join("\n");

/** Its short number: the same on the card in the app, so "start 3 7 12" names it. */
function Num({ x, size }: { x: QueueChat; size: number }) {
  return x.cardNo ? <span data-start-no={x.cardNo} aria-label={`Number ${x.cardNo}`} style={{ fontSize: size, fontWeight: 800, color: "#ffd86b", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{x.cardNo}</span> : null;
}

/** The model as its mark; its words on the hover. */
function Model({ x }: { x: QueueChat }) {
  if (!x.model) return null;
  return (
    <InfoTip words={modelWords(x.model, x.effort)}>
      <span data-queue-model={modelKind(x.model)} aria-label={modelWords(x.model, x.effort)} tabIndex={0} className="inline-flex shrink-0 items-center"><ModelIcon kind={modelKind(x.model)} effort={x.effort} size={15} /></span>
    </InfoTip>
  );
}

/** A chat's colour as its pane wears it: the ground a very dark shade of the colour round its icon, the edge that colour. */
function usePaneLook(x: QueueChat) {
  const tone = useChatColour(x) ?? "#8a80ff";
  /* 🟡 GOLDTEXT: no fill or chip in the chat's colour; its code word wears the colour, heavier. */
  return { tone, ground: paneFill(null, PANE_DEEP) };
}

export function StartBox({ x, said, onSaid }: { x: QueueChat; said?: string; onSaid: (code: string, words: string) => void }) {
  const code = codeOf(x);
  const { tone, ground } = usePaneLook(x);
  return (
    <InfoTip words={aboutWords(x, said)}>
      <span data-queue-box={code} data-chat-tone={tone} aria-label={aboutWords(x, said)}
        style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 22, padding: "0 3px 0 4px", borderRadius: 7, fontSize: 11, fontWeight: 700, color: "#f6f1ff", background: ground, border: "1px solid rgba(255,255,255,.22)", whiteSpace: "nowrap", flexShrink: 0 }}>
        <span aria-hidden data-queue-emoji="" style={{ lineHeight: 1, padding: "1px 1px" }}>{iconOf(x.emoji, "🧩")}</span><Num x={x} size={10.5} /><b data-queue-code="" style={{ color: tone, fontWeight: 800 }}>{code}</b>
        <Model x={x} />
        <button type="button" data-queue-start={code} style={{ ...go, ...(said ? { background: "#ffd86b" } : {}) }}
          onClick={(e) => { e.stopPropagation(); void startChat(x).then((w) => onSaid(code, w)); }}>{said ? "▶ again" : "▶ Start"}</button>
      </span>
    </InfoTip>
  );
}

/** The C-Panel's top status line: how many wait, the swap, and every prepared chat. */
export function QueueLine({ feed }: { feed: QueueFeed | null }) {
  React.useEffect(() => share(feed), [feed]);
  React.useEffect(() => { if (onPhone()) void readDoor(HELPER_ORIGIN); }, []);
  const prefs=useChoices();
  const prepared = React.useMemo(() => preparedOf(feed).filter(x=>!removed(x,prefs)), [feed,prefs]);
  const swap = useStartSwap();
  return (
    <div data-queue-line="" className="relative z-10 flex shrink-0 items-center gap-1.5 overflow-x-auto px-2" style={{ height: 30, scrollbarWidth: "thin" }}>
      <span data-queue-words="" style={{ fontSize: 11.5, fontWeight: 800, color: "#f6f1ff", whiteSpace: "nowrap", flexShrink: 0, textShadow: "0 1px 2px rgba(0,0,0,.9)" }}>
        🚀 {preparedWords(prepared.length)}
      </span>
      <InfoTip words={swap ? "Back to the chat panes" : "The Start page: a new coordinator, the merge, and every start card"}>
        <button type="button" data-queue-swap="" aria-pressed={swap} aria-label={swap ? "Show the chat panes" : "Open the Start page"} onClick={() => setStartSwap(!swap)}
          style={{ height: 22, padding: "0 7px", borderRadius: 7, fontSize: 11, fontWeight: 800, flexShrink: 0, cursor: "pointer", color: swap ? "#06210f" : "#f6f1ff", background: swap ? "#5dff9c" : "rgba(12,10,24,.85)", border: `1px solid ${swap ? "#5dff9c" : "rgba(255,255,255,.3)"}` }}>
          ⇅ {swap ? "Chats" : "Start page"}
        </button>
      </InfoTip>
      {/* 🧭 COORDFLOW: model chips: where the prepared briefs queue, two to a chat, ▶ starts the next on that model. */}
      <ModelChips prepared={prepared} />
    </div>
  );
}

/** One start card: a prepared chat as its pane would look, its emoji on its colour, its code and what it is for, its model, Start. */
export function StartCard({ x, said, onSaid }: { x: QueueChat; said?: string; onSaid: (code: string, words: string) => void }) {
  const code = codeOf(x);
  const { tone, ground } = usePaneLook(x);
  return (
    <InfoTip words={aboutWords(x, said)}>
      <div data-start-card={code} data-chat-tone={tone} data-start-ground={ground} className="flex shrink-0 items-center gap-2"
        style={{ minHeight: 40, padding: "6px 8px", borderRadius: 12, background: ground, border: "1px solid rgba(255,255,255,.22)", color: "#f6f1ff", textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>
        <span aria-hidden data-start-emoji="" style={{ fontSize: 15, lineHeight: 1, padding: "3px 1px", textShadow: "none" }}>{iconOf(x.emoji, "🧩")}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5"><Num x={x} size={12.5} /><b data-start-code="" style={{ fontSize: 12.5, fontWeight: 800, color: tone, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{code}</b><NameThumb id={x.id} code={code} task={x.title ?? x.name ?? ""} coordinator={x.runBy ?? ""} rename={!x.id.startsWith("pending:")} size={11} /></span>
          {said ? <span data-start-says="said" role="status" style={{ fontSize: 11, color: "#ffd86b" }}>{said}</span> : x.title ? <span style={{ fontSize: 11, color: "#d9d4ee", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.title}</span> : null}
        </span>
        <Model x={x} />
        <button type="button" data-start-card-start={code} style={{ ...go, height: 22, padding: "0 9px", fontSize: 11.5, ...(said ? { background: "#ffd86b" } : {}) }}
          onClick={(e) => { e.stopPropagation(); void startChat(x).then((w) => onSaid(code, w)); }}>{said ? "▶ again" : "▶ Start"}</button>
      </div>
    </InfoTip>
  );
}

/** 🔀 STARTSWAP: a column's start cards in place of its panes, oldest first so the newest is at the bottom. */
export function StartCards({ chats }: { chats: readonly QueueChat[] }) {
  const prefs=useChoices();
  const cards = React.useMemo(() => startCardsOf(chats).filter(x=>!removed(x,prefs)), [chats,prefs]);
  const [said, setSaid] = React.useState<Said>({});
  if (!cards.length) return <div data-start-cards="0" style={{ padding: "10px 8px", fontSize: 12, color: "#d9d4ee", textShadow: "0 1px 2px rgba(0,0,0,.9)" }}>No chats prepared here. ⇅ above brings the panes back.</div>;
  return (
    <div data-start-cards={cards.length} className="flex flex-col gap-1.5">
      {cards.map((x) => <StartCard key={x.id} x={x} said={said[codeOf(x)]} onSaid={(c, w) => setSaid((m) => ({ ...m, [c]: w }))} />)}
    </div>
  );
}

/** A pane's slot: Stop while its chat works; "next: …" with Start when it finished and a follow-on waits. */
export function PaneQueue({ chat, noStop = false }: { chat: QueueChat; /** 🪧 PANESTATUS: the pane's head has the stop sign. */ noStop?: boolean }) {
  const feed = useShared();
  const [said, setSaid] = React.useState<Said>({});
  const [stopped, setStopped] = React.useState("");
  const next = followOns(feed, chat);
  if (chat.id.startsWith("pending:")) return <StartBox x={chat} said={said[codeOf(chat)]} onSaid={(c, w) => setSaid((m) => ({ ...m, [c]: w }))} />;
  return (
    <>
      {!noStop && isWorkingChat(chat) ? (
        <InfoTip words="Stop: the chat finishes the line it is on, hands over (with its follow-on if jobs are left) and stops">
          <button type="button" data-queue-stop={chat.id} aria-label="Stop this chat"
            onClick={(e) => { e.stopPropagation(); void post(`${HELPER_ORIGIN}/lanes/press`, stopPress(chat), true).then((r) => setStopped(r.ok ? "stopping" : r.says)); }}
            className="shrink-0 rounded font-bold" style={{ height: 18, padding: "0 6px", fontSize: 10.5, color: "#ffe0b0", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,190,120,.55)" }}>{stopped ? `⏹ ${stopped}` : "⏹ Stop"}</button>
        </InfoTip>
      ) : null}
      {/* ⏭ NEXTCARDS: the follow-ons (and a second choice) as one icon that opens a task card: note, Start, Close, rate. */}
      <NextIcon chat={chat} feed={feed as NextFeed | null} />
      {next.length ? <span hidden data-queue-next={next.map(codeOf).join(" ")} /> : null}
    </>
  );
}
