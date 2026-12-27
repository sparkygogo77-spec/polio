/**
 * J: "trying to rate something on this awful layout is cuasing my hotbar to fall and reload, my view of every model should
 * be in a sandbox". Another version of the sandbox's first model goes into the stage already there; making a new view
 * (`stepModel`) threw the stage away, and the hotbar and the player with it. No three.js here: the stage is handed in.
 */
import { useSandbox } from "@/features/creatures/sandbox";
import { plainName } from "@/features/creatures/scenefile";
import { sameFile } from "../spawn";
import { keepSource, replaceFloatingSource, restoreFloating, sourceOf, stepModel, useFloatModels, type FloatModel, type FloatSource } from "./store";

type Box = { x: number; y: number; w: number; h: number };
export type SwapStage = { disposed: boolean; load(src: string, name?: string): Promise<unknown> };
export type SwapHow<S extends SwapStage> = {
  stage: S | null;
  page: Box | null;
  /** False when the next model needs a setting of its own (a place's void): its view is built for it. */
  fits?: boolean;
  /** Just before the file is asked for, and once it is the model shown. */
  before?: (stage: S) => void;
  shown?: (stage: S, model: FloatModel) => void;
  failed?: (words: string) => void;
};

/** `swap`: into the live stage. `step`: a view of its own, as outside the sandbox. */
export function howToChange(at: { inSandbox: boolean; live: boolean; openElsewhere: boolean; fits: boolean }): "swap" | "step" {
  return at.inSandbox && at.live && !at.openElsewhere && at.fits ? "swap" : "step";
}

/** The last pick of each view, and the model really on its stage while a newer one loads. */
const asked = new Map<string, { pick: number; shown: FloatModel; source: string | File[] | null }>();
let picks = 0;

/** Shows `next` in the view `id`, keeping the sandbox when it can. Hands back the id the model is under. */
export function changeModel<S extends SwapStage>(id: string, next: FloatSource, how: SwapHow<S>): string | null {
  const { models } = useFloatModels.getState(), m = models.find((x) => x.id === id), sb = useSandbox.getState();
  const url = next.url, stage = how.stage, inSandbox = sb.view === id;
  const way = howToChange({
    inSandbox, live: !!stage && !stage.disposed, fits: how.fits !== false,
    openElsewhere: !!url && models.some((x) => x.id !== id && !!x.url && sameFile(x.url, url)),
  });
  if (!m || !url || !stage || way === "step") {
    if (inSandbox && url) sb.setMain(url);
    return stepModel(id, next, how.page);
  }
  /* it is on its way, or there, already */
  if (m.url && sameFile(m.url, url)) { if (sb.main !== m.url) sb.setMain(m.url); return id; }
  const was = asked.get(id) ?? { shown: m, source: sourceOf(id) }, pick = ++picks;
  asked.set(id, { ...was, pick });
  const last = () => asked.get(id)?.pick === pick && !stage.disposed;
  /* The stage went while the file loaded: the next one starts from what it shows itself, not from this pick's "before". */
  const closed = () => stage.disposed && asked.get(id)?.pick === pick;
  const name = plainName(next.name).slice(0, 60) || "Model";
  /* The view's file first, then the scene's: the two never differ for the effect that watches them, so it loads once. */
  replaceFloatingSource(id, { name, url });
  sb.setMain(url);
  how.before?.(stage);
  void stage.load(url, name).then(() => {
    if (closed()) asked.delete(id);
    if (!last()) return;
    asked.delete(id);
    keepSource(id, url, was.source);
    const now = useFloatModels.getState().models.find((x) => x.id === id);
    if (now) how.shown?.(stage, now);
  }).catch((e: unknown) => {
    if (closed()) asked.delete(id);
    if (!last()) return;
    asked.delete(id);
    /* The model before is still standing there: its name comes back, and the sandbox is not thrown away for a bad file. */
    restoreFloating(was.shown, was.source);
    if (useSandbox.getState().view === id && was.shown.url) useSandbox.getState().setMain(was.shown.url);
    how.failed?.(`${name} could not open (${(e as Error)?.message ?? "no reason given"}). ${was.shown.name} is still here.`);
  });
  return id;
}
