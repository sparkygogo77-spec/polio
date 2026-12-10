"use client";
/**
 * 🎯 MARK3D: the side of the Models view. The meter (which angles were looked at and marked from, how deep the
 * mark-up is, and at most three nudges), every correction as its line J types in, and Send: one press
 * `markup-model` through the Helper, like Mark up's. Nothing blocks a send; the nudges only ask.
 *
 * ✏️ MARKBOX (J, 28 Nov 2026: "I also need this markup box im using to be formatted in the box along the bottom try to
 * remain as slim as possible, put the console on the area under the model box"): on a model in view on the board the
 * panel is one slim bar along the bottom of the model box, just over its play bar: undo, the mark's own words, stretch
 * along x / y / z, a colour, Send. The marks' lines sit in the coordinator's terminal, or under the model box when no
 * coordinator box is on screen; never over the model.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Send, Undo2, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { ownWords, STOPS } from "./correction";
import type { Mark3d } from "./session";
import { letterOf, setNoteInk, useInk, useNoteBase } from "../noteInks";
import { keepKeys, ModelLines } from "./ModelLines";
import { ModelCube } from "./ModelCube";
import { markPictures } from "./markPictures";

const LIVE_BUILDER = "https://polio-two.vercel.app";

async function post(body: unknown): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 30_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (r.ok && j?.ok) return "";
    return r.status === 403 ? "Not saved: the Helper on your PC is older than this Builder. It takes model mark-ups once it is updated." : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch {
    if (window.location.origin !== LIVE_BUILDER) return "Not saved: the Helper takes presses from the live Builder only.";
    return "Not saved: the Helper isn't running, or is older than this Builder. Start it from the dock's Helper tab, then press again.";
  } finally { clearTimeout(timer); }
}

const ANGLE_WORD: Record<(typeof STOPS)[number], string> = { front: "Front", back: "Back", left: "Left", right: "Right", top: "Top", "three-quarter": "¾" };

/**
 * The model board's own panel (`[data-model-board-markup]`, FloatModels) laid as one slim bar along the bottom of the
 * model box, over its play bar (same width), its title and help line folded away, the play bar no longer cut short.
 * 🗺 MINIMAP: both stop short of the behaviour pane when it is open (`--mark-right`), as Mark up no longer hides it.
 */
const SLIM_CSS = `
[data-model-board-markup]{top:auto!important;bottom:46px!important;left:12px!important;right:var(--mark-right,12px)!important;width:auto!important;max-width:900px;margin-inline:auto;flex-direction:row!important;flex-wrap:wrap!important;align-items:center!important;gap:4px 6px!important;padding:3px 6px!important;overflow:visible!important;height:auto!important;max-height:none}
[data-model-board-markup]>header,[data-model-board-markup]>p{display:none!important}
[data-model-board-markup]>[data-mark-statuses]{flex:1 1 100%!important;flex-wrap:wrap!important;min-width:0}
[data-model-board-markup]>[data-mark3d-panel]{flex:0 1 auto!important;min-width:0}
[data-model-board-markup]>textarea{min-height:0!important;height:26px!important;flex:1 1 320px;min-width:min(320px,100%);resize:none;padding:4px 6px!important;font-size:11.5px!important;line-height:16px;overflow:hidden;white-space:nowrap}
[data-model-board-foot]{right:var(--mark-right,12px)!important}
`;



/** Undo, the note's words, colour: the slim bar's tools for the note that is on.
 *  ✏️ MARKUP3 (J, 8 Dec 17:37: "delete the xyz buttons they dont work and instead i want all the controls to be dynamic on
 *  the models itself"): the x / y / z stretch keys are gone from this bar.
 *  ✏️ MARKUP3 (J, 8 Dec 19:58: "one prompt that I can turn into multiple notes with shift enter only … COLOR MATCHING
 *  EVERYTHING, font, markup stroke color, move outline highlight box glow color"): one box; Shift+Enter starts the next
 *  note in the next colour (the next drawing is its); the words, the caret, the edge and the glow wear the note's colour;
 *  while J types, every note so far stacks upward out of the bar, each in its colour (`NoteStack`). */
