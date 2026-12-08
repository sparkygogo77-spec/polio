"use client";
/**
 * 🚀 STARTER (J, 6 Dec 2026: "i need it in a status line i asked be in the top c panel a while ago why is it missing"):
 * one line at the very top of the C-Panel: how many chats are prepared, how many work of the slider's limit, and every
 * prepared chat as a small box (emoji, code word, model code; hover says what it is for) with Start. A pane shows
 * Stop while its chat works, and "next: …" with Start when it finished with a follow-on prepared (`PaneQueue`).
 *
 * Start opens the desktop app's own new-chat link with the chat's start line typed in (J presses Send there; no
 * coordinator turn). On a phone the link cannot reach the PC: Start leaves a press the coordinator carries out on
 * its next turn, and the button says so.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { post } from "../panel/MessageVoid";
import { NextIcon } from "./next/NextCard";
import type { NextFeed } from "./next/next";
import { codeOf, followOns, isWorkingChat, preparedOf, queueWords, startLink, startPress, stopPress, workingOf, type QueueChat, type QueueFeed } from "./queue";

const SLOTS_KEY = "polio.chatSlots";
const slotsNow = () => { try { const n = Number(localStorage.getItem(SLOTS_KEY)); return Number.isInteger(n) && n >= 1 ? n : 5; } catch { return 5; } };
/** "Opus 5.5" medium → "O5.5M" (J: small letter codes). */
export const modelCode = (model?: string, effort?: string) => (model ? `${model.trim()[0] ?? ""}${(/\d+(\.\d+)?/.exec(model) ?? [""])[0]}${(effort?.trim()[0] ?? "").toUpperCase()}` : "");
const onPhone = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

const box: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, height: 22, padding: "0 3px 0 6px", borderRadius: 7, fontSize: 11, fontWeight: 700, color: "#f6f1ff", background: "rgba(0,0,0,.42)", border: "1px solid rgba(255,255,255,.26)", whiteSpace: "nowrap", flexShrink: 0 };
const go: React.CSSProperties = { height: 16, padding: "0 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 800, color: "#06210f", background: "#5dff9c", border: "none", cursor: "pointer" };

type Said = Record<string, string>;
/** The feed the top line was last drawn with, for every pane's slot (panes are drawn far from the feed). */
let shared: QueueFeed | null = null;
const hear = new Set<() => void>();
const share = (f: QueueFeed | null) => { if (f !== shared) { shared = f; hear.forEach((h) => h()); } };
const useShared = () => React.useSyncExternalStore((h) => { hear.add(h); return () => { hear.delete(h); }; }, () => shared, () => null);
/** One press of Start: the app's link on the PC, else the coordinator's press. Returns the words the button shows. */
export async function startChat(x: QueueChat): Promise<string> {
  if (!onPhone()) {
    window.location.href = startLink(x);
    return "Send it in the app";
  }
  const r = await post(`${HELPER_ORIGIN}/lanes/press`, startPress(x), true);
  return r.ok ? "on the coordinator's next turn" : r.says;
}

export function StartBox({ x, said, onSaid }: { x: QueueChat; said?: string; onSaid: (code: string, words: string) => void }) {
  const code = codeOf(x);
  return (
    <span data-queue-box={code} title={[x.title, x.model ? `${x.model}${x.effort ? ` ${x.effort}` : ""}` : "", said ? `Started: ${said}` : "Start opens a new chat in the app with its brief; press Send there"].filter(Boolean).join("\n")} style={box}>
      <span aria-hidden>{x.emoji || "🧩"}</span>{code}
      {x.model ? <span style={{ fontSize: 9.5, color: "#c9f7ff" }}>{modelCode(x.model, x.effort)}</span> : null}
      <button type="button" data-queue-start={code} style={{ ...go, ...(said ? { background: "#ffd86b" } : {}) }}
        onClick={(e) => { e.stopPropagation(); void startChat(x).then((w) => onSaid(code, w)); }}>{said ? "▶ again" : "▶ Start"}</button>
    </span>
  );
}

/** The C-Panel's top status line. */
export function QueueLine({ feed }: { feed: QueueFeed | null }) {
  React.useEffect(() => share(feed), [feed]);
  const prepared = React.useMemo(() => preparedOf(feed), [feed]);
  const working = React.useMemo(() => workingOf(feed), [feed]);
  const [slots, setSlots] = React.useState(5);
  React.useEffect(() => { setSlots(slotsNow()); const t = setInterval(() => setSlots(slotsNow()), 5000); return () => clearInterval(t); }, []);
  const [said, setSaid] = React.useState<Said>({});
  const full = working !== null && working >= slots;
  return (
    <div data-queue-line="" className="relative z-10 flex shrink-0 items-center gap-1.5 overflow-x-auto px-2" style={{ height: 30, scrollbarWidth: "thin" }}>
      <span data-queue-words="" style={{ fontSize: 11.5, fontWeight: 800, color: full ? "#ffd86b" : "#f6f1ff", whiteSpace: "nowrap", flexShrink: 0, textShadow: "0 1px 2px rgba(0,0,0,.9)" }}
        title={full ? "All your chat room is in use: a Start still works, it just goes over your slider" : "Prepared chats wait here; Start opens one in the app"}>
        🚀 {queueWords(prepared.length, working, slots)}
      </span>
      {prepared.map((x) => <StartBox key={x.id} x={x} said={said[codeOf(x)]} onSaid={(c, w) => setSaid((m) => ({ ...m, [c]: w }))} />)}
      {Object.keys(said).length ? <span data-queue-said="" style={{ fontSize: 10.5, color: "#c9f7ff", whiteSpace: "nowrap", flexShrink: 0 }}>{Object.entries(said).map(([c, w]) => `${c}: ${w}`).join(" · ")}</span> : null}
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
        <button type="button" data-queue-stop={chat.id} title="Stop: the chat finishes the line it is on, hands over (with its follow-on if jobs are left) and stops"
          onClick={(e) => { e.stopPropagation(); void post(`${HELPER_ORIGIN}/lanes/press`, stopPress(chat), true).then((r) => setStopped(r.ok ? "stopping" : r.says)); }}
          className="shrink-0 rounded font-bold" style={{ height: 18, padding: "0 6px", fontSize: 10.5, color: "#ffe0b0", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,190,120,.55)" }}>{stopped ? `⏹ ${stopped}` : "⏹ Stop"}</button>
      ) : null}
      {/* ⏭ NEXTCARDS: the follow-ons (and a second choice) as one icon that opens a task card: note, Start, Close, rate. */}
      <NextIcon chat={chat} feed={feed as NextFeed | null} />
      {next.length ? <span hidden data-queue-next={next.map(codeOf).join(" ")} /> : null}
    </>
  );
}
