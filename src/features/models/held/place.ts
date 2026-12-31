/**
 * Where a gun is held in the first-person hand view, from the hip to aimed (split out of `hands.ts` by 🔦 LABFIX so plain Node
 * tests can place a gun: three.js only). The view's own space: x right, y up, -z ahead.
 */
import * as THREE from "three";
import type { GunFit, V3 } from "./fit";
import { oneHanded, reloadShakeOffset } from "./handling";
import { idleBreathPose } from "./aimRules";
import { isPlain, parsed } from "@/core/otherTabs";

const D = THREE.MathUtils.degToRad, v3 = (a: V3) => new THREE.Vector3(...a);
/** Reach the magazine before release and hold through insertion, in clip seconds. */
export function reloadReach(at: number, duration: number, marks?: Record<string, number>) {
  if (duration <= 0) return 0;
  const release = Math.min(marks?.mag_release ?? duration * 0.14, duration * 0.18);
  const seated = Math.min(marks?.mag_in ?? duration * 0.72, duration * 0.85);
  return THREE.MathUtils.smoothstep(at, 0, release) *
    (1 - THREE.MathUtils.smoothstep(at, seated, Math.min(duration, seated + 0.35)));
}

export const HAND_FOV = 70;
/** Zoom the first-person mesh around the sight axis without moving the world or the aim ray. */
export function sightFov(aim: number, base = HAND_FOV) {
  const t = THREE.MathUtils.clamp(aim, 0, 1);
  const magnification = 1 + .46 * t * t * (3 - 2 * t);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(D(base) / 2) / magnification));
}
/** A gun's kick (`play/gunRules.ts` Recoil). */
export type Kick = { pitch: number; back: number; up: number; roll: number; yaw?: number; side?: number };
const STILL: Kick = { pitch: 0, back: 0, up: 0, roll: 0 };
/** Where the grip is from the hip and where the sights are when aiming, for a short gun and a long one. */
/* 🎛 SANDGUN (J, 15 Dec: "the hand is covering too much and the gun looks small"): the hip grip nearer the eye and further right,
   so the gun reads as big as it does by itself and in game; the arm is the same skin arm for every gun, so a swap never grows it. */
/* 🔦 LABFIX (J, 16 Dec: "the target … is not close at all"): aimed, the sight is ON the view's axis (x 0, y 0), so it sits on
   the reticle in the middle at any width or zoom, where the shot goes (`aimRules.ts`); it was held 2-4° under it. A rifle is
   held a little further off, so its arms and stock no longer fill half the view. */
const storageKey="polio.hip.pose.v1";
export const defaultHip = {out:3, down:2, reach:6, pitch:2, yaw:0, roll:0, size:0};
export type HipPose = typeof defaultHip;
export function cleanHip(raw:Partial<HipPose>):HipPose {
  const next={...defaultHip};
  for(const key of Object.keys(next) as (keyof HipPose)[]){
    const n=raw?.[key];
    if(typeof n==="number" && Number.isFinite(n)) next[key]=Math.max(-10,Math.min(15,n));
  }
  return next;
}
export type PoseMode = "rest" | "walk" | "fly" | "ads";
export const defaultAds: HipPose = { out: 0, down: 0, reach: 0, pitch: 0, yaw: 0, roll: 0, size: 0 };
const modes: Partial<Record<PoseMode, HipPose>> = {};
function modeKey(mode: PoseMode) { return mode === "rest" ? storageKey : storageKey + "." + mode; }
/** The modes read from the browser: the hand asks for its pose every frame, so each is read once. */
const known = new Set<PoseMode>();
/** What a full browser refused: it stays in this tab and goes with that mode's next save. */
const unsaved: Partial<Record<PoseMode, Partial<HipPose>>> = {};
/** What the browser holds for a mode now. null: nothing; undefined: not readable. */
function storedPose(mode: PoseMode): HipPose | null | undefined {
  try {
    const raw = localStorage.getItem(modeKey(mode)), kept = parsed(raw);
    return raw === null ? null : isPlain(kept) ? cleanFor(mode, kept as Partial<HipPose>) : undefined;
  } catch { return undefined; }
}
/**
 * A whole pose is handed over, but only the numbers that differ from `had` (this tab's pose until now) are J's change:
 * they go over what the browser holds, so the other tab's stay. `had` null: all of them are.
 */
