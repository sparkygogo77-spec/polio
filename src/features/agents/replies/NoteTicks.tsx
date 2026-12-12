"use client";
/**
 * 📝 NOTEANSWER (J, 12 Dec 2026: "sent and read is a poor indicator design, instead to show that each note was answered …
 * hook in a finalizing line or two from the chat that the note was delegated to … so i can see what my note led to"):
 * under each note, one line per chat that took it: the chat (a press shows it), what it made in its own closing words, and
 * how far that is (live, waiting to go live, a written page). Hovering the note shows them whole. The ticks of 💬 COORDCHAT
 * are gone; until a chat has it, one quiet word says so.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { useLive } from "../feed";
import { iconOf } from "../chatLook";
import { jumpToPane } from "../panel/PointAnswer";
import { keepLed, type KeptLed } from "../coordpanel/sentNotes";
import { LED_WORD, ledOf, noteWhere, type NoteLed, type NoteRead, type NoteWhere } from "./coordLive";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const INK: Record<NoteLed["state"], string> = { live: "#5ff0a8", built: "#ffd666", doc: "#8fd0ff", said: "#5ff0a8", working: "#b9b2cc" };
const bare = (s: string | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const NONE: KeptLed[] = [];
const REPO = "https://github.com/sparkygogo77-spec/polio/pull/";
type Face = { id: string; icon: React.ReactNode };

/** Where a note is and what it led to, live; what is finished is kept with the note (`id`). */
export function useLed(at: string, id?: string, kept: KeptLed[] = NONE): { w: NoteWhere; led: NoteLed[]; faceOf: (code: string) => Face } {
  useTokensLive();
  const notes = useTokenStore((s) => (s.read?.ok ? (s.read as { notes?: NoteRead[] }).notes : undefined));
  const feed = useLive((s) => s.lanes.feed);
  const chats = React.useMemo(() => feed?.coordinators.flatMap((c) => c.chats) ?? [], [feed]);
  const w = React.useMemo(() => noteWhere(at, notes), [at, notes]);
  const led = React.useMemo(() => ledOf(w, chats, kept), [w, chats, kept]);
  React.useEffect(() => { if (id) keepLed(id, led); }, [id, led]);
  const faceOf = (code: string): Face => { const c = chats.find((x) => bare(x.code) === bare(code)); return { id: c && !c.id.startsWith("pending:") ? c.id : "", icon: iconOf(c?.emoji || "💬") }; };
  return { w, led, faceOf };
}

/** What a note says before any chat has it. */
const waitWords = (w: NoteWhere, to?: string) => (w.stage === "read" ? `${to || "The coordinator"} has it, no chat started on it yet` : `waiting for ${to || "the coordinator"}`);

/** The closing lines under a note. */
export function NoteTicks({ at, id, kept, to, lines = 2 }: { at: string; id?: string; kept?: KeptLed[]; /** Who it was sent to. */ to?: string; lines?: number }) {
  const { w, led, faceOf } = useLed(at, id, kept);
  const me = React.useRef<HTMLSpanElement>(null);
  const card = useLedCard(me, led, faceOf);
  /* An old note the Helper no longer follows, with nothing kept: only who it went to. */
  if (!led.length && !w.known && Date.now() - Date.parse(at) > 120_000) return to ? <span data-note-ticks="old" style={{ font: `600 11px/1.35 ${SANS}`, color: "#8f899e", textShadow: "none" }}>sent to {to}</span> : null;
  return (
    <span ref={me} data-note-ticks={led.length ? "taken" : w.stage} data-note-took={led.map((l) => l.code).join(" ") || undefined}
      style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, font: `600 11px/1.35 ${SANS}`, textShadow: "none", whiteSpace: "normal" }}>
      {led.length ? led.map((l) => {
        const f = faceOf(l.code), ink = INK[l.state];
        return (
          <span key={l.code} data-note-led={l.state} style={{ display: "flex", alignItems: "baseline", gap: 5, minWidth: 0 }}>
            <button type="button" data-note-taker={l.code} disabled={!f.id} title={f.id ? `Show ${l.code}` : l.code} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); if (f.id) jumpToPane(f.id); }}
              style={{ flex: "none", padding: 0, border: 0, background: "transparent", font: "inherit", fontWeight: 800, color: ink, cursor: f.id ? "pointer" : "default" }}>{f.icon} {l.code}</button>
            <span data-note-led-words="" style={{ minWidth: 0, color: l.state === "working" ? INK.working : "#e9e4f7", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", overflowWrap: "anywhere" }}>
              {l.state === "working" ? `is on it${l.words ? `: ${l.words}` : ""}` : l.words}
            </span>
            {l.pr ? <a data-note-led-change={l.pr} href={`${REPO}${l.pr}`} target="_blank" rel="noreferrer" title="Open the change" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} style={{ flex: "none", color: ink, textDecoration: "underline dotted" }}>{LED_WORD[l.state] === "live" ? "live" : "change"} ↗</a> : null}
          </span>
        );
      }) : <span data-note-led="wait" style={{ color: "#8f899e" }}>{waitWords(w, to)}</span>}
      {card}
    </span>
  );
}

