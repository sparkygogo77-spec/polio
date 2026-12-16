"use client";
/**
 * 🎛 SANDGUN3 (J, 16 Dec 2026, note 169: "i should be able to rate each part of the gun and if they cross over to other iterations
 * my ratings should save and cross over as well"): a part's score is kept by what the part is made of (its name and its meshes'
 * points), so the same barrel in option B, or in the next round, already wears the score he gave it in option A. The option's own
 * rating (rounds/rates) is written too, so it goes with the round's Send as before.
 */
import * as THREE from "three";
import { create } from "zustand";

const KEY = "polio.held.partRates.v1", MOST = 600;
const id = (part: string, sig: string) => `${part}\u0001${sig}`;
function read(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Record<string, unknown> | null; return v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === "number" && n >= 1 && n <= 10)) as Record<string, number> : {}; } catch { return {}; }
}
export const usePartRates = create<{ all: Record<string, number> }>()(() => ({ all: read() }));
/** The score this part carries from wherever it was rated (null: never). */
export const carried = (all: Record<string, number>, part: string, sig: string): number | null => (sig ? all[id(part, sig)] ?? null : null);
export function keepCarried(part: string, sig: string, n: number | null) {
  if (!sig) return;
  const all = { ...usePartRates.getState().all }, k = id(part, sig);
  delete all[k]; if (n != null) all[k] = n;
  const keys = Object.keys(all); for (const old of keys.slice(0, Math.max(0, keys.length - MOST))) delete all[old];
  usePartRates.setState({ all });
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full */ }
}
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === KEY) usePartRates.setState({ all: read() }); });

/** 🎛 SANDGUN3 (note 169: "if they cross over to other iterations my ratings should save and cross over as well"): a part is the
 *  same part in another option when its meshes have the same points (count and size, to a millimetre). */
const sigs = new WeakMap<THREE.Object3D, string>();
export function sigOf(o: THREE.Object3D): string {
  const had = sigs.get(o); if (had) return had;
  let n = 0; const b = new THREE.Box3(), all = new THREE.Box3();
  o.traverse((x) => { const g = (x as THREE.Mesh).geometry; if (!g?.attributes?.position) return; n += g.attributes.position.count; g.computeBoundingBox(); if (g.boundingBox) all.union(b.copy(g.boundingBox)); });
  const s = all.isEmpty() ? [0, 0, 0] : all.getSize(new THREE.Vector3()).toArray().map((x) => Math.round(x * 1000));
  const out = `${n}:${s.join("x")}`; sigs.set(o, out); return out;
}