function keepPose(mode: PoseMode, pose: HipPose, had: HipPose | null) {
  const next = cleanFor(mode, pose), stored = had && storedPose(mode);
  /* Nothing stored for a mode of its own: never set, or put back to follow in the other tab. */
  const base = stored ?? (stored === null && mode === "ads" ? defaultAds : stored === null && mode !== "rest" ? hipPose : had) ?? next;
  const changes: Partial<HipPose> = had ? { ...unsaved[mode] } : next;
  if (had) for (const key of Object.keys(next) as (keyof HipPose)[]) if (next[key] !== had[key]) changes[key] = next[key];
  const all = { ...base, ...changes };
  if (mode === "rest") hipPose = all; else { modes[mode] = all; known.add(mode); }
  try { localStorage.setItem(modeKey(mode), JSON.stringify(all)); delete unsaved[mode]; return true; }
  catch { unsaved[mode] = stored ? changes : all; return false; }
}
function cleanFor(mode: PoseMode, raw: Partial<HipPose>): HipPose {
  const base = mode === "ads" ? defaultAds : defaultHip;
  const next = { ...base };
  const lo = mode === "ads" ? -50 : -10, hi = mode === "ads" ? 50 : 15;
  for (const key of Object.keys(next) as (keyof HipPose)[]) {
    const n = raw?.[key];
    if (typeof n === "number" && Number.isFinite(n)) next[key] = Math.max(lo, Math.min(hi, n));
  }
  return next;
}
export function poseFor(mode: PoseMode) {
  if (mode === "rest") return hipPose;
  if (!known.has(mode)) { known.add(mode); modes[mode] = storedPose(mode) ?? undefined; }
  return modes[mode] ?? (mode === "ads" ? defaultAds : hipPose);
}
export function setPose(mode: PoseMode, value?: HipPose) {
  if (value) return keepPose(mode, value, poseFor(mode));
  if (mode === "rest") return keepPose(mode, defaultHip, null);
  delete modes[mode]; delete unsaved[mode]; known.add(mode);
  try { localStorage.removeItem(modeKey(mode)); return true; } catch { return false; }
}
const positions = new WeakMap<THREE.Object3D, HipPose>();
function smoothPose(holder: THREE.Object3D, mode: PoseMode, dt: number) {
  const target = poseFor(mode), p = positions.get(holder) ?? { ...target };
  const k = 1 - Math.exp(-dt * 14);
  for (const key of Object.keys(defaultHip) as (keyof HipPose)[]) p[key] += (target[key] - p[key]) * k;
  positions.set(holder, p);
  return p;
}
export let hipPose={...defaultHip};
try { if(typeof localStorage!=="undefined") hipPose=cleanHip(JSON.parse(localStorage.getItem(storageKey)??"{}")); } catch {}
export function saveHip(pose:HipPose){
  return keepPose("rest", pose, hipPose);
}
const HIP = { short: v3([0.25, -0.33, -0.66]), long: v3([0.25, -0.3, -0.6]) }, ADS = { short: v3([0, 0, -0.8]), long: v3([0, 0, -0.52]) };
/** The arms in the hand view are drawn this much of the skin arm's size (the game's first-person arm is slim beside the
 *  item; at full size two arms covered half the view). The fist still lands on the grip. */
export const FP_ARM = 0.68;