/** The whole of it, beside the panel, while the pointer is on the note (the row that holds these lines: `data-led-row`). */
function useLedCard(me: React.RefObject<HTMLSpanElement | null>, led: readonly NoteLed[], faceOf: (code: string) => Face) {
  const [at, setAt] = React.useState<{ left: number; top: number } | null>(null);
  const some = led.some((l) => l.words);
  React.useEffect(() => {
    const row = me.current?.closest<HTMLElement>("[data-led-row]") ?? me.current;
    if (!row || !some) { setAt(null); return; }
    const show = () => {
      const r = row.getBoundingClientRect(), panel = row.closest("[data-agents-left]")?.getBoundingClientRect();
      const left = (panel?.right ?? r.right) + 10;
      setAt({ left: Math.max(8, Math.min(left, window.innerWidth - 348)), top: Math.max(8, Math.min(r.top, window.innerHeight - 60 - led.length * 90)) });
    };
    const hide = () => setAt(null);
    row.addEventListener("mouseenter", show); row.addEventListener("mouseleave", hide); window.addEventListener("blur", hide); window.addEventListener("scroll", hide, true);
    return () => { row.removeEventListener("mouseenter", show); row.removeEventListener("mouseleave", hide); window.removeEventListener("blur", hide); window.removeEventListener("scroll", hide, true); };
  }, [me, some, led.length]);
  if (!at || typeof document === "undefined") return null;
  return createPortal(
    <div data-note-led-card="" role="tooltip" style={{ position: "fixed", left: at.left, top: at.top, width: 340, zIndex: 2147482000, pointerEvents: "none", display: "flex", flexDirection: "column", gap: 8, padding: "9px 12px", borderRadius: 10, background: "#0a0d16", border: "1px solid rgba(160,170,200,.45)", boxShadow: "0 16px 40px rgba(0,0,0,.6)", font: `500 12.5px/1.45 ${SANS}`, color: "#f1edfb" }}>
      {led.map((l) => (
        <div key={l.code}>
          <div style={{ display: "flex", gap: 6, alignItems: "baseline", fontWeight: 800, color: INK[l.state] }}><span>{faceOf(l.code).icon} {l.code}</span><span style={{ fontSize: 11, fontWeight: 700 }}>{LED_WORD[l.state]}</span></div>
          {l.words ? <div style={{ overflowWrap: "anywhere" }}>{l.words}</div> : null}
          {l.doc || l.pr ? <div style={{ fontSize: 11, color: "#a9b6c8" }}>{[l.doc ? `📄 ${l.doc}` : "", l.pr ? `change ${l.pr}` : ""].filter(Boolean).join(" · ")}</div> : null}
        </div>
      ))}
    </div>, document.body);
}
