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
 *
 * 🎯 CROSSCHIP (J, 11 Dec 2026): the one drawing tool. A part's chip opens here too (`openChip`): what is drawn or moved
 * goes straight into the chip, which stays in the prompt. 
 * 📋 PASTECHIP (J, 12 Dec 2026: "i want it to only do that when i paste in the workspace and when i paste in the prompt line i
 * want it to be inserted as a chip, ill copy the drawn pasted picture myself"): a picture pasted in a box stays in that box and
 * opens nothing; one copied from here stops going along with the prompt by itself.
 */
import { create } from "zustand";
import { readPicture, type LinePic } from "@/features/agents/park/park";
import { getBlob, putBlob } from "@/features/pasteup/store";
import { PAPER, add, clear, compose, hasMoves, moveWords, paint, partsAfter, redo, shown, undo, type History, type Mark, type PartBox } from "@/features/drawpad/sketch";
import { chipBlob, chipMeta, keepMeta, setChipPicture } from "@/features/studio/interface/pick/chipStore";
import { dropChip } from "@/features/studio/interface/pick/dropChip";

/** `parts`: what can be picked up on it, in its own pixels; `k`: its pixels per screen pixel. */
export interface Step { blob: Blob; url: string; w: number; h: number; what: string; ink: History; parts?: PartBox[]; k?: number }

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
  /** The prompt's chip this picture belongs to; null for a pasted picture or blank paper. */
  chip: string | null;
  /** 📋 J copied it to paste himself: it no longer goes along with the prompt on its own, so it is never sent twice. */
  copied: boolean;
};

export const usePastePic = create<State>(() => ({ steps: [], at: 0, pic: null, asks: 0, paper: false, chip: null, copied: false }));

const KEPT = "pastepic.open";
const FLAG = "builder.pastepic.open";
/** The most steps kept; older ones are dropped (the first, J's own paste, always stays). */
const MAX_STEPS = 24;

const sized = (blob: Blob): Promise<Step | null> => new Promise((ok) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    if (!img.naturalWidth || !img.naturalHeight) { URL.revokeObjectURL(url); ok(null); return; }
    ok({ blob, url, w: img.naturalWidth, h: img.naturalHeight, what: "", ink: { marks: [], undone: [] } });
  };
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
    if (usePastePic.getState().chip) { await intoChip(flat); return; }
    const p = usePastePic.getState().copied ? null : await readPicture(flat);
    if (mine === reading) usePastePic.setState({ pic: p ? { ...p } : null });
    void putBlob(KEPT, flat);
    try { localStorage.setItem(FLAG, usePastePic.getState().paper ? "paper" : "1"); } catch { /* this visit only */ }
  };
  if (wait) soon = window.setTimeout(() => void go(), wait); else void go();
}

/** The editor's chip as it was opened: its words of earlier moves, added to by this visit's. */
let chipWas: { moved: string } | null = null;
/** 🎯 CROSSCHIP: the step in view, drawn and moved, as the chip's picture; the moves in words beside it. */
async function intoChip(flat: Blob) {
  const { chip, steps, at } = usePastePic.getState();
  const s = steps[at], m = chip ? chipMeta(chip) : undefined;
  if (!chip || !s || !m) return;
  const now = steps.slice(0, at + 1).map((x) => moveWords(x.ink.marks, x.k ?? 1)).filter(Boolean);
  const k = s.k ?? s.w / m.w;
  keepMeta({ ...m, w: Math.round(s.w / k), h: Math.round(s.h / k), parts: partsAfter(s.parts ?? [], s.ink.marks).map((p) => ({ ...p, x: p.x / k, y: p.y / k, w: p.w / k, h: p.h / k })), moved: [chipWas?.moved, ...now].filter(Boolean).join("; ") });
  await setChipPicture(chip, flat);
}

export const currentStep = (): Step | undefined => { const s = usePastePic.getState(); return s.steps[s.at]; };
/** Goes up each time the editor is closed, so an answer asked for before then can tell a later picture is not its own. */
let closings = 0;
export const editing = () => closings;
export const isOpen = () => usePastePic.getState().steps.length > 0;

/** A picture pasted in the workspace opens over it; pasted while one is open, it becomes the next step.
 *  `keep`: asked once the picture is read; false when it is no longer wanted (the editor was closed meanwhile), and nothing opens. */
