"use client";
/**
 * 🪟 PANEPOLISH (J, 29 Nov 2026: "especially whats on the rotating news line the information is alright but I think
 * that the thinking Im viewing could be more educational for me"): the news line of a pane, in the look the pane wears.
 *
 * "ticker" is today's line untouched (`feed`, the pane's own FeedLine). Every other mode reads the same steps and adds
 * what `teach.ts` knows: the kind of each step, in its colour, and why a chat does that kind of step.
 */
import * as React from "react";
import { create } from "zustand";
import type { NewsItem } from "./ticker";
import { NEWS_INK, newsSeconds } from "./ticker";
import { TEACH_INK, TEACH_VERB, TEACH_WHY, learnedOf, mixOf, teachOf, type Teach } from "./teach";
import { pickedOnce } from "@/features/agents/picks";
import { DEFAULT_HEAD_LOOK, DEFAULT_PANE_LOOK, HEAD_LOOK_KEY, PANE_LOOK_KEY, headLookOf, newsModeOf, paneLookOf, readLook, type HeadLook, type PaneLook } from "./paneLook";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";

/** The looks in use, read once from this browser and changed from anywhere (a pick, a test). */
export const useLooks = create<{ pane: PaneLook; head: HeadLook; ready: boolean }>(() => ({ pane: paneLookOf(null), head: headLookOf(null), ready: false }));
export function usePaneLooks(): { pane: PaneLook; head: HeadLook } {
  const s = useLooks();
  React.useEffect(() => {
    /* J's picks land once over a look this browser kept from before them (`pickedOnce`); his switching after is kept. */
    try {
      if (pickedOnce("panepolish-1")) window.localStorage.setItem(PANE_LOOK_KEY, DEFAULT_PANE_LOOK);
      if (pickedOnce("panepolish-2")) window.localStorage.setItem(HEAD_LOOK_KEY, DEFAULT_HEAD_LOOK);
    } catch { /* storage shut: the defaults show anyway */ }
    const read = () => useLooks.setState({ pane: readLook(PANE_LOOK_KEY, paneLookOf), head: readLook(HEAD_LOOK_KEY, headLookOf), ready: true });
    if (!useLooks.getState().ready) read();
    /* Another tab, or a page that wrote the keys itself, says so with this event. */
    window.addEventListener("polio:looks", read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener("polio:looks", read); window.removeEventListener("storage", read); };
  }, []);
  return s;
}
export function setLooks(next: { pane?: PaneLook; head?: HeadLook }) {
  useLooks.setState({ ...next, ready: true });
  try { if (next.pane) window.localStorage.setItem(PANE_LOOK_KEY, next.pane); if (next.head) window.localStorage.setItem(HEAD_LOOK_KEY, next.head); } catch { /* shown, not kept */ }
}

const pill: React.CSSProperties = { boxSizing: "border-box", borderRadius: 10, background: "rgba(4,6,12,.74)", border: "1px solid rgba(255,255,255,.34)", textShadow: "none", font: `700 11px/1.25 ${SANS}`, minWidth: 0 };

function Chip({ t }: { t: Teach }) {
  return <span data-teach-chip={t.kind} style={{ background: TEACH_INK[t.kind] }}>{t.verb}</span>;
}

/** The rolling line, each step led by its kind and followed by why. */
function TeachTicker({ items, bar }: { items: { t: Teach; ink: string }[]; bar?: React.ReactNode }) {
  const secs = Math.max(10, newsSeconds(items.map((i) => ({ kind: "edit" as const, words: `${i.t.verb} ${i.t.what} ${i.t.why}` }))));
  const run = (copy: boolean) => items.map((it, i) => (
    <React.Fragment key={`${copy ? "b" : "a"}${i}`}>
      <span data-teach-item={copy ? undefined : it.t.kind} className="inline-flex items-center" style={{ gap: 5 }}>
        <b style={{ color: TEACH_INK[it.t.kind] }}>{it.t.verb}</b>
        <span style={{ color: it.ink }}>{it.t.what}</span>
        {it.t.why ? <i data-teach-why="" style={{ color: DIM, fontWeight: 600 }}>why: {it.t.why}</i> : null}
      </span>
      <span aria-hidden style={{ color: DIM, padding: "0 10px" }}>•</span>
    </React.Fragment>
  ));
  return (
    <div data-pane-news="teach" className="flex min-w-0 shrink-0 flex-col" style={{ ...pill, borderRadius: 999, padding: "0 9px", justifyContent: "center", minHeight: 20, overflow: "hidden" }}>
      <span className="relative block min-w-0 overflow-hidden whitespace-nowrap" style={{ maskImage: "linear-gradient(90deg, transparent, #000 10px, #000 calc(100% - 14px), transparent)" }}>
        <span data-news-run={secs} className="inline-flex whitespace-nowrap" style={{ animation: `polio-news-left ${secs}s linear infinite` }}>
          <span className="inline-flex">{run(false)}</span>
          <span aria-hidden className="inline-flex">{run(true)}</span>
        </span>
      </span>
      {bar}
    </div>
  );
}

