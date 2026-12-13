"use client";
/**
 * 📏 SIZECHART: the chart's two lines into an open sandbox. A size changed on the chart is worn at once by every one of
 * that mob standing there; and the two J asked to see together stand side by side, still, at their sizes, the camera on
 * both, until he lets them live.
 */
import * as React from "react";
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import { useSandbox } from "@/features/creatures/sandbox";
import { savedSize } from "@/features/creatures/sizes";
import { CAME_KEY, CHART_EVENT, CHART_KEY, pathIn } from "./chart";
import { useChart } from "./store";
import { noseOf, restClip, standing } from "./measure";

/** Every creature here at the size it should be now. Says how many changed. */
export function wearSizes(st: ModelStage, mainUrl: string): number {
  let n = 0;
  const main = savedSize(mainUrl, () => (st.root ? standing(st.root, st.allClips)?.dims ?? null : null)) ?? 1;
  if (!st.mainIsItem() && Math.abs(st.sizeNow() - main) > 1e-3) { st.setSize(main); n++; }
  for (const g of st.guests) {
    if (g.item) continue;
    const k = savedSize(g.url, () => standing(g.root, g.clips)?.dims ?? null) ?? 1;
    if (Math.abs(g.size - k) > 1e-3) { g.setSize(k); g.place(g.base.x, g.base.z, (x, z) => st.groundAt(x, z)); n++; }
  }
  st.rest(false);
  return n;
}

/** Which way a creature in the world is really looking (its face, else the heading it walks by). */
function facing(root: THREE.Object3D, heading: number): number {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root), s = b.getSize(new THREE.Vector3()), n = noseOf(root, b.getCenter(new THREE.Vector3()), Math.max(s.x, s.z));
  return n ? Math.atan2(n.x, n.y) : heading;
}

/** The first model and one guest beside it, both still, seen from the front. False while either is not there yet. */
export function standTogether(st: ModelStage, mainUrl: string, guestUrl: string): boolean {
  const w = st.world, g = st.guests.find((x) => pathIn(x.url) === pathIn(guestUrl));
  if (!w || !st.life || !g) return false;
  wearSizes(st, mainUrl);
  const still = restClip(st.allClips)?.name ?? st.life.sort.rests[0];
  if (still) st.holdClip(still.split("|")[0]!);
  const rest = restClip(g.clips)?.name ?? st.guestsState().find((x) => x.id === g.id)?.rests[0];
  if (rest) g.hold(rest); else g.auto = false;
  /* shoulder to shoulder, looking the same way */
  const face = st.root ? facing(st.root, st.life.heading) : st.life.heading, side: [number, number] = [Math.cos(face), -Math.sin(face)];
  /* on the side the anvil is not */
  const av = st.anvil?.group.position;
  if (av && (av.x - w.base.x) * side[0] + (av.z - w.base.z) * side[1] > 0) { side[0] = -side[0]; side[1] = -side[1]; }
  const gap = st.mainRadius() + g.radius + Math.max(0.5, Math.min(st.mainRadius(), g.radius) * 0.3);
  g.heading += face - facing(g.root, g.heading);
  g.why = st.mainWhy = "standing still for you to compare: press Let it live to free it";
  g.place(w.base.x + side[0] * gap, w.base.z + side[1] * gap, (x, z) => st.groundAt(x, z));
  if (st.root) st.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  if (st.root) box.union(new THREE.Box3().setFromObject(w.look));
  box.union(new THREE.Box3().setFromObject(g.root));
  const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const fov = (st.camera.fov * Math.PI) / 180, far = Math.max(size.y, Math.hypot(size.x, size.z) / st.camera.aspect) / (2 * Math.tan(fov / 2)) * 1.25 + Math.min(size.x, size.z) / 2;
  const ahead = new THREE.Vector3(Math.sin(face) * 0.92 + side[0] * 0.25, 0.22, Math.cos(face) * 0.92 + side[1] * 0.25).normalize();
  st.controls.maxDistance = Math.max(st.controls.maxDistance, far * 2);
  st.controls.target.copy(mid);
  st.camera.position.copy(mid).addScaledVector(ahead, far);
  st.camera.lookAt(mid);
  st.rest(false);
  return true;
}

/** In the model view that holds the sandbox (`url`: its first model; undefined while it is not the sandbox). */
export function useChartLive(getStage: () => ModelStage | null, url: string | undefined) {
  React.useEffect(() => {
    if (!url) return;
    const on = () => { const st = getStage(); if (st?.world) wearSizes(st, url); };
    const other = (e: StorageEvent) => { if (e.key === CHART_KEY || e.key === CAME_KEY) on(); };
    window.addEventListener(CHART_EVENT, on); window.addEventListener("storage", other);
    return () => { window.removeEventListener(CHART_EVENT, on); window.removeEventListener("storage", other); };
  }, [getStage, url]);
  const at = useChart((s) => s.pair?.at ?? 0);
  React.useEffect(() => {
    if (!url || !at) return;
    let t = 0, tries = 0;
    const go = () => {
      const p = useChart.getState().pair, st = getStage();
      if (!p || p.at !== at || pathIn(p.a) !== pathIn(url)) return;
      const here = useSandbox.getState().guests.some((g) => pathIn(g.url) === pathIn(p.b));
      if (here && st && standTogether(st, p.a, p.b)) { useChart.setState({ pair: null }); return; }
      if (tries++ < 240) t = window.setTimeout(go, 250);
    };
    go();
    return () => window.clearTimeout(t);
  }, [getStage, url, at]);
}
