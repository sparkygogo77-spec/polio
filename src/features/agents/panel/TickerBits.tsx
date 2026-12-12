"use client";
/**
 * 📟 TICKER items 2 and 3 (J, 29 Nov 2026): the two timers at the right end of a chat's info line, and the one token
 * icon whose hover draws every count as one picture (worked out in `ticker.ts`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { ChartPie, Hourglass, MessageSquare } from "lucide-react";
import { NEWS_INK, timersOf, tokenParts, type NewsItem, type SpentParts, type TimerRow } from "./ticker";

const INK = "#f6f1ff", DIM = "#a9b6c8", SOFT = "#d9d0ee";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec: "when not hovering on the tokens i dont want to see it, must be a bug"; "i just captured a part
 * of the interface while in the sandbox and this popped up?"): a hover card shows only while the pointer is on its key
 * (or the key has keyboard focus). The focus a press leaves behind came back with the window after a screen capture and
 * opened the card with nobody pointing; now only a keyboard focus opens it, and the card goes on a press elsewhere, a
 * scroll, the window losing focus, or the pointer moving off the key.
 */
export function useHoverCard<T extends HTMLElement, A>(ref: React.RefObject<T | null>, place: (r: DOMRect) => A | null) {
  const [at, setAt] = React.useState<A | null>(null);
  const hide = React.useCallback(() => setAt(null), []);
  const show = React.useCallback(() => { const r = ref.current?.getBoundingClientRect(); setAt(r ? place(r) : null); }, [ref, place]);
  React.useEffect(() => {
    if (!at) return;
    const off = (e: PointerEvent) => { const el = ref.current; if (!el || !(e.target instanceof Node) || !el.contains(e.target)) hide(); };
    window.addEventListener("pointermove", off, true);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("pointermove", off, true); window.removeEventListener("pointerdown", hide, true); window.removeEventListener("scroll", hide, true); window.removeEventListener("blur", hide); document.removeEventListener("visibilitychange", hide); };
  }, [at, hide, ref]);
  const keys = {
    onMouseEnter: show, onMouseLeave: hide, onBlur: hide,
    onFocus: (e: React.FocusEvent<T>) => { try { if (e.currentTarget.matches(":focus-visible")) show(); } catch { /* old browser: hover only */ } },
  };
  return { at, hide, keys };
}

