"use client";
/**
 * 📡 FEEDLINE 3 (J, 2 Dec 2026): the chat card's one feed, drawn. Shut, its three newest lines (newest at the bottom,
 * brightest); pressed, the same box grows to every line, scrolled to the newest. Each line has its kind's mark in its
 * colour; a helper or server is indented under its chat. Hover any line: what it is, where, and when.
 *
 * `FeedKeyCard` is the card's key: what the pane's glow means (one thing: its state) and every line mark.
 */
import * as React from "react";
import { BookOpen, Bot, Circle, CircleCheck, CircleHelp, FlaskConical, GitMerge, Hammer, Image as ImageIcon, Lock, Map as MapIcon, MessageSquare, Pencil, Server, SquareTerminal, User, type LucideIcon } from "lucide-react";
import { FEED_KINDS, FEED_KIND_ORDER, type FeedKind, type FeedLine } from "./oneFeed";
import { STATE_COLOUR, type ChatState } from "../lanes";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";

export const FEED_MARK: Record<FeedKind, LucideIcon> = {
  read: BookOpen, edit: Pencil, run: SquareTerminal, test: FlaskConical, build: Hammer, server: Server, picture: ImageIcon,
  merge: GitMerge, ask: CircleHelp, lock: Lock, helper: Bot, helperDone: Bot, message: MessageSquare, you: User,
  plan: MapIcon, done: CircleCheck, work: Circle,
};

export function FeedMark({ kind, lit = false, size = 11 }: { kind: FeedKind; lit?: boolean; size?: number }) {
  const Icon = FEED_MARK[kind], ink = FEED_KINDS[kind].ink;
  return (
    <span aria-hidden data-one-mark={kind} className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size + 5, height: size + 5, background: `${ink}26`, boxShadow: lit ? `0 0 6px ${ink}` : `inset 0 0 0 1px ${ink}66`, color: ink }}>
      <Icon style={{ width: size - 1, height: size - 1 }} strokeWidth={2.4} />
    </span>
  );
}

const box: React.CSSProperties = { boxSizing: "border-box", borderRadius: 10, background: "rgba(4,6,12,.78)", border: "1px solid rgba(255,255,255,.34)", textShadow: "none", font: `700 11px/1.25 ${SANS}`, minWidth: 0, padding: "4px 7px" };

export interface FeedAsk { words: string; props: React.HTMLAttributes<HTMLElement> | null }

function Row({ l, i, of, open }: { l: FeedLine; i: number; of: number; open: boolean }) {
  const newest = i === of - 1;
  const fade = open ? 1 : newest ? 1 : i === of - 2 ? 0.74 : 0.52;
  const k = FEED_KINDS[l.kind];
  return (
    <li data-one-line={l.kind} data-one-depth={l.depth} data-one-newest={newest ? "" : undefined} title={l.hover}
      className="flex min-w-0 items-center" style={{ gap: 5, opacity: fade, paddingLeft: l.depth ? 14 : 0, borderLeft: l.depth ? "1px solid rgba(180,140,255,.35)" : undefined, marginLeft: l.depth ? 6 : 0, cursor: "help" }}>
      <FeedMark kind={l.kind} lit={newest} />
      <b className="shrink-0" style={{ color: k.ink, fontSize: 10, minWidth: l.depth ? 0 : 54 }}>{k.word}</b>
      <span data-one-words="" className={open && !l.meta ? "min-w-0 flex-1" : "min-w-0 flex-1 truncate"} style={{ color: l.kind === "you" ? "#fff" : "#e8e3f6", fontWeight: newest ? 700 : 600, overflowWrap: open && !l.meta ? "anywhere" : undefined }}>{l.words}</span>
      {l.meta ? <span data-one-meta="" className="shrink-0" style={{ color: DIM, fontSize: 10, fontWeight: 600 }}>{l.meta}</span> : null}
    </li>
  );
}

