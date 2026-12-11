"use client";
/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "i paste an image into the workspace and it comes up as an editable image over the
 * existing workspace (darkened, not a whole new page) … when its open it should be added to the prompt and removing it
 * would remove it from my workspace and discard").
 * 🖼 PASTEPIC3 (J, 11 Dec 2026: "as a pasted picture the drawing settings should already be up … i only want the paste
 * one"): the one picture editor. A paste opens it on the picture, Draw opens it on blank paper; both draw at once.
 *
 * Each step (J's paste, Gemini's answer, another paste) has its own drawn marks on top (pen, shapes, text: the Draw
 * pad's marks, in the picture's own pixels), so Undo takes back the last mark first, then goes a step back. The prompt
 * carries the step in view with its marks drawn in (`pic`, shrunk the way every prompt picture is). Removing it forgets
 * every step.
 *
 * Kept through a reload (J, 7 Dec: "prompts shouldnt delete on reload"): the step in view with its marks drawn in, in
 * the paste-up shelf of this browser.
 */
import { create } from "zustand";
import { readPicture, type LinePic } from "@/features/agents/park/park";
import { getBlob, putBlob } from "@/features/pasteup/store";
import { PAPER, add, blank, clear, paint, redo, shown, undo, type History, type Mark } from "@/features/drawpad/sketch";

export interface Step { blob: Blob; url: string; w: number; h: number; what: string; ink: History }

type State = {
  steps: Step[];
  /** The step in view. */
  at: number;
  /** The step in view, marks drawn in, as the prompt carries it; null while none is open (or it is still being read). */
  pic: LinePic | null;
  /** How many times Gemini has been asked about this picture (the first ask starts a new Gemini chat). */
  asks: number;
  /** Opened by Draw on blank paper (true) or by a paste (false). */
  paper: boolean;
};

export const usePastePic = create<State>(() => ({ steps: [], at: 0, pic: null, asks: 0, paper: false }));

const KEPT = "pastepic.open";
const FLAG = "builder.pastepic.open";
/** The most steps kept; older ones are dropped (the first, J's own paste, always stays). */
const MAX_STEPS = 24;

const sized = (blob: Blob): Promise<Step | null> => new Promise((ok) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => ok(img.naturalWidth && img.naturalHeight ? { blob, url, w: img.naturalWidth, h: img.naturalHeight, what: "", ink: { marks: [], undone: [] } } : null);
  img.onerror = () => { URL.revokeObjectURL(url); ok(null); };
  img.src = url;
});

let reading = 0;
let soon = 0;
/** The prompt's copy follows the step in view (a burst of marks is read once, when the pen stops). */
function follow(wait = 0) {
  window.clearTimeout(soon);
  const mine = ++reading;
  const go = async () => {
    const s = currentStep();
    if (!s) { usePastePic.setState({ pic: null }); return; }
    const flat = await flatten(s);
    if (mine !== reading || !flat) return;
    const p = await readPicture(flat);
    if (mine === reading) usePastePic.setState({ pic: p ? { ...p } : null });
    void putBlob(KEPT, flat);
    try { localStorage.setItem(FLAG, usePastePic.getState().paper ? "paper" : "1"); } catch { /* this visit only */ }
  };
  if (wait) soon = window.setTimeout(() => void go(), wait); else void go();
}

export const currentStep = (): Step | undefined => { const s = usePastePic.getState(); return s.steps[s.at]; };
export const isOpen = () => usePastePic.getState().steps.length > 0;

/** A picture pasted in the workspace opens over it; pasted while one is open, it becomes the next step. */
export async function openPastePic(blob: Blob, what = "pasted", _origin?: { x: number; y: number }): Promise<boolean> {
  const step = await sized(blob);
  if (!step) return false;
  step.what = what;
  usePastePic.setState((s) => {
    /* Steps after the one in view are left behind, as after any undo. */
    let steps = [...s.steps.slice(0, s.steps.length ? s.at + 1 : 0), step];
    for (const gone of s.steps.slice(s.at + 1)) URL.revokeObjectURL(gone.url);
    if (steps.length > MAX_STEPS) { URL.revokeObjectURL(steps[1]!.url); steps = [steps[0]!, ...steps.slice(2)]; }
    return { steps, at: steps.length - 1, paper: s.steps.length ? s.paper : what === "paper" };
  });
  follow();
  return true;
}