function Tools({ session }: { session: Mark3d }) {
  const n = session.current;
  const waiting = session.noteNext;
  const c = !waiting && n !== null ? session.get(n) : undefined;
  useInk();
  const base = useNoteBase((s) => s.marks);
  const ink = waiting ? session.nextColour() : c ? session.inkOf(c.n) : "#9aa6b8";
  const [typing, setTyping] = React.useState(false);
  const box = React.useRef<HTMLInputElement>(null);
  const live = waiting || !!c;
  const mp = markPictures(session, c);
  return (
    <>
      <button type="button" data-mark3d-undo="" aria-label="Undo the last stroke (a joined line comes apart first)" title="Undo the last stroke: a joined line comes apart first"
        disabled={!session.corrections.length} onClick={() => session.undo()}
        className="tactile inline-flex size-6 shrink-0 items-center justify-center rounded-md text-white disabled:opacity-40" style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}><Undo2 className="size-3.5" /></button>
      <span className="inline-flex shrink-0" title={c ? `Note ${c.n}` : waiting ? "The next note: draw for it" : "No mark yet"} style={{ borderRadius: 4, boxShadow: live ? `0 0 0 1.5px ${ink}` : undefined, padding: 1 }}><ModelCube size={16} /></span>
      <input ref={box} data-mark3d-box={c?.n ?? (waiting ? "next" : "")} data-mark3d-ink={ink} disabled={!live} value={waiting ? session.pendingWords : c ? ownWords(c) : ""} maxLength={500}
        placeholder={waiting ? "the next note: type, then draw for it" : c ? "what to change here (Shift+Enter: next note)" : "draw on the model first"}
        aria-label={waiting ? "The next note" : c ? `What to change at note ${c.n}` : "Draw on the model first"}
        onChange={(e) => { if (waiting) session.setPendingWords(e.target.value); else if (c) session.setWords(c.n, e.target.value); }}
        onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); session.nextNote(); } }}
        onKeyUp={keepKeys.onKeyUp} onKeyPress={keepKeys.onKeyPress} {...mp.field}
        className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[12px] outline-none disabled:opacity-60"
        style={{ height: 26, color: live ? ink : "#fff", caretColor: ink, border: `1px solid ${live ? `${ink}aa` : "rgba(255,255,255,.2)"}`, boxShadow: live ? `0 0 8px ${ink}66, inset 0 0 6px ${ink}22` : undefined, textShadow: live ? `0 0 6px ${ink}55` : undefined }} />
      {mp.row}
      {typing ? <NoteStack session={session} from={box.current} /> : null}
      {/* 📝 NOTES (J, 10 Dec: "let me change the note font colors … this spectrum color thing doesnt do nothing"): the
          spectrum is the note's own colour now: a pick changes this letter's colour everywhere (words, stroke, stack). */}
      {live ? (() => {
        const n = c ? c.n : session.upcoming;
        const l = letterOf(base + n - 1);
        return (
          <label data-mark3d-colour={l} data-mark3d-ink={ink} title={`Note ${l}'s colour: pick another (kept for every note ${l})`}
            className="tactile relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md"
            style={{ background: `conic-gradient(${ink} 0 25%, #ff4d4d 25%, #ffd23f, #3ddc6a, #3fb6ff, #c38bff, #ff4d4d)`, border: `1px solid ${ink}`, color: "#04121c", font: "900 10px/1 ui-monospace, Menlo, Consolas, monospace" }}>
            <span aria-hidden style={{ position: "relative", padding: "1px 2px", borderRadius: 3, background: ink }}>{l}</span>
            <input type="color" data-mark3d-colour-input="" aria-label={`Colour of note ${l}`} value={ink} onChange={(e) => { setNoteInk(base + n - 1, e.target.value); session.recolour(); }} {...keepKeys}
              className="absolute inset-0 size-full cursor-pointer opacity-0" />
          </label>
        );
      })() : null}
    </>
  );
}

/**
 * ✏️ MARKUP3 (J, 8 Dec 19:58: "extend the box upward when im typing in it … like our box in the cpanel currently does,
 * except make the box extend upward outside of the pane, onto the nebula and whatever is above it when its open to
 * showcase all the color coded notes"): the C-Panel's dark box, grown up out of the bar over whatever is above it
 * (drawn on the page's top layer so no pane clips it), one line per note in its own colour, the note being written lit.
 */