/** In a reload it comes up before you, nearer the middle, tipped so the magazine shows. */
const LOAD = { short: v3([0.13, -0.17, -0.78]), long: v3([0.16, -0.2, -0.62]) };
/**
 * 🎛 SANDGUN2 (J, 15 Dec: "the inspect also moves weird in the hand create animations for the hand movements"): the gun's own
 * inspect clip turned the gun about inside a still fist, so the arm chased the grip. Now the hand does it: the gun comes up
 * before you, the wrist swings the muzzle across so its whole left side faces you (the slide stop, the grip panel), then
 * tips the muzzle up and rolls it toward you (the top, the sights), and puts it back. The grip stays in the fist all the way; the other hand
 * stays down out of the way (a rifle keeps it under the barrel). Keys in degrees, at shares of the move.
 */
export type Turn = { lift: number; roll: number; yaw: number; tip: number };
export const NO_TURN: Turn = { lift: 0, roll: 0, yaw: 0, tip: 0 };
const TURN_KEYS: { at: number; t: Turn }[] = [
  { at: 0, t: NO_TURN },
  { at: 0.14, t: { lift: 1, roll: 0, yaw: 22, tip: 8 } },
  { at: 0.4, t: { lift: 1, roll: 14, yaw: 64, tip: 6 } },
  { at: 0.52, t: { lift: 1, roll: 12, yaw: 58, tip: 8 } },
  { at: 0.78, t: { lift: 1, roll: -34, yaw: 24, tip: 32 } },
  { at: 0.92, t: { lift: 0.3, roll: -8, yaw: 6, tip: 6 } },
  { at: 1, t: NO_TURN },
];
/** Where the hand has the gun `p` (0 to 1) of the way through an inspect. */
export function inspectTurn(p: number): Turn {
  if (!(p > 0 && p < 1)) return NO_TURN;
  const i = Math.max(0, TURN_KEYS.findIndex((k) => k.at > p) - 1), a = TURN_KEYS[i]!, b = TURN_KEYS[i + 1] ?? a, x = (p - a.at) / Math.max(1e-6, b.at - a.at), s = x * x * (3 - 2 * x);
  const m = (k: keyof Turn) => a.t[k] + (b.t[k] - a.t[k]) * s;
  return { lift: m("lift"), roll: m("roll"), yaw: m("yaw"), tip: m("tip") };
}
/** Where an inspect holds the gun: before you, a little right of the middle, near enough to see. */
const LOOK = { short: v3([0.17, -0.22, -0.56]), long: v3([0.18, -0.24, -0.5]) };
/** The view's axes, for the wrist's turn: up, ahead (rolling about the barrel), across. */
export const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, -1), SIDE = new THREE.Vector3(1, 0, 0);

/** 🎯 C138 (J: "maybe i should see it flick up and give me proper depth perception"): the wrist's flick on the way between the hip
 *  and the eye, so you see along the gun as it comes up. Nothing at either end. `settle` (-1 to 1): the small lock-in as the sights
 *  arrive; it only turns and pulls along the view, so the sight stays on the reticle. Metres and degrees, muzzle up +. */
export type FlickPose = { liftY: number; pullZ: number; pitchDeg: number; rollDeg: number; yawDeg: number };
export function adsFlickPose(e: number, long: boolean, settle = 0): FlickPose {
  const arc = e > 0 && e < 1 ? Math.sin(Math.PI * e) * (1 - 0.25 * e) : 0, s = e > 0 ? settle * Math.min(1, e) : 0;
  return {
    liftY: (long ? 0.014 : 0.018) * arc,
    pullZ: (long ? 0.022 : 0.03) * arc + 0.004 * s,
    pitchDeg: (long ? 5.5 : 7) * arc + (long ? 0.5 : 0.7) * s,
    rollDeg: (long ? -5 : -4) * arc + 0.6 * s,
    yawDeg: (long ? 2.5 : 2) * arc,
  };
}

/** A gun in the view: at the hip, coming up to the eye as `e` goes 0 to 1. `eye`: another point to look through (a dot).
 *  `load`: how far into a reload's hold it is. `turn`: the hand turning it to look it over (an inspect). */
