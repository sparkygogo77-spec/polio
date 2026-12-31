/**
 * 🌪 PLAYFEEL2: the Builder's feel, from the game's own feel.json (copied in by sync.mjs). `makeFeel()` gives one Play
 * its feel (events, sums, comfort); `applyFeel` turns a sample into the camera's nod, turn, roll and view width.
 */
import type * as THREE from "three";
import gameFeel from "./feel.json" with { type: "json" };
import builderFeel from "./feel-builder.json" with { type: "json" };
import { Feel, layered, type FeelFile, type FeelSample } from "./feel";
import { comfortScales } from "./comfort";
import { FeelWatch, footfallAt } from "./watch";
import { weightOf } from "@/features/creatures/mass";

export { Feel, FeelWatch, footfallAt };
export { WindStreaks } from "./streaks";
export { comfort, comfortAmount, setComfort, onComfort, type Comfort } from "./comfort";

export const GAME_FEEL = gameFeel as unknown as FeelFile;
/** 🫨 FEELPACK: what Play feels: the game's file with the Builder's own lines over it (feel-builder.json). */
export const PLAY_FEEL = layered(GAME_FEEL, builderFeel as unknown as FeelFile);

export function makeFeel(chargeFullAt?: number) {
  const feel = new Feel(PLAY_FEEL, comfortScales);
  return { feel, watch: new FeelWatch(feel, chargeFullAt) };
}

const kits = new WeakMap<object, ReturnType<typeof makeFeel>>();
/** The feel of one Play that is not a PlayStage (the sandbox walk), made the first time it is asked for. */
export function feelOf(owner: object) {
  let k = kits.get(owner);
  if (!k) { k = makeFeel(); kits.set(owner, k); }
  return k;
}
/** The sandbox's feel if its Play has run (fights ask without making one). */
export const feelIfAny = (owner: object) => kits.get(owner) ?? null;

/**
 * 🐘 A creature's footfall felt by the player, by its weight (creatures/mass.ts: size³) and distance: the game reads a
 * mob's height, so the weight goes back to a height (twice the body's radius, the cube root of its weight).
 */
export function footfallByWeight(feel: Feel, dist: number, size: number, right = 0) {
  const height = 2 * Math.cbrt(weightOf(size));
  return footfallAt(feel, dist, height, right);
}

const D = Math.PI / 180;
/**
 * The view after the feel: a nod (positive looks down, as the game's pitch), a turn, and a roll (the events' roll and
 * the slide's steady tilt), the slide's dip. Call after the camera is placed and before the hand is laid.
 */
export function applyFeel(camera: THREE.PerspectiveCamera, s: FeelSample) {
  if (s.slideDrop) camera.translateY(-s.slideDrop);
  if (s.yaw) camera.rotateY(-s.yaw * D);
  if (s.pitch) camera.rotateX(-s.pitch * D);
  const roll = s.roll + s.slideRoll;
  if (roll) camera.rotateZ(-roll * D);
}

/** The camera's world forward, up and left (for the streaks' focus). */
export function viewAxes(camera: THREE.Camera) {
  const e = camera.matrixWorld.elements as unknown as number[] & { [i: number]: number };
  const v = (a: number, b: number, c: number, k: number) => [k * e[a]!, k * e[b]!, k * e[c]!] as const;
  return { left: v(0, 1, 2, -1), up: v(4, 5, 6, 1), fwd: v(8, 9, 10, -1) };
}