function NoteStack({ session, from }: { session: Mark3d; from: HTMLElement | null }) {
  const [at, setAt] = React.useState<DOMRect | null>(null);
  React.useLayoutEffect(() => { if (from) setAt(from.getBoundingClientRect()); }, [from, session.corrections.length]);
  if (!at || typeof document === "undefined") return null;
  const base = useNoteBase((s) => s.marks);
  const notes = session.corrections.map((c) => ({ n: c.n, ink: session.inkOf(c.n), words: ownWords(c), on: !session.noteNext && c.n === session.current }));
  if (session.noteNext) notes.push({ n: notes.length ? notes[notes.length - 1]!.n + 1 : 1, ink: session.nextColour(), words: session.pendingWords, on: true });
  if (!notes.length) return null;
  return createPortal(
    <ol data-mark3d-note-stack={notes.length} aria-label="Your notes on the model, one colour each"
      style={{ position: "fixed", left: at.left, bottom: window.innerHeight - at.top + 4, width: Math.max(at.width, 260), maxHeight: Math.max(120, at.top - 16), overflowY: "auto", zIndex: 95, listStyle: "none", margin: 0, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 3, borderRadius: 10, background: "rgba(10,6,20,.94)", border: "1px solid rgba(190,200,255,.28)", boxShadow: "0 -8px 24px rgba(0,0,0,.45)", fontFamily: "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace", fontSize: 12.5, lineHeight: 1.4, pointerEvents: "none" }}>
      {notes.map((x) => (
        <li key={x.n} data-mark3d-note={x.n} data-mark3d-note-ink={x.ink} style={{ display: "flex", gap: 6, color: x.ink, textShadow: `0 0 6px ${x.ink}55`, opacity: x.on ? 1 : 0.78 }}>
          <b data-mark3d-note-letter={letterOf(base + x.n - 1)} style={{ flex: "none", minWidth: 14, textAlign: "right", fontWeight: 900 }}>{letterOf(base + x.n - 1)}</b>
          <span style={{ minWidth: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontWeight: x.on ? 700 : 500 }}>{x.words || (x.on ? "…" : "(no words yet)")}</span>
        </li>
      ))}
    </ol>,
    document.body,
  );
}

/** Whether a coordinator's message box is on screen (then the marks' lines are in its terminal). */
function useCoordOnScreen(): boolean {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const look = () => setOn([...document.querySelectorAll("[data-void-input]")].some((f) => { const r = f.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight; }));
    look();
    const t = setInterval(look, 500);
    return () => clearInterval(t);
  }, []);
  return on;
}

/** The marks' lines under the model box (no coordinator box on screen): below it if there is room, else on its floor beside nothing it covers. */
function UnderBox({ session, from }: { session: Mark3d; from: HTMLElement | null }) {
  const [at, setAt] = React.useState<{ left: number; top: number; width: number; under: boolean } | null>(null);
  React.useEffect(() => {
    if (!from) return;
    const look = () => {
      const box = from.closest("[data-float-model]")?.getBoundingClientRect();
      const bar = from.getBoundingClientRect();
      if (!box) return;
      const room = window.innerHeight - box.bottom;
      const next = room >= 60 ? { left: box.left, top: box.bottom + 4, width: box.width, under: true } : { left: bar.left, top: bar.top, width: bar.width, under: false };
      setAt((was) => (was && was.left === next.left && was.top === next.top && was.width === next.width && was.under === next.under ? was : next));
    };
    look();
    const t = setInterval(look, 300);
    return () => clearInterval(t);
  }, [from]);
  if (!at || !session.corrections.length) return null;
  return createPortal(
    <div data-mark3d-under={at.under ? "below" : "floor"} onPointerDown={(e) => e.stopPropagation()} data-markup-pass=""
      style={{ position: "fixed", left: at.left, width: at.width, ...(at.under ? { top: at.top } : { top: at.top - 6, transform: "translateY(-100%)" }), maxHeight: at.under ? Math.max(60, window.innerHeight - at.top - 8) : 120, overflowY: "auto", zIndex: 95, padding: "4px 8px", borderRadius: 8, background: "rgba(8,6,14,.92)", border: "1px solid rgba(255,255,255,.16)" }}>
      <ModelLines sessions={[session]} />
    </div>,
    document.body,
  );
}

