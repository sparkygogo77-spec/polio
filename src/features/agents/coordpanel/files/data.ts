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
/** What a model tile carries when it is dragged onto the board (`models/float/FloatModels.tsx` takes it). */
export const MODEL_DRAG = "application/x-polio-model";

/* ---- the Helper's list, read when the panel opens ---- */

type Read = { list: ModelList | null; state: "idle" | "reading" | "ok" | "off"; at: number };
export const useModelList = create<Read>()(() => ({ list: null, state: "idle", at: 0 }));

export async function readModelList(force = false): Promise<void> {
  const s = useModelList.getState();
  if (s.state === "reading" || (!force && s.state === "ok" && Date.now() - s.at < 30_000)) return;
  useModelList.setState({ state: "reading" });
  try {
    const r = await fetch(`${HELPER_ORIGIN}/projects/models`, { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    useModelList.setState({ list: (await r.json()) as ModelList, state: "ok", at: Date.now() });
  } catch { useModelList.setState({ state: "off", at: Date.now() }); }
}

export function useModelFolders(on: boolean) {
  React.useEffect(() => { if (on) void readModelList(); }, [on]);
  return useModelList();
}

