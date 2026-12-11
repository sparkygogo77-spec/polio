"use client";
/**
 * 🖼 PASTEPIC (J, 11 Dec 2026: "i paste an image into the workspace and it comes up as an editable image over the
 * existing workspace (darkened, not a whole new page) … when its open it should be added to the prompt and removing it
 * would remove it from my workspace and discard").
 *
 * The one picture open over the workspace. Every edit (a crop, a drawn line, Gemini's answer, another paste) is a new
 * step, so Undo and the step strip are the same thing: the picture as it was. The step in view is the one the prompt
 * carries (`pic`, shrunk the way every prompt picture is). Removing it forgets every step.
 *
 * Kept through a reload (J, 7 Dec: "prompts shouldnt delete on reload"): the step in view, whole, in the paste-up
 * shelf of this browser.
 */
import { create } from "zustand";
import { readPicture, type LinePic } from "@/features/agents/park/park";
import { getBlob, putBlob } from "@/features/pasteup/store";

export interface Step { blob: Blob; url: string; w: number; h: number; what: string }

type State = {
  steps: Step[];
  /** The step in view. */
  at: number;
  /** The step in view as the prompt carries it; null while none is open (or it is still being read). */
  pic: LinePic | null;
  /** How many times Gemini has been asked about this picture (the first ask starts a new Gemini chat). */
  asks: number;
  /** Where the pointer was when it was pasted: "Place on screen" puts it there. */
  origin: { x: number; y: number } | null;
};

export const usePastePic = create<State>(() => ({ steps: [], at: 0, pic: null, asks: 0, origin: null }));

const KEPT = "pastepic.open";
const FLAG = "builder.pastepic.open";
/** The most steps kept; older ones are dropped (the first, J's own paste, always stays). */
const MAX_STEPS = 24;

const sized = (blob: Blob): Promise<Step | null> => new Promise((ok) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => ok(img.naturalWidth && img.naturalHeight ? { blob, url, w: img.naturalWidth, h: img.naturalHeight, what: "" } : null);
  img.onerror = () => { URL.revokeObjectURL(url); ok(null); };
  img.src = url;
});

let reading = 0;
/** The prompt's copy follows the step in view. */
function follow() {
  const { steps, at } = usePastePic.getState();
  const s = steps[at];
  const mine = ++reading;
  if (!s) { usePastePic.setState({ pic: null }); return; }
  void readPicture(s.blob).then((p) => { if (mine === reading) usePastePic.setState({ pic: p ? { ...p } : null }); });
  void putBlob(KEPT, s.blob);
  try { localStorage.setItem(FLAG, "1"); } catch { /* this visit only */ }
}

export const currentStep = (): Step | undefined => { const s = usePastePic.getState(); return s.steps[s.at]; };
export const isOpen = () => usePastePic.getState().steps.length > 0;

/** A picture pasted in the workspace opens over it; pasted while one is open, it becomes the next step. */
export async function openPastePic(blob: Blob, what = "pasted", origin?: { x: number; y: number }): Promise<boolean> {
  const step = await sized(blob);
  if (!step) return false;
  step.what = what;
  if (origin && !usePastePic.getState().steps.length) usePastePic.setState({ origin });
  usePastePic.setState((s) => {
    /* Steps after the one in view are left behind, as after any undo. */
    let steps = [...s.steps.slice(0, s.steps.length ? s.at + 1 : 0), step];
    for (const gone of s.steps.slice(s.at + 1)) URL.revokeObjectURL(gone.url);
    if (steps.length > MAX_STEPS) { URL.revokeObjectURL(steps[1]!.url); steps = [steps[0]!, ...steps.slice(2)]; }
    return { steps, at: steps.length - 1 };
  });
  follow();
  return true;
}

/** Show an earlier (or later) step; the prompt carries the one in view. */
export function showStep(at: number) {
  const n = usePastePic.getState().steps.length;
  if (!n) return;
  usePastePic.setState({ at: Math.max(0, Math.min(n - 1, at)) });
  follow();
}
export const undoStep = () => showStep(usePastePic.getState().at - 1);

/** Remove it: off the workspace, out of the prompt, every step forgotten. */
export function discardPastePic() {
  for (const s of usePastePic.getState().steps) URL.revokeObjectURL(s.url);
  reading++;
  usePastePic.setState({ steps: [], at: 0, pic: null, asks: 0, origin: null });
  try { localStorage.removeItem(FLAG); } catch { /* nothing kept */ }
  void putBlob(KEPT, new Blob([]));
}

export const asked = () => usePastePic.setState((s) => ({ asks: s.asks + 1 }));

/** After a reload: the picture that was open comes back. */
export async function restorePastePic(): Promise<void> {
  if (isOpen()) return;
  let kept = false;
  try { kept = localStorage.getItem(FLAG) === "1"; } catch { /* none */ }
  if (!kept) return;
  const blob = await getBlob(KEPT);
  if (blob && blob.size && !isOpen()) await openPastePic(blob, "pasted");
}

/** The whole picture in view as base64, for Gemini (never shrunk; png, jpeg, webp or gif as it is, else redrawn as png). */
export async function wholeForGemini(step: Step): Promise<{ mime: string; data: string } | null> {
  let blob = step.blob;
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(blob.type)) {
    const next = await redraw(step, (c) => c);
    if (!next) return null;
    blob = next;
  }
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => { const u = String(r.result); ok({ mime: blob.type, data: u.slice(u.indexOf(",") + 1) }); };
    r.onerror = () => ok(null);
    r.readAsDataURL(blob);
  });
}

/** Redraw the step through a canvas (a crop, drawn lines) and give the new picture back. */
export async function redraw(step: Step, draw: (ctx: CanvasRenderingContext2D, img: ImageBitmap) => unknown, box?: { x: number; y: number; w: number; h: number }): Promise<Blob | null> {
  try {
    const img = await createImageBitmap(step.blob);
    const b = box ?? { x: 0, y: 0, w: step.w, h: step.h };
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(b.w)); c.height = Math.max(1, Math.round(b.h));
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, -Math.round(b.x), -Math.round(b.y));
    ctx.translate(-Math.round(b.x), -Math.round(b.y));
    draw(ctx, img);
    return await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), "image/png"));
  } catch { return null; }
}
