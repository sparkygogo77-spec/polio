/** 🧩 STAGESPLIT: the helpers and types `viewer.ts` had above ModelStage, shared by the stage's parts. */
import * as THREE from "three";

export type ViewName = "front" | "back" | "right" | "left" | "top" | "bottom";
export type Look = "material" | "solid";
export type CameraInfo = { azimuth: number; polar: number; distance: number; target: [number, number, number]; fov: number };
/**
 * 🎞 VIEWER (J, 28 Nov 2026: "first person view, third person back camera angles that follow of course … 1st and 3rd
 * person front please always an option"): the three game cameras, named by 🎥 ANGLES' codes.
 */
export type FollowCode = "1P" | "3P-BACK" | "3P-FRONT";
export const FOLLOWS: { code: FollowCode; label: string; title: string }[] = [
  { code: "1P", label: "1st", title: "First person: from his eyes, following the body" },
  { code: "3P-BACK", label: "3rd back", title: "Third person back (F5): 4 blocks behind, following the body" },
  { code: "3P-FRONT", label: "3rd front", title: "Third person front (F5 twice): 4 blocks in front, facing him" },
];
/** Where a take is: seconds, its 1-based frame at its own rate, how many frames, the rate, and whether it is paused. */
export type TakeTime = { time: number; frame: number; frames: number; fps: number; duration: number; paused: boolean };
/** 🎞 VIEWER: the take's time and frame on a stage (null for a still model), for Mark up to save on each mark. */
export const takeTimeOf = (stage: { takeTime(): TakeTime | null } | null | undefined): TakeTime | null => stage?.takeTime() ?? null;
/** Player eyes above the feet, and the game's third-person distance, in blocks (one model unit is one block). */
export const EYE = 1.62;
/** 🎥 KEEPZOOM: a camera carried from one file to the next (see `ModelStage.carryView`). */
export type CarriedView = { offset: [number, number, number]; aim: [number, number, number]; follow: FollowCode | null };
/** 🎥 1st person's lens: Minecraft's Quake Pro, 110° up and down (J asked for "quake pro" on 29 Nov; FPARM, 30 Nov, matched it exactly). */
export const FIRST_FOV = 110;
/** 🎥 FPARM: an arm, or what it holds, the parts 1st person keeps. */
export const ARM_PART = /arm(?!or)|hand|fist|glove|wrist|finger|ring/i;
/**
 * 🎥 FPARM: the player's whole body above the head: the highest ancestor named as a player (…_player, a rig), else the
 * nearest one that also holds an arm. Null when the head stands alone (nothing else is hidden then).
 */
export function bodyOf(head: THREE.Object3D, root: THREE.Object3D): THREE.Object3D | null {
  let named: THREE.Object3D | null = null, holding: THREE.Object3D | null = null;
  for (let n = head.parent; n && n !== root; n = n.parent) {
    if (/player|character|rig\b/i.test(n.name)) named = n;
    if (!holding) { let arm = false; n.traverse((c) => { if (ARM_PART.test(c.name)) arm = true; }); if (arm) holding = n; }
  }
  return named ?? holding;
}
/** 🎥 TAKEVIEW part 2: a part that is the head itself, under a head group that holds more. */
export const HEAD_PART = /head(?!\s*group)|skull|hair|hat|helmet|eye|face|brow|mouth|nose|ear\b/i;
/** 🎥 TAKEVIEW: the biggest part first person may hide when the take has no head (a helmet's box corner to corner). */
export const HEAD_SIZE = 0.9;
/** 🎥 TAKEVIEW: a glow, flash, strand, boost or particle: see-through, added light, points or sprites. Never hidden in 1st. */
export function isEffect(m: THREE.Object3D): boolean {
  const o = m as THREE.Mesh;
  if ((o as unknown as THREE.Points).isPoints || (o as unknown as THREE.Sprite).isSprite) return true;
  const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
  return mats.some((x) => x.transparent || x.blending === THREE.AdditiveBlending || ((x as THREE.MeshStandardMaterial).emissiveIntensity ?? 0) > 1);
}
export const THIRD = 4;
/** Which of the file's own cameras is which code: its name, by 🎥 ANGLES' codes or plain words. */
export function followOfName(name: string): FollowCode | null {
  const n = name.toLowerCase().replace(/[\s_.-]+/g, "");
  if (/(3pback|thirdpersonback|tpback|f5back|back3p)/.test(n)) return "3P-BACK";
  if (/(3pfront|thirdpersonfront|tpfront|f5front|front3p)/.test(n)) return "3P-FRONT";
  if (/^(cam(era)?)?(1p|firstperson|fp|pov|eyes?)(cam(era)?)?\d*$/.test(n)) return "1P";
  return null;
}
/**
 * The frame rate a take was recorded at, from its keys: one over the shortest step between two keys of any track
 * (Blender bakes a key per frame; a sparse take's keys still sit on whole frames). Null with no keys.
 */
