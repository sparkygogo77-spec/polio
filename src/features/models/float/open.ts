"use client";
/**
 * 🧭 ONEBAR step 0 (J, 2 Dec 2026: "why do we still have this alternative models page, did i not mention this?"):
 * the old STUDIO › Models page is gone. Every press on a model, anywhere, opens it inside the workspace (the focus
 * ring beside the coordinator). When the workspace is not on screen (another page), the model is written down here,
 * the Builder opens, and FloatModels opens it the moment it mounts (`takePending`). Old `/models?model=…` addresses
 * land in the same place (`ModelsRedirect`).
 */

import { leaveHome, useHome } from "@/features/home/store";

export type OpenModel = { name: string; url: string; project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb"; /** It comes up behind Home, which stays (`boardShows.ts`, sandboxBehind). */ behind?: boolean };

type FloatHook = { view?: (src: OpenModel) => string | null; add?: (list: OpenModel[]) => string[] };
const hook = () => (typeof window === "undefined" ? null : ((window as unknown as { __floatModels?: FloatHook }).__floatModels ?? null));

export const PENDING_KEY = "polio.models.pending";

/** The workspace's address: the Builder, where the focus ring lives. */
export const WORKSPACE_PATH = "/builder";

function readPending(): OpenModel[] {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((m): m is OpenModel => !!m && typeof (m as OpenModel).url === "string" && typeof (m as OpenModel).name === "string").slice(-6) : [];
  } catch { return []; }
}

/** Write a model down to open when the workspace mounts. */
export function queueModel(src: OpenModel) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify([...readPending().filter((m) => m.url !== src.url), src])); } catch { /* this tab only */ }
}

/** The models waiting to open, taken (so each opens once). */
export function takePending(): OpenModel[] {
  const list = readPending();
  try { localStorage.removeItem(PENDING_KEY); } catch { /* nothing kept */ }
  return list;
}

/**
 * 🗃 ANIMGROUP 2 (J, 2 Dec: "this list is disconnected from the viewer it doesnt open it unless the sandbox is already
 * open"): Home lies over the workspace, so a model opened there was opened behind it. Close Home first.
 */
export function toWorkspace(): boolean {
  if (typeof window === "undefined" || !useHome.getState().open) return false;
  leaveHome();
  return true;
}

/* ⚡ ROWSONLY: the board is up and its 3D layer is still loading (`FloatModelsLazy.tsx`): a model opened now waits for it, with no page load. */
let coming = false;
export const layerComing = (on: boolean) => { coming = on; };

/** Open a model in the workspace: at once when it is on screen, else after the Builder opens. Says where it went. */
export function openModel(src: OpenModel): "workspace" | "builder" {
  const left = toWorkspace();
  const f = hook();
  if (f?.view) { f.view(src); return "workspace"; }
  if (f?.add) { f.add([src]); return "workspace"; }
  queueModel(src);
  if (coming) return "workspace";
  /* Home was over the workspace: the board mounts now and opens what waits (FloatModels takePending), no page load. */
  if (left && window.location.pathname === WORKSPACE_PATH) return "workspace";
  window.location.assign(WORKSPACE_PATH);
  return "builder";
}

/** A model's name from its address, for links that only carry the address. */
export const nameOf = (url: string) => decodeURIComponent(url.split(/[?#]/)[0]!.split("/").pop() || "model").replace(/\.(glb|gltf|blend)$/i, "");