const fmt = (n: number) => (n >= 999_500 ? `${(n / 1e6).toFixed(n >= 9_950_000 ? 0 : 1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

/** How long it has run, then the time since its newest message: the far right of the line. */
export function Timers({ row, now }: { row: TimerRow; now: number }) {
  const t = timersOf(row, now);
  /* 🖥 CPANEL5 (J, 6 Dec: "remove this age time indicator" and "remove the text icon, on hover provide some info"): the run age is gone; the newest-message time stands alone, brighter. */
  if (!t.since) return null;
  const ico = { width: 11, height: 11, opacity: 0.85 } as const;
  return (
    <span data-info="timers" className="inline-flex shrink-0 items-center" style={{ gap: 7, marginLeft: "auto" }}>
      <span data-info="since" title={`Its newest message was ${t.since} ago${t.ran ? `. It has run ${t.ran}.` : ""}`} className="inline-flex items-center" style={{ color: INK, fontWeight: 700 }}><span>{t.since}</span></span>
    </span>
  );
}

/**
 * 🪧 PANESTATUS item 1: the pane's one status sentence, on its head right of the name. One line, cut with "…"; on hover
 * (or focus) the whole sentence opens under it in place, as Claude desktop's rows do. Red when it is J's to act on,
 * green when it is done news, else the pane's plain ink.
 */
export function StatusSentence({ item }: { item: NewsItem }) {
  const tint = item.kind === "ask" ? NEWS_INK.ask : item.kind === "done" ? NEWS_INK.done : SOFT;
  const { ref, keys, card } = useWhole(item.words, tint);
  return (
    <>
      <span ref={ref} data-pane-status={item.kind} tabIndex={0} aria-label={item.words} {...keys}
        className="min-w-0 flex-1 truncate" style={{ color: tint, fontFamily: SANS, fontSize: 11.5, fontWeight: 600, lineHeight: "20px", cursor: "default" }}>{item.words}</span>
      {card}
    </>
  );
}
/** 📝 NOTEANSWER (J, 12 Dec: "put the thinking line on the top on the bottom replacing that arrow pointing to the right where
 *  the terminal line is"): what the chat is thinking, lying in its line until J types there. */
export function ThinkingLine({ item, typing, children }: { item: NewsItem; typing: boolean; children: React.ReactNode }) {
  const box = React.useRef<HTMLSpanElement>(null);
  const tint = item.kind === "ask" ? NEWS_INK.ask : item.kind === "done" ? NEWS_INK.done : SOFT;
  const { ref, keys, card } = useWhole(item.words, tint, box);
  return (
    <span ref={box} data-say-line="" onMouseEnter={typing ? undefined : keys.onMouseEnter} onMouseLeave={keys.onMouseLeave} className="relative flex min-w-0 flex-1 items-center">
      <style>{"[data-say-line]:focus-within [data-say-thinking]{visibility:hidden}"}</style>
      {children}
      {typing ? null : <span data-say-thinking="" className="pointer-events-none absolute inset-0 flex min-w-0 items-center"><span ref={ref} data-pane-status={item.kind} className="min-w-0 flex-1 truncate" style={{ color: tint, fontFamily: SANS, fontSize: 11.5, fontWeight: 600, lineHeight: "18px" }}>{item.words}</span></span>}
      {card}
    </span>
  );
}
/** 📝 NOTEANSWER (J, 12 Dec: "when i hover the line it shows me hte full sentence if it doesnt fit (it should)"): the whole
 *  of a cut line, over it, while the pointer is on it. */
export function useWhole(words: string, tint: string, /** The pointer is watched on this box instead (the words lie under a field). */ box?: React.RefObject<HTMLElement | null>) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const place = React.useCallback((r: DOMRect) => (ref.current && ref.current.scrollWidth > ref.current.clientWidth + 1 ? { x: r.left - 6, y: r.top - 4, w: Math.max(r.width + 12, 240) } : null), []);
  const { at, keys } = useHoverCard<HTMLElement, { x: number; y: number; w: number }>(box ?? ref, place);
  const card = at && typeof document !== "undefined" ? createPortal(
        <div data-pane-status-whole="" role="tooltip" className="pointer-events-none" style={{ position: "fixed", left: Math.max(8, Math.min(at.x, window.innerWidth - Math.min(at.w, 420) - 8)), top: at.y, width: Math.min(at.w, 420), zIndex: 90, background: "rgba(8,10,18,.97)", border: "1px solid rgba(255,255,255,.28)", borderRadius: 6, padding: "4px 6px", color: tint, font: `600 11.5px/1.4 ${SANS}`, boxShadow: "0 6px 20px rgba(0,0,0,.55)", overflowWrap: "anywhere" }}>
          {words}
        </div>, document.body) : null;
  return { ref, keys, card };
}

/**
 * 🪧 PANESTATUS item 2, then 🧩 CPANELQ (J, 9 Dec: "remove the square in the center or try a red square instead";
 * "this button shouldnt be here if a chat isnt running"; "put the button next to the 12h and it should ONLY show while
 * its running and on hover of that stop button i wanna see MB used or process mini task manager that goes away on
 * press"): one red square at the right end of the info line, only while the chat runs. Its hover is a small task
 * manager: the chat's programs, each with its memory, and the total.
 */
export function StopSign({ label, onPress, said = "", parts = [] }: { label: string; onPress: () => void; said?: string; parts?: { pid: number; what: string; mb: number }[] }) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const place = React.useCallback((r: DOMRect) => ({ x: Math.max(8, Math.min(r.right - 250, window.innerWidth - 258)), y: r.bottom + 6 }), []);
  const { at, hide, keys } = useHoverCard(ref, place);
  const total = parts.reduce((n, p) => n + p.mb, 0);
  const mb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} GB` : `${Math.round(n)} MB`);
  return (
    <>
      <button ref={ref} type="button" data-pane-stop="" data-pane-stop-mb={Math.round(total)} title={said ? `${label} · ${said}` : undefined} aria-label={label}
        {...keys}
        onClick={(e) => { e.stopPropagation(); hide(); onPress(); }}
        className="polio-stop-sign inline-flex shrink-0 items-center justify-center" style={{ width: 16, height: 16, padding: 0, border: 0, background: "transparent", cursor: "pointer" }}>
        <span aria-hidden style={{ display: "block", width: 12, height: 12, borderRadius: 2, background: "var(--stop-fill, #e0202f)" }} />
        <style>{".polio-stop-sign{transition:transform .08s,filter .12s}.polio-stop-sign:hover,.polio-stop-sign:focus-visible{--stop-fill:#ff2a4a;filter:drop-shadow(0 0 4px #ff2a4a)}.polio-stop-sign:active{--stop-fill:#ff4d66;transform:scale(.85)}"}</style>
      </button>
      {at && typeof document !== "undefined" ? createPortal(
        <div data-pane-stop-tasks="" role="tooltip" className="pointer-events-none" style={{ position: "fixed", left: at.x, top: at.y, zIndex: 90, width: 250, background: "rgba(8,10,18,.97)", border: "1px solid rgba(255,42,74,.55)", borderRadius: 8, padding: "7px 9px", font: `600 11px/1.4 ${SANS}`, color: INK, boxShadow: "0 6px 24px rgba(0,0,0,.5)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, marginBottom: 4 }}><span>Running on this PC</span><span data-pane-stop-total="">{parts.length ? mb(total) : ""}</span></div>
          {parts.length ? parts.map((p) => (
            <div key={p.pid} data-pane-stop-part={p.pid} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: SOFT }}>{p.what}</span>
              <span style={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{mb(p.mb)}</span>
            </div>
          )) : <div style={{ color: DIM }}>Its memory shows once the Helper reads it.</div>}
          <div style={{ color: DIM, fontSize: 10, marginTop: 5 }}>Press to stop it: it finishes its line and hands over.</div>
        </div>, document.body) : null}
    </>
  );
}

