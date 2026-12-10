"use client";
/**
 * 🏠 HOMEHUB2: the creature models the animation map can play in 3D. The mod's page fills this from the Helper's
 * library (each creature's shown .glb); the map reads it wherever it stands (the page, the C-Panel, the sandbox, the
 * board), so a thing with a model plays its moves on the model instead of saying "no map yet".
 */
import { create } from "zustand";

export type MapModel = { id: string; name: string; url: string };
export const useMapModels = create<{ list: MapModel[] }>(() => ({ list: [] }));
export function setMapModels(list: MapModel[]) {
  const now = useMapModels.getState().list;
  if (now.length === list.length && now.every((m, i) => m.id === list[i]!.id && m.url === list[i]!.url)) return;
  useMapModels.setState({ list });
}

const word = (s: string) => s.toLowerCase().replace(/^creature:/, "").replace(/[^a-z0-9]/g, "");
/** The model of a map thing ("mammoth" ↔ "creature:mammoth"), by its whole word: "spider" never takes "spidercrab". */
export function modelOfThing(thing: string, list: readonly MapModel[]): MapModel | null {
  const t = word(thing);
  return list.find((m) => word(m.id) === t) ?? list.find((m) => word(m.name) === t) ?? null;
}
/** The creatures with no thing of their own on the map: each becomes a thing under Mobs. */
export function extraThings(things: readonly { id: string }[], list: readonly MapModel[]): { id: string; kind: string; label: string; map?: string; colour?: string }[] {
  return list.filter((m) => !things.some((t) => word(t.id) === word(m.id) || word(t.id) === word(m.name))).map((m) => ({ id: `model:${word(m.id)}`, kind: "mobs", label: m.name }));
}
export const modelOfExtra = (thing: string, list: readonly MapModel[]) => (thing.startsWith("model:") ? list.find((m) => word(m.id) === thing.slice(6)) ?? null : null);

/* For tests and J's console: stand a model in without the Helper. */
if (typeof window !== "undefined") (window as unknown as { __mapModels?: unknown }).__mapModels = { set: setMapModels, list: () => useMapModels.getState().list };
