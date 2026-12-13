"use client";
/**
 * ⏰ WAKEWHY (J, 12 Dec 2026: "tell me if my chats are now using a watcher or system that is forcing them to wake up super
 * often"): across the top, the chats that woke too often and why; under it one line for the day, which opens in place to
 * every cause and every chat. The numbers are in wakes.ts.
 */
import * as React from "react";
import { AlarmClock, ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";
import { tok } from "../../agents/graph/tokenLay";
import { CAUSE, IDLE_WORDS, LIMIT, oftenWords, pct, wakeFacts, type CauseSum, type WakeChat } from "./wakes";

const INK = "#f6f1ff", MUTED = "#c9c2dd", AMBER = "#ffc46b", HOT = "#ff8a8a", LINE = "rgba(190,170,255,0.2)";
const LIMIT_KEY = "polio.usage.wakeLimit";
const step: React.CSSProperties = { display: "grid", placeItems: "center", width: 22, height: 22, padding: 0, borderRadius: 6, border: `1px solid ${LINE}`, background: "rgba(8,4,16,.6)", color: INK, cursor: "pointer" };

export function WakeStrip({ chats, now, compact = false }: { chats: WakeChat[]; now: number; compact?: boolean }) {
  const [limit, setLimit] = React.useState(LIMIT);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { try { const n = Number(localStorage.getItem(LIMIT_KEY)); if (n >= 1 && n <= 60) setLimit(n); } catch { /* private window: the usual number */ } }, []);
  const set = (n: number) => { const v = Math.max(1, Math.min(60, n)); setLimit(v); try { localStorage.setItem(LIMIT_KEY, String(v)); } catch { /* still counts */ } };
  const { day, chats: rows } = React.useMemo(() => wakeFacts(chats, now), [chats, now]);
  const often = rows.filter((c) => c.hour > limit);
  if (!day.wakes) return null;
  return (
    <div data-wakes={day.wakes} style={{ marginBottom: 6, fontSize: compact ? 11 : 12, color: INK }}>
      {often.map((c) => (
        <div key={c.id} data-wakes-often={c.id} style={{ display: "flex", gap: 6, alignItems: "center", padding: "4px 8px", marginBottom: 4, borderRadius: 8, background: "rgba(60,12,24,.72)", border: `1px solid ${HOT}` }}>
          <AlarmClock aria-hidden style={{ flex: "none", width: 14, height: 14, color: HOT }} />
          <span><b style={{ color: c.colour }}>{c.emoji} {c.label}</b> {oftenWords(c)}</span>
        </div>
      ))}
      <button type="button" data-wakes-fold={open ? "open" : "shut"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="text-left" style={{ display: "flex", width: "100%", gap: 6, alignItems: "center", minHeight: 24, padding: "3px 8px", borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(8,4,16,.6)", color: INK, fontSize: "inherit", cursor: "pointer" }}>
        <AlarmClock aria-hidden style={{ flex: "none", width: 13, height: 13, color: AMBER }} />
        <span style={{ flex: "1 1 0", minWidth: 0 }}>
          <b data-wakes-day="">{day.wakes} wake{day.wakes === 1 ? "" : "s"} in 24 h</b> <span style={{ color: MUTED }}>· {pct(day.wakeTokens, day.tokens)} of all tokens</span> · <span data-wakes-idle="" title={`${day.idle} of them ${IDLE_WORDS}. A chat's newest turn is not judged.`} style={{ color: HOT }}>{pct(day.idleTokens, day.tokens)} on wakes nobody needed</span>
        </span>
        {open ? <ChevronUp aria-hidden style={{ flex: "none", width: 14, height: 14 }} /> : <ChevronDown aria-hidden style={{ flex: "none", width: 14, height: 14 }} />}
      </button>
      {open ? (
        <div data-wakes-all="" style={{ marginTop: 4, padding: "6px 8px", borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(8,4,16,.6)" }}>
          <Causes by={day.by} all={day.tokens} most={day.by.reduce((a, b) => Math.max(a, b.n), 1)} />
          <div style={{ color: MUTED, margin: "6px 0" }}>Not needed: the chat {IDLE_WORDS}.</div>
          <div style={{ maxHeight: 260, overflowY: "auto" }}>
            {rows.map((c) => (
              <div key={c.id} data-wakes-chat={c.id} style={{ padding: "4px 0 4px 8px", borderLeft: `3px solid ${c.colour}`, marginBottom: 4 }}>
                <div style={{ display: "flex", flexWrap: "wrap", columnGap: 8 }}>
                  <b style={{ color: c.colour }}>{c.emoji} {c.label}</b><span>{c.wakes} wake{c.wakes === 1 ? "" : "s"}, at most {c.worst} in an hour</span>
                  <span style={{ color: MUTED }}>{tok(c.wakeTokens)}, {pct(c.wakeTokens, c.tokens)} of its tokens</span>
                  {c.idle ? <span style={{ color: HOT }}>{c.idle} not needed, {pct(c.idleTokens, c.tokens)}</span> : null}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", columnGap: 10 }}>{c.by.map((b) => <span key={b.cause} style={{ color: CAUSE[b.cause].ink }}>{b.n}× {CAUSE[b.cause].word}</span>)}</div>
              </div>
            ))}
          </div>
          <div data-wakes-limit={limit} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
            <span>Warn me over</span>
            <button type="button" aria-label="Warn at fewer wakes" style={step} onClick={() => set(limit - 1)}><Minus aria-hidden style={{ width: 12, height: 12 }} /></button>
            <b style={{ minWidth: 18, textAlign: "center" }}>{limit}</b>
            <button type="button" aria-label="Warn at more wakes" style={step} onClick={() => set(limit + 1)}><Plus aria-hidden style={{ width: 12, height: 12 }} /></button>
            <span>wakes an hour</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Causes({ by, all, most }: { by: CauseSum[]; all: number; most: number }) {
  return (
    <div style={{ display: "grid", gap: 3 }}>
      {by.map((b) => (
        <div key={b.cause} data-wakes-cause={b.cause} data-n={b.n} style={{ display: "flex", flexWrap: "wrap", columnGap: 8, padding: "2px 6px", borderRadius: 5, background: `linear-gradient(90deg, ${CAUSE[b.cause].ink}38 ${(b.n / most) * 100}%, transparent 0)` }}>
          <b style={{ color: CAUSE[b.cause].ink }}>{b.n}× {CAUSE[b.cause].word}</b>
          <span style={{ color: MUTED }}>{tok(b.tokens)}, {pct(b.tokens, all)} of all</span>
          {b.idle ? <span style={{ color: HOT }}>{b.idle} not needed</span> : null}
        </div>
      ))}
    </div>
  );
}
