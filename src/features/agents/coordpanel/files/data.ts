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

/** `refresh`: 📦 GITSHELF, the Helper brings the GitHub shelf up to date first (Refresh in the Models list). */
/* ♊ NEONFIX: a Helper that takes the request and never answers no longer leaves the panel on "reading" for good:
   every read gives up after this long (a refresh pulls the GitHub shelf first, so it gets longer), and a forced
   read (Refresh) stops the one in flight and starts over. Only the newest read writes the state. */
export const MODELS_READ_MS = 20_000, MODELS_REFRESH_MS = 90_000, HEALTH_READ_MS = 5_000;
let reading: AbortController | null = null;

export async function readModelList(force = false, refresh = false): Promise<void> {
  const s = useModelList.getState();
  if (!force && (s.state === "reading" || (s.state === "ok" && Date.now() - s.at < 30_000))) return;
  reading?.abort();
  const mine = (reading = new AbortController());
  const newest = () => reading === mine;
  const giveUp = setTimeout(() => mine.abort(), refresh ? MODELS_REFRESH_MS : MODELS_READ_MS);
  useModelList.setState({ state: "reading" });
  try {
    const r = await fetch(`${HELPER_ORIGIN}/projects/models${refresh ? "?refresh=1" : ""}`, { cache: "no-store", signal: mine.signal });
    if (!newest()) return;
    if (r.status === 403 || r.status === 404) {
      /* The Helper is there (it answered) but does not know the route: an older one. */
      useModelList.setState({ state: "old", at: Date.now() });
      return;
    }
    if (!r.ok) throw new Error(String(r.status));
    const list = (await r.json()) as ModelList;
    if (!newest()) return;
    useModelList.setState({ list, state: "ok", at: Date.now() });
    usePreviewsOld.setState({ old: false }); /* read again (after an update): the pictures are asked for again */
  } catch {
    if (!newest()) return;
    /* An older Helper refuses the route without the header the page needs, so it reads as a failure: /health says whether one is there. */
    const health = new AbortController();
    const healthGiveUp = setTimeout(() => health.abort(), HEALTH_READ_MS);
    const there = await fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store", signal: health.signal }).then((h) => h.ok, () => false);
    clearTimeout(healthGiveUp);
    if (!newest()) return;
    useModelList.setState({ state: there ? "old" : "off", at: Date.now() });
  } finally {
    clearTimeout(giveUp);
    if (newest()) reading = null;
  }
}

export function useModelFolders(on: boolean) {
  React.useEffect(() => { if (on) void readModelList(); }, [on]);
  return useModelList();
}

/**
 * Part 2.2 (moved here by 🗂 MODLIB 2 so the Library shares it): the model's picture, made once by the Helper. Asked only once the tile is in view; while Blender draws
 * it (202) it asks again every few seconds; with none, the cube stands in. A fetch, never a plain <img src>: an image
 * request carries no Origin and the Helper refuses any request without one.
 */
/** How many times a picture still being drawn (202) is asked for again, and how long before ask `n` (0 first): 3 s, growing by half, 30 s at most (about 7 minutes in all). */
export const PREVIEW_TRIES = 20;
export const previewWait = (n: number): number => Math.min(30_000, Math.round(3000 * 1.5 ** Math.max(0, n)));
export function usePreview(url: string) {
  const box = React.useRef<HTMLDivElement>(null);
  const [src, setSrc] = React.useState<string | null>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  React.useEffect(() => {
    if (!seen || usePreviewsOld.getState().old) return;
    /* ♊ NEONFIX: a tile that goes (or whose model changes) while its picture is on the way stops the request and
       makes no blob URL nobody would free; and a picture Blender never finishes is asked for a bounded number of
       times, each wait longer than the last (`previewWait`), not every 3 s for as long as the tile lives. */
    let gone = false, t = 0, made: string | null = null, tries = 0, fails = 0;
    const stop = new AbortController();
    const ask = async () => {
      try {
        const r = await fetch(url, { cache: "no-store", signal: stop.signal });
        if (gone) return;
        if (r.status === 202) { if (tries < PREVIEW_TRIES) t = window.setTimeout(ask, previewWait(tries++)); return; }
        /* An older Helper: a 403 that reaches the page, or (below) one that does not. */
        if (r.status === 403) { usePreviewsOld.setState({ old: true }); return; }
        if (!r.ok) return;
        const blob = await r.blob();
        if (gone) return;
        made = URL.createObjectURL(blob);
        setSrc(made);
      } catch {
        /* Stopped by this tile going: not the Helper's doing. */
        if (gone) return;
        /* 🛰 WORKPEEK (NEONCPANEL): one failed read is not an old Helper (it may be starting again): asked twice more,
           3 s and 4.5 s apart. A Helper from before pictures fails every time, so the third failure says it. */
        if (fails < 2) t = window.setTimeout(ask, previewWait(fails++));
        else usePreviewsOld.setState({ old: true });
      }
    };
    void ask();
    return () => { gone = true; stop.abort(); window.clearTimeout(t); if (made) URL.revokeObjectURL(made); };
  }, [seen, url]);
  return { box, src };
}
