/**
 * 🦖 C129FIGHT (J, 22 Dec 2026: "these guys are running all in the same static animation"): what a walk made on the spot
 * needs to carry a body: how fast its feet go back over the ground while they are down, and which way its nose points.
 */
import * as THREE from "three";

const LEG = /leg|foot|feet|shin|thigh|calf|paw|hoof|toe/i, HEAD = /head|skull|snout|muzzle|jaw/i, OTHER = /prey|prop|chunk|fish/i;
const named = (o: THREE.Object3D, root: THREE.Object3D, re: RegExp) => { for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (re.test(p.name)) return true; return false; };
function boxOf(m: THREE.Mesh, out: THREE.Box3) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return out.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld); }
function meshes(root: THREE.Object3D, re?: RegExp) { const out: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !named(o, root, OTHER) && (!re || named(o, root, re))) out.push(m); }); return out; }

/** The way its nose points in the file ([x, z], one of the four sides), or null when no head is named. */
export function noseWay(root: THREE.Object3D): [number, number] | null {
  root.updateMatrixWorld(true);
  const head = meshes(root, HEAD), all = new THREE.Box3(), h = new THREE.Box3(), b = new THREE.Box3();
  if (!head.length) return null;
  for (const m of meshes(root)) all.union(boxOf(m, b));
  for (const m of head) h.union(boxOf(m, b));
  const d = h.getCenter(new THREE.Vector3()).sub(all.getCenter(new THREE.Vector3())), s = all.getSize(new THREE.Vector3());
  if (Math.hypot(d.x, d.z) < Math.max(s.x, s.z) * 0.05) return null;
  return Math.abs(d.x) > Math.abs(d.z) ? [Math.sign(d.x), 0] : [0, Math.sign(d.z)];
}

/** Blocks a second a walk made on the spot should be moved at so its planted feet do not slide (null: no legs to read). */
export function footPace(root: THREE.Object3D, clip: THREE.AnimationClip): number | null {
  const legs = meshes(root, LEG);
  if (!legs.length || clip.duration <= 0) return null;
  const N = 24, dt = clip.duration / N, mixer = new THREE.AnimationMixer(root), b = new THREE.Box3();
  mixer.clipAction(clip).play();
  const at: { x: number; y: number; z: number }[][] = [];
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) {
    mixer.setTime(i * dt); root.updateMatrixWorld(true);
    at.push(legs.map((m) => { boxOf(m, b); lo = Math.min(lo, b.min.y); hi = Math.max(hi, b.max.y); return { x: (b.min.x + b.max.x) / 2, y: b.min.y, z: (b.min.z + b.max.z) / 2 }; }));
  }
  mixer.stopAllAction(); mixer.uncacheRoot(root); root.updateMatrixWorld(true);
  const down = lo + (hi - lo) * 0.12, v: number[] = [];
  for (let i = 1; i < N; i++) legs.forEach((_, k) => { const p = at[i - 1]![k]!, q = at[i]![k]!; if (p.y <= down && q.y <= down) v.push(Math.hypot(q.x - p.x, q.z - p.z) / dt); });
  if (!v.length) return null;
  v.sort((x, y) => x - y);
  const pace = v[Math.floor(v.length / 2)]!;
  return pace > 0.05 ? pace : null;
}