export function placeGun(holder: THREE.Object3D, f: GunFit, e: number, kick: Kick = STILL, eye: V3 | THREE.Vector3 = f.sight, load = 0, turn: Turn = NO_TURN, mode: PoseMode = "rest", dt = 1, progress = 0, settle = 0) {
  const shake = reloadShakeOffset(progress, e);
  const single = oneHanded();
  const time = holder.userData.handSeconds = (holder.userData.handSeconds ?? 0) + dt;
  const pose = smoothPose(holder, mode, dt);
  const lift = turn.lift * (1 - e);
  const hip = (f.long ? HIP.long : HIP.short).clone().lerp(f.long ? LOAD.long : LOAD.short, load).lerp(f.long ? LOOK.long : LOOK.short, lift), ads = f.long ? ADS.long : ADS.short, k = f.long ? 0.6 : 1;
  const free=(1-load)*(1-lift);
  hip.x+=pose.out*.01*free;
  hip.y-=pose.down*.01*free;
  hip.z-=pose.reach*.01*free;
  const weight = free * (1 - e);
  const scale = f.scale * (1 + pose.size * weight / 100);
  holder.scale.setScalar(scale);
  holder.rotation.set(D(-pose.pitch * weight), Math.PI / 2 + D(5.5 * (1 - e) + 9 * load + pose.yaw * weight), 0, "YXZ");
  if (pose.roll && weight) holder.rotateX(D(pose.roll * weight));
  /* the wrist's turn, in the view's own axes, so it is the same for every gun's own way round */
  if (lift > 1e-4 || Math.abs(turn.roll) > 1e-3) {
    const w = 1 - e;
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(SIDE, D(turn.tip * w)));
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, D(turn.yaw * w)));
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(AHEAD, D(-turn.roll * w)));
  }
  /* 🔫 GUNHAND (J, 13 Dec 2026: "the reload is orientated the wrong way"): the muzzle stays ahead of you and goes up; the gun rolls
     so the foot of its grip swings out to your left hand. It turned its side across the view, the magazine hidden behind the arm. */
  if (single) holder.rotateX(D((-7 + Math.sin(time*1.8)) * weight));
  holder.rotateZ(D(-9 * e * load - 4 * shake.rack));
  holder.rotateZ(D((f.long ? 14 : 24) * load * (1-.88*e))); holder.rotateX(D((f.long ? 26 : 38) * load * (1-.72*e)));
  holder.rotateZ(D(kick.pitch * k * (single ? 1.2 : 1))); holder.rotateX(D(kick.roll * 0.45));
  if (kick.yaw) holder.rotateY(D(kick.yaw * 0.35));
  /* before the sight is placed, so it still comes up to the middle however the wrist is turned; not in a reload or an inspect */
  const flick = adsFlickPose(e, f.long, settle);
  holder.rotateY(D(flick.yawDeg * free)); holder.rotateZ(D(flick.pitchDeg * free)); holder.rotateX(D(flick.rollDeg * free));
  const at = (p: V3 | THREE.Vector3) => (Array.isArray(p) ? v3(p) : p.clone()).multiplyScalar(scale).applyQuaternion(holder.quaternion);
  const a = hip.clone().sub(at(f.grip)), b = ads.clone().sub(at(eye));
  holder.position.lerpVectors(a, b, e).add(new THREE.Vector3(shake.x + (kick.side ?? 0), kick.up + shake.y - .085*e*load + flick.liftY*free, kick.back + shake.z + flick.pullZ*free));
  holder.updateMatrix();
}

type RearMesh = { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 };

/** Project the faces crossing the sight line onto Y. A wide clamp can block
 * the entire slice even when none of its vertices are near the middle. */
