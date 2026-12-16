/**
 * Where a gun is held in the first-person hand view, from the hip to aimed (split out of `hands.ts` by 🔦 LABFIX so plain Node
 * tests can place a gun: three.js only). The view's own space: x right, y up, -z ahead.
 */
import * as THREE from "three";
import type { GunFit, V3 } from "./fit";

const D = THREE.MathUtils.degToRad, v3 = (a: V3) => new THREE.Vector3(...a);
export const HAND_FOV = 70;
/** A gun's kick (`play/gunRules.ts` Recoil). */
export type Kick = { pitch: number; back: number; up: number; roll: number };
const STILL: Kick = { pitch: 0, back: 0, up: 0, roll: 0 };
/** Where the grip is from the hip and where the sights are when aiming, for a short gun and a long one. */
/* 🎛 SANDGUN (J, 15 Dec: "the hand is covering too much and the gun looks small"): the hip grip nearer the eye and further right,
   so the gun reads as big as it does by itself and in game; the arm is the same skin arm for every gun, so a swap never grows it. */
/* 🔦 LABFIX (J, 16 Dec: "the target … is not close at all"): aimed, the sight is ON the view's axis (x 0, y 0), so it sits on
   the reticle in the middle at any width or zoom, where the shot goes (`aimRules.ts`); it was held 2-4° under it. A rifle is
   held a little further off, so its arms and stock no longer fill half the view. */
const HIP = { short: v3([0.25, -0.33, -0.66]), long: v3([0.25, -0.3, -0.6]) }, ADS = { short: v3([0, 0, -0.8]), long: v3([0, 0, -0.52]) };
/** The arms in the hand view are drawn this much of the skin arm's size (the game's first-person arm is slim beside the
 *  item; at full size two arms covered half the view). The fist still lands on the grip. */
export const FP_ARM = 0.68;

/** In a reload it comes up before you, nearer the middle, tipped so the magazine shows. */
const LOAD = { short: v3([0.13, -0.17, -0.78]), long: v3([0.16, -0.2, -0.62]) };
/** A gun in the view: at the hip, coming up to the eye as `e` goes 0 to 1. `eye`: another point to look through (a dot).
 *  `load`: how far into a reload's hold it is. */
export function placeGun(holder: THREE.Object3D, f: GunFit, e: number, kick: Kick = STILL, eye: V3 | THREE.Vector3 = f.sight, load = 0) {
  const hip = (f.long ? HIP.long : HIP.short).clone().lerp(f.long ? LOAD.long : LOAD.short, load), ads = f.long ? ADS.long : ADS.short, k = f.long ? 0.6 : 1;
  holder.scale.setScalar(f.scale);
  holder.rotation.set(0, Math.PI / 2 + D(5.5 * (1 - e) + 9 * load), 0, "YXZ");
  /* 🔫 GUNHAND (J, 13 Dec 2026: "the reload is orientated the wrong way"): the muzzle stays ahead of you and goes up; the gun rolls
     so the foot of its grip swings out to your left hand. It turned its side across the view, the magazine hidden behind the arm. */
  holder.rotateZ(D((f.long ? 14 : 24) * load)); holder.rotateX(D((f.long ? 26 : 38) * load));
  holder.rotateZ(D((kick.pitch * 0.25 + kick.up * 4) * k)); holder.rotateX(D(kick.roll * 0.05));
  const at = (p: V3 | THREE.Vector3) => (Array.isArray(p) ? v3(p) : p.clone()).multiplyScalar(f.scale).applyQuaternion(holder.quaternion);
  const a = hip.clone().sub(at(f.grip)), b = ads.clone().sub(at(eye));
  holder.position.lerpVectors(a, b, e).add(new THREE.Vector3(0, kick.up * 0.03, kick.back * 0.05));
  holder.updateMatrix();
}
