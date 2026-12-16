"use client";
/**
 * 📡 FEEDLINE 3 (J, 2 Dec 2026): the chat card's one feed, drawn. Shut, its three newest lines (newest at the bottom,
 * brightest); pressed, the same box grows to every line, scrolled to the newest. Each line has its kind's mark in its
 * colour; a helper or server is indented under its chat. Hover any line: what it is, where, and when.

 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { BookOpen, Bot, Circle, CircleCheck, CircleHelp, FlaskConical, GitMerge, Hammer, Image as ImageIcon, Lock, Map as MapIcon, MessageSquare, Pencil, Server, SquareTerminal, User, type LucideIcon } from "lucide-react";
import { FEED_KINDS, type FeedKind, type FeedLine } from "./oneFeed";
import { usePartLook } from "./partLook";
import { useWhole } from "./TickerBits";
import { ChainGuide, ChainEnds, FileWords } from "./ChainBits";
import type { Chained } from "./chain.ts";
import { ChangeBit, LookBit, useSteps } from "./StepBits";
import { changeOf, looksByLine, type Look, type StepChange } from "./stepChanges";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";

export const FEED_MARK: Record<FeedKind, LucideIcon> = {
  read: BookOpen, edit: Pencil, run: SquareTerminal, test: FlaskConical, build: Hammer, server: Server, picture: ImageIcon,
  merge: GitMerge, ask: CircleHelp, lock: Lock, helper: Bot, helperDone: Bot, message: MessageSquare, you: User,
  plan: MapIcon, done: CircleCheck, work: Circle,
};

export function FeedMark({ kind, lit = false, size = 11, count }: { kind: FeedKind; lit?: boolean; size?: number; count?: number }) {
  const Icon = FEED_MARK[kind], ink = FEED_KINDS[kind].ink;
  return (
    <span aria-hidden data-one-mark={kind} className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size + 5, height: size + 5, background: `${ink}26`, boxShadow: lit ? `0 0 6px ${ink}` : `inset 0 0 0 1px ${ink}66`, color: ink }}>
      <Icon style={{ width: size - 1, height: size - 1 }} strokeWidth={2.4} />
      {count && count > 1 ? <span data-one-count-badge="" style={{ position: "absolute", top: -5, right: -6, minWidth: 12, height: 12, padding: "0 3px", borderRadius: 6, background: ink, color: "#0b0714", font: `800 8px/12px ${SANS}`, textAlign: "center", textShadow: "none" }}>{count > 99 ? "99+" : count}</span> : null}
    </span>
  );
}

/* 📡 FEEDLINE 4 (J, 3 Dec: "I WANT TO SEE THE CHAT BE EXTENDED AS ONE BIG BOX TOGETHER INSTEAD OF LIKE 3 DIVIDERS AND LINES"):
   the feed is no box of its own: its lines sit straight on the card, under the head, over the input line. */
const box: React.CSSProperties = { boxSizing: "border-box", /* 🖥 CPANEL6c: the pane's own font and size (the Aa key) reach the feed lines through two variables; the old fixed shorthand is why the key never changed what he saw. */ fontFamily: `var(--pane-font, ${SANS})`, fontSize: "calc(11px * var(--pane-scale, 1))", fontWeight: 700, lineHeight: 1.25, minWidth: 0, padding: "2px 0" };
/** The one-line hover that stands in for a key (J: "its self explanatory and i dont need the graphic"). */
export const GLOW_WORDS = "Glow: blue working · red needs you · violet idle · green finished. Hover a line for what, where and when.";

export interface FeedAsk { words: string; props: React.HTMLAttributes<HTMLElement> | null }

/** 🖥 CPANEL5b (J, 6 Dec 10:41: "the most recent line takes about .6s to fully type out at a fixed typing speed"): a line that arrives while the box is on screen types in at a fixed rate (the rate of a 60-letter line in .6 s); the first paint, and a reader who asks for less motion, get the whole line. */
export const TYPE_CPS = 100;
function Typed({ text, on }: { text: string; on: boolean }) {
  const [n, setN] = React.useState(on ? 0 : text.length);
  React.useEffect(() => {
    if (!on || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)) { setN(text.length); return; }
    setN(0);
    const t0 = performance.now();
    const id = window.setInterval(() => { const k = Math.min(text.length, Math.floor(((performance.now() - t0) / 1000) * TYPE_CPS)); setN(k); if (k >= text.length) window.clearInterval(id); }, 30);
    return () => window.clearInterval(id);
  }, [text, on]);
  return <>{text.slice(0, n)}</>;
}

/** 🖥 CPANEL5c (J, 21:54: "the font should be different to indicate its a verdict and i still cant swap the font"): Said lines are in their own face; pressing the Said mark swaps it (kept in this browser). */
export const SAID_FONTS = ["Georgia, 'Times New Roman', serif", "'Palatino Linotype', Palatino, serif", "'Segoe Print', 'Comic Sans MS', cursive", "'Cascadia Mono', Consolas, monospace"] as const;
const SAID_KEY = "polio-said-font";
export function saidFont(): string { try { return SAID_FONTS[Number(localStorage.getItem(SAID_KEY)) % SAID_FONTS.length] ?? SAID_FONTS[0]; } catch { return SAID_FONTS[0]; } }
/* 🧩 PANELCLICK (J, 11 Dec 08:56: "clicking directly on the chat pane doesnt do anything"): a press on a Said line no longer
   swaps its face (it swallowed the pane's press); its font is the right-click menu's now, like every other line. */