function rearSection(meshes: RearMesh[], z: number, bounds: THREE.Box3) {
  const bands: [number, number][] = [];
  const triangle = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { geometry, matrix } of meshes) {
    const p = geometry.getAttribute("position"), index = geometry.index;
    if (!p) continue;
    const count = index?.count ?? p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      for (let j = 0; j < 3; j++) {
        triangle[j]!.fromBufferAttribute(p, index ? index.getX(i + j) : i + j).applyMatrix4(matrix);
      }
      let lo = Infinity, hi = -Infinity;
      for (let j = 0; j < 3; j++) {
        const a = triangle[j]!, b = triangle[(j + 1) % 3]!;
        if (a.z !== z && (a.z < z) === (b.z < z)) continue;
        const y = a.z === z ? a.y : a.y + (b.y - a.y) * (z - a.z) / (b.z - a.z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      if (lo <= hi) bands.push([lo, hi]);
    }
  }
  const h = bounds.max.y - bounds.min.y;
  let top = -Infinity, gap = 0, center: number | undefined;
  for (const [lo, hi] of bands.sort((a, b) => a[0] - b[0])) {
    const mid = (lo + top) / 2;
    // Ignore seams and spaces under the tower. Low pistol notches are open above.
    if (h > 0.02 && mid >= bounds.min.y + h * 0.5 && lo - top > Math.max(gap, 0.003)) {
      gap = lo - top;
      center = mid;
    }
    top = Math.max(top, hi);
  }
  return { center, gap, top, z };
}

/* What the last `readSights` found: a box a kind, and the rear sight's meshes (their matrices are used again). */
const front = new THREE.Box3(), rear = new THREE.Box3(), iron = new THREE.Box3();
const receiver = new THREE.Box3(), optic = new THREE.Box3(), reticle = new THREE.Box3();
const opticLens = new THREE.Box3(), opticBody = new THREE.Box3();
const KINDS = [front, rear, iron, receiver, optic, reticle, opticLens, opticBody];
const OPTIC_LENS_RE = /(lens|glass|tube|bore|window)/i;
const OPTIC_MOUNT_RE = /(mount|clamp|rail|riser|turret|knob|screw|cap|base|lug|bracket)/i;
const matrix = new THREE.Matrix4(), box = new THREE.Box3(), rearMatrices: THREE.Matrix4[] = [];
let rearMeshes: RearMesh[] = [];

/** 🎯 PEEPEYE (J, 23 Dec: his M16 picture, the rear ring filling the view): how far the eye is behind the closed rear ring of a long
 *  gun "In your hands", in the hand view's metres. Every other gun keeps `ADS`. */
export const PEEP_EYE = 0.17;
/** The nearest that ring comes to the eye, kick and all. Every other gun stops at `ADS_CLEAR`, where Play stops it (`MIN_ADS_EYE_DIST`). */
const EYE_CLEAR = 0.12, ADS_CLEAR = 0.14;
/** Held against the shoulder, so your eye is up at the sight. A Ray Gun is as long and has a ring, but no stock: it is held out like a pistol. */
function shouldered(root: THREE.Object3D) {
  let stock = false;
  root.traverse((n) => { stock ||= /stock|butt(?!on)/i.test(n.name); });
  return stock;
}

/** Read edited boxes in holder space, before hand sway or camera projection.
 * Transform each local box once so rotating the wrist cannot inflate its bounds.
 * `sign` takes everything the sight line is worked out from. */
