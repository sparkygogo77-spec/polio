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
 *
 * 🎯 CROSSCHIP (J, 11 Dec 2026 19:15: "left click should open it over the workspace and allow me to draw and select and move
 * things around and edit it like an interface"): a part's chip opens here, its own parts there to pick up. Move (V): a press picks
 * the part under it (again: the next one out), a drag moves it, its corner sizes it, Delete takes it out; Shift+drag (or a drag
 * where there is no part) boxes any area to do the same with. Done keeps it in the chip.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { Check, Circle, Copy, Eraser, Minus, Move, MoveUpRight, Pencil, Redo2, Square, Trash2, Type, Undo2, X } from "lucide-react";
import { LAYERS } from "@/core/layers";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { COLOURS, SIZES, TOOLS, blank, compose, fontPx, hasMoves, paint, paintOne, partsAfter, partsUnder, worthKeeping, type Box, type Mark, type PartBox, type Pt, type Tool } from "@/features/drawpad/sketch";
import { roomNow, type Room } from "./room";
import {
  addMark, asked, canRedo, canUndo, clearMarks, currentStep, discardPastePic, editing, finishOpen, flatten, markCopied, openPastePic, removeOpen, redoStep, restorePastePic, showStep, undoStep, usePastePic, wholeForGemini,
} from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", LIT = "#7fd3ff", BAN = "#facc15", GOOD = "#3ddc84", BAD = "#ff8a9a";
const EDGE = "rgba(127,211,255,.55)";
const btn: React.CSSProperties = { height: 28, minWidth: 28, padding: "0 9px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, cursor: "pointer", whiteSpace: "nowrap", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 };
const ICON: Record<Tool, React.ComponentType<{ size?: number }>> = { move: Move, pen: Pencil, eraser: Eraser, line: Minus, arrow: MoveUpRight, rect: Square, ellipse: Circle, text: Type };
/** The event the message box listens for: `detail.file` goes in at the caret, and it sets `detail.taken`. */
export { TO_PROMPT } from "./store";

type Picked = Box & { name: string; where: string };
type Hold = { how: "move" | "size" | "box"; start: Pt; from: Picked; moved: boolean; fresh: boolean };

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
const boxWords = () => (document.querySelector<HTMLTextAreaElement>("[data-void-text-input]")?.value ?? "").replace(/\[pic\s\d+\]/g, "").trim();

/** A part's outline on the picture, with its name; picked, its corner sizes it. */
function Outline({ b, k, name, on = false }: { b: Box; k: number; name: string; on?: boolean }) {
  return (
    <div aria-hidden data-pastepic-part={name} data-on={on ? "1" : "0"} style={{ position: "absolute", left: b.x / k, top: b.y / k, width: b.w / k, height: b.h / k, boxSizing: "border-box", pointerEvents: "none", outline: on ? `2px solid ${LIT}` : `1px dashed ${LIT}`, background: on ? "transparent" : "rgba(127,211,255,.10)" }}>
      <span style={{ position: "absolute", left: 0, bottom: "100%", marginBottom: 3, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "1px 5px", borderRadius: 4, fontSize: 10, fontWeight: 800, color: "#04121c", background: LIT }}>{name}</span>
      {on ? <span data-pastepic-part-corner="" style={{ position: "absolute", right: -5, bottom: -5, width: 10, height: 10, borderRadius: 3, background: LIT, border: "1px solid #04121c" }} /> : null}
    </div>
  );
}

export function PastePic() {
  const steps = usePastePic((s) => s.steps);
  const at = usePastePic((s) => s.at);
  const paper = usePastePic((s) => s.paper);
  const chip = usePastePic((s) => s.chip);
  const inPrompt = usePastePic((s) => !!s.pic || !!s.chip);
  const copied = usePastePic((s) => s.copied);
  const undoable = usePastePic(canUndo);
  const redoable = usePastePic(canRedo);
  const step = steps[at];
  const [room, setRoom] = React.useState<Room | null>(null);
  const [tool, setTool] = React.useState<Tool>("pen");
  const [colour, setColour] = React.useState(COLOURS[1]!);
  const [width, setWidth] = React.useState(SIZES[1]!);
  const [live, setLive] = React.useState<Mark | null>(null);
  const [text, setText] = React.useState<{ at: Pt; screen: Pt; text: string } | null>(null);
  /* 🎯 Move: what is picked up, where it is being dragged to, and the part under the pointer. */
  const [picked, setPicked] = React.useState<Picked | null>(null);
  const [ghost, setGhost] = React.useState<Box | null>(null);
  const [over, setOver] = React.useState<PartBox | null>(null);
  const hold = React.useRef<Hold | null>(null);
  const pickedRef = React.useRef(picked); pickedRef.current = picked;
  const img = React.useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = React.useState("");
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
  /* A part's chip opens with Move in hand; a paste or paper with the pen (J, 11 Dec: "the drawing settings should already be up"). */
  React.useEffect(() => { setTool(chip ? "move" : "pen"); setPicked(null); setGhost(null); setOver(null); }, [chip]);
  const undone = step?.ink.undone.length ?? 0;
  React.useEffect(() => { setPicked(null); setGhost(null); }, [at, undone, tool]);
  const parts = React.useMemo(() => (step?.parts ? partsAfter(step.parts, step.ink.marks) : []), [step]);
  /* With something moved, the picture itself has changed: it is drawn whole, its ink with it. */
  const made = React.useMemo(() => (step && img.current && loaded === step.url && hasMoves(step.ink.marks) ? compose(img.current, step.w, step.h, step.ink.marks) : null), [step, loaded]);

  /* The workspace's pixels, kept current (the C-Panel folds and stretches). */
  React.useEffect(() => {
    if (!open) return;
    const look = () => setRoom((was) => { const r = roomNow(); return was && was.left === r.left && was.top === r.top && was.width === r.width && was.height === r.height ? was : r; });
    look();
    const t = shownInterval(look, 300);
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
    if (made) g.drawImage(made, 0, 0, step.w, step.h); else paint(g, step.ink.marks);
    if (live) paintOne(g, live);
    if (picked && ghost && img.current && loaded === step.url) {
      const src = made ?? img.current;
      g.save();
      g.fillStyle = "rgba(4,2,10,.6)"; g.fillRect(picked.x, picked.y, picked.w, picked.h);
      g.imageSmoothingQuality = "high";
      g.drawImage(src, picked.x, picked.y, picked.w, picked.h, ghost.x, ghost.y, ghost.w, ghost.h);
      g.restore();
    }
  }, [step, live, fit, dpr, k, made, picked, ghost, loaded]);

  const typed = React.useRef(text);
  typed.current = text;
  const finishText = React.useCallback(() => {
    const t = typed.current;
    typed.current = null;
    if (t && t.text.trim()) addMark({ kind: "text", color: colour, size: (fontPx(width) * k - 12) / 1.6, at: t.at, text: t.text });
    setText(null);
  }, [colour, width, k]);

  const copyRef = React.useRef<() => Promise<boolean>>(async () => false);
  /* Its own keys while it is open (never while typing): the tools' letters, Undo, Redo, Delete. */
  React.useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const c = e.key.toLowerCase();
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.key === "Delete" || (e.key === "Backspace" && pickedRef.current)) { stop(); const p = pickedRef.current; if (p) { addMark({ kind: "move", from: { x: p.x, y: p.y, w: p.w, h: p.h }, to: null, name: p.name, where: p.where }); setPicked(null); } else removeOpen(); return; }
      if (e.key === "Escape" && pickedRef.current) { stop(); setPicked(null); return; }
      if ((e.ctrlKey || e.metaKey) && c === "z") { stop(); if (e.shiftKey) redoStep(); else undoStep(); return; }
      if ((e.ctrlKey || e.metaKey) && c === "y") { stop(); redoStep(); return; }
      if ((e.ctrlKey || e.metaKey) && c === "c" && !e.shiftKey && !window.getSelection()?.toString()) { stop(); void copyRef.current(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const hit = TOOLS.find((x) => x.key === c);
      if (hit) { stop(); setTool(hit.id); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open]);
  React.useEffect(() => { if (!open) { setSaid(null); setAsking(null); setWords(""); setNeedsWindow(false); setLive(null); setText(null); setTool("pen"); setPicked(null); setGhost(null); setOver(null); } }, [open]);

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
    if (tool === "move") {
      if (text) finishText();
      e.currentTarget.setPointerCapture(e.pointerId);
      const [x, y] = p.img;
      const corner = picked && Math.abs(x - picked.x - picked.w) <= 9 * k && Math.abs(y - picked.y - picked.h) <= 9 * k;
      const within = picked && x >= picked.x && x <= picked.x + picked.w && y >= picked.y && y <= picked.y + picked.h;
      if (corner) hold.current = { how: "size", start: p.img, from: picked, moved: false, fresh: false };
      else if (within && !e.shiftKey) hold.current = { how: "move", start: p.img, from: picked, moved: false, fresh: false };
      else {
        const part = e.shiftKey ? undefined : partsUnder(parts, p.img)[0];
        if (part) { const next = { ...part }; setPicked(next); hold.current = { how: "move", start: p.img, from: next, moved: false, fresh: true }; }
        else { setPicked(null); hold.current = { how: "box", start: p.img, from: { x, y, w: 0, h: 0, name: "the boxed area", where: "" }, moved: false, fresh: true }; }
      }
      return;
    }
    if (tool === "text") { if (text) finishText(); else setText({ at: p.img, screen: p.screen, text: "" }); return; }
    if (text) finishText();
    e.currentTarget.setPointerCapture(e.pointerId);
    const size = (tool === "eraser" ? width * 2 : width) * k;
    setLive(tool === "pen" || tool === "eraser" ? { kind: tool, color: colour, size, pts: [p.img] } : { kind: tool, color: colour, size, a: p.img, b: p.img });
  };
  const move = (e: React.PointerEvent) => {
    if (tool === "move") {
      const h = hold.current, p = spot(e).img;
      if (!h) { const part = partsUnder(parts, p)[0] ?? null; setOver((was) => (was?.name === part?.name && was?.x === part?.x && was?.y === part?.y ? was : part)); return; }
      const dx = p[0] - h.start[0], dy = p[1] - h.start[1];
      if (!h.moved && Math.hypot(dx, dy) < 3 * k) return;
      h.moved = true;
      const f = h.from;
      if (h.how === "box") setPicked({ ...f, x: Math.min(h.start[0], p[0]), y: Math.min(h.start[1], p[1]), w: Math.abs(dx), h: Math.abs(dy) });
      else if (h.how === "size") { let w = Math.max(6 * k, f.w + dx), hh = Math.max(6 * k, f.h + dy); if (e.shiftKey) { const s = Math.max(w / f.w, hh / f.h); w = f.w * s; hh = f.h * s; } setGhost({ x: f.x, y: f.y, w, h: hh }); }
      else setGhost({ x: f.x + dx, y: f.y + dy, w: f.w, h: f.h });
      return;
    }
    if (!live) return;
    const p = spot(e).img;
    setLive((m) => (!m ? m : m.kind === "pen" || m.kind === "eraser" ? { ...m, pts: [...m.pts, p] } : "b" in m ? { ...m, b: p } : m));
  };
  const up = (e: React.PointerEvent) => {
    const h = hold.current;
    if (tool === "move" && h) {
      hold.current = null;
      if (h.how === "box") { if (picked && (picked.w < 4 * k || picked.h < 4 * k)) setPicked(null); return; }
      if (h.moved && ghost) {
        const to = { x: Math.round(ghost.x), y: Math.round(ghost.y), w: Math.round(ghost.w), h: Math.round(ghost.h) }, f = h.from;
        const m: Mark = { kind: "move", from: { x: f.x, y: f.y, w: f.w, h: f.h }, to, name: f.name, where: f.where };
        if (worthKeeping(m)) { addMark(m); setPicked({ ...f, ...to }); }
      } else if (!h.fresh) {
        /* Pressed again without a drag: the next part out around it. */
        const list = partsUnder(parts, spot(e).img);
        const at = list.findIndex((q) => Math.abs(q.x - h.from.x) < 1 && Math.abs(q.y - h.from.y) < 1 && Math.abs(q.w - h.from.w) < 1 && Math.abs(q.h - h.from.h) < 1);
        if (list.length) setPicked({ ...list[(at + 1) % list.length]! });
      }
      setGhost(null);
      return;
    }
    if (live) { if (worthKeeping(live)) addMark(live); setLive(null); } };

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
      markCopied();
      setSaid({ text: "Copied with your marks: paste it wherever you want it (Ctrl+V)." });
      return true;
    } catch { setSaid({ text: "This browser would not copy the picture: use ✓ Done to put it in your message box.", bad: true }); return false; }
  };
  copyRef.current = copy;
  /* ✓ Done: into the message box at the caret, as a picture of its own, and the editor closes. */
  const done = async () => {
    if (text) finishText();
    await new Promise((r) => window.setTimeout(r, 0));
    if (await finishOpen()) return;
    /* No message box on this screen: the clipboard holds it instead. */
    if (await copy()) discardPastePic();
  };

  /* Gemini, with the picture in view; its answer is the next step. */
  const ask = async () => {
    const cur = currentStep();
    const prompt = words.trim() || boxWords();
    if (!cur || asking) return;
    if (!prompt) { setSaid({ text: "Type what Gemini should do with the picture (here, or in your message box).", bad: true }); return; }
    /* Closed while waiting: the answer has nowhere to land, must not open the editor again, and is not for a picture opened since. */
    const mine = editing();
    const live = () => alive.current && editing() === mine && usePastePic.getState().steps.length > 0;
    setAsking("sending the picture"); setSaid(null); setNeedsWindow(false);
    const pic = await wholeForGemini(cur);
    if (!live()) return;
    if (!pic) { setAsking(null); setSaid({ text: "This picture could not be read to send.", bad: true }); return; }
    const first = usePastePic.getState().asks === 0;
    const j = await nano("/make", { prompt, fresh: first, pictures: [pic] }, 120_000);
    if (!live()) return;
    if (!j.ok || typeof j.id !== "string") { setAsking(null); setSaid({ text: `Not sent to Gemini: ${j.error ?? "no answer"}.`, bad: true }); return; }
    asked();
    const id = j.id, end = Date.now() + 6 * 60_000;
    setAsking("Gemini is working");
    for (;;) {
      await new Promise((r) => window.setTimeout(r, 2000));
      if (!live()) return;
      const st = await nano("");
      if (!live()) return;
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
          if (!live()) return;
          if (blob && (await openPastePic(blob, `Gemini: ${prompt.slice(0, 80)}`, undefined, live))) got++;
          if (!live()) return;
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
  const showWindow = async () => { setSaid({ text: "Bringing Gemini's window forward…" }); const j = await nano("/open", { show: true }, 60_000); if (alive.current) setSaid(j.ok ? { text: String(j.says ?? "Gemini's window is open: sign in there once.") } : { text: `Not opened: ${j.error}.`, bad: true }); };

  if (!open || !room || typeof document === "undefined") return null;
  const lit = (on: boolean): React.CSSProperties => (on ? { background: LIT, color: "#04121c", borderColor: LIT } : {});
  const sep = <span aria-hidden style={{ width: 1, height: 20, background: "rgba(255,255,255,.18)", margin: "0 3px", flex: "none" }} />;
  return createPortal(
    <section data-pastepic="" data-pastepic-steps={steps.length} data-pastepic-at={at} data-pastepic-paper={paper ? "1" : "0"} data-pastepic-marks={step.ink.marks.length} role="dialog"
      data-pastepic-chip={chip ?? undefined} aria-label={paper ? "Drawing, over your workspace" : chip ? `${step.what}, over your workspace` : "The picture you pasted, over your workspace"}
      className="fixed flex flex-col" style={{ zIndex: LAYERS.pasteup - 1, left: room.left, top: room.top, width: room.width, height: room.height, boxSizing: "border-box", padding: 12, gap: 8, background: "rgba(4,2,10,.82)", backdropFilter: "blur(1.5px)", color: INK, fontSize: 12 }}>
      <header data-pastepic-head="" className="flex shrink-0 flex-wrap items-center" style={{ gap: 5 }}>
        <b style={{ fontSize: 13, marginRight: 2 }}>{paper ? "✏ Drawing" : chip ? <span title={step.what} style={{ display: "inline-block", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom" }}>⌖ {step.what}</span> : "🖼 Pasted picture"}</b>
        <span data-pastepic-in-prompt={inPrompt ? "1" : "0"} title={copied ? "Copied: it goes only where you paste it" : "While this picture is open it goes with what you send from the message box"} className="rounded-full px-2"
          style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: inPrompt ? GOOD : DIM, flex: "none" }}>{inPrompt ? "in your prompt" : copied ? "copied" : "reading…"}</span>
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
          <button type="button" data-pastepic-copy="" title="Copy the picture with your marks, to paste anywhere (Ctrl+C)" style={btn} onClick={() => void copy()}><Copy size={14} />Copy</button>
          <button type="button" data-pastepic-done="" title={chip ? "Done: your changes stay in its chip in the prompt" : "Done: put it in your message box as a picture, and close"} style={{ ...btn, color: "#04121c", background: GOOD, borderColor: GOOD }} onClick={() => void done()}><Check size={14} />Done</button>
          <button type="button" data-pastepic-remove="" title="Remove: off your workspace, out of your prompt, discarded (Delete)" style={{ ...btn, borderColor: "#ff5a6e", color: BAD }} onClick={() => removeOpen()}><X size={14} />Remove</button>
        </span>
      </header>

      <div ref={stage} data-pastepic-stage="" className="flex min-h-0 flex-1 items-center justify-center" style={{ minHeight: 60, overflow: "hidden" }}>
        <div data-pastepic-picture="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setOver(null)}
          style={{ position: "relative", width: fit.w, height: fit.h, flex: "none", cursor: tool === "text" ? "text" : tool === "move" ? (over || picked ? "move" : "crosshair") : "crosshair", touchAction: "none", boxShadow: `0 0 0 1px ${EDGE}, 0 8px 40px rgba(0,0,0,.6)`, background: "repeating-conic-gradient(#2a2733 0% 25%, #1c1a24 0% 50%) 0 0 / 16px 16px" }}>
          <img ref={img} data-pastepic-img="" src={step.url} alt={paper ? "Blank paper" : chip ? step.what : "The picture you pasted"} draggable={false} onLoad={() => setLoaded(step.url)} style={{ display: "block", width: "100%", height: "100%", opacity: made ? 0 : 1, userSelect: "none", pointerEvents: "none" }} />
          <canvas ref={canvas} data-pastepic-ink-layer="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
          {tool === "move" && over && !ghost && !(picked && picked.name === over.name && picked.x === over.x) ? <Outline b={over} k={k} name={over.name} /> : null}
          {tool === "move" && picked ? <Outline b={ghost ?? picked} k={k} name={picked.name} on /> : null}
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