/** The mm:ss of a turn. */
export const turnClock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/* 🎨 HUEFONT: J's own recolours (7 Dec 05:59, 06:00, 06:02 sends, "Pane look: p3"), applied as sent: a Changing line on
   oklch(0.145 0.14 294), a line's words on oklch(0.145 0.14 299), a Said line's words in oklch(0.95 0.32 269). */
const J_CHANGING: React.CSSProperties = { background: "oklch(0.1450 0.1400 294.00)", borderRadius: 4 };
const J_WORDS: React.CSSProperties = { background: "oklch(0.1450 0.1400 299.00)", borderRadius: 3 };
const J_SAID_INK = "oklch(0.9500 0.3200 269.00)";
/* 🗳 ROUNDTIDY2: J's recolour of 10 Dec 03:35 ("Recoloured 'Said: …' in 'Pane look: p3': surface oklch(0.8600 0.3200 360.00)"):
   a Said line sits on that pink; a thin dark edge round its words keeps them readable on it. */
const J_SAID: React.CSSProperties = { background: "oklch(0.8600 0.3200 360.00)", borderRadius: 4, padding: "0 4px", textShadow: "0 0 2px #14030f, 0 0 1px #14030f" };

function Row({ l, i, of, open, done, fresh, chat, change, looks, events }: { events: StepChange[]; l: FeedLine; i: number; of: number; open: boolean; done?: boolean; fresh?: boolean; chat: string | null; change: StepChange | null; looks?: Look[] }) {
  const newest = i === of - 1;
  /* 🖥 CPANEL5b (J, 6 Dec 11:09): when a chat is done its Said line opens in full, with no press. */
  const whole = open || (newest && !!done && l.kind === "message");
  const fade = open ? 1 : newest ? 1 : i === of - 2 ? 0.74 : 0.52;
  const k = FEED_KINDS[l.kind];
  const look = usePartLook(`line:${l.kind}`);
  const { ref, keys, card } = useWhole(l.words, l.kind === "message" ? "#f6f1ff" : k.ink);
  /* 📝 NOTEANSWER (J, 12 Dec: "bottom status line of each chat pane is faded, remove that effect"): no light over the words. */
  return (
    <li data-one-line={l.kind} data-part-atomic="" data-part-look={`line:${l.kind}`} data-one-depth={l.depth} data-one-newest={newest ? "" : undefined} title={l.hover}
      className="flex min-w-0 items-center" style={{ gap: 5, opacity: fade, cursor: "help", ...(l.kind === "edit" ? J_CHANGING : l.kind === "message" ? J_SAID : {}), ...(look.background ? { background: look.background } : {}) }}>
      {/* 🖥 CPANEL7: a step that came of the one above it hangs under it by a line, like a sub-file. */}
      <ChainGuide depth={l.depth} />
      {/* 🖥 CPANEL6b (J, 7 Dec 00:40: remove the two message-mark svgs): a Said line has no mark; its words are the one thing to press (swaps the face). */}
      {l.kind === "message" ? null : <FeedMark kind={l.kind} lit={newest} count={l.count} />}
      {l.kind === "message" ? null : <b className="shrink-0" style={{ color: k.ink, fontSize: "calc(11px * var(--pane-scale, 1))", minWidth: l.depth ? 0 : 54 }}>{k.word}</b>}
      <span ref={ref} {...keys} data-one-words="" data-said-font={l.kind === "message" ? "" : undefined} className={whole && !l.meta ? "min-w-0 flex-1" : "min-w-0 flex-1 truncate"} style={{ ...J_WORDS, color: l.kind === "you" ? "#fff" : l.kind === "message" ? J_SAID_INK : "#e8e3f6", fontWeight: newest ? 700 : 600, ...(l.kind === "message" ? { fontFamily: `var(--pane-font-own, ${saidFont()})`, fontStyle: "italic", fontSize: "calc(11.5px * var(--pane-scale, 1))" } : {}), ...look, overflowWrap: whole && !l.meta ? "anywhere" : undefined }}>{(l as Chained).file && !l.files ? <FileWords words={l.words} file={(l as Chained).file!} /> : newest && l.kind !== "you" ? <Typed text={l.words} on={!!fresh} /> : l.words}</span>
      {card}
      {/* 📝 NOTELINE: the change's lines in and out (hover: the code), and the pictures it looked at (hover: big). */}
      {change ? <ChangeBit change={change} /> : null}
      {chat ? (looks ?? []).slice(-3).map((x) => <LookBit key={x.id} chat={chat} look={x} />) : null}
      <ChainEnds ends={(l as Chained).ends} events={events} chat={chat} />
      {l.meta ? (l.href ? <a data-one-meta="" data-one-jump={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={(e) => e.stopPropagation()} className="shrink-0" style={{ color: "#9fd8ff", fontSize: "calc(11px * var(--pane-scale, 1))", fontWeight: 700, textDecoration: "underline dotted", cursor: "pointer" }}>{l.meta}</a> : <span data-one-meta="" className="shrink-0" style={{ color: DIM, fontSize: "calc(11px * var(--pane-scale, 1))", fontWeight: 600 }}>{l.meta}</span>) : null}
    </li>
  );
}

/** The feed box. `open`: every line, scrolling; shut: the three newest. `ask`: the open question, last and red. */
export function FeedBox({ lines, open, ask, maxHeight = 220, onOpen, tail, working }: { lines: FeedLine[]; open: boolean; ask?: FeedAsk | null; maxHeight?: number; onOpen?: () => void; tail?: React.ReactNode; working?: boolean }) {
  const ref = React.useRef<HTMLOListElement>(null);
  /* 🖥 CPANEL5b (J, 6 Dec 11:09): a rolling clock of this turn only: from J's last line (else the first line) until now while it works, and the turn's length once it stops. */
  const [tick, setTick] = React.useState(() => Date.now());
  React.useEffect(() => { if (!working) return; const id = shownInterval(() => setTick(Date.now()), 1000); return () => window.clearInterval(id); }, [working]);
  const lastYou = [...lines].reverse().find((l) => l.kind === "you");
  const start = lastYou?.at ?? lines[0]?.at;
  const end = working ? Math.max(tick, lines[lines.length - 1]?.at ?? 0) : lines[lines.length - 1]?.at;
  /* 🪧 PANESTATUS item 3 (J, 7 Dec: "time elapsed is meant for the turn its currently running, these arent running"): only while a turn runs. */
  const clockWords = working && start && end && end >= start ? turnClock(end - start) : "";
  /* A newest line that arrives after the first paint is "fresh": it types in. */
  const seen = React.useRef<string | null>(null);
  const newestKey = lines[lines.length - 1]?.key ?? null;
  const fresh = seen.current !== null && seen.current !== newestKey;
  React.useEffect(() => { seen.current = newestKey; }, [newestKey]);
  const shown = open ? lines : lines.slice(-3);
  /* 📝 NOTELINE: whose feed this is, from the pane it stands in. */
  const [chat, setChat] = React.useState<string | null>(null);
  const any = shown.length > 0 || !!ask;
  React.useEffect(() => { setChat(ref.current?.closest("[data-manager-pane]")?.getAttribute("data-manager-pane") ?? null); }, [any]);
  const steps = useSteps(chat);
  const looksOn = React.useMemo(() => looksByLine(steps.looks, lines), [steps.looks, lines]);
  React.useEffect(() => { const el = ref.current; if (el && open) el.scrollTop = el.scrollHeight; }, [open, lines.length]);
  const press = onOpen ? { role: "button" as const, tabIndex: 0, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpen(); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onOpen(); } } } : {};
  if (!shown.length && !ask) return null;
  return (
    <ol ref={ref} {...(open ? {} : press)} data-one-feed={open ? "open" : "shut"} data-one-count={lines.length} data-news-order="newest-last" aria-label="Its steps, helpers and messages, newest last" title={GLOW_WORDS}
      className="m-0 flex min-w-0 shrink-0 list-none flex-col" style={{ ...box, gap: 3, maxHeight: open ? maxHeight : undefined, overflowY: open ? "auto" : undefined, overscrollBehavior: "contain", cursor: open ? undefined : onOpen ? "pointer" : undefined }}>
      {shown.map((l, i) => <Row key={l.key} l={l} i={i} of={shown.length + (ask ? 1 : 0)} open={open} done={!working} fresh={fresh} chat={chat} events={steps.events} change={chat && l.kind === "edit" ? changeOf(steps.events, chat, l) : null} looks={looksOn.get(l.key)} />)}
      {clockWords ? <li data-turn-clock={working ? "live" : "done"} title={working ? "How long this turn has been working" : "How long its last turn took"} className="flex items-center" style={{ gap: 4, color: working ? "#7fc8ff" : DIM, fontSize: "calc(11px * var(--pane-scale, 1))", fontWeight: 700, fontVariantNumeric: "tabular-nums", justifyContent: "flex-end" }}>{working ? "● " : ""}{clockWords}</li> : null}
      {ask ? (
        <li {...(ask.props ?? {})} data-one-line="ask" data-one-depth={0} className="flex min-w-0 items-center" style={{ gap: 5, cursor: ask.props ? "pointer" : undefined }}>
          <FeedMark kind="ask" lit />
          <b className="shrink-0" style={{ color: FEED_KINDS.ask.ink, fontSize: "calc(11px * var(--pane-scale, 1))", minWidth: 54 }}>{FEED_KINDS.ask.word}</b>
          <span className="min-w-0 flex-1 truncate" style={{ color: FEED_KINDS.ask.ink, fontWeight: 700 }}>{ask.words}</span>
        </li>
      ) : null}
      {tail}
    </ol>
  );
}
