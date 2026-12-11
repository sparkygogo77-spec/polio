"use client";
/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "im still waiting on the feature where i paste an image into theworkspace and it comes up
 * as an editable image over the existing workspace (darkened, not a whole new page) should be able to request gemini and
 * the prompting for the image should be done through here and when its open it should be added to the prompt and
 * removing it would remove it from my workspace and discard").
 * 🖼 PASTEPIC3 (J, 11 Dec 2026: "this subinterface should be a one that opens over whatever is under it not its own page
 * … i plan to draw, copy the image into the prompt and close it usually" · "as a pasted picture the drawing settings
 * should already be up, theothers are useless just sstraight into it … i only want the paste one and to fix it up").
 *
 * The one picture editor. A paste in the workspace opens it on the picture; Draw (top bar, Home, the command) opens it
 * on blank paper. Either way it opens over whatever is under it, dark behind, never its own page, and the drawing tools
 * are up at once: pen, eraser, line, arrow, box, circle, text, colours, sizes, undo, redo, clear (the Draw pad's).
 *
 *   - While open it is in the prompt (the message box carries the step in view, marks drawn in).
 *   - ✓ Done puts it in the message box at the caret as a picture of its own and closes; ⧉ Copy puts it on the
 *     clipboard; ✕ Remove discards it (Delete).
 *   - Ask Gemini (the line under it) sends the picture in view with the words; the answer is the next step.
 *   - Everything it uses is its own: its keys (tool letters, Ctrl+Z / Ctrl+Y, Delete) stop here while it is open.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Circle, Copy, Eraser, Minus, MoveUpRight, Pencil, Redo2, Square, Trash2, Type, Undo2, X } from "lucide-react";
import { LAYERS } from "@/core/layers";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { COLOURS, SIZES, TOOLS, blank, fontPx, paint, paintOne, worthKeeping, type Mark, type Pt, type Tool } from "@/features/drawpad/sketch";
import { roomNow, type Room } from "./room";
import {
  addMark, asked, canRedo, canUndo, clearMarks, currentStep, discardPastePic, flatten, openPastePic, redoStep, restorePastePic, showStep, undoStep, usePastePic, wholeForGemini,
} from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", LIT = "#7fd3ff", BAN = "#facc15", GOOD = "#3ddc84", BAD = "#ff8a9a";
const EDGE = "rgba(127,211,255,.55)";
const btn: React.CSSProperties = { height: 28, minWidth: 28, padding: "0 9px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, cursor: "pointer", whiteSpace: "nowrap", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 };
const ICON: Record<Tool, React.ComponentType<{ size?: number }>> = { pen: Pencil, eraser: Eraser, line: Minus, arrow: MoveUpRight, rect: Square, ellipse: Circle, text: Type };
/** The event the message box listens for: `detail.file` goes in at the caret, and it sets `detail.taken`. */
export const TO_PROMPT = "pastepic:to-prompt";

type NanoRun = { id: string; state: "waiting" | "working" | "done" | "failed"; step?: string; pictures: string[]; text?: string; error?: string };
async function nano(path: string, body?: unknown, waitMs = 20_000): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/nano${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: stop.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: r.status === 404 ? "the Helper on your PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
    return j;
  } catch { return { ok: false, error: stop.signal.aborted ? "the Helper took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}
const nanoPic = (p: string) => `${HELPER_ORIGIN}/ext/nano/pic?p=${encodeURIComponent(p)}`;
const typing = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
/** The words waiting in the message box, if any. */
const boxWords = () => (document.querySelector<HTMLTextAreaElement>("[data-void-text-input]")?.value ?? "").replace(/\[pic \d+\]/g, "").trim();

export function PastePic() {
  const steps = usePastePic((s) => s.steps);
  const at = usePastePic((s) => s.at);
  const paper = usePastePic((s) => s.paper);
  const inPrompt = usePastePic((s) => !!s.pic);
  const undoable = usePastePic(canUndo);
  const redoable = usePastePic(canRedo);
  const step = steps[at];
  const [room, setRoom] = React.useState<Room | null>(null);
  const [tool, setTool] = React.useState<Tool>("pen");
  const [colour, setColour] = React.useState(COLOURS[1]!);
  const [width, setWidth] = React.useState(SIZES[1]!);
  const [live, setLive] = React.useState<Mark | null>(null);
  const [text, setText] = React.useState<{ at: Pt; screen: Pt; text: string } | null>(null);
  const [words, setWords] = React.useState("");
  const [said, setSaid] = React.useState<{ text: string; bad?: boolean } | null>(null);
  const [asking, setAsking] = React.useState<string | null>(null);
  const [needsWindow, setNeedsWindow] = React.useState(false);
  const stage = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState({ w: 0, h: 0 });
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const alive = React.useRef(true);
  const open = !!step;
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  /** The picture's own pixels per screen pixel (never under 1: the picture is never shown bigger than it is). */
  const k = step && fit.w ? step.w / fit.w : 1;

  React.useEffect(() => { alive.current = true; void restorePastePic(); return () => { alive.current = false; }; }, []);
  /* Blank paper draws in white; a pasted picture in red, to stand out on a screenshot. */
  React.useEffect(() => { if (open) setColour(paper ? COLOURS[0]! : COLOURS[1]!); }, [open, paper]);

  /* The workspace's pixels, kept current (the C-Panel folds and stretches). */
  React.useEffect(() => {
    if (!open) return;
    const look = () => setRoom((was) => { const r = roomNow(); return was && was.left === r.left && was.top === r.top && was.width === r.width && was.height === r.height ? was : r; });
    look();
    const t = window.setInterval(look, 300);
    window.addEventListener("resize", look);
    return () => { window.clearInterval(t); window.removeEventListener("resize", look); };
  }, [open]);

  /* The picture as big as its room allows, never bigger than its own pixels. */
  React.useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !step) return;
    const size = () => {
      const r = el.getBoundingClientRect();
      const s = Math.min(1, r.width / step.w, r.height / step.h);
      const w = Math.max(1, Math.floor(step.w * s)), h = Math.max(1, Math.floor(step.h * s));
      setFit((f) => (f.w === w && f.h === h ? f : { w, h }));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, [step, room, steps.length]);

  /* The marks of the step in view, and the one being drawn, over the picture. */
  React.useEffect(() => {
    const el = canvas.current;
    if (!el || !step || !fit.w) return;
    const W = Math.round(fit.w * dpr), H = Math.round(fit.h * dpr);
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
    const g = el.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(dpr / k, 0, 0, dpr / k, 0, 0);
    paint(g, step.ink.marks);
    if (live) paintOne(g, live);
  }, [step, live, fit, dpr, k]);

  const typed = React.useRef(text);
  typed.current = text;
  const finishText = React.useCallback(() => {
    const t = typed.current;
    typed.current = null;
    if (t && t.text.trim()) addMark({ kind: "text", color: colour, size: (fontPx(width) * k - 12) / 1.6, at: t.at, text: t.text });
    setText(null);
  }, [colour, width, k]);

  /* Its own keys while it is open (never while typing): the tools' letters, Undo, Redo, Delete. */
  React.useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const c = e.key.toLowerCase();
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.key === "Delete") { stop(); discardPastePic(); return; }
      if ((e.ctrlKey || e.metaKey) && c === "z") { stop(); if (e.shiftKey) redoStep(); else undoStep(); return; }
      if ((e.ctrlKey || e.metaKey) && c === "y") { stop(); redoStep(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const hit = TOOLS.find((x) => x.key === c);
      if (hit) { stop(); setTool(hit.id); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open]);
  React.useEffect(() => { if (!open) { setSaid(null); setAsking(null); setWords(""); setNeedsWindow(false); setLive(null); setText(null); setTool("pen"); } }, [open]);

  /* Drawing, in the picture's own pixels. */
  const spot = (e: React.PointerEvent): { img: Pt; screen: Pt } => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left)), y = Math.max(0, Math.min(r.height, e.clientY - r.top));
    return { img: [Math.round(x * k * 10) / 10, Math.round(y * k * 10) / 10], screen: [x, y] };
  };
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || !step) return;
    e.preventDefault();
    const p = spot(e);
    if (tool === "text") { if (text) finishText(); else setText({ at: p.img, screen: p.screen, text: "" }); return; }
    if (text) finishText();
    e.currentTarget.setPointerCapture(e.pointerId);
    const size = (tool === "eraser" ? width * 2 : width) * k;
    setLive(tool === "pen" || tool === "eraser" ? { kind: tool, color: colour, size, pts: [p.img] } : { kind: tool, color: colour, size, a: p.img, b: p.img });
  };
  const move = (e: React.PointerEvent) => {
    if (!live) return;
    const p = spot(e).img;
    setLive((m) => (!m ? m : m.kind === "pen" || m.kind === "eraser" ? { ...m, pts: [...m.pts, p] } : "b" in m ? { ...m, b: p } : m));
  };
  const up = () => { if (live) { if (worthKeeping(live)) addMark(live); setLive(null); } };

  /** The picture in view with its marks, as a file. */
  const asFile = async (): Promise<File | null> => {
    const cur = currentStep();
    const blob = cur ? await flatten(cur) : null;
    return blob ? new File([blob], paper ? "drawing.png" : "pasted-picture.png", { type: blob.type || "image/png" }) : null;
  };
  const copy = async (): Promise<boolean> => {
    if (text) finishText();
    const f = await asFile();
    if (!f) return false;
    try {
      const png = f.type === "image/png" ? f : await new Promise<Blob>((ok, no) => { createImageBitmap(f).then((b) => { const c = document.createElement("canvas"); c.width = b.width; c.height = b.height; c.getContext("2d")!.drawImage(b, 0, 0); c.toBlob((x) => (x ? ok(x) : no(new Error("png"))), "image/png"); }, no); });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setSaid({ text: "Copied: paste it wherever you want it (Ctrl+V)." });
      return true;
    } catch { setSaid({ text: "This browser would not copy the picture: use ✓ Done to put it in your message box.", bad: true }); return false; }
  };
  /* ✓ Done: into the message box at the caret, as a picture of its own, and the editor closes. */
  const done = async () => {
    if (text) finishText();
    await new Promise((r) => window.setTimeout(r, 0));
    const f = await asFile();
    if (!f) return;
    const detail = { file: f, taken: false };
    window.dispatchEvent(new CustomEvent(TO_PROMPT, { detail }));
    if (detail.taken) { discardPastePic(); return; }
    /* No message box on this screen: the clipboard holds it instead. */
    if (await copy()) discardPastePic();
  };

  /* Gemini, with the picture in view; its answer is the next step. */
  const ask = async () => {
    const cur = currentStep();
    const prompt = words.trim() || boxWords();
    if (!cur || asking) return;
    if (!prompt) { setSaid({ text: "Type what Gemini should do with the picture (here, or in your message box).", bad: true }); return; }
    setAsking("sending the picture"); setSaid(null); setNeedsWindow(false);
    const pic = await wholeForGemini(cur);
    if (!pic) { setAsking(null); setSaid({ text: "This picture could not be read to send.", bad: true }); return; }
    const first = usePastePic.getState().asks === 0;
    const j = await nano("/make", { prompt, fresh: first, pictures: [pic] }, 120_000);
    if (!j.ok || typeof j.id !== "string") { setAsking(null); setSaid({ text: `Not sent to Gemini: ${j.error ?? "no answer"}.`, bad: true }); return; }
    asked();
    const id = j.id, end = Date.now() + 6 * 60_000;
    setAsking("Gemini is working");
    for (;;) {
      await new Promise((r) => window.setTimeout(r, 2000));
      if (!alive.current || !usePastePic.getState().steps.length) return;
      const st = await nano("");
      const all = [st.now, ...(Array.isArray(st.waiting) ? st.waiting : []), ...(Array.isArray(st.runs) ? st.runs : [])] as (NanoRun | null)[];
      const run = all.find((r) => r?.id === id);
      if (st.ok && st.signedIn === false) setNeedsWindow(true);
      if (run?.state === "working" || run?.state === "waiting") setAsking(run.state === "waiting" ? "waiting its turn at Gemini" : `Gemini: ${run.step ?? "working"}`);
      if (run?.state === "failed") { setAsking(null); setNeedsWindow(true); setSaid({ text: `Gemini did not answer: ${run.error ?? "no reason given"}.`, bad: true }); return; }
      if (run?.state === "done") {
        if (!run.pictures.length) { setAsking(null); setSaid({ text: run.text ? `Gemini sent words, no picture: ${run.text.slice(0, 200)}` : "Gemini sent no picture back.", bad: true }); return; }
        const before = usePastePic.getState().steps.length;
        let got = 0;
        for (const p of run.pictures) {
          const blob = await fetch(nanoPic(p), { cache: "no-store" }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
          if (blob && (await openPastePic(blob, `Gemini: ${prompt.slice(0, 80)}`))) got++;
        }
        setAsking(null);
        if (!got) { setSaid({ text: "Gemini's picture could not be fetched from the Helper.", bad: true }); return; }
        if (got > 1) showStep(before);
        setWords("");
        setSaid({ text: got > 1 ? `Gemini sent ${got} pictures: they are the last ${got} steps.` : "Gemini's picture is in view (and in your prompt). Undo goes back to yours." });
        return;
      }
      if (Date.now() > end) { setAsking(null); setSaid({ text: "Gemini took more than six minutes: its answer, if it comes, is in 🍌 Nano Banana.", bad: true }); return; }
    }
  };
  const showWindow = async () => { setSaid({ text: "Bringing Gemini's window forward…" }); const j = await nano("/open", { show: true }, 60_000); setSaid(j.ok ? { text: String(j.says ?? "Gemini's window is open: sign in there once.") } : { text: `Not opened: ${j.error}.`, bad: true }); };

  if (!open || !room || typeof document === "undefined") return null;
  const lit = (on: boolean): React.CSSProperties => (on ? { background: LIT, color: "#04121c", borderColor: LIT } : {});
  const sep = <span aria-hidden style={{ width: 1, height: 20, background: "rgba(255,255,255,.18)", margin: "0 3px", flex: "none" }} />;
  return createPortal(
    <section data-pastepic="" data-pastepic-steps={steps.length} data-pastepic-at={at} data-pastepic-paper={paper ? "1" : "0"} data-pastepic-marks={step.ink.marks.length} role="dialog"
      aria-label={paper ? "Drawing, over your workspace" : "The picture you pasted, over your workspace"}
      className="fixed flex flex-col" style={{ zIndex: LAYERS.pasteup - 1, left: room.left, top: room.top, width: room.width, height: room.height, boxSizing: "border-box", padding: 12, gap: 8, background: "rgba(4,2,10,.82)", backdropFilter: "blur(1.5px)", color: INK, fontSize: 12 }}>
      <header data-pastepic-head="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 5 }}>
        <b style={{ fontSize: 13, marginRight: 2 }}>{paper ? "✏ Drawing" : "🖼 Pasted picture"}</b>
        <span data-pastepic-in-prompt={inPrompt ? "1" : "0"} title="While this picture is open it goes with what you send from the message box" className="rounded-full px-2"
          style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: inPrompt ? GOOD : DIM, flex: "none" }}>{inPrompt ? "in your prompt" : "reading…"}</span>
        {sep}
        <span data-pastepic-tools="" className="flex flex-wrap items-center" style={{ gap: 3 }}>
          {TOOLS.map((x) => {
            const I = ICON[x.id];
            return <button key={x.id} type="button" data-pastepic-tool={x.id} aria-pressed={tool === x.id} aria-label={x.label} title={`${x.label} (${x.key.toUpperCase()})`} style={{ ...btn, padding: 0, ...lit(tool === x.id) }} onClick={() => { if (text) finishText(); setTool(x.id); }}><I size={15} /></button>;
          })}
          {sep}
          {COLOURS.map((c) => <button key={c} type="button" data-pastepic-ink={c} aria-label={`Colour ${c}`} aria-pressed={colour === c} onClick={() => setColour(c)} style={{ width: 18, height: 18, borderRadius: 99, background: c, border: colour === c ? `2px solid ${LIT}` : "1px solid rgba(255,255,255,.5)", boxShadow: colour === c ? "0 0 0 2px #04020a" : undefined, cursor: "pointer", padding: 0, flex: "none" }} />)}
          <input type="color" aria-label="Any colour" title="Any colour" data-pastepic-any="" value={colour} onChange={(e) => setColour(e.target.value)} style={{ width: 22, height: 22, padding: 0, border: "none", background: "transparent", cursor: "pointer", flex: "none" }} />
          {sep}
          {SIZES.map((s) => <button key={s} type="button" data-pastepic-size={s} aria-pressed={width === s} aria-label={`Size ${s}`} title={`Size ${s}`} style={{ ...btn, padding: 0, ...lit(width === s) }} onClick={() => setWidth(s)}><span style={{ width: Math.min(16, s + 2), height: Math.min(16, s + 2), borderRadius: 99, background: "currentColor" }} /></button>)}
          {sep}
          <button type="button" data-pastepic-undo="" aria-label="Undo" disabled={!undoable} title="Undo: the last mark, then the step before (Ctrl+Z)" style={{ ...btn, padding: 0, opacity: undoable ? 1 : 0.4 }} onClick={() => undoStep()}><Undo2 size={15} /></button>
          <button type="button" data-pastepic-redo="" aria-label="Redo" disabled={!redoable} title="Redo (Ctrl+Y)" style={{ ...btn, padding: 0, opacity: redoable ? 1 : 0.4 }} onClick={() => redoStep()}><Redo2 size={15} /></button>
          <button type="button" data-pastepic-clear="" aria-label="Clear the marks" disabled={blank(step.ink.marks)} title="Clear the marks on this picture (Undo brings them back)" style={{ ...btn, padding: 0, opacity: blank(step.ink.marks) ? 0.4 : 1 }} onClick={() => clearMarks()}><Trash2 size={15} /></button>
        </span>
        <span className="ml-auto flex items-center" style={{ gap: 5 }}>
          <button type="button" data-pastepic-copy="" title="Copy the picture with your marks (to paste anywhere)" style={btn} onClick={() => void copy()}><Copy size={14} />Copy</button>
          <button type="button" data-pastepic-done="" title="Done: put it in your message box as a picture, and close" style={{ ...btn, color: "#04121c", background: GOOD, borderColor: GOOD }} onClick={() => void done()}><Check size={14} />Done</button>
          <button type="button" data-pastepic-remove="" title="Remove: off your workspace, out of your prompt, discarded (Delete)" style={{ ...btn, borderColor: "#ff5a6e", color: BAD }} onClick={() => discardPastePic()}><X size={14} />Remove</button>
        </span>
      </header>

      <div ref={stage} data-pastepic-stage="" className="flex min-h-0 flex-1 items-center justify-center" style={{ minHeight: 60, overflow: "hidden" }}>
        <div data-pastepic-picture="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ position: "relative", width: fit.w, height: fit.h, flex: "none", cursor: tool === "text" ? "text" : "crosshair", touchAction: "none", boxShadow: `0 0 0 1px ${EDGE}, 0 8px 40px rgba(0,0,0,.6)`, background: "repeating-conic-gradient(#2a2733 0% 25%, #1c1a24 0% 50%) 0 0 / 16px 16px" }}>
          <img data-pastepic-img="" src={step.url} alt={paper ? "Blank paper" : "The picture you pasted"} draggable={false} style={{ display: "block", width: "100%", height: "100%", userSelect: "none", pointerEvents: "none" }} />
          <canvas ref={canvas} data-pastepic-ink-layer="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
          {text ? (
            <textarea autoFocus data-pastepic-text="" value={text.text} placeholder="Type, Enter to place"
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => setText({ ...text, text: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finishText(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setText(null); } }}
              onBlur={finishText}
              style={{ position: "absolute", left: text.screen[0], top: text.screen[1], minWidth: 140, height: fontPx(width) * 1.6, color: colour, font: `600 ${fontPx(width)}px 'Inter', 'Segoe UI', system-ui, sans-serif`, lineHeight: 1.25, background: "transparent", border: "1px dashed rgba(255,255,255,.5)", outline: "none", resize: "none", padding: 0, overflow: "hidden" }} />
          ) : null}
        </div>
      </div>

      {steps.length > 1 ? (
        <ol data-pastepic-strip="" aria-label="The picture's steps" className="m-0 flex shrink-0 list-none items-center p-0" style={{ gap: 6, overflowX: "auto", minHeight: 50 }}>
          {steps.map((s, i) => (
            <li key={s.url} style={{ flex: "none" }}>
              <button type="button" data-pastepic-step={i} aria-pressed={i === at} title={`Step ${i + 1}: ${s.what}. Press to put it in view (and in your prompt).`} onClick={() => showStep(i)}
                style={{ display: "block", width: 56, height: 44, padding: 0, borderRadius: 6, overflow: "hidden", cursor: "pointer", background: "#14121c", border: i === at ? `2px solid ${LIT}` : "1px solid rgba(255,255,255,.3)" }}>
                <img src={s.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      <form data-pastepic-gemini="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <input data-pastepic-words="" value={words} onChange={(e) => setWords(e.target.value)} aria-label="What Gemini should do with this picture" disabled={!!asking}
          placeholder="Tell Gemini what to change or make from this picture (empty: your message box's words)…"
          style={{ flex: "1 1 240px", minWidth: 0, height: 28, boxSizing: "border-box", padding: "0 9px", borderRadius: 7, fontSize: 12, color: INK, background: "rgba(0,0,0,.55)", border: `1px solid ${BAN}55` }} />
        <button type="submit" data-pastepic-ask="" disabled={!!asking} title="Send the picture in view and these words to Gemini, on your own plan; its picture comes back here as the next step"
          style={{ ...btn, color: BAN, borderColor: `${BAN}88`, opacity: asking ? 0.6 : 1 }}>{asking ? "Asking…" : "🍌 Ask Gemini"}</button>
        {needsWindow ? <button type="button" data-pastepic-window="" style={btn} title="Bring Gemini's own window forward (sign in to Google there once)" onClick={() => void showWindow()}>Show Gemini window</button> : null}
        {asking || said ? <span data-pastepic-said="" data-pastepic-said-bad={said?.bad && !asking ? "" : undefined} role="status" style={{ flex: "1 1 100%", fontSize: 11.5, color: asking ? BAN : said?.bad ? BAD : DIM }}>{asking ?? said?.text}</span> : null}
      </form>
    </section>,
    document.body,
  );
}