/** Draw: the same editor on blank paper the size of the room it opens in. A picture already open stays as it is. */
let papering: Promise<boolean> | null = null;
export function openPaper(w: number, h: number): Promise<boolean> {
  if (isOpen()) return Promise.resolve(true);
  /* Pressed twice (or mounted twice) before the paper is made: one paper. */
  return (papering ??= makePaper(w, h).finally(() => { papering = null; }));
}
async function makePaper(w: number, h: number): Promise<boolean> {
  const c = document.createElement("canvas");
  c.width = Math.max(64, Math.round(w)); c.height = Math.max(64, Math.round(h));
  const g = c.getContext("2d")!;
  g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), "image/png"));
  return !!blob && openPastePic(blob, "paper");
}

/** Show an earlier (or later) step; the prompt carries the one in view. */
export function showStep(at: number) {
  const n = usePastePic.getState().steps.length;
  if (!n) return;
  usePastePic.setState({ at: Math.max(0, Math.min(n - 1, at)) });
  follow();
}

const setInk = (f: (h: History) => History) => {
  const { steps, at } = usePastePic.getState();
  const s = steps[at];
  if (!s) return;
  const ink = f(s.ink);
  if (ink === s.ink) return;
  usePastePic.setState({ steps: steps.map((x, i) => (i === at ? { ...x, ink } : x)) });
  follow(250);
};
/** A drawn mark (in the picture's own pixels) on the step in view. */
export const addMark = (m: Mark) => setInk((h) => add(h, m));
export const clearMarks = () => setInk(clear);
/** Undo: the last mark first; with none left on this step, the step before. */
export function undoStep() {
  const s = currentStep();
  if (s && s.ink.marks.length) setInk(undo);
  else showStep(usePastePic.getState().at - 1);
}
export function redoStep() {
  const s = currentStep();
  if (s && s.ink.undone.length) setInk(redo);
  else if (s && usePastePic.getState().at < usePastePic.getState().steps.length - 1) showStep(usePastePic.getState().at + 1);
}
export const canUndo = (st: State) => !!st.steps[st.at]?.ink.marks.length || st.at > 0;
export const canRedo = (st: State) => !!st.steps[st.at]?.ink.undone.length || st.at < st.steps.length - 1;
export const hasMarks = (s: Step | undefined) => !!s && !blank(s.ink.marks);

/** Remove it: off the workspace, out of the prompt, every step forgotten. */
export function discardPastePic() {
  for (const s of usePastePic.getState().steps) URL.revokeObjectURL(s.url);
  reading++;
  window.clearTimeout(soon);
  usePastePic.setState({ steps: [], at: 0, pic: null, asks: 0, paper: false });
  try { localStorage.removeItem(FLAG); } catch { /* nothing kept */ }
  void putBlob(KEPT, new Blob([]));
}

export const asked = () => usePastePic.setState((s) => ({ asks: s.asks + 1 }));

/** After a reload: the picture that was open comes back (its marks drawn in). */
export async function restorePastePic(): Promise<void> {
  if (isOpen()) return;
  let kept: string | null = null;
  try { kept = localStorage.getItem(FLAG); } catch { /* none */ }
  if (!kept) return;
  const blob = await getBlob(KEPT);
  if (blob && blob.size && !isOpen()) await openPastePic(blob, kept === "paper" ? "paper" : "pasted");
}

/** The step with its marks drawn in, as one png (the step's own picture when nothing is drawn). */
export async function flatten(step: Step): Promise<Blob | null> {
  if (!shown(step.ink.marks).length) return step.blob;
  try {
    const img = await createImageBitmap(step.blob);
    const c = document.createElement("canvas");
    c.width = step.w; c.height = step.h;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    /* The eraser cuts through the ink only, never J's picture. */
    const ink = document.createElement("canvas");
    ink.width = step.w; ink.height = step.h;
    paint(ink.getContext("2d")!, step.ink.marks);
    g.drawImage(ink, 0, 0);
    return await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), "image/png"));
  } catch { return null; }
}

/** The whole picture in view, marks drawn in, as base64 for Gemini (never shrunk). */
export async function wholeForGemini(step: Step): Promise<{ mime: string; data: string } | null> {
  let blob = await flatten(step);
  if (!blob) return null;
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(blob.type)) {
    const img = await createImageBitmap(blob).catch(() => null);
    if (!img) return null;
    const c = document.createElement("canvas");
    c.width = step.w; c.height = step.h;
    c.getContext("2d")!.drawImage(img, 0, 0);
    blob = await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), "image/png"));
    if (!blob) return null;
  }
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => { const u = String(r.result); ok({ mime: blob!.type, data: u.slice(u.indexOf(",") + 1) }); };
    r.onerror = () => ok(null);
    r.readAsDataURL(blob!);
  });
}
