"use client";
/**
 * 📟 TICKER items 2 and 3 (J, 29 Nov 2026): the two timers at the right end of a chat's info line, and the one token
 * icon whose hover draws every count as one picture (worked out in `ticker.ts`).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { ChartPie, Hourglass, MessageSquare } from "lucide-react";
import { timersOf, tokenParts, type SpentParts, type TimerRow } from "./ticker";

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
const fmt = (n: number) => (n >= 999_500 ? `${(n / 1e6).toFixed(n >= 9_950_000 ? 0 : 1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

/** How long it has run, then the time since its newest message: the far right of the line. */
export function Timers({ row, now }: { row: TimerRow; now: number }) {
  const t = timersOf(row, now);
  if (!t.ran && !t.since) return null;
  const ico = { width: 11, height: 11, opacity: 0.85 } as const;
  return (
    <span data-info="timers" className="inline-flex shrink-0 items-center" style={{ gap: 7, marginLeft: "auto" }}>
      {t.ran ? <span data-info="ran" title={`It has run ${t.ran}`} className="inline-flex items-center" style={{ gap: 2, color: INK }}><Hourglass aria-hidden style={ico} strokeWidth={2.4} /><span>{t.ran}</span></span> : null}
      {t.since ? <span data-info="since" title={`Its newest message was ${t.since} ago`} className="inline-flex items-center" style={{ gap: 2, color: DIM }}><MessageSquare aria-hidden style={ico} strokeWidth={2.4} /><span>{t.since}</span></span> : null}
    </span>
  );
}

/** One icon; hover (or focus) shows the chat's tokens as one picture: context now, then what the total is made of. */
export function TokensKey({ spent, ctx, label }: { spent: SpentParts | null; ctx: { contextTokens?: number; contextPct?: number }; label: string }) {
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const ref = React.useRef<HTMLButtonElement>(null);
  const pic = tokenParts(spent, ctx);
  if (!spent && pic.context.n === null && pic.context.pct === null) return null;
  const show = () => { const r = ref.current?.getBoundingClientRect(); if (r) setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - 268)), y: r.bottom + 6 }); };
  const sum = pic.parts.reduce((a, p) => a + p.n, 0) || 1;
  const words = `Tokens of ${label}: ${pic.parts.map((p) => `${p.words} ${fmt(p.n)}`).join(", ")}, total ${fmt(pic.total)}`;
  return (
    <>
      <button ref={ref} type="button" data-info="tokens" aria-label={words} onMouseEnter={show} onMouseLeave={() => setAt(null)} onFocus={show} onBlur={() => setAt(null)} onClick={(e) => e.stopPropagation()}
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