/** 🪧 PANESTATUS item 2: the chat program's memory, on the head of every pane (open or shut). */
export function MbChip({ mb, words }: { mb: number; words: string }) {
  return <span data-manager-mb={Math.round(mb)} title="This chat's program memory on this PC (read every 10 s)" className="shrink-0 rounded font-bold" style={{ height: 18, padding: "0 5px", fontSize: 10, lineHeight: "16px", color: "#c9f7ff", background: "rgba(0,0,0,.35)", border: "1px solid rgba(120,220,255,.45)", alignSelf: "center" }}>{words}</span>;
}

/** One icon; hover (or focus) shows the chat's tokens as one picture: context now, then what the total is made of. */
export function TokensKey({ spent, ctx, label }: { spent: SpentParts | null; ctx: { contextTokens?: number; contextPct?: number }; label: string }) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const place = React.useCallback((r: DOMRect) => ({ x: Math.max(8, Math.min(r.left, window.innerWidth - 268)), y: r.bottom + 6 }), []);
  const { at, keys } = useHoverCard(ref, place);
  const pic = tokenParts(spent, ctx);
  if (!spent && pic.context.n === null && pic.context.pct === null) return null;
  const sum = pic.parts.reduce((a, p) => a + p.n, 0) || 1;
  const words = `Tokens of ${label}: ${pic.parts.map((p) => `${p.words} ${fmt(p.n)}`).join(", ")}, total ${fmt(pic.total)}`;
  return (
    <>
      <button ref={ref} type="button" data-info="tokens" aria-label={words} {...keys} onClick={(e) => e.stopPropagation()}
        className="inline-flex shrink-0 items-center justify-center" style={{ width: 16, height: 16, padding: 0, background: "transparent", border: 0, color: "#7fd6ff", cursor: "help" }}>
        <ChartPie aria-hidden style={{ width: 12, height: 12 }} strokeWidth={2.4} />
      </button>
      {at && typeof document !== "undefined" ? createPortal(
        <div data-tokens-card="" role="tooltip" className="pointer-events-none" style={{ position: "fixed", left: at.x, top: at.y, zIndex: 90, width: 260, background: "rgba(8,10,18,.97)", border: "1px solid rgba(127,214,255,.45)", borderRadius: 8, padding: "8px 10px", font: `600 11px/1.35 ${SANS}`, color: INK, boxShadow: "0 6px 24px rgba(0,0,0,.5)" }}>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>Tokens · {label}</div>
          {/* Context now: how full its memory is. */}
          <div data-tokens-row="context" style={{ display: "flex", justifyContent: "space-between" }}><span>Context now</span><span>{[pic.context.n !== null ? fmt(pic.context.n) : "", pic.context.pct !== null ? `${pic.context.pct}%` : ""].filter(Boolean).join(" · ") || "not known"}</span></div>
          <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,.14)", overflow: "hidden", margin: "3px 0 8px" }}><div style={{ height: "100%", width: `${Math.min(100, pic.context.pct ?? 0)}%`, background: (pic.context.pct ?? 0) > 80 ? "#ff8a8a" : (pic.context.pct ?? 0) > 50 ? "#ffb84d" : "#3dffae" }} /></div>
          {/* What the total is made of, as one bar, then a line each. */}
          <div aria-hidden style={{ display: "flex", height: 8, borderRadius: 3, overflow: "hidden", marginBottom: 5 }}>{pic.parts.map((p) => <div key={p.key} style={{ width: `${(p.n / sum) * 100}%`, background: p.colour }} />)}</div>
          {pic.parts.map((p) => (
            <div key={p.key} data-tokens-row={p.key} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: p.colour }} />{p.words}</span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(p.n)}</span>
            </div>
          ))}
          <div data-tokens-row="total" style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,.18)", marginTop: 5, paddingTop: 4, fontWeight: 800 }}><span>Total</span><span>{fmt(pic.total)}</span></div>
          {!pic.known && spent ? <div style={{ color: DIM, fontSize: 10, marginTop: 4 }}>Cache read shows once the Helper restarts.</div> : null}
        </div>, document.body) : null}
    </>
  );
}