function readSights(root: THREE.Object3D, fit: GunFit, sign: Sign) {
  for (const b of KINDS) b.makeEmpty();
  rearMeshes = [];
  sign.length = 0;
  sign.push(fit.sight[0], fit.sight[1], fit.sight[2]);
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    let target: THREE.Box3 | undefined;
    let isLens = false, isMount = false;
    for (let part: THREE.Object3D | null = node; part && part !== root.parent; part = part.parent) {
      const name = part.name;
      if (OPTIC_LENS_RE.test(name)) isLens = true;
      if (OPTIC_MOUNT_RE.test(name)) isMount = true;
      if (/reticle/i.test(name)) target = reticle;
      else if (/optic|scope|red_?dot/i.test(name)) target = optic;
      else if (/sight|bead/i.test(name)) {
        target = /front|bead/i.test(name) ? front : /rear|back/i.test(name) ? rear : iron;
      } else if (/receiver|slide|frame/i.test(name)) target ??= receiver;
      if (target && target !== receiver) break;
    }
    if (!target || (target === optic && isMount)) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox) return;
    matrix.identity();
    for (let part: THREE.Object3D | null = node; part && part !== root.parent; part = part.parent) {
      if (part.matrixAutoUpdate) part.updateMatrix();
      matrix.premultiply(part.matrix);
    }
    box.copy(geometry.boundingBox).applyMatrix4(matrix);
    target.union(box);
    if (target === optic) {
      if (isLens && !isMount) opticLens.union(box);
      if (!isMount) opticBody.union(box);
    }
    if (target === rear) rearMeshes.push({ geometry, matrix: (rearMatrices[rearMeshes.length] ??= new THREE.Matrix4()).copy(matrix) });
    const { min, max } = geometry.boundingBox, points = geometry.attributes.position as THREE.BufferAttribute | undefined;
    sign.push(node.uuid, KINDS.indexOf(target), Number(isLens), geometry.uuid, points?.version ?? 0, points?.count ?? 0, geometry.index?.version ?? 0, geometry.index?.count ?? 0, min.x, min.y, min.z, max.x, max.y, max.z);
    for (let i = 0; i < 16; i++) sign.push(matrix.elements[i]!);
  });
}

/** The sight line of what `readSights` found. */
function solveSights(fit: GunFit) {
  const top = (b: THREE.Box3) => b.getCenter(new THREE.Vector3()).setY(b.max.y);
  const axis = new THREE.Vector3(1, 0, 0);
  if (!reticle.isEmpty()) return { point: reticle.getCenter(new THREE.Vector3()), axis, hasOptic: true, measured: true, peep: false };
  if (!optic.isEmpty()) {
    const bore = !opticLens.isEmpty() ? opticLens : !opticBody.isEmpty() ? opticBody : optic;
    return { point: bore.getCenter(new THREE.Vector3()), axis, hasOptic: true, measured: true, peep: false };
  }
  if (!rear.isEmpty()) {
    const point = rear.getCenter(new THREE.Vector3()), h = rear.max.y - rear.min.y;
    const frontPt = front.isEmpty() ? null : top(front);
    let section = rearSection(rearMeshes, point.z, rear);
    // A side knob can skew the rear box. Try the post's plane within the central slice.
    const slice = Math.max(0.004, (rear.max.z - point.z) * 0.35);
    if (h > 0.02 && frontPt && Math.abs(frontPt.z - point.z) <= slice && Math.abs(frontPt.z - point.z) > 1e-6) {
      const post = rearSection(rearMeshes, frontPt.z, rear);
      if (post.gap > section.gap) section = post;
    }
    point.z = section.z;
    point.y = section.center ?? rear.min.y + h * 0.72;
    // Paired solid blades align at their tips. Keep a hood with a long
    // under-barrel lug level with the aperture, regardless of its base.
    const blades = section.center === undefined && section.top >= rear.max.y - 1e-6 &&
      frontPt && front.max.y - front.min.y <= 1.5 * h;
    if (blades) point.y = rear.max.y;
    // An open V or U: look over its floor, at the front post's tip when that stands in the notch. Low pistol and
    // carry-handle notches whose usual height is already well up the opening keep it.
    const depth = rear.max.y - section.top;
    if (section.center === undefined && section.top > -Infinity && depth > 0.002 && point.y < section.top + depth * 0.35) {
      const tip = frontPt?.y;
      point.y = tip !== undefined && tip >= section.top + 0.001 && tip <= rear.max.y + 0.002 ? tip : section.top + depth * 0.65;
    }
    if (frontPt && frontPt.x > point.x + 1e-6) {
      if (!blades) frontPt.y = point.y;
      axis.subVectors(frontPt, point).normalize();
    }
    return { point, axis, hasOptic: false, measured: true, peep: section.center !== undefined };
  }
  const bounds = [front, iron, receiver].find(b => !b.isEmpty());
  return { point: bounds ? top(bounds) : v3(fit.sight), axis, hasOptic: false, measured: false, peep: false };
}

