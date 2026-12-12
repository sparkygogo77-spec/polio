/**
 * 📏 SIZECHART: one way to measure a model, used by the chart and by the sandbox, so the same file always comes out the
 * same size: standing at rest (its idle clip's first frame, else as it was made), its body only (no prey props, set
 * pieces, webs or beams), in blocks.
 */
import * as THREE from "three";
import { EFFECT, mergeParts, ownBox, propsOf, setPieces, shrunk } from "@/features/creatures/guest";
import type { Dims } from "./chart";

const HANGS = /silk|dragline|web|thread|strand|rope/i;
const HEAD = /head|skull|jaw|snout|face|mouth|beak|fang|mandible|chelicer|nose/i;
const REST = /idle|(^|_)(rest|stand|breath)/i, NOT_REST = /wall|ceiling|sleep|hammock|layer|hang|rear/i;

export function bodyOf(root: THREE.Object3D): THREE.Object3D {
  let look: THREE.Object3D | null = null;
  root.traverse((o) => { if (!look && /_(root|body)$/i.test(o.name)) look = o; });
  return look ?? root.children[0] ?? root;
}
export const restClip = (clips: readonly THREE.AnimationClip[]) => clips.find((c) => REST.test(c.name) && !NOT_REST.test(c.name)) ?? null;

export type Stand = { box: THREE.Box3; dims: Dims; /** which way its nose points, on the ground (a unit vector) */ front: [number, number]; hide: THREE.Object3D[] };

/** Its box as posed now, in the space of `root`'s parent. */
function boxNow(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D>): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), one = new THREE.Box3();
  const walk = (o: THREE.Object3D) => {
    if (!o.visible || skip.has(o) || HANGS.test(o.name) || EFFECT.test(o.name)) return;
    if ((o as THREE.Mesh).isMesh && !shrunk(o)) { ownBox(o, one); if (!one.isEmpty()) box.union(one); }
    o.children.forEach(walk);
  };
  walk(root);
  return box;
}

/**
 * Poses `root` at rest and measures it. `keep`: it stays posed (the chart draws it so); else it goes back as it was
 * (the sandbox measures one that is already alive). The scale it has now is taken out.
 */
export function standing(root: THREE.Object3D, all: readonly THREE.AnimationClip[], keep = false): Stand | null {
  const clips = mergeParts(all), clip = restClip(clips), body = bodyOf(root);
  const hide = [...propsOf(root, body), ...setPieces(root, body, clips)];
  const mixer = new THREE.AnimationMixer(root);
  if (clip) { mixer.clipAction(clip).play(); mixer.setTime(0); }
  const box = boxNow(root, new Set(hide));
  let head: THREE.Vector3 | null = null;
  root.traverse((o) => { if (!head && HEAD.test(o.name) && !/prey|chunk|victim/i.test(o.name)) head = o.getWorldPosition(new THREE.Vector3()); });
  if (!keep) { mixer.stopAllAction(); mixer.uncacheRoot(root); root.updateMatrixWorld(true); }
  if (box.isEmpty()) return null;
  const s = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = Math.abs(root.scale.y) || 1;
  /* its nose: toward its head, along whichever side that is (a head dead in the middle: the long side, else forward) */
  const dx = head ? (head as THREE.Vector3).x - mid.x : 0, dz = head ? (head as THREE.Vector3).z - mid.z : 0;
  const clear = Math.max(Math.abs(dx), Math.abs(dz)) > Math.max(s.x, s.z) * 0.08;
  const front: [number, number] = clear ? (Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)]) : s.x > s.z * 1.3 ? [1, 0] : [0, 1];
  const along = front[0] !== 0;
  return { box, dims: { h: s.y / k, l: (along ? s.x : s.z) / k, w: (along ? s.z : s.x) / k }, front, hide };
}