/** The feed box. `open`: every line, scrolling; shut: the three newest. `ask`: the open question, last and red. */
export function FeedBox({ lines, open, ask, maxHeight = 220, onOpen, tail }: { lines: FeedLine[]; open: boolean; ask?: FeedAsk | null; maxHeight?: number; onOpen?: () => void; tail?: React.ReactNode }) {
  const ref = React.useRef<HTMLOListElement>(null);
  const shown = open ? lines : lines.slice(-3);
  React.useEffect(() => { const el = ref.current; if (el && open) el.scrollTop = el.scrollHeight; }, [open, lines.length]);
  const press = onOpen ? { role: "button" as const, tabIndex: 0, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpen(); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onOpen(); } } } : {};
  if (!shown.length && !ask) return null;
  return (
    <ol ref={ref} {...(open ? {} : press)} data-one-feed={open ? "open" : "shut"} data-one-count={lines.length} data-news-order="newest-last" aria-label="Its steps, helpers and messages, newest last"
      className="m-0 flex min-w-0 shrink-0 list-none flex-col" style={{ ...box, gap: 3, maxHeight: open ? maxHeight : undefined, overflowY: open ? "auto" : undefined, overscrollBehavior: "contain", cursor: open ? undefined : onOpen ? "pointer" : undefined }}>
      {shown.map((l, i) => <Row key={l.key} l={l} i={i} of={shown.length + (ask ? 1 : 0)} open={open} />)}
      {ask ? (
        <li {...(ask.props ?? {})} data-one-line="ask" data-one-depth={0} className="flex min-w-0 items-center" style={{ gap: 5, cursor: ask.props ? "pointer" : undefined }}>
          <FeedMark kind="ask" lit />
          <b className="shrink-0" style={{ color: FEED_KINDS.ask.ink, fontSize: 10, minWidth: 54 }}>{FEED_KINDS.ask.word}</b>
          <span className="min-w-0 flex-1 truncate" style={{ color: FEED_KINDS.ask.ink, fontWeight: 700 }}>{ask.words}</span>
        </li>
      ) : null}
      {tail}
    </ol>
  );
}

/** What the pane's glow means: one thing, its state (the frame is the chat's own colour). */
export const STATE_KEY: readonly { state: ChatState; word: string; means: string }[] = [
  { state: "work", word: "Blue", means: "working: it called a tool in the last 2 minutes (or one of its helpers did)" },
  { state: "need", word: "Red", means: "needs you: a question or pictures wait for your pick" },
  { state: "rest", word: "Amber", means: "idle: no step for 2 minutes, waiting for its next turn" },
  { state: "done", word: "Green", means: "finished" },
  { state: "park", word: "Violet", means: "parked" },
];

/** The key: the glow colours, then every line mark. */
export function FeedKeyCard() {
  return (
    <div data-one-key="" className="flex min-w-0 flex-col" style={{ ...box, gap: 4, fontWeight: 600 }} onClick={(e) => e.stopPropagation()}>
      <b style={{ color: "#fff" }}>The glow behind a chat: what it is doing</b>
      {STATE_KEY.map((s) => (
        <span key={s.state} data-one-key-state={s.state} className="flex items-center" style={{ gap: 6 }}>
          <i aria-hidden className="shrink-0 rounded-full" style={{ width: 9, height: 9, background: STATE_COLOUR[s.state], boxShadow: `0 0 5px ${STATE_COLOUR[s.state]}` }} />
          <span style={{ color: "#e8e3f6" }}><b>{s.word}</b> {s.means}</span>
        </span>
      ))}
      <span style={{ color: DIM }}>The frame is the chat&apos;s own colour; it never says its state.</span>
      <b style={{ color: "#fff", marginTop: 3 }}>The marks in its feed</b>
      <span className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: "3px 8px" }}>
        {FEED_KIND_ORDER.map((k) => (
          <span key={k} data-one-key-kind={k} className="flex min-w-0 items-center" style={{ gap: 5 }} title={FEED_KINDS[k].means}>
            <FeedMark kind={k} /><span className="min-w-0 truncate" style={{ color: FEED_KINDS[k].ink }}>{FEED_KINDS[k].word}</span>
          </span>
        ))}
      </span>
      <span style={{ color: DIM }}>Hover a line: what, where, when. A helper&apos;s &quot;spent&quot; is its own tokens (each step re-reads its own context); it is a fresh agent, not reused, and not added to the chat&apos;s count.</span>
    </div>
  );
}