/** What a sight line was worked out from: the meshes and shapes by uuid, and their numbers. */
type Sign = (number | string)[];
/** Each gun's last sight line and what it came from. Cutting the rear sight's triangles is the slow part, so
 * it is done again only when a part of the sights was shown, hidden, moved or reshaped. */
const solved = new WeakMap<THREE.Object3D, { sign: Sign; line: ReturnType<typeof solveSights> }>();
let signNow: Sign = [];
/** The kept line itself: read it, never change it. */
function keptSightLine(root: THREE.Object3D, fit: GunFit) {
  readSights(root, fit, signNow);
  let kept = solved.get(root);
  if (!kept || kept.sign.length !== signNow.length || kept.sign.some((n, i) => n !== signNow[i])) {
    const spare = kept?.sign ?? [];
    solved.set(root, kept = { sign: signNow, line: solveSights(fit) });
    signNow = spare;
  }
  return kept.line;
}

/** The gun's sight line, in vectors of the caller's own. */
export function sightLine(root: THREE.Object3D, fit: GunFit) {
  const line = keptSightLine(root, fit);
  return { ...line, point: line.point.clone(), axis: line.axis.clone() };
}

const throughPeep = (line: { peep: boolean }, root: THREE.Object3D, fit: GunFit, dot?: boolean) => line.peep && fit.long && !dot && shouldered(root);
/** How far the eye is from this gun's rear sight "In your hands" before Size and Rear shrink, and whether it is a ring held up close.
 *  `dot`: a sight put on the gun is looked through instead. A ring's distance counts ADS Reach too, as Play's does. */
export function previewEye(root: THREE.Object3D, fit: GunFit, adsDist = 0, dot = false) {
  const peep = throughPeep(keptSightLine(root, fit), root, fit, dot), dist = finiteTune(adsDist);
  return peep ? { peep, eye: Math.max(EYE_CLEAR, PEEP_EYE + dist + poseFor("ads").reach * 0.01) }
    : { peep, eye: Math.max(ADS_CLEAR, -(fit.long ? ADS.long : ADS.short).z + dist) };
}

const point = new THREE.Vector3(), axis = new THREE.Vector3(), correction = new THREE.Quaternion(), part = new THREE.Quaternion();
const adsEuler = new THREE.Euler(), adsQuat = new THREE.Quaternion(), adsPivot = new THREE.Vector3();

/** Rotate a gun holder around its ADS eye point in view space (pitch, yaw, roll in degrees) weighted by adsBlend. */
export function applyAdsPoseAngles(holder: THREE.Object3D, eyeAt: THREE.Vector3, adsBlend: number, pose: Pick<HipPose, "pitch" | "yaw" | "roll">) {
  const w = Number.isFinite(adsBlend) ? THREE.MathUtils.clamp(adsBlend, 0, 1) : 0;
  if (w <= 0) return;
  const pitch = Number.isFinite(pose.pitch) ? pose.pitch : 0;
  const yaw = Number.isFinite(pose.yaw) ? pose.yaw : 0;
  const roll = Number.isFinite(pose.roll) ? pose.roll : 0;
  if (!pitch && !yaw && !roll) return;
  adsPivot.copy(eyeAt).applyMatrix4(holder.matrix);
  adsEuler.set(D(-pitch * w), D(yaw * w), D(-roll * w), "YXZ");
  adsQuat.setFromEuler(adsEuler);
  holder.quaternion.premultiply(adsQuat);
  holder.position.sub(adsPivot).applyQuaternion(adsQuat).add(adsPivot);
  holder.updateMatrix();
}

const finiteTune = (n: number | undefined, fallback = 0) => n !== undefined && Number.isFinite(n) ? n : fallback;
export type PreviewAdsTune = { adsSize?: number; adsDist?: number; adsX?: number; adsY?: number; extraDist?: number; dot?: boolean };

