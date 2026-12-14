"use client";
/**
 * 🎭 SKINFIT (J, 12 Dec 2026: "1st person and third person views of steve or a villager skinned player"): the skin you wear
 * everywhere in the Builder: your arm in first person, your body in third, in the rounds and in the sandbox. Steve until you
 * pick another: the villager, a masked villain, or any skin you painted in the editor.
 *
 * One picture on one canvas: everything that draws you shares its texture, so a pick (or a stroke in the editor) shows at once.
 */
import * as THREE from "three";
import { create } from "zustand";
import { SIZE } from "./layout";
import { fromPicture, type Px } from "./pixels";
import { PEOPLE, paintPerson } from "./people";
import designs from "./designs.json";

/** The editor's own store (`SkinEditor.tsx` writes it). */
export const KEEP = "polio.skins.v1";
const WORN = "polio.skins.worn.v1";
export interface Kept { id: string; name: string; slim: boolean; png: string; at: number }
export interface Store { open: string | null; mine: Kept[] }
export const readStore = (): Store => { try { const v = JSON.parse(localStorage.getItem(KEEP) ?? "") as Store; return Array.isArray(v.mine) ? v : { open: null, mine: [] }; } catch { return { open: null, mine: [] }; } };

export type Look = { id: string; name: string; src: string; slim: boolean; /** the colour of a nose that stands off his face */ nose?: string };
/** Everything you can wear: the two plain people, yours, then the masked villains. */
export function looks(): Look[] {
  const mine = typeof window === "undefined" ? [] : readStore().mine;
  return [
    ...PEOPLE.map((p) => ({ id: p.id, name: p.name, src: `/skins/${p.id}.png`, slim: false, ...(p.nose ? { nose: p.nose } : {}) })),
    ...mine.map((m) => ({ id: `mine:${m.id}`, name: m.name, src: m.png, slim: m.slim })),
    ...designs.map((d) => ({ id: `design:${d.id}`, name: d.name, src: `/skins/${d.id}.png`, slim: false })),
  ];
}
const first = () => { try { return localStorage.getItem(WORN) ?? "steve"; } catch { return "steve"; } };
export const useWorn = create<{ id: string; /** goes up when the picture on him changed */ rev: number }>()(() => ({ id: typeof window === "undefined" ? "steve" : first(), rev: 0 }));

/** Reads any skin picture into the map's own 64 by 64. */
export async function readPicture(src: string): Promise<{ px: Px; slim: boolean } | { wrong: string }> {
  const im = new Image(); im.src = src;
  try { await im.decode(); } catch { return { wrong: "That file is not a picture this browser can open." }; }
  if (im.naturalWidth > 4096 || im.naturalHeight > 4096) return { wrong: "That picture is far too big to be a skin." };
  const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  return fromPicture(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
}

export type Wear = { tex: THREE.CanvasTexture; id: string; slim: boolean; nose: string | null };
let wear: Wear | null = null, turn = 0;
const listeners = new Set<(w: Wear) => void>();
const put = (px: Px) => { const c = wear!.tex.image as HTMLCanvasElement; c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(px), SIZE, SIZE), 0, 0); wear!.tex.needsUpdate = true; };
const tell = () => { for (const f of listeners) f(wear!); useWorn.setState((s) => ({ rev: s.rev + 1 })); };
/** What you wear now. Never empty: Steve is painted here, then the picked file replaces him. */
export function worn(): Wear {
  if (wear) return wear;
  const c = document.createElement("canvas"); c.width = c.height = SIZE;
  const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  wear = { tex, id: "steve", slim: false, nose: null };
  put(paintPerson("steve"));
  void wearNow();
  return wear;
}
/** Puts the picked skin on (again, when the editor changed it). A skin that is gone or does not open leaves what is on. */
export async function wearNow(): Promise<void> {
  if (!wear) return;
  const me = ++turn, l = looks().find((x) => x.id === useWorn.getState().id);
  if (!l) return;
  const person = PEOPLE.find((p) => p.id === l.id), r = person ? { px: paintPerson(person.id), slim: false } : await readPicture(l.src);
  if (me !== turn || "wrong" in r) return;
  wear.id = l.id; wear.slim = l.slim; wear.nose = l.nose ?? null; put(r.px); tell();
}
export function setWorn(id: string) { useWorn.setState({ id }); try { localStorage.setItem(WORN, id); } catch { /* this visit only */ } worn(); void wearNow(); }
/** Calls back with what is on now, and each time it changes. */
export function onWorn(f: (w: Wear) => void): () => void { f(worn()); listeners.add(f); return () => { listeners.delete(f); }; }