/**
 * 💬 CHATBOX (J, 1 Dec 2026: "I should see this hover on the chat panels when I'm hovering over the 'asking you' red
 * alert … scroll wheel cycles its questions, and clicking on the box while one is open takes you to the full workspace
 * question of it"): what the red "Asking you" line does under the pointer. The pane owns the questions and the popup.
 */
export interface AskHover {
  /** The pointer came onto the line (`el`) or left it (null). */
  hover: (el: HTMLElement | null) => void;
  /** The wheel turned over the line: +1 the next (older) question, -1 back. */
  wheel: (by: 1 | -1) => void;
  /** A press on the line while its popup shows: open that question whole. */
  press: () => void;
}

/** The ask line's own handlers: hover, a wheel that does not scroll the column, and a press that opens the question. */
export function useAskLine(ask: AskHover | undefined) {
  const ref = React.useRef<HTMLElement | null>(null);
  const askRef = React.useRef(ask);
  askRef.current = ask;
  const set = React.useCallback((el: HTMLElement | null) => {
    const was = ref.current as (HTMLElement & { __askWheel?: (e: WheelEvent) => void }) | null;
    if (was?.__askWheel) { was.removeEventListener("wheel", was.__askWheel); delete was.__askWheel; }
    ref.current = el;
    if (!el) return;
    /* React's wheel is passive, so the column would scroll too: a native listener that may stop it. */
    const on = (e: WheelEvent) => { const a = askRef.current; if (!a || !e.deltaY) return; e.preventDefault(); a.wheel(e.deltaY > 0 ? 1 : -1); };
    (el as HTMLElement & { __askWheel?: (e: WheelEvent) => void }).__askWheel = on;
    el.addEventListener("wheel", on, { passive: false });
  }, []);
  if (!ask) return null;
  return {
    ref: set,
    "data-chat-ask": "",
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => ask.hover(e.currentTarget),
    onMouseLeave: () => ask.hover(null),
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); ask.press(); },
    title: "Pictures of its question; the wheel goes through its questions; press to open it whole",
  };
}