/** Apply once after Hands.pose resets the group. Move both arms with the gun.
 * At full aim only roll and motion along the sight line remain free.
 * Applies all 7 PoseControls ADS sliders (size, out, down, reach, pitch, yaw, roll) plus optional GunTune ADS values.
 * `tune.dot`: a sight you put on it is looked through instead of its own. */
export function posePreviewGun(group: THREE.Group, holder: THREE.Group, root: THREE.Object3D,
  fit: GunFit, timeSec: number, aim: number, tune?: PreviewAdsTune) {
  const breath = idleBreathPose(timeSec, aim);
  group.position.x += breath.x; group.position.y += breath.y; group.position.z += breath.z;
  group.rotateX(breath.pitch);
  group.rotateZ(breath.roll);
  const blend = THREE.MathUtils.smoothstep(aim, 0, 1);
  if (!blend) return;
  /* FABLEGUNS: the night's kept sight line, read into this function's own vectors (the kept one is never changed), and PEEPEYE's ring */
  const line = keptSightLine(root, fit);
  point.copy(line.point); axis.copy(line.axis);
  /* A ring is looked through from close up. A slide along the view, so the kick, the breath and the arms go with it. Only from `ADS` to
     `PEEP_EYE`: Reach, Distance and Rear shrink are added once, below, for every gun. */
  const peep = throughPeep(line, root, fit, tune?.dot);
  if (peep) group.position.z += ((line.point.x - fit.sight[0]) * holder.scale.x - ADS.long.z - PEEP_EYE) * blend;
  axis.multiply(holder.scale).normalize().applyQuaternion(holder.quaternion).applyQuaternion(group.quaternion);
  correction.setFromUnitVectors(axis, AHEAD);
  group.quaternion.premultiply(part.identity().slerp(correction, blend));
  point.applyMatrix4(holder.matrix).applyQuaternion(group.quaternion);
  group.position.x += (-point.x - group.position.x) * blend;
  group.position.y += (-point.y - group.position.y) * blend;
  const adsPose = poseFor("ads");
  const sizeFactor = THREE.MathUtils.clamp(finiteTune(tune?.adsSize, 1) * (1 + adsPose.size / 100), 0.35, 2.2);
  const effectiveScale = 1 + (sizeFactor - 1) * blend;
  if (Math.abs(effectiveScale - 1) > 1e-6) {
    adsPivot.copy(line.point).applyMatrix4(holder.matrix);
    holder.scale.multiplyScalar(effectiveScale);
    holder.position.sub(adsPivot).multiplyScalar(effectiveScale).add(adsPivot);
    holder.updateMatrix();
  }
  if (adsPose.pitch || adsPose.yaw || adsPose.roll) {
    adsPivot.copy(line.point).applyMatrix4(holder.matrix).applyQuaternion(group.quaternion).add(group.position);
    adsEuler.set(D(-adsPose.pitch * blend), D(adsPose.yaw * blend), D(-adsPose.roll * blend), "YXZ");
    adsQuat.setFromEuler(adsEuler);
    group.quaternion.premultiply(adsQuat);
    group.position.sub(adsPivot).applyQuaternion(adsQuat).add(adsPivot);
  }
  const dx = (finiteTune(tune?.adsX) + adsPose.out * 0.005) * blend;
  const dy = (finiteTune(tune?.adsY) - adsPose.down * 0.005) * blend;
  const dz = -(finiteTune(tune?.adsDist) + adsPose.reach * 0.01) * blend - finiteTune(tune?.extraDist);
  if (dx || dy || dz) {
    group.position.x += dx;
    group.position.y += dy;
    group.position.z += dz;
  }
  // A long receiver or negative adsDist can put the rear post behind the near plane even with a centered axis.
  point.copy(line.point).applyMatrix4(holder.matrix).applyQuaternion(group.quaternion);
  group.position.z -= Math.max(0, group.position.z + point.z + (peep ? EYE_CLEAR : ADS_CLEAR));
}
