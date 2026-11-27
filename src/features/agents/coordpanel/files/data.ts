"use client";
/**
 * 📁 CPFILES: WHAT THE C-PANEL'S FOLDERS HOLD (J, 27 Nov 2026, Builder note 21:29: "open essentially a file manager but
 * only in the coordinator panel … the first options of it being visual/ model assets for the builder, Lanterns will be
 * one of our projects which isnt a site or a interface … just folder everything up and make it so thats all i see until
 * i get to the specific ones").
 *
 * One list of his projects, each a folder: the model projects the Helper reads off the PC first (Lanterns, its models
 * grouped by the folder they sit in), then his Builder projects (a project's builds), then the builds in none, by kind.
 * Each project has its own colour, the same one the C-Panel's cycler wears (`colourOf`).
 */
import * as React from "react";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../context";
import { KIND_WORDS, kindOf, type Project } from "@/features/builds/store";
import type { ModelList } from "./folders";
export * from "./folders";

export const buildWords = (b: Project) => KIND_WORDS[kindOf(b)];

/** A model as the Builder opens it: a .glb from the Helper (a .blend made into one in the background). */
export const modelUrl = (project: string, path: string) => `${HELPER_ORIGIN}/projects/model?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
/** Back to .blend: the .blend itself, or one Blender makes from a .glb. */
export const blendUrl = (project: string, path: string) => `${HELPER_ORIGIN}/projects/blend?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
/** A model's picture, made once by the Helper (202 while Blender draws it). */
export const previewUrl = (project: string, path: string) => `${HELPER_ORIGIN}/projects/preview?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
/** What a model tile carries when it is dragged onto the board (`models/float/FloatModels.tsx` takes it). */
export const MODEL_DRAG = "application/x-polio-model";

/* ---- the Helper's list, read when the panel opens ---- */

/** "old": a Helper answers but is from before the model folders (Part 2: J's answered 403); "off": no Helper. */
type Read = { list: ModelList | null; state: "idle" | "reading" | "ok" | "off" | "old"; at: number };
/** Part 3: the Helper answers the folders but not the pictures (an older one): one line says so and tiles stop asking. */
export const usePreviewsOld = create<{ old: boolean }>()(() => ({ old: false }));
export const useModelList = create<Read>()(() => ({ list: null, state: "idle", at: 0 }));

export async function readModelList(force = false): Promise<void> {
  const s = useModelList.getState();
  if (s.state === "reading" || (!force && s.state === "ok" && Date.now() - s.at < 30_000)) return;
  useModelList.setState({ state: "reading" });
  try {
    const r = await fetch(`${HELPER_ORIGIN}/projects/models`, { cache: "no-store" });
    if (r.status === 403 || r.status === 404) {
      /* The Helper is there (it answered) but does not know the route: an older one. */
      useModelList.setState({ state: "old", at: Date.now() });
      return;
    }
    if (!r.ok) throw new Error(String(r.status));
    useModelList.setState({ list: (await r.json()) as ModelList, state: "ok", at: Date.now() });
    usePreviewsOld.setState({ old: false }); /* read again (after an update): the pictures are asked for again */
  } catch {
    /* An older Helper refuses the route without the header the page needs, so it reads as a failure: /health says whether one is there. */
    const there = await fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store" }).then((h) => h.ok, () => false);
    useModelList.setState({ state: there ? "old" : "off", at: Date.now() });
  }
}

export function useModelFolders(on: boolean) {
  React.useEffect(() => { if (on) void readModelList(); }, [on]);
  return useModelList();
}