export function Mark3dPanel({ session, note, onSent, shape }: { session: Mark3d; note: string; onSent: () => void; /** 🖼 PROMPTPICS: the note box's pictures ride on the press. */ shape?: (body: Record<string, unknown>) => Record<string, unknown> }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [host, setHost] = React.useState<HTMLDivElement | null>(null);
  const slim = !!host?.closest("[data-model-board-markup]");
  const coordOn = useCoordOnScreen();
  const m = session.meter();
  const cs = session.corrections;

  React.useEffect(() => { if (said && cs.length) setSaid(""); }, [cs.length]);
  /* The play bar may wrap to two rows: the bar sits just over it, whatever its height. */
  React.useEffect(() => {
    const aside = slim ? host?.closest<HTMLElement>("[data-model-board-markup]") : null;
    const foot = aside?.parentElement?.querySelector<HTMLElement>("[data-model-board-foot]");
    if (!aside || !foot) return;
    const fit = () => aside.style.setProperty("bottom", `${8 + foot.offsetHeight + 4}px`, "important");
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(foot);
    return () => ro?.disconnect();
  }, [slim, host]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!cs.length || busy) return;
    setBusy(true);
    setSaid("Saving…");
    try {
      const made = await session.payload(note);
      const body = shape ? (shape(made as Record<string, unknown>) as typeof made) : made;
      (window as unknown as { __mark3dLastPress?: unknown }).__mark3dLastPress = body;
      const r = await post(body);
      if (r) { setSaid(r); return; }
      /* 🗂 QCARDS: the small Mark up number on this model's answer in the Lanterns boxes. */
      window.dispatchEvent(new CustomEvent("polio:markup-model", { detail: { name: (body as { model?: { name?: string } }).model?.name ?? "" } }));
      setSaid(`Sent ${cs.length}: the coordinator passes ${cs.length === 1 ? "it" : "them"} to the Blender chat.`);
      session.clear();
      onSent();
    } finally { setBusy(false); }
  };

  if (slim || !host) {
    return (
      <div ref={setHost} data-mark3d-panel="" data-mark3d-slim="" data-mark3d-list={cs.length} className="flex min-w-0 flex-1 items-center gap-1" style={{ height: 30 }}>
        <style>{SLIM_CSS}</style>
        <Tools session={session} />
        <button type="button" data-mark3d-send={cs.length} disabled={!cs.length || busy} onClick={() => void send()} title={said || "Send the marks, their pictures and cameras to the coordinator"}
          className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-2 text-[11.5px] font-bold disabled:opacity-50" style={{ height: 26, color: "#120814", background: "#ffd23f" }}>
          <Send className="size-3.5" />{cs.length ? `Send ${cs.length}` : "Send"}
        </button>
        <button type="button" data-mark3d-close="" aria-label="Close Mark up (Esc)" title="Close (Esc)" className="inline-flex size-5 shrink-0 items-center justify-center rounded text-white/70 hover:bg-white/10"
          onClick={() => host?.closest("[data-model-board-markup]")?.querySelector<HTMLButtonElement>("[data-model-board-markup-close]")?.click()}><X className="size-3.5" /></button>
        {said ? <span data-mark3d-said="" role="status" className="absolute left-2 text-[11px] text-white/80" style={{ bottom: "calc(100% + 4px)" }}>{said}</span> : null}
        {coordOn ? null : <UnderBox session={session} from={host} />}
      </div>
    );
  }

  return (
    <div ref={setHost} className="flex flex-col gap-2" data-mark3d-panel="">
      {/* The meter: angles, depth, nudges. */}
      <div className="flex flex-col gap-1 rounded-md border border-border p-2" data-mark3d-meter={m.score}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-fg">Depth</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded bg-elevated" aria-hidden>
            <div className="h-full rounded bg-accent transition-[width]" style={{ width: `${m.score}%` }} />
          </div>
          <span className="text-xs tabular-nums text-fg-muted">{m.score}%</span>
        </div>
        <div className="flex flex-wrap gap-1" aria-label="Angles looked at and marked">
          {STOPS.map((s) => (
            <span key={s} data-mark3d-angle={s} data-state={m.angles[s]} title={m.angles[s] === "marked" ? "marked from here" : m.angles[s] === "looked" ? "looked at, nothing marked from here" : "not looked at yet"}
              className="rounded px-1.5 py-0.5 text-[11px]"
              style={m.angles[s] === "marked" ? { background: "var(--accent)", color: "var(--accent-fg)" } : m.angles[s] === "looked" ? { border: "1px solid var(--accent)", color: "var(--fg)" } : { border: "1px dashed var(--border-strong, #666)", color: "var(--fg-muted)" }}>
              {ANGLE_WORD[s]}
            </span>
          ))}
        </div>
        {m.nudges.length > 0 && (
          <ul className="flex flex-col gap-0.5" data-mark3d-nudges="">
            {m.nudges.map((t) => <li key={t} className="text-[11.5px] text-[#d9a400] dark:text-[#ffd23f]">{t}</li>)}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-1 rounded-md p-1" style={{ background: "rgba(10,6,20,.85)" }}><Tools session={session} /></div>
      <div data-mark3d-list={cs.length}><ModelLines sessions={[session]} /></div>
      <Button size="sm" variant="primary" disabled={!cs.length || busy} onClick={() => void send()} data-mark3d-send={cs.length} title="Save the corrections, their pictures and cameras for the coordinator">
        <Send />
        {cs.length ? `Send ${cs.length} to the coordinator` : "Send to the coordinator"}
      </Button>
      {said && <p className="text-xs text-fg-muted" data-mark3d-said="">{said}</p>}
    </div>
  );
}