export function PaneNews({ look, feed, news, steps, onOpen, ask }: {
  look: PaneLook;
  /** Today's line (the pane's FeedLine), drawn as it is in "ticker" and above the extra line in "learned" and "mix". */
  feed: React.ReactNode;
  /** The news items (need line first), as the ticker shows them. */
  news: NewsItem[];
  /** The chat's steps, oldest first. */
  steps: readonly { at: number | string; text: string }[];
  onOpen?: () => void;
  /** 💬 CHATBOX: the red "Asking you" line's hover popup, wheel and press (only when the chat has open questions). */
  ask?: AskHover;
}) {
  const mode = newsModeOf(look);
  const items = React.useMemo(() => news.map((n) => ({ t: teachOf(n.words), ink: NEWS_INK[n.kind], kind: n.kind })).map((i) => (i.kind === "ask" || i.kind === "done" ? { ...i, t: { ...i.t, kind: i.kind, verb: TEACH_VERB[i.kind], why: TEACH_WHY[i.kind] } } : i)), [news]);
  const now = items[0];
  /* The ask line's handlers: on the ladder's red row, or on the whole one-line looks while their line is the ask. */
  const askLine = useAskLine(ask && items.some((i) => i.t.kind === "ask") ? ask : undefined);
  if (mode === "ticker" || !now) return askLine ? <span {...askLine} className="block min-w-0">{feed}</span> : <>{feed}</>;
  const press = { role: onOpen ? "button" as const : undefined, tabIndex: onOpen ? 0 : undefined, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpen?.(); } };
  const onAsk = now.t.kind === "ask" && askLine ? askLine : null;

  if (mode === "teach") return <span {...press} {...onAsk} data-pane-news-wrap="teach" className="block min-w-0"><TeachTicker items={items} /></span>;

  if (mode === "why") {
    return (
      <div {...press} {...onAsk} data-pane-news="why" key={now.t.what} data-teach-in="" className="flex min-w-0 shrink-0 flex-col" style={{ ...pill, padding: "4px 8px", gap: 2 }} title={now.t.what}>
        <span className="flex min-w-0 items-center" style={{ gap: 6 }}><Chip t={now.t} /><span data-teach-what="" className="min-w-0 flex-1 truncate" style={{ color: now.ink }}>{now.t.what}</span></span>
        {now.t.why ? <span data-teach-why="" className="min-w-0" style={{ color: DIM, fontWeight: 600, fontSize: 10.5, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>Why: {now.t.why}.</span> : null}
      </div>
    );
  }

  if (mode === "ladder") {
    /* 💬 CHATBOX (J: "make the news in the status pane recent news on the bottom instead of the top"): the newest step
       is the last row, so an opened box reads down from its history into its news. */
    const rows = items.slice(0, 3).map((it, i) => ({ it, i })).reverse();
    return (
      <ol {...press} data-pane-news="ladder" data-news-order="newest-last" className="m-0 flex min-w-0 shrink-0 list-none flex-col" style={{ ...pill, padding: "4px 8px", gap: 3 }}>
        {rows.map(({ it, i }) => (
          <li key={it.t.what} {...(it.t.kind === "ask" && askLine ? askLine : {})} data-teach-step={it.t.kind} data-teach-in={i === 0 ? "" : undefined} className="flex min-w-0 items-center" style={{ gap: 6, opacity: i === 0 ? 1 : i === 1 ? 0.72 : 0.5, cursor: it.t.kind === "ask" && askLine ? "pointer" : undefined }} title={it.t.kind === "ask" && askLine ? askLine.title : it.t.why ? `${it.t.verb}: ${it.t.why}` : it.t.verb}>
            <span aria-hidden className="shrink-0 rounded-full" style={{ width: 7, height: 7, background: TEACH_INK[it.t.kind], boxShadow: i === 0 ? `0 0 6px ${TEACH_INK[it.t.kind]}` : undefined }} />
            <b className="shrink-0" style={{ color: TEACH_INK[it.t.kind], fontSize: 10, width: 54 }}>{it.t.verb}</b>
            <span className="min-w-0 flex-1 truncate" style={{ color: it.ink, fontWeight: i === 0 ? 700 : 600 }}>{it.t.what}</span>
          </li>
        ))}
      </ol>
    );
  }

  if (mode === "learned") {
    const learned = learnedOf(steps);
    const line = learned || (now.t.why ? `${now.t.verb}: ${now.t.why}` : "");
    return (
      <>
        {feed}
        {line ? (
          <div data-pane-news="learned" data-learned={learned ? "found" : "why"} className="flex min-w-0 shrink-0 items-start" style={{ ...pill, padding: "3px 8px", gap: 6, borderColor: learned ? "rgba(255,214,102,.6)" : "rgba(255,255,255,.22)" }} title={line}>
            <b className="shrink-0" style={{ color: learned ? "#ffd666" : TEACH_INK[now.t.kind], fontSize: 10 }}>{learned ? "Learned" : "Why"}</b>
            <span className="min-w-0 flex-1" style={{ color: "#efeaff", fontWeight: 600, fontSize: 10.5, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{learned ? line : now.t.why}</span>
          </div>
        ) : null}
      </>
    );
  }

  if (mode === "chip") {
    return (
      <div {...press} {...onAsk} data-pane-news="chip" key={now.t.what} data-teach-in="" className="flex min-w-0 shrink-0 items-center" style={{ ...pill, borderRadius: 999, height: 20, padding: "0 9px 0 4px", gap: 6 }} title={now.t.why ? `${now.t.what}\nWhy: ${now.t.why}.` : now.t.what}>
        <Chip t={now.t} /><span data-teach-what="" className="min-w-0 flex-1 truncate" style={{ color: now.ink }}>{now.t.what}</span>
      </div>
    );
  }

  /* mix */
  const mix = mixOf(steps.slice(-12)).filter((m) => m.kind !== "work");
  const top = mix[0];
  return (
    <TeachTicker items={items} bar={mix.length ? (
      <span data-teach-mix={mix.map((m) => `${m.kind}:${m.n}`).join(" ")} className="flex min-w-0 items-center" style={{ gap: 6, padding: "1px 0 4px" }} title={mix.map((m) => `${TEACH_VERB[m.kind]} ${Math.round(m.share * 100)}%`).join(" · ")}>
        <span className="flex min-w-0 flex-1 overflow-hidden" style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,.12)" }}>
          {mix.map((m) => <i key={m.kind} style={{ flex: `${m.n} 0 0`, background: TEACH_INK[m.kind] }} />)}
        </span>
        {top ? <span className="shrink-0" style={{ color: TEACH_INK[top.kind], fontSize: 9.5 }}>mostly {TEACH_VERB[top.kind].toLowerCase()}</span> : null}
      </span>
    ) : undefined} />
  );
}
