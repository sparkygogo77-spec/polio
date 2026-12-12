"use client";
/**
 * 🔤 CHATTEXT Part 2, P2.1 (J, 27 Nov 2026: "can i put these buttons in the builder terminal that gives me all the
 * options of answers?"): the question a chat ended its turn on, in the coordinator's terminal, with every answer as a
 * button. A press sends that answer to the chat the way the Send box does; his own answer is typed in the box below.
 *
 * The question comes from the Helper's watch read (`ask`, read from the chat's transcript): the coordinator's own and
 * those of the chats it runs, newest first. A pressed question folds away here at once (kept in this browser) and
 * leaves the read when the chat gets the answer.
 */
import * as React from "react";
import { SmallAsk } from "../replies/SmallAsk";
import { ExternalLink, MessageCircleQuestion } from "lucide-react";
import { useWatch, useWatching } from "../watch/store";
import type { TurnAsk } from "../watch/watch";
import { usePartLook } from "./partLook";

const INK = "#f6f1ff", DIM = "#9aa6b8";
export const ANSWERED_KEY = "polio.turnAsk.answered.v1";
/** 🔤 CHATTEXT Part 5, P5.3: each question J answered here, kept with its answer so it folds to one line in place. */
export const DONE_KEY = "polio.turnAsk.done.v1";
export interface DoneAsk { key: string; id: string; label: string; ask: string; answer: string; at: number }
const readDone = (): DoneAsk[] => { try { const v = JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]") as unknown; return Array.isArray(v) ? (v as DoneAsk[]).filter((d) => d && typeof d.key === "string" && typeof d.answer === "string" && typeof d.at === "number") : []; } catch { return []; } };
const readAnswered = (): string[] => { try { const v = JSON.parse(localStorage.getItem(ANSWERED_KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
const keyOf = (id: string, a: TurnAsk) => `${id}@${a.at}:${a.ask.slice(0, 40)}`;

export interface AskWho { id: string; label: string; /** The chat's newest message (P4.3), shown under its question; left out for the coordinator, whose messages are the terminal. */ reply?: string }
/**
 * 🔤 CHATTEXT Part 4, P4.2: the desktop app's own link to one chat (`claude://code/continue?session=local_…`, read from
 * the app's link handler): it opens that chat, where its question and buttons wait, so J answers it at once with no
 * other chat woken. The app takes no words in this link, so the answer itself is pressed there.
 */
export const openChatLink = (id: string) => (/^local_[A-Za-z0-9-]{1,64}$/.test(id) ? `claude://code/continue?session=${encodeURIComponent(id)}` : "");
/** What a press does, in plain words (P4.2: "say plainly in the card what happens after a press"). */
export const AFTER_PRESS = "A button saves your answer; the coordinator passes it on when you next message it. To answer at once, open the chat.";

/**
 * 🔤 CHATTEXT Part 4, P4.1 (J, 27 Nov: "i need these buttons youre asking in the terminal"): the chats whose questions
 * show in this coordinator's box: the ones it runs, and those whose own coordinator has finished or gone (so a question
 * from a retired coordinator's chat is never left with nowhere to show).
 */
export function askingChats(feed: { coordinators: { chats: { id: string; kind?: string; state?: string; archived?: boolean; runBy?: string; code?: string; name: string; emoji?: string; messages?: { text: string }[] }[] }[] } | null | undefined, coordId: string) {
  const all = feed?.coordinators.flatMap((c) => c.chats) ?? [];
  const live = new Set(all.filter((x) => x.kind === "coordinator" && !x.archived && x.state !== "done").map((x) => x.id));
  return all.filter((x) => x.id !== coordId && !x.archived && (x.runBy === coordId || (!live.has(x.id) && (!x.runBy || !live.has(x.runBy)))));
}
/** The open questions of these chats (the coordinator first), newest first, those not yet answered here. */
export function openAsks(chats: Record<string, { ask?: TurnAsk | null }> | undefined, who: readonly AskWho[], answered: readonly string[]): { who: AskWho; ask: TurnAsk; key: string }[] {
  if (!chats) return [];
  return who.flatMap((w) => {
    const a = chats[w.id]?.ask;
    if (!a || !a.ask) return [];
    const key = keyOf(w.id, a);
    return answered.includes(key) ? [] : [{ who: w, ask: a, key }];
  }).sort((x, y) => y.ask.at - x.ask.at);
}

/**
 * 🔤 CHATTEXT Part 5 (J, 27 Nov: "the buttons floating over like this is problematic they should be embedded in the chat
 * but I should have an arrow like button to jump to the next question up in the chat"): the questions as items of the
 * terminal itself. `useTurnAsks` gives the open ones and the answered ones, each with its time (when it was asked), so
 * the terminal places each card where it belongs and it scrolls with the text.
 */
export interface AskItem { kind: "ask"; key: string; at: number; who: AskWho; ask: TurnAsk }
export interface DoneItem { kind: "done"; key: string; at: number; done: DoneAsk }
export function useTurnAsks(who: readonly AskWho[], onAnswer: (id: string, words: string) => Promise<string | null>) {
  useWatching();
  const chats = useWatch((s) => s.read?.chats);
  const [answered, setAnswered] = React.useState<string[]>([]);
  const [done, setDone] = React.useState<DoneAsk[]>([]);
  React.useEffect(() => { setAnswered(readAnswered()); setDone(readDone()); }, []);
  const [says, setSays] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState("");
  const open: AskItem[] = openAsks(chats, who, [...answered, ...done.map((d) => d.key)]).map((x) => ({ kind: "ask", key: x.key, at: x.ask.at, who: x.who, ask: x.ask }));
  const folded: DoneItem[] = done.map((d) => ({ kind: "done", key: `done:${d.key}`, at: d.at, done: d }));
  const press = async (item: AskItem, words: string) => {
    if (busy) return "One answer is still going.";
    setBusy(item.key);
    const fail = await onAnswer(item.who.id, words);
    setBusy("");
    if (fail) { setSays((s) => ({ ...s, [item.key]: fail })); return fail; }
    const next = [...readDone().filter((d) => d.key !== item.key), { key: item.key, id: item.who.id, label: item.who.label, ask: item.ask.ask, answer: words, at: item.ask.at }].slice(-40);
    try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* folded this time only */ }
    setDone(next);
    return "";
  };
  return { open, folded, press, says, busy };
}

/**
 * One open question in the terminal's flow. 💬 COORDCHAT (J, 12 Dec: "far too big make them small like chat panes"): a
 * small row like every other question here; its answers send on one press, or are changed first (✎).
 */
export function AskCard({ item, tone, busy, says, onPress }: { item: AskItem; tone: string; busy: string; says?: string; onPress: (item: AskItem, words: string) => Promise<string> | void }) {
  const { who: w, ask, key } = item;
  return (
    <li data-turn-ask={w.id} data-turn-ask-key={key} aria-label={`${w.label} asks`} style={{ listStyle: "none", scrollMarginTop: 12 }}>
      <SmallAsk id={key} chat={w.id} who={w.label} tone={tone} link={openChatLink(w.id)} title={ask.ask} more={[ask.recap, w.reply].filter(Boolean).join("\n\n")} at={item.at} instant
        options={ask.options.map((o, i) => ({ key: o, label: o, pick: i === 0 }))} disabled={!!busy} says={says}
        optionAttrs={(o) => ({ "data-turn-ask-option": o.key })} onAnswer={async (words) => (await onPress(item, words)) || ""} />
    </li>
  );
}

/** P5.3: a question answered here, folded to one line in place: "Answered: A, real planets"; the question on hover. */
export function AskDone({ item, tone }: { item: DoneItem; tone: string }) {
  const d = item.done;
  return (
    <li data-turn-ask-done={d.id} title={`${d.label}: ${d.ask}`}
      style={{ listStyle: "none", display: "flex", alignItems: "baseline", gap: 6, minWidth: 0, fontSize: 11.5, color: DIM }}>
      <MessageCircleQuestion aria-hidden style={{ width: 12, height: 12, flexShrink: 0, alignSelf: "center", color: tone, opacity: 0.7 }} />
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        <b style={{ color: tone, opacity: 0.85 }}>{d.label}</b> · Answered: <b data-turn-ask-answer="" style={{ color: INK }}>{d.answer}</b>
      </span>
    </li>
  );
}

/**
 * P5.2: the arrow at the terminal's edge. Up steps to the newest open question, then each press one older; down steps
 * back one newer, then to the newest line. The count is how many questions are open.
 */
export function AskJump({ list, count, tone, onBottom }: { list: React.RefObject<HTMLOListElement | null>; count: number; tone: string; onBottom: () => void }) {
  /* The newest first: each up press steps one question older, each down press one newer, then back to the newest line. */
  const step = React.useRef(-1), pressed = React.useRef(0);
  const go = (dir: -1 | 1) => {
    const el = list.current;
    if (!el) return;
    const cards = [...el.querySelectorAll<HTMLElement>("[data-turn-ask]")].reverse();
    if (!cards.length) return;
    /* Back at the newest line since the last press (he scrolled down himself): start again from the newest question. */
    if (Date.now() - pressed.current > 1500 && el.scrollHeight - el.scrollTop - el.clientHeight < 24) step.current = -1;
    pressed.current = Date.now();
    const next = Math.min(cards.length - 1, step.current + (dir < 0 ? 1 : -1));
    if (next < 0) { step.current = -1; onBottom(); return; }
    step.current = next;
    cards[next]!.scrollIntoView({ block: "center", behavior: "smooth" });
    cards[next]!.setAttribute("data-turn-ask-shown", String(Date.now()));
  };
  const key: React.CSSProperties = { display: "grid", placeItems: "center", width: 26, height: 22, border: 0, background: "transparent", color: "#04121c", cursor: "pointer", fontSize: 13, fontWeight: 900, padding: 0 };
  if (!count) return null;
  return (
    <div data-ask-jump={count} role="group" aria-label={`${count} open ${count === 1 ? "question" : "questions"}`}
      style={{ position: "absolute", zIndex: 3, right: 6, top: 26, display: "flex", flexDirection: "column", alignItems: "center", borderRadius: 13, background: tone, boxShadow: `0 0 10px ${tone}88, 0 2px 6px rgba(0,0,0,.6)` }}>
      <button type="button" data-ask-jump-up="" aria-label="Up to the next open question" title="Up to the next open question" onClick={() => go(-1)} style={key}>↑</button>
      <b data-ask-jump-count="" style={{ fontSize: 10.5, color: "#04121c", lineHeight: 1 }}>{count}</b>
      <button type="button" data-ask-jump-down="" aria-label="Down to the next question, or the newest line" title="Down to the next question, or the newest line" onClick={() => go(1)} style={key}>↓</button>
    </div>
  );
}
