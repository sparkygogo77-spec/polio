"use client";
/** 🎚 RATESEND: the round's one Send, what is not sent yet in plain sight beside it, and Take it back after. */
import * as React from "react";
import { createPortal } from "react-dom";
import { useDrafts } from "./drafts";
import { draftWords, rowsOf } from "./draftRules";
import { sendRound as sendIt, takeBack, useSentRounds, type RoundSend } from "./roundSend";

const key = (go: boolean): React.CSSProperties => ({ flex: "none", height: 24, padding: "0 12px", borderRadius: 7, fontSize: 12, fontWeight: 900, whiteSpace: "nowrap", cursor: "pointer", color: go ? "#04121c" : "#fff", background: go ? "#3dffae" : "rgba(255,255,255,.12)", border: `1px solid ${go ? "#3dffae" : "rgba(255,255,255,.3)"}` });

export function SendRound({ id, title, several = true, onPicks, note = "", onSent, style }: RoundSend & { /** A line about the whole round, sent with it. */ note?: string; onSent?: () => void; style?: React.CSSProperties }) {
  const all = useDrafts((s) => s.all), rows = React.useMemo(() => rowsOf(all, id), [all, id]);
  const sent = useSentRounds((s) => s.list.find((x) => x.id === id)), busy = useSentRounds((s) => s.busy === id);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => setSaid(""), [id]);
  const some = rows.length > 0 || !!note.trim();
  if (!some && !sent && !said) return null;
  const words = draftWords(rows, several);
  return (
    <div data-send-round={id} data-drafts={rows.length} onClick={(e) => e.stopPropagation()} className="flex min-w-0 flex-wrap items-center" style={{ gap: 6, fontSize: 12, color: "#f6f1ff", ...style }}>
      {some ? (
        <>
          <span data-not-sent="" title={words} className="min-w-0 truncate" style={{ flex: "0 1 auto", color: "#ffd166", fontWeight: 700 }}>{/* ⭐ RATEPANEL (note 27): scores save on their own; what waits here is a pick or a line */}{words || "Your line"}</span>
          <button type="button" data-send-round-go="" disabled={busy} onClick={() => void sendIt({ id, title, several, onPicks }, note).then((w) => { setSaid(w); if (!/^Not/.test(w)) onSent?.(); })} style={key(true)}>{busy ? "Sending…" : "Send"}</button>
        </>
      ) : sent ? (
        <>
          <span data-round-sent="" title={sent.said} className="min-w-0 truncate" style={{ flex: "0 1 auto", color: "#b8f5c8", fontWeight: 700 }}>Sent: {sent.said}</span>
          <button type="button" data-take-back={id} onClick={() => void takeBack(id).then(setSaid)} style={key(false)}>Take it back</button>
        </>
      ) : null}
      {said ? <span role="status" data-send-round-said="" style={{ color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </div>
  );
}

/** A sent round leaves its list at once: for half a minute its Take it back stands at the top of the Builder. */
export function SentBar() {
  const last = useSentRounds((s) => s.list[s.list.length - 1]);
  const [shut, setShut] = React.useState(0), [, beat] = React.useReducer((n: number) => n + 1, 0), [said, setSaid] = React.useState("");
  const at = last?.at ?? 0, left = at + 30_000 - Date.now();
  React.useEffect(() => {
    setSaid("");
    const ms = at + 30_050 - Date.now();
    if (ms <= 0) return;
    const t = window.setTimeout(beat, ms);
    return () => window.clearTimeout(t);
  }, [at]);
  if (!last || left <= 0 || shut === at || typeof document === "undefined") return null;
  return createPortal(
    <div data-sent-bar={last.id} role="status" className="fixed flex items-center" style={{ left: "50%", top: 64, transform: "translateX(-50%)", zIndex: 98, maxWidth: "min(560px, 90vw)", gap: 8, padding: "5px 8px 5px 12px", borderRadius: 999, background: "rgba(10,8,26,.96)", border: "1px solid #3dffae", color: "#f6f1ff", font: "600 12.5px Inter, system-ui, sans-serif" }}>
      <span className="min-w-0 truncate">{said || `Sent ${last.title}: ${last.said}`}</span>
      <button type="button" data-take-back={last.id} onClick={() => void takeBack(last.id).then(setSaid)} style={key(false)}>Take it back</button>
      <button type="button" aria-label="Close" onClick={() => setShut(at)} style={{ border: 0, background: "transparent", color: "#fff", cursor: "pointer", fontSize: 14 }}>×</button>
    </div>, document.body);
}