export function fpsOfTimes(tracks: ArrayLike<number>[]): number | null {
  let step = Infinity;
  for (const t of tracks) for (let i = 1; i < t.length; i++) { const d = t[i]! - t[i - 1]!; if (d > 1e-4 && d < step) step = d; }
  if (!Number.isFinite(step)) return null;
  const f = Math.round(1 / step);
  return f >= 1 && f <= 240 ? f : null;
}

/** The angle the review site opened takes at ("35deg 75deg auto"). */
export const HOME = { azimuth: 35, polar: 75 };
export const DIRS: Record<ViewName, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0, 1),
  back: new THREE.Vector3(0, 0, -1),
  right: new THREE.Vector3(1, 0, 0),
  left: new THREE.Vector3(-1, 0, 0),
  top: new THREE.Vector3(0, 1, 0.0001),
  bottom: new THREE.Vector3(0, -1, 0.0001),
};
export const SOLID = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.85, metalness: 0 });
export const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** ⚔ FIGHTS: one recorded frame of the sandbox (for the replay of the last hit). */
export type ReplayFrame = { t: number; poses: { o: THREE.Object3D; mixer: THREE.AnimationMixer; p: THREE.Vector3; q: THREE.Quaternion; acts: { a: THREE.AnimationAction; time: number; w: number }[] }[] };

/** A part's name as Blender shows it: the object's name (a multi-material mesh splits into children named after it). */
export function partName(m: THREE.Object3D): string {
  let o: THREE.Object3D | null = m;
  while (o && (!o.name || /^(Mesh|Object|node)?_?\d*$/.test(o.name))) o = o.parent;
  return o?.name || "unnamed part";
}

/**
 * 🏮 MODELBOARD (J's super_jump_r2, 28 Nov 2026: the takes stood as specks on a 669-wide ground): the box the view is
 * fitted to leaves out flat ground and floor planes (a mesh far thinner than it is wide), so the takes on them fill the
 * view. A model made only of flat parts keeps its whole box.
 */
export function fitBox(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(obj);
  const kept = new THREE.Box3();
  const b = new THREE.Box3(), s = new THREE.Vector3();
  /*
   * 🐙 KRAKENVIEW (J, 1 Dec: "I can't see anything in the kraken one"): a part shrunk away (a prop a take hides by
   * scale 0.001 until its clip, parked wherever it waits) or hidden is not what shows, so it does not stretch the
   * frame: the kraken's boats and spray sat 50 blocks round it and the creature came out a speck. "Shrunk" is beside
   * the model's own biggest part scale, so a model built in millimetres (every part at 0.001) still frames on all.
   */
  let top = 0;
  obj.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) top = Math.max(top, o.matrixWorld.getMaxScaleOnAxis()); });
  const shown = new Set<THREE.Object3D>();
  obj.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && o.matrixWorld.getMaxScaleOnAxis() >= top * 0.01) shown.add(o); });
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || !shown.has(m)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    b.getSize(s);
    const flat = s.y <= 0.02 * Math.max(s.x, s.z) && Math.max(s.x, s.z) > 0;
    if (!flat) kept.union(b);
  });
  return kept.isEmpty() ? all : kept;
}
