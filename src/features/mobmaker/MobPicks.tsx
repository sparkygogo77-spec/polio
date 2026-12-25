"use client";
/**
 * 🧬 MOBMAKER item 2 (J, 1 Dec 2026: "like it bringing up 3 different design inspiration images or concepts and I can
 * quickly click on one"): while a modelling chat waits in `agents/mob-pick.mjs ask`, its question floats in the
 * Builder's corner as three cards (a picture or words each). One click answers; or type a line. The chat carries on
 * in the same turn with J's answer. Read from the Helper every 4 s while the page is visible; nothing shows when no
 * chat is waiting or the Helper is not running.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { create } from "zustand";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pictureUrl } from "@/features/agents/lanes";
import { answerPick } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.18)", ACCENT = "#7dff8a";
const SANS = "Inter, system-ui, sans-serif";

export interface PickOption { key: string; text: string; pic: string | null }
export interface Pick { id: string; lane: string; q: string; options: PickOption[]; mine: string; askedAt: string; until: string }

export const usePicks = create<{ picks: Pick[]; gone: string[] }>()(() => ({ picks: [], gone: [] }));

/* No Helper, or one without the door: ask again only every minute, so a closed Helper is not knocked on every 4 s. */
let quietUntil = 0;
/** How long one read of the picks may take. */
const READ_MS = 5000;
/* The read under way: only one at a time, and an answer to any other read is dropped. */
let reading: AbortController | null = null;
const stopReading = () => { const was = reading; reading = null; was?.abort(); };
async function readPicks(force = false) {
  if (typeof document !== "undefined" && document.hidden) return;
  if (reading || (!force && Date.now() < quietUntil)) return;
  const stop = new AbortController();
  reading = stop;
  const timer = setTimeout(() => stop.abort(), READ_MS);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/mobmaker/picks`, { cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; picks?: Pick[] } | null;
    if (reading !== stop || stop.signal.aborted) return;
    const ok = r.ok && j?.ok && Array.isArray(j.picks);
    if (!ok) quietUntil = Date.now() + 60_000;
    usePicks.setState({ picks: ok ? j!.picks! : [] });
  } catch {
    /* Timed out or left: the cards on screen stay (he may be typing in one) and the next beat asks again. */
    if (reading !== stop || stop.signal.aborted) return;
    quietUntil = Date.now() + 60_000; usePicks.setState({ picks: [] });
  } finally { clearTimeout(timer); if (reading === stop) reading = null; }
}

const left = (until: string) => Math.max(0, Math.round((Date.parse(until) - Date.now()) / 60000));

function PickCard({ p }: { p: Pick }) {
  const [text, setText] = React.useState("");
  const [says, setSays] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const busy = React.useRef(false); // set at once, so a second press before the redraw is caught too
  const mounted = React.useRef(true);
  React.useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const send = async (option: string | null) => {
    if (sending || busy.current) return;
    busy.current = true;
    setSending(true); setSays("");
    try {
      const s = await answerPick(p.lane, p.id, option, text);
      if (s) { if (mounted.current) setSays(s); return; }
      if (mounted.current) void readPicks();
      usePicks.setState((st) => ({ gone: [...st.gone, p.id] }));
    } finally {
      busy.current = false;
      if (mounted.current) setSending(false);
    }
  };
  const canSend = !!text.trim() && !sending;
  return (
    <div data-mob-pick={p.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(12,9,28,0.97)", boxShadow: "0 12px 32px rgba(0,0,0,.5)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ color: ACCENT, font: `800 11px ${SANS}`, letterSpacing: 0.6, textTransform: "uppercase" }}>🧬 {p.lane}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}`, marginLeft: "auto" }} title={`If you don't answer, the chat takes its own pick (${p.mine})`}>{left(p.until)} min · else {p.mine}</span>
      </div>
      <span style={{ color: INK, font: `700 13.5px/1.35 ${SANS}` }}>{p.q}</span>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(p.options.length, 3)}, 1fr)`, gap: 6 }}>
        {p.options.map((o) => (
          <button key={o.key} type="button" data-mob-pick-option={o.key} disabled={sending} onClick={() => void send(o.key)} title={o.text || o.pic || o.key}
            style={{ cursor: sending ? "default" : "pointer", opacity: sending ? 0.55 : 1, display: "flex", flexDirection: "column", gap: 4, padding: 6, borderRadius: 10, border: `1px solid ${o.key === p.mine ? "rgba(125,255,138,0.45)" : EDGE}`, background: "rgba(8,6,20,0.6)", color: INK, textAlign: "left", minHeight: 64 }}>
            <span style={{ color: ACCENT, font: `800 11px ${SANS}` }}>{o.key}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {o.pic ? <img src={pictureUrl(`${HELPER_ORIGIN}/lanes/file`, o.pic)} alt={o.key} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 7 }} /> : null}
            {o.text ? <span style={{ font: `500 12px/1.35 ${SANS}` }}>{o.text}</span> : null}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <input data-mob-pick-line="" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && canSend) void send(null); }} placeholder="Or say it in your words"
          style={{ flex: 1, padding: "6px 8px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.35)", color: INK, font: `500 12px ${SANS}` }} />
        <button type="button" data-mob-pick-send="" disabled={!canSend} onClick={() => void send(null)}
          style={{ cursor: canSend ? "pointer" : "default", padding: "6px 10px", borderRadius: 7, border: `1px solid ${canSend ? ACCENT : EDGE}`, background: "transparent", color: canSend ? ACCENT : DIM, font: `700 12px ${SANS}` }}>Send</button>
      </div>
      {says ? <span style={{ color: "#ff8a8a", font: `600 11.5px ${SANS}` }}>{says}</span> : null}
    </div>
  );
}

/** The corner stack of waiting picks (newest on top). */
export function MobPicks() {
  const picks = usePicks((s) => s.picks);
  const gone = usePicks((s) => s.gone);
  React.useEffect(() => {
    void readPicks();
    const t = shownInterval(() => void readPicks(), 4000);
    return () => { window.clearInterval(t); stopReading(); };
  }, []);
  const shown = picks.filter((p) => !gone.includes(p.id)).slice(0, 3);
  if (!shown.length) return null;
  return (
    <div data-mob-picks={shown.length} style={{ position: "fixed", right: 16, bottom: "calc(var(--console-h, 0px) + 16px)", zIndex: 60, width: 380, maxWidth: "calc(100vw - 32px)", display: "flex", flexDirection: "column", gap: 8 }}>
      {shown.map((p) => <PickCard key={p.id} p={p} />)}
    </div>
  );
}