export async function openPastePic(blob: Blob, what = "pasted", _origin?: { x: number; y: number }, keep?: () => boolean): Promise<boolean> {
  const step = await sized(blob);
  if (!step) return false;
  if (keep && !keep()) { URL.revokeObjectURL(step.url); return false; }
  step.what = what;
  usePastePic.setState((s) => {
    /* Steps after the one in view are left behind, as after any undo. */
    let steps = [...s.steps.slice(0, s.steps.length ? s.at + 1 : 0), step];
    for (const gone of s.steps.slice(s.at + 1)) URL.revokeObjectURL(gone.url);
    if (steps.length > MAX_STEPS) { URL.revokeObjectURL(steps[1]!.url); steps = [steps[0]!, ...steps.slice(2)]; }
    return { steps, at: steps.length - 1, paper: s.steps.length ? s.paper : what === "paper", copied: false };
  });
  follow();
  return true;
}

export const TO_PROMPT = "pastepic:to-prompt";

/** 🎯 CROSSCHIP: a part's chip opened over the workspace, to draw on it and move what is in it. What was open is finished first. */
export async function openChip(token: string): Promise<boolean> {
  if (usePastePic.getState().chip === token) return true;
  const m = chipMeta(token), blob = await chipBlob(token);
  if (!m || !blob?.size) return false;
  if (isOpen() && !(await finishOpen())) return false;
  const step = await sized(blob);
  if (!step) return false;
  const k = step.w / Math.max(1, m.w);
  step.what = m.name;
  step.k = k;
  step.parts = m.parts.map((p) => ({ ...p, x: p.x * k, y: p.y * k, w: p.w * k, h: p.h * k }));
  chipWas = { moved: m.moved };
  usePastePic.setState({ steps: [step], at: 0, pic: null, asks: 0, paper: false, chip: token, copied: false });
  return true;
}

/** After Done the caret is back in the line, so the next words typed go there. */
const typeOn = () => document.querySelector<HTMLTextAreaElement>("textarea[data-terminal-line]")?.focus({ preventScroll: true });

/** Copied to be pasted by hand: out of what the prompt carries by itself (a part's chip stays the prompt's). */
export const markCopied = () => usePastePic.setState((s) => (s.chip ? {} : { copied: true, pic: null }));

/** Done: a chip keeps what was drawn; anything else goes to the message box. False when nothing took it. */
export async function finishOpen(): Promise<boolean> {
  const s = currentStep();
  if (!s) return true;
  const flat = await flatten(s);
  if (!flat) return false;
  if (usePastePic.getState().chip) { reading++; window.clearTimeout(soon); await intoChip(flat); discardPastePic(); typeOn(); return true; }
  const file = new File([flat], usePastePic.getState().paper ? "drawing.png" : "pasted-picture.png", { type: flat.type || "image/png" });
  const detail = { file, taken: false };
  window.dispatchEvent(new CustomEvent(TO_PROMPT, { detail }));
  if (detail.taken) { discardPastePic(); typeOn(); }
  return detail.taken;
}

/** Remove (or Delete): off the workspace and out of the prompt, a part's chip too. */
export function removeOpen() {
  const chip = usePastePic.getState().chip;
  discardPastePic();
  if (chip) dropChip(chip);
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

/** Off the workspace, every step forgotten (a pasted picture is out of the prompt with it; a chip stays as it was last kept). */
export function discardPastePic() {
  for (const s of usePastePic.getState().steps) URL.revokeObjectURL(s.url);
  reading++;
  closings++;
  window.clearTimeout(soon);
  chipWas = null;
  usePastePic.setState({ steps: [], at: 0, pic: null, asks: 0, paper: false, chip: null, copied: false });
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
  let img: ImageBitmap | null = null;
  try {
    img = await createImageBitmap(step.blob);
    if (hasMoves(step.ink.marks)) { const made = compose(img, step.w, step.h, step.ink.marks); return await new Promise<Blob | null>((ok) => made.toBlob((x) => ok(x), usePastePic.getState().chip ? "image/webp" : "image/png", 0.92)); }
    const c = document.createElement("canvas");
    c.width = step.w; c.height = step.h;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    /* The eraser cuts through the ink only, never J's picture. */
    const ink = document.createElement("canvas");
    ink.width = step.w; ink.height = step.h;
    paint(ink.getContext("2d")!, step.ink.marks);
    g.drawImage(ink, 0, 0);
    /* A chip's picture is kept light (WebP); a pasted one stays a png for the clipboard. */
    return await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), usePastePic.getState().chip ? "image/webp" : "image/png", 0.92));
  } catch { return null; } finally { img?.close(); }
}

/** The whole picture in view, marks drawn in, as base64 for Gemini (never shrunk). */
export async function wholeForGemini(step: Step): Promise<{ mime: string; data: string } | null> {
  let blob = await flatten(step);
  if (!blob) return null;
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(blob.type)) {
    const img = await createImageBitmap(blob).catch(() => null);
    if (!img) return null;
    const c = document.createElement("canvas");
    try {
      c.width = step.w; c.height = step.h;
      c.getContext("2d")!.drawImage(img, 0, 0);
    } finally { img.close(); }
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
