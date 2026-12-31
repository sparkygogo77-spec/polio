/**
 * 🔫 GUN1911B (J, 11 Dec 2026: "id want a nice silver or standard clean looking metal looking 1911 that has 1st person
 * full effects while shooting"): the 1911 in your hand in sandbox Play.
 *
 * - Drawn in its own first-person pass after the world (depth cleared, a fixed 70° hand view, its own studio light and
 *   reflections so the silver reads as metal), with your blocky arm holding the grip. A wall in front never cuts it.
 * - Left click: Semi by default, Burst or Auto per gun. The take's own clips play: the trigger, the hammer snapping,
 *   the slide cycling back and the case thrown out, the slide locking back on the last round. Right click held: aim down
 *   the sights (the view closes in, the kick shrinks). R: reload (with a round chambered, or the empty reload that drops
 *   the slide). T: look the gun over. Pulling on an empty gun clicks.
 * - Each shot: the take's shot sound, a muzzle flash in the hand and a flash of light on the world around you, a puff of
 *   smoke, the spent case flying out to the right and tinkling on the ground, the view kicking up and settling, a
 *   tracer, and where the bullet lands: a cut, flying chips and eventually a shattered block, or a hit on a creature (marker and
 *   damage by distance from the card's falloff).
 * - On screen: a crosshair that opens with spread, the rounds (chamber + magazine / reserve), hit markers.
 * The numbers live in gunRules.ts (import-free, tested as it is).
 */
import * as THREE from "three";
import { castNearest, ShotBodies } from "./castNearest";
import { lightHand } from "@/features/models/light/hand";
import { SkinArm } from "@/features/skins/body";
import { gunFit, muzzleNow, type Box, type GunFit } from "../models/held/fit";
import { applyAdsPoseAngles, reloadReach, sightLine, poseFor, NO_TURN, type Turn } from "../models/held/place";
import { InspectHold, gunArms, placeGun, scaleFirstPersonGun } from "../models/held/hands";
import { groupOf, PLAIN_HAND, slotOf } from "../models/anvil/forgeRules";
import { setGunInHand, releaseGunInHand } from "./inHand.ts";
import { Follow, measure, shownBoxes } from "../models/held/item";
import { boltSpans, plainNames, withHandNames } from "../models/held/handNames";
import type { Mirror } from "./held.ts";
import { LookOver, type Over } from "./lookOver.ts";
import { stoppedShare, Wounds } from "./wounds.ts";
import { hideOf, madeOf, roundOf, zoneOf } from "./woundRules.ts";
import type { HandPassNow } from "../models/select/held";
import { HandLamp, wearSet, type Worn } from "./gunSet.ts";
import { hear, loadThing, shoot } from "@/features/soundear/ear";
import { GUN_CUES, isGun, thingOf } from "@/features/soundear/earRules";
import { useTune, partWords, partOff, partValues } from "../models/anvil/tune";
import { fileOf } from "../creatures/behave.ts";
import { SniperAds } from "./SniperAdsPanel";
import { AN94, rifleDefaults } from "./rifleDefaults";
import { ScopeLens, throughScope } from "../models/held/scope";
import { postFeel } from "@/features/playtest/feel/bus";
import { energyAt, shotMotion, shotPattern, shotProfile } from "./shotPattern";
import type { Caliber } from "./momentumKnockback";
import { adsEyeDistance, aimBreath, blowback, stepAim, adsPresets, resolveLeftHandOffset, sampleCoupledBreathing, solveAdsViewmodel, stepReloadBar, type Gun as AdsGun,
  clampAdsRearZ, MIN_ADS_EYE_DIST, solveAdsOptics, solveAdsPerspective, defaultAdsPersp, defaultAdsSize, defaultSightFor, normalizeSight, parseSightStore, sightAlignment, sightPresets, SIGHT_STORAGE_KEY, type CustomSightSpec } from "./adsViewmodelRules.ts";
import { computeRayGunSplash, type SurfaceBlock } from "./craterSim";
import { getPhysicsSettings, PHYSICS_DEFAULTS, splashRadius, type PhysicsSettings } from "./physicsSettings.ts";
import { resolveRayGunImpact, type RayGunMob, type RayGunOutcome, type V3 } from "./woundRules.ts";
import { brassPlan, generateKickSequence, gunClassOf, gunFeel, simulateShot, weapons as recoilWeapons, type GunClass, type Weapon as RecoilWeapon } from "./recoilAndPellets.ts";
import { AWAY_S, awayPose, BodyLag, boltHand, DRAW_S, drawPose, PART_S, partReach, partsMoved, THROW_S, throwHand, pressCheck, SWITCH_S, switchPose, reloadBeat, reloadHold, sprintingAt, sprintPose, stepSprint, type GunPose, moveBlend, reloadFree, boltReach, stepReach, aimPace, HandPath } from "./handMoves.ts";
import { PoseCarry } from "@/features/creatures/blend";
import { detectSpecialWeapon } from "./specialWeaponsFx";
import { Damage, blastHurt, blastRadius, materialOf, propagate, type Material } from "./shred.ts";
import { ChipVolume, ChippedBlock, Debris, SpentCases } from "./debris.ts";
import { FireControl, useBallistics, deriveBallistics, type Ballistics } from "./ballistics";
import { craterGeometry, type BlockEdits, type Target } from "./blocks.ts";
import { resolvePenetration } from "./blockDensity.ts";
import type { World } from "../world/world.ts";
import { reloadShakeOffset } from "../models/held/handling";
import { CLIP_S, GUN_1911, GunState, Recoil, SLIDE_TRACK, damageAt, reloadMarks, spreadDeg, type GunAct } from "./gunRules.ts";
import { partName } from "@/features/sandrounds/rules";
import type { SlideFrame } from "./modPhysics.ts";
import { poseWallJumpGun, type WallJumpFrame } from "./wallJump.ts";

/** The size a gun starts at when aimed: one rule for the Gun panel's slider and the gun drawn here. */
export { defaultAdsSize };

const D = THREE.MathUtils.degToRad;
const BLAST_STATS = () => ({ shots: 0, pellets: 0, cells: 0, blocks: 0, broke: 0, chipped: 0, through: 0, plants: 0, blasts: 0, energy: [] as number[], lastBlast: null as null | { broke: number; reached: number; hurt: number; radius: number } });
/** The hand view's width (the game draws the hand at 70° whatever the FOV setting is). */
const HAND_FOV = 70;
/**
 * 🎭 SKINFIT: points on the model (glTF axes: +x muzzle, +y up, -z its left side), metres, and how much bigger it is drawn in
 * the hand. Read off each gun's own parts as it loads (`models/held/fit.ts`), so a rifle or a Desert Eagle sits in your hands
 * as the 1911 does; these are the 1911's, until then. Where it stands in the view is `models/held/hands.ts`.
 */
const FIT_1911: GunFit = { long: false, scale: 2.6, grip: [0.0236, 0.052, 0], off: [0.0356, 0.04, 0], sight: [0.01, 0.133, 0], muzzle: [0.199, 0.114, 0], port: [0.083, 0.12, 0.012] };
const v3 = (a: readonly [number, number, number]) => new THREE.Vector3(...a);
const ACT_CLIP: Record<Exclude<GunAct, null>, string> = { fire: "g_fire", fire_last: "g_fire_last", dry: "g_dry", reload: "g_reload", reload_empty: "g_reload_empty", inspect: "g_inspect" };

/** 🌍 SANDWORLD: where a round went in, its damage at that range and the wound's zone (zombies and villagers take the real numbers). */
export type GunHit = { point: THREE.Vector3; damage: number; zone?: string; burst?: boolean; caliber?: Caliber };

type HudParts = {
  cross: HTMLElement; bars: HTMLElement[]; pip: HTMLElement; hit: HTMLElement;
  on: boolean; ads: boolean; gap: number; opacity: number; glow: number; glowLook: string; hitOn: boolean;
};
/** Worth writing: a fade that moved by more than a hundredth, or went fully off or came back from it. The last sliver up to fully on is not. */
const fadeMoved = (was: number, now: number) => Math.abs(now - was) > 0.01 || (now !== was && (now === 0 || was === 0));

export type GunTarget = { id: string; root: THREE.Object3D; name?: string; alive?: () => boolean; hurt: (dir: [number, number], by?: number, hit?: GunHit) => void };
export type GunCtx = {
  dt: number;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  worldRoot: THREE.Object3D | null;
  extraRoots: THREE.Object3D[];
  heightAt: (x: number, z: number) => number;
  creatures: () => GunTarget[];
  /** The hand's sway and bob (radians, blocks), as the arm gets them. */
  sway: [number, number];
  bob: { x: number; y: number };
  moving: boolean;
  slide?: SlideFrame;
  wallJump?: WallJumpFrame;
  flying?: boolean;
  /** 💥 BLAST96: the World with its edits and the block layer: rounds and blasts break blocks (absent: holes only). */
  world?: World;
  blocks?: BlockEdits;
};

/**
 * 🎯 WIRE_ADS_RECOIL (J, 20 Dec 2026: "guns are all way too small when im ADS ... a little lower is fine", "covered and colliding
 * with left hand", "gun feels detached with the breathing", "reload bar is glitchy", "my olympia ... should be shredding",
 * "dozens of simulated kicks"): the Wave 9 solvers (`adsViewmodelRules.ts`, `recoilAndPellets.ts`) on the live gun.
 * Pure and import-light: `tests/gun-live-bridge.mjs` runs them headless.
 */
/** Which ADS preset a gun's name (take + file) sits on. */
export function adsGunOf(name: string): AdsGun {
  const n = name.toLowerCase();
  if (/b23r/.test(n)) return "m1911";
  if (/olympia|shotgun|buckshot|pump|spas|m870|r870|krm|ksg|brecci|benelli[ _-]?m4|trench/.test(n)) return "olympia";
  if (/wunder/.test(n)) return "wunderwaffe";
  if (/ray[ _-]?gun|plasma/.test(n)) return "raygun_pap";
  if (/awm|awp|sniper|bolt|barrett|m82|m107|m24(?!\d)|l96|ballista|intervention|cheytac|msr|dsr|kar98|svd|dragunov|(?:^|[^a-z0-9])(?:xpr|svu|scavenger)(?![a-z])|locus|precision.?rifle/.test(n)) return "awm";
  if (/deagle|desert.?eagle|magnum|mag96|revolver|\.50/.test(n)) return "deagle";
  if (/ak.?74|74u|ak47|ak-47|kalash|\bak\b/.test(n)) return "ak74u";
  if (/mp5|mp7|mp40|smg|uzi|thompson|vector|peacekeeper|skorpion|pdw|msmc|p90|mac[-_ ]?10/.test(n)) return "mp5";
  if (AN94.test(n) || /m16|m4(?!\d)|ar.?15|m14|scar|garand|famas|carbine|rifle|galil|stg|krig|xm4|maddox|m24[09]|lmg|(?:^|[^a-z0-9])fal(?![a-z0-9])/.test(n)) return "m16";
  switch (gunClassOf(n)) {
    case "rifle": return "m16";
    case "smg": return "mp5";
    case "shotgun": return "olympia";
    case "sniper": return "awm";
    default: return "m1911";
  }
}
/** Momentum follows the weapon even when range or pellet splitting reduces damage. */
export function gunCaliber(name: string, preset = recoilWeaponOf(name)): Caliber {
  switch (preset) {
    case "olympia": case "trench": return "12ga_buck";
    case "awm": return ".338_awm";
    case "m16_burst": case "ak74u": case "rifle": return "5.56";
    case "raygun": case "rpg": return "raygun";
    case null:
      if (/wunder|rail[ _-]?gun/i.test(name)) return "raygun";
      if (/precision|barrett|m82|m107/i.test(name)) return ".338_awm";
      if (/aks|an-?94|m14|scar[-_ ]?h/i.test(name)) return "5.56";
  }
  return "9mm";
}
/** Which Wave 9 recoil/pellet profile a gun's name fires as (null: keep the family's own kicks). */
export function recoilWeaponOf(name: string): RecoilWeapon | null {
  const n = name.toLowerCase();
  if (/b23r/.test(n)) return "b23r";
  if (/olympia/.test(n)) return "olympia";
  if (/trench|shotgun|buckshot|pump|spas|m870|r870|krm|ksg|brecci|benelli[ _-]?m4/.test(n)) return "trench";
  if (/ray[ _-]?gun|plasma/.test(n)) return "raygun";
  if (/rpg|launcher/.test(n)) return "rpg";
  if (/awm|awp|sniper|bolt|barrett|m82|m107|m24(?!\d)|l96|ballista|intervention|cheytac|msr|dsr|kar98|svd|dragunov|(?:^|[^a-z0-9])(?:xpr|svu|scavenger)(?![a-z])|locus|precision.?rifle/.test(n)) return "awm";
  if (/m16/.test(n)) return "m16_burst";
  if (/deagle|desert.?eagle|magnum|mag96|revolver|\.50/.test(n)) return "deagle";
  if (/ak.?74|74u|ak47|ak-47|kalash|\bak\b/.test(n)) return "ak74u";
  if (AN94.test(n) || /m4(?!\d)|ar.?15|m14|scar|garand|famas|carbine|rifle|galil|stg|krig|xm4|maddox|m24[09]|lmg|(?:^|[^a-z0-9])fal(?![a-z0-9])/.test(n)) return "rifle";
  if (/1911/.test(n)) return "m1911";
  if (/glock|p226|beretta|pistol/.test(n)) return "pistol";
  switch (gunClassOf(n)) {
    case "rifle": return "rifle";
    case "shotgun": return "trench";
    case "sniper": return "awm";
    default: return null;
  }
}
/** A saved number, or `d` when it is missing, NaN or infinite. */
const finiteOr = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const smooth01 = (v: number) => { const t = Math.max(0, Math.min(1, Number.isNaN(v) ? 0 : v)); return t * t * (3 - 2 * t); };
/** Aimed: how much bigger the gun is drawn (about its rear sight) and how far under the middle it sits (normalized screen y, up +). */
export function adsView(name: string, aim: number) {
  const gun = adsGunOf(name);
  return { gun, scale: solveAdsViewmodel(gun, aim).scale, yAnchor: adsPresets[gun].yAnchor * smooth01(aim) || 0 };
}
/** The reload bar: never back, never past full; a new reload (`fresh`) starts it from empty. */
/* ─────────────── 🔫 WAVE22 LIVE GUNS (J, 21 Dec 2026) ───────────────
 * "ADS iron sights ... a full editor so i can create, merge or swap whatever iron sight as well as attachment sight",
 * "ray gun shot mobs should be blasted back with their arms flying off ... considering the momentum of my bullet",
 * "the pistol firing constantly is shaking the camera way too much", "i ran out of bullets in the test center",
 * "clicking the other guns ... keeping the old gun in my hand". Pure parts first: `tests/live-guns-wave22.mjs` runs them. */

/** The sight this gun wears now: J's pick from the sight editor (saved in this browser), else the gun's default. */
export function liveSightFor(name: string, storeText: string | null | undefined): CustomSightSpec {
  const gun = adsGunOf(name), store = parseSightStore(storeText);
  const id = store.worn[gun] ?? defaultSightFor[gun];
  return store.custom.find(s => s.id === id) ?? sightPresets[id] ?? sightPresets[defaultSightFor[gun]] ?? normalizeSight({});
}
/** The saved sights as this browser holds them (null on the server or when storage is blocked). */
export function readSightStore(): string | null {
  try { return typeof localStorage === "undefined" ? null : localStorage.getItem(SIGHT_STORAGE_KEY); } catch { return null; }
}
/**
 * Where the eye has to sit (gun-local metres, added to the gun's own sight point) so the custom sight's front lands dead
 * centre: its elevation and windage corrections. A true-inline sight (0, 0) moves nothing
 * sideways; the eye line stays parallel to +X. `glow`: the accent colour and how strongly it shows (0 off).
 */
export function sightEyeOffset(raw: CustomSightSpec) {
  const s = normalizeSight(raw), a = sightAlignment(s);
  const cm = 0.01;
  return {
    id: s.id, kind: s.kind,
    y: Math.round(s.elevation * cm * 1e5) / 1e5,
    z: Math.round(s.windage * cm * 1e5) / 1e5,
    onAxis: a.onAxis, offAxisDeg: a.offAxisDeg,
    glow: { color: s.glow.color, intensity: s.glow.intensity },
  };
}

/** Pistols: the hand takes the punch, the eye barely moves, and a string of shots does not pile up. */
export function isPistolName(name: string) {
  const w = recoilWeaponOf(name);
  return w === "b23r" || w === "m1911" || w === "pistol" || w === "deagle" || (w === null && /pistol|handgun|glock|1911/i.test(name));
}
/**
 * How much of the kick reaches the camera, and the most it may tip it (degrees). Pistols decay exponentially with how
 * many shots came close together (`quick`, 0..6) and are capped hard; other guns keep the old gain with a looser cap.
 * 🎛 J's "Pistol shake limit" slider (`s`, the saved one unless given) is that cap, 0.9° by default. A plain 1911 peaks
 * near 0.5°, under the cap, so the shake itself scales with it too: otherwise most of the slider would do nothing.
 */
export function cameraShake(name: string, aim: number, quick: number, s: Readonly<PhysicsSettings> = getPhysicsSettings()) {
  const base = 0.24 * (1 - 0.35 * aim) / (1 + Math.max(0, quick - 1) * 0.35);
  if (!isPistolName(name)) return { gain: base, capDeg: 4, feel: (1 - 0.5 * aim) / (1 + quick * 0.35) };
  const calm = Math.exp(-0.45 * Math.max(0, quick - 1));
  const k = s.pistolShakeCapDeg / PHYSICS_DEFAULTS.pistolShakeCapDeg;
  return { gain: base * 0.55 * calm * k, capDeg: s.pistolShakeCapDeg, feel: 0.6 * (1 - 0.5 * aim) * calm * k };
}

/** Test centre: the seconds a gun sits completely dry before the rounds come back (mag and reserve both full). */
export const SANDBOX_REFILL_S = 1.5;
/** Dry with rounds in reserve: a trigger pull reloads instead of clicking forever. Rounds in the magazine over an empty chamber
 *  (a reload put away half done) are racked the same way. */
export function autoReloadOnDry(state: { loaded: number; reserve: number; chambered?: boolean; busy(): boolean }) {
  return (state.loaded === 0 ? state.reserve > 0 : state.chambered === false) && !state.busy();
}

/** The Ray Gun (and the Wunderwaffe): it splashes and blasts limbs rather than drilling a hole. */
export function isRayGunName(name: string, caliber?: Caliber) {
  return recoilWeaponOf(name) === "raygun" || /wunder/i.test(name) || (caliber === "raygun" && !/rpg|launcher/i.test(name));
}
/** The world's block kinds as the splash reads them: only the thin top skin can blow away. */
export function splashSurfaceKind(kind: string): string {
  if (/glass/.test(kind)) return kind.includes("pane") ? "glass_pane" : "thin_glass";
  if (/snow/.test(kind)) return "snow_layer";
  if (/leaves|leaf|foliage|vine/.test(kind)) return "foliage";
  if (/plant|flower|tall_grass|fern|tuft/.test(kind)) return "grass_tuft";
  return kind;
}
/** 🎛 The way a hit pushes, as a creature's `hurt` takes it: level, as long as J's "Knockback" slider says (1 by default). */
export function hurtPush(x: number, z: number, s: Readonly<PhysicsSettings> = getPhysicsSettings()): [number, number] {
  const n = Math.hypot(x, z) || 1;
  return [x / n * s.knockbackScale, z / n * s.knockbackScale];
}
/** A Ray Gun bolt on the ground: the top skin cleared, a shallow scorch, and who is in the tight push zone. */
export function rayGunSplashPlan(at: V3, dir: V3, surface: readonly SurfaceBlock[], mobs: readonly RayGunMob[], radius = 2, seed = 1) {
  const cell: V3 = [Math.floor(at[0]), Math.floor(at[1]), Math.floor(at[2])];
  const splash = computeRayGunSplash(cell, radius, surface);
  const mobsHit = resolveRayGunImpact({ mode: "splash", origin: at, bulletDir: dir, mobs, splashRadius: radius, seed });
  return { splash, mobs: mobsHit };
}
/** A Ray Gun bolt into a body: the one hit (and one behind it) blasted along the bolt, arms thrown off with its momentum. */
export function rayGunBodyPlan(muzzle: V3, dir: V3, mobs: readonly RayGunMob[], targetId: string, seed = 1, speed = 60) {
  return resolveRayGunImpact({ mode: "body", origin: muzzle, bulletDir: dir, bulletSpeed: speed, mobs, targetId, seed });
}

export function reloadBarStep(previous: number, sample: number, fresh: boolean) {
  return stepReloadBar(fresh ? 0 : previous, sample);
}
/** Arm + gun breathing at the common pivot, in view metres (the rule's numbers are centimetres). 75% tighter aimed. */
export function coupledBreath(seconds: number, aim: number) {
  const b = sampleCoupledBreathing(seconds, aim).gun;
  return { y: b.y * 0.01, z: b.z * 0.01, roll: b.y * 0.004 };
}
/** How much of the support-hand clearance push is applied (the preset boxes are approximate envelopes). */
export const HAND_CLEAR_GAIN = 0.6;
/** The support hand's push off the receiver, magazine and grip (weapon-local cm, decays back when clear). */
export function supportHandPush(name: string, previousPush: number, dt: number) {
  const p = adsPresets[adsGunOf(name)];
  return resolveLeftHandOffset(p.hand, [p.parts.receiver, p.parts.magazine, p.parts.grip], p.minClearance, previousPush, dt);
}
type SeededKick = { strength: number; yaw: number; roll: number; back: number };
const kickLibraries = new Map<RecoilWeapon, SeededKick[]>();
/** Shot `index`'s seeded kick from the weapon's 32 Wave 9 kicks, relative to its profile (1 = the profile's own). Baked once a weapon. */
export function seededKick(weapon: RecoilWeapon, index: number): SeededKick {
  let lib = kickLibraries.get(weapon);
  if (!lib) {
    const p = recoilWeapons[weapon];
    lib = generateKickSequence(weapon, 0).map(({ frames }) => {
      const peak = (k: "pitch" | "yaw" | "roll" | "zKickback") => frames.reduce((m, f) => Math.abs(f[k]) > Math.abs(m) ? f[k] : m, 0);
      const pitch = Math.max(1e-6, Math.abs(peak("pitch")));
      const clamp = (v: number) => Math.min(0.98, Math.max(0.02, v));
      return { strength: pitch / p.pitchDeg, yaw: clamp(0.5 + 0.5 * peak("yaw") / pitch), roll: clamp(0.3 + 0.5 * peak("roll") / pitch), back: Math.abs(peak("zKickback")) / p.backCm };
    });
    kickLibraries.set(weapon, lib);
  }
  return lib[((index % lib.length) + lib.length) % lib.length]!;
}
/** Buckshot as Wave 9 throws it, as angles (radians right/up) for a target `distanceM` out: wide and shredding close, tighter
 * aimed. `max`: at most this many pellets (the family's own count, which the board tests hold to). Null: not buckshot. */
export function buckshotOffsets(weapon: RecoilWeapon | null, distanceM: number, seed: number, aim: number, max = Infinity) {
  if (!weapon || recoilWeapons[weapon].pattern !== "buckshot") return null;
  const d = Math.max(1, Math.min(60, Number.isFinite(distanceM) ? distanceM : 60));
  const shot = simulateShot(weapon, d, seed >>> 0);
  const tight = 1 - 0.22 * Math.max(0, Math.min(1, aim));
  return { pellets: shot.hits.slice(0, Math.max(1, max)).map(({ x, y }) => ({ x: x / 100 / d * tight, y: y / 100 / d * tight })), cells: shot.cells.length };
}

/** The most bodies one round goes through or into. */
export const BODIES_A_ROUND = 3;
/** What a body costs a round, as the block nearest to it does. */
const BODY_LIKE = { flesh: "planks", dry: "drywall", bone: "planks", wood: "log", stone: "stone" } as const;
/** The power a round has left behind a body `deep` blocks through; 0: it stays in there. */
export function powerPast(name: string, power: number, deep: number) {
  if (!(power > 0)) return 0;
  return resolvePenetration(BODY_LIKE[madeOf(name).stuff], power, Math.max(.05, Number.isFinite(deep) ? deep : 1)).remainingPower;
}
/** How far a line goes on inside a box from `at`, a point on or in it. */
export function pathThrough(box: THREE.Box3, at: THREE.Vector3, dir: THREE.Vector3) {
  let out = Infinity;
  for (const k of ["x", "y", "z"] as const) if (Math.abs(dir[k]) > 1e-9) out = Math.min(out, ((dir[k] > 0 ? box.max[k] : box.min[k]) - at[k]) / dir[k]);
  return Number.isFinite(out) ? Math.max(0, out) : 0;
}

/** Where a point on or in a block is, in sixteenths of it. */
const cellEntry = (at: THREE.Vector3, cell: readonly [number, number, number]) => at.clone().sub(new THREE.Vector3(...cell)).multiplyScalar(16);
/** How much of the block is still ahead of that point along a line, in blocks. */
function cellAcross(entry: THREE.Vector3, dir: THREE.Vector3) {
  const exit = (p: number, v: number) => v ? ((v > 0 ? 16 : 0) - p) / v : Infinity;
  return Math.max(0, Math.min(exit(entry.x, dir.x), exit(entry.y, dir.y), exit(entry.z, dir.z))) / 16;
}

function slideSpread(slide: SlideFrame | undefined, aim: number) {
  return slide?.active ? THREE.MathUtils.lerp(slide.cfg.slideHipfireSpread, 1, aim) : 1;
}

/** Cant about the grip in view space, then let gunArms solve the right wrist at its new position. */
function poseSlideGun(holder: THREE.Object3D, grip: THREE.Vector3, slide: SlideFrame, free: number) {
  const w = slide.blend * free;
  const { gunCantDeg, gunDrop, armExtend, leftHandDrop } = slide.cfg;
  const pivot = grip.clone().applyMatrix4(holder.matrix);
  holder.rotateOnWorldAxis(viewZ, D(gunCantDeg * w + slide.hopRollDeg * free));
  if (slide.hopActive) holder.rotateOnWorldAxis(viewX, D(slide.hopPitchDeg * free));
  holder.updateMatrix();
  holder.position.add(pivot.sub(grip.applyMatrix4(holder.matrix)));
  holder.position.y += slide.hopLiftY * free - gunDrop * w;
  holder.position.z -= armExtend * w;
  holder.updateMatrix();
  // Release the support hand ahead of the extension and re-grip after the gun returns.
  return leftHandDrop * free * (1 - (1 - slide.blend) ** 2);
}
const viewZ = new THREE.Vector3(0, 0, 1), viewX = new THREE.Vector3(1, 0, 0), viewY = new THREE.Vector3(0, 1, 0);
/** 🔫 C117: turns and moves the held gun about its grip, in the view's own axes, before the hands are sent to it: the fist stays on. */
function poseAboutGrip(holder: THREE.Object3D, grip: THREE.Vector3, p: GunPose, w: number) {
  if (w < 1e-4) return;
  const pivot = grip.clone().applyMatrix4(holder.matrix);
  holder.rotateOnWorldAxis(viewZ, D(p.roll * w));
  holder.rotateOnWorldAxis(viewX, D(p.pitch * w));
  holder.rotateOnWorldAxis(viewY, D(p.yaw * w));
  holder.updateMatrix();
  holder.position.add(pivot.sub(grip.clone().applyMatrix4(holder.matrix)));
  holder.position.x += p.x * w; holder.position.y += p.y * w; holder.position.z += p.z * w;
  holder.updateMatrix();
}
/** Guns whose slide or bolt stays back on the last round (an MP5's, an AK's, a pump's and a bolt gun's do not). */
export const locksOpen = (name: string, kind: GunClass) => (kind === "pistol" || kind === "smg" || kind === "rifle") && !/mp5|mp40|(?:^|[^a-z])ak|galil|an-?94|stg|railgun|revolver|python|magnum(?!.*eagle)/i.test(name);

const MAX_EMBEDDED = 120;
type Fx = { obj: THREE.Object3D; t: number; life: number; vel?: THREE.Vector3; grow?: number; fade?: boolean; kind: string };
type GunSettings = Ballistics & {
  chipScale?: number; flashScale?: number; kickScale?: number;
  handX?: number; handY?: number; handZ?: number;
};

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, nearest = false) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; }
  return t;
}

function dotTexture(rgb: string) {
  return canvasTex(8, (g) => { g.fillStyle = rgb; g.fillRect(2, 2, 4, 4); g.globalAlpha = 0.5; g.fillRect(1, 3, 6, 2); g.fillRect(3, 1, 2, 6); }, true);
}
function puffTexture() {
  return canvasTex(16, (g, s) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5) / 7.5;
      if (r > 1) continue;
      const n = 0.75 + 0.25 * Math.sin(x * 2.3 + y * 1.7);
      g.fillStyle = `rgba(255,255,255,${((1 - r) * n).toFixed(3)})`;
      g.fillRect(x, y, 1, 1);
    }
  }, true);
}

/** A round goes through these: they stopped it a hand's width from the barrel, where he stood in tall grass. */
const THIN = /plant|flower|fern|reed|cane|bamboo|tall|water|vine|kelp/i;
const seenAt = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** 🔊 SOUNDEAR: the gun's sounds: its kind's own (`soundear/earRules.ts`), near or indoors by where you stand, quiet through a can. */
class GunAudio {
  constructor(private ads: SniperAds) {}
  played: string[] = [];
  kind = "gun_pistol";
  load(name: string) { this.kind = thingOf(name)?.id ?? "gun_pistol"; if (!isGun(this.kind)) this.kind = "gun_pistol"; loadThing(this.kind); }
  play(name: string, gain = 1, rate = 1, at: THREE.Vector3 | null = null) {
    this.played.push(name);
    if (this.played.length > 30) this.played.shift();
    /* a can brings the loudness to half or under: it has its own shot, so only what he moved from there is left to turn */
    const mix = this.ads.sample;
    if (name === "shot") { const can = gain <= 0.5; shoot(this.kind, { gain: (can ? Math.min(1.6, gain / 0.4) : gain / 0.9) * (mix?.shot ?? 1), rate, silenced: can, from: "hand" }); return; }
    if (mix) gain *= at ? mix.ambient : mix.handling;
    hear(`${this.kind}/${name}`, { gain, rate, at, from: "hand" });
  }
}

const ROOT_TRACK = /(?:^|[/.:])(?:g_)?root\.(?:position|quaternion)$/i;
const keyAt = (t: THREE.KeyframeTrack, time: number) => { let i = 0; while (i + 1 < t.times.length && t.times[i + 1]! <= time + 1e-6) i++; return i; };
/** The first stroke of the slide in a fire clip (seconds): where it is all the way back, and home again. `more`: another follows. */
function firstStroke(clip: THREE.AnimationClip) {
  const slide = clip.tracks.find(t => /(?:slide|bolt|bolt_carrier)\.position$/i.test(t.name));
  if (!slide) return null;
  const x = (i: number) => slide.values[i * 3]!, n = slide.times.length;
  let peak = 0;
  for (let i = 1; i + 1 < n; i++) {
    if (x(i) < x(peak)) peak = i;
    if (peak && x(peak) < x(0) - .005 && x(i) >= x(0) - .004 && x(i + 1) <= x(i)) {
      let more = false;
      for (let j = i + 1; j < n; j++) if (x(j) < x(0) - .01) more = true;
      return { back: slide.times[peak]!, home: slide.times[i]!, travel: x(0) - x(peak), more };
    }
  }
  return peak && x(peak) < x(0) - .005 ? { back: slide.times[peak]!, home: clip.duration, travel: x(0) - x(peak), more: false } : null;
}
/** A clip that ends at `end`, holding what each part did by then (never the body's own turning, which would be cut off mid-swing). */
function cutClip(clip: THREE.AnimationClip, name: string, end: number, long = end) {
  return new THREE.AnimationClip(name, long, clip.tracks.filter(t => !ROOT_TRACK.test(t.name)).map(t => { const c = t.clone(); c.trim(0, end); return c; }));
}
/** The parts a rack moves: they stay home in a reload with a round still chambered. */
const RACK_PART = /(?:^|[/.:])(?:g_)?(?:slide|bolt|bolt_carrier|charging_handle|cocking_handle|hammer|sight_(?:rear|front)|(?:rear|front)_sight|dust_cover)\.(?:position|quaternion)$/i;
/**
 * 🔫 C117: a gun's own clips as the hand plays them.
 * - Some takes (the B23R, the M16A2, the MP5) bake a whole burst into "fire". The trigger owns the number and timing of shots, so
 *   a shot plays one stroke of it; the body's baked kick goes, since the recoil springs do that (cut off in the middle, it
 *   snapped the gun back 2 to 4 degrees on every round).
 * - A file with one "reload" that racks the slide is the empty reload. With a round chambered you get the same magazine swap
 *   without the rack, and it is over sooner. A file with no "fire_last" holds its slide back at the end of the stroke.
 * `marks`: when each reload's magazine and slide move, from the clip itself. `settles`: clips the body is eased home at the end of.
 */
export function handClips(raw: readonly THREE.AnimationClip[], burst: boolean, locks: boolean) {
  const key = (c: THREE.AnimationClip) => c.name.toLowerCase().replace(/^g_/, ""), have = new Set(raw.map(key)), clips: THREE.AnimationClip[] = [];
  const marks: Record<string, Record<string, number>> = {}, settles = new Set<string>();
  let backAt: number | null = null;
  for (const c of raw) {
    const k = key(c);
    if (k === "fire") {
      const st = firstStroke(c);
      backAt = st && st.back > 0 ? st.back : null;
      clips.push(st && (burst || st.more) ? cutClip(c, c.name, st.home) : c);
      if (st && locks && !have.has("fire_last")) clips.push(cutClip(c, "g_fire_last", st.back, Math.max(.16, st.back)));
      continue;
    }
    const m = /^reload(_empty)?$/.test(k) ? reloadMarks(plainNames(c)) : null;
    if (!m) { clips.push(c); continue; }
    /* the chamber is filled when the slide goes home; a clip that never moves one is racked by hand once the magazine is in */
    const racked = (long: number) => { const release = m.slide_release ?? Math.min(m.mag_in! + .34, long - .16); return { ...m, slide_release: release, slide_home: m.slide_home ?? release + .06 }; };
    const swap = { mag_release: m.mag_release!, mag_out: m.mag_out!, mag_in: m.mag_in! };
    if (k === "reload_empty") { clips.push(c); marks.g_reload_empty = racked(c.duration); continue; }
    marks.g_reload = swap;
    if (have.has("reload_empty")) { clips.push(c); continue; }
    const long = Math.max(c.duration, m.slide_home === undefined ? m.mag_in! + .62 : 0);
    clips.push(new THREE.AnimationClip("g_reload_empty", long, c.tracks));
    marks.g_reload_empty = racked(long);
    if (m.slide_home === undefined) { clips.push(c); continue; }
    clips.push(new THREE.AnimationClip(c.name, Math.min(c.duration, m.mag_in! + .46), c.tracks.filter(t => !RACK_PART.test(t.name))));
    settles.add("g_reload");
  }
  return { clips, marks, settles, backAt };
}
export { plainNames, withHandNames } from "../models/held/handNames";

export class GunPlay {
  readonly state = new GunState({ ...GUN_1911 });
  /** 🔨 ANVILFORGE: what he set on the anvil: the parts on it, its numbers, its torch. */
  private worn: Worn = wearSet(null, "");
  private lamp = new HandLamp();
  private url = "";
  private unwear: (() => void) | null = null;
  readonly recoil = new Recoil();
  /** 🎛 SANDGUN2: the hand's inspect. */
  private looking = new InspectHold();
  /** The take in hand (A..F). */
  take = "";
  /** 0 from the hip, 1 aiming down the sights. */
  aim = 0;
  private aimWant = false;
  private trigger = new FireControl();
  private slide: THREE.Object3D | null = null;
  private slideShift = 0;
  /** 🔫 C117: parts that ride on the slide without hanging from it (a B23R's sights), and how far back it locks on empty. */
  private riders: THREE.Object3D[] = [];
  private lockTravel = 0;
  /** This gun's class: its springs, flash, smoke, brass, breath and weight. */
  feel = gunFeel("");
  private brass: ReturnType<typeof brassPlan> = { when: "shot", delay: .018 };
  private brassDue: number[] = [];
  /** Every part a clip moves, as it stands at rest: the sights are measured there, whatever the gun is doing. */
  private rest = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>();
  /** The gun's own body, and where its clip last put it (before the hand steadied it). */
  private body: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion } | null = null;
  private settles = new Set<string>();
  /** 🎬 C131MOVES: each part eases from where it is seen into the next move; when a clip works the bolt; how far each hand has reached. */
  private carry: PoseCarry | null = null;
  private works = new Map<string, { from: number; to: number }>();
  private onMag = 0; private onBolt = 0; private boltAt: THREE.Vector3 | null = null; private boltHand: "left" | "right" = "left";
  private magPath = new HandPath(); private boltPath = new HandPath();
  private turned: Turn = NO_TURN; private turnFrom: Turn = NO_TURN; private turnAge = 1; private aimFor = 0; private aimSince = 1;
  private marks: Record<string, Record<string, number>> = {};
  /** A pump: the support hand never leaves it. Where it rests, in the model's space. */
  private pumpRest: THREE.Vector3 | null = null;
  /** A click that came while the gun could not fire yet: it goes off as soon as it can (seconds on the clock, or -1). */
  private queued = -1;
  private down = false;
  /** What the last frame tipped the camera by (radians up and left), so a burst's later rounds go where you see it pointing. */
  private tip = { x: 0, y: 0 };
  /** Barrel heat, the last shot and the next wisp of smoke. */
  private heat = 0; private shotAt = -1e9; private wispAt = 0;
  /** The body: how fast it goes (view axes, blocks a second), its sprint (0 to 1) and stride, and the gun trailing it. */
  private eyeWas: THREE.Vector3 | null = null;
  private pace = new THREE.Vector3();
  /** Seconds since it was taken out, and since its fire switch was moved. Past their ends: at rest. */
  private drawn = DRAW_S; private switched = SWITCH_S; private stood = 0;
  private modeWas = "";
  /** Seconds since a charge was thrown and since a part went on or came off (`partAt`: where on the gun). Past their ends: at rest. */
  private thrown = THROW_S; private reached = PART_S; private partAt = new THREE.Vector3();
  /** The parts that were off when the set was last put on this model. */
  private offWas: { model: THREE.Object3D; off: readonly string[] } | null = null;
  /** Seconds since the gun was put away for something that is no gun: it is still drawn, on its way down, until `AWAY_S`. */
  private leaving = AWAY_S; private leftFrom = 0;
  /** It has been drawn in the hand since it was taken out: only then is there anything to lower. */
  private inHand = false;
  /** The gun before this one, on its way down while the new one loads. Never there with a new one. */
  private ghost: { group: THREE.Group; model: THREE.Object3D; mixer: THREE.AnimationMixer | null; t: number; from: [number, number, number] } | null = null;
  /** Its parts' boxes as it was opened, everything on. */
  private flashBox: Box | undefined;
  private sprinting = false; private sprint = 0; private stride = 0;
  private weight = new BodyLag();
  private drivenSlides = new Set<THREE.AnimationAction>();
  private lag = new THREE.Vector4();
  hits: { id: string; dist: number; damage: number; at: number }[] = [];
  impacts = 0;
  private quick = 0;
  private lastStart = -1;
  /* the hand pass */
  private handScene = new THREE.Scene();
  private handCam = new THREE.PerspectiveCamera(HAND_FOV, 1, 0.01, 20);
  private view = new THREE.Group();
  private holder = new THREE.Group();
  private right = new SkinArm(-1);
  private left = new SkinArm(1);
  /** 🎭 SKINFIT: where the hands go on this gun, and how its own clips carry those points. */
  fit: GunFit = FIT_1911;
  private follow: Follow | null = null;
  /** How far the gun has come up for a reload. */
  private load = 0;
  /** 🎯 WIRE_ADS_RECOIL: the reload bar (0 to 1, only forward in one reload), which reload it is, the support hand's push (cm), the aimed size. */
  private reloadBar = 0;
  private reloadRun = -1;
  private handPush = 0;
  private adsScale = 1;
  /** 🔫 WAVE22: degrees the kick tipped the camera this frame (tests read it). */
  private camKick = 0;
  /** 🔫 WAVE22: what the Ray Gun has done (tests and the bar read it). */
  raygun = { splashes: 0, cleared: 0, scorched: 0, blasted: 0, limbs: 0, legs: 0 };
  /** Seen from outside (F5): where a point of the gun in the body's hands is in the world. */
  outside: ((p: readonly [number, number, number]) => THREE.Vector3 | null) | null = null;
  private model: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private playing = "";
  private cache = new Map<string, Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] }>>();
  private flash: THREE.Group;
  private flashLight = new THREE.PointLight(0xffc070, 0, 3, 2);
  private readonly handOwner = Symbol();
  private environment?: THREE.WebGLRenderTarget;
  private envFor: THREE.WebGLRenderer | null = null;
  /* the world's side */
  private fx = new THREE.Group();
  private worldLight = new THREE.PointLight(0xffb560, 0, 14, 2);
  private live: Fx[] = [];
  private holes: THREE.Mesh[] = [];
  /** 💥 BLAST96: what blocks have taken, the pieces in the air, and counts (tests read them). */
  private damage = new Damage(4000);
  private volumes = new Map<string, ChipVolume>();
  private embedded?: THREE.InstancedMesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private embedIndex = 0;

  private embedBullet(at: THREE.Vector3, normal: THREE.Vector3) {
    if (!this.embedded) {
      this.embedded = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(.022, .018, .065, 8),
        new THREE.MeshStandardMaterial({ color: 0xd39458, metalness: .72, roughness: .32 }),
        MAX_EMBEDDED);
      this.embedded.name = "embedded_bullets";
      this.embedded.frustumCulled = false;
      this.embedded.count = 0;
      this.fx.add(this.embedded);
    }
    const mesh = this.embedded;
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const matrix = new THREE.Matrix4().makeRotationFromQuaternion(rotation);
    matrix.setPosition(at.clone().addScaledVector(normal, -.006));
    mesh.setMatrixAt(this.embedIndex, matrix);
    this.embedIndex = (this.embedIndex + 1) % MAX_EMBEDDED;
    mesh.count = Math.min(mesh.count + 1, MAX_EMBEDDED);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
  }

  private clearEmbedded() {
    const mesh = this.embedded;
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
    this.embedded = undefined;
    this.embedIndex = 0;
  }
  private cuts = new Map<string, ChippedBlock>();
  /** The cut blocks as drawn. They are the world's: they stay when the gun is put away. */
  private cutGroup = new THREE.Group();
  readonly debris = new Debris(360);
  shred = BLAST_STATS();
  /** 💥 BLAST96 (tests): fire as this gun family's name instead of the model in hand (null: the model's own). */
  private alias: string | null = null;
  get as() { return this.alias; }
  set as(name: string | null) { this.alias = name; this.syncSight(); }
  private syncSight() {
    this.applySight();
    const optic = partOff(this.url).includes("sight") ? "off" : partWords(this.url, "sight");
    this.ads.equip(this.gunName(), optic, !!this.worn.dot, this.model && this.sightMeasured ? this.hasOptic : undefined);
  }
  /** 🔫 WAVE22: the sight J picked in the sight editor, live on this gun: its elevation and windage move the point looked
   *  through (true-inline sights stay on the +X line), its glow lights the aim pip. Re-read each time the sights come up. */
  sight = sightEyeOffset(liveSightFor("", null));
  /** True when the user explicitly chose a sight for this gun family in the Sight Editor. */
  private sightExplicit = false;
  /** True when the equipped model has an optic/scope mesh (centers ADS on `g_scope` / `g_reticle`). */
  hasOptic = false;
  /** False when the sights are baked into the body mesh: `hasOptic` then says nothing, and the gun's name decides. */
  private sightMeasured = false;
  /** Sight bore axis measured in model space (+X when level). */
  private eyeAxis = new THREE.Vector3(1, 0, 0);
  /** 🎯 C138: the lock-in as the sights arrive: seconds since they did (null: at rest), and the pulse now. */
  private settleAt: number | null = null;
  private adsSettle = 0;
  /** How much of a sniper's zoom a reload has given back (0 none). */
  private lensBack = 0;
  private lens?: ScopeLens;
  get usesBakedScope() {
    return !this.sightMeasured && this.ads.holdsSniper() && this.ads.detected === "sniper_scope";
  }
  private scoped() {
    return throughScope(this.gunName(), this.aim, this.load, !this.over && this.hasOptic && this.ads.detected === "sniper_scope", this.hasOptic);
  }
  /** 🔫 C117: runs `read` with every moving part where it rests. Right-clicking in the middle of a shot or a reload measured the
   *  sights off the moving slide, up to 10 cm out, and kept that until the next right-click: the B23R could not be aimed. */
  private atRest<T>(read: () => T): T {
    if (!this.rest?.size) return read();
    const now = [...this.rest.keys()].map(o => ({ o, p: o.position.clone(), q: o.quaternion.clone() }));
    for (const [o, r] of this.rest) { o.position.copy(r.p); o.quaternion.copy(r.q); }
    try { return read(); } finally { for (const { o, p, q } of now) { o.position.copy(p); o.quaternion.copy(q); } this.model?.updateMatrixWorld(true); }
  }
  private applySight() {
    const storeText = readSightStore();
    this.sightExplicit = parseSightStore(storeText).worn[adsGunOf(this.gunName())] !== undefined;
    this.sight = sightEyeOffset(liveSightFor(this.gunName(), readSightStore()));
    const sl = this.model ? this.atRest(() => sightLine(this.model!, this.fit)) : null;
    this.sightMeasured = !!sl?.measured;
    this.hasOptic = !!sl?.hasOptic;
    this.eyeAt.copy(sl?.measured ? sl.point : v3(this.fit.sight));
    (this.eyeAxis ??= new THREE.Vector3(1, 0, 0)).copy(sl?.measured ? sl.axis : new THREE.Vector3(1, 0, 0));
    const dot = this.worn.dot;
    /* 🔦 LABFIX: aimed, the point looked through is on the view's axis (no drop to take back out): the dot is in the middle */
    if (dot) {
      this.eyeAt.y = finiteOr(dot.y, this.eyeAt.y);
      this.eyeAxis.set(1, 0, 0);
      if (Number.isFinite(dot.z)) this.eyeAt.z = dot.z;
      if (Number.isFinite(dot.x)) this.eyeAt.x = dot.x;
    }
    else { this.eyeAt.y += this.sight.y; this.eyeAt.z += this.sight.z; }
  }
  private tex = { spark: dotTexture("#ffd27a"), blood: dotTexture("#c0392b"), puff: puffTexture() };
  private cases = new SpentCases();
  private holeGeo = craterGeometry();
  private holeMat: THREE.MeshBasicMaterial;
  readonly ads = new SniperAds();
  readonly audio = new GunAudio(this.ads);
  private hud: HTMLDivElement | null = null;
  /** The HUD's parts, found once as it is built, and what was last written to each: a steady aim writes nothing. */
  private hudParts: HudParts | null = null;
  private hudHost: HTMLElement | null = null;
  private flashUntil = 0;
  private flashPower = 0;
  private blastUntil = 0;
  /** The flash shows on at least this many drawn frames (a slow page still sees it). */
  private flashFrames = 0;
  private hitUntil = 0;
  private clock = 0;
  shown = false;
  private last: GunCtx | null = null;
  /** 🔫 GUNHAND: the gun before your eyes; its own box; a move of its own played in the hand; what a round does to a creature. */
  over: Over | null = null;
  private looked = new LookOver();
  private mid = new THREE.Vector3();
  private size = 0.3;
  private demo: { clip: string; left: number; from: number } | null = null;
  private demos = 0;
  /** (tests) the last thing of the world a round met */
  private struck = "";
  readonly wounds = new Wounds();
  onChange: (() => void) | null = null;

  constructor() {
    this.handScene.name = "gun_hand_pass";
    this.handScene.add(this.view);
    this.view.add(this.holder);
    this.view.add(this.right.group, this.left.group);
    this.handScene.add(new THREE.HemisphereLight(0xdfe8ff, 0x403a34, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-0.6, 1, 0.4);
    this.handScene.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 0.7);
    rim.position.set(1, 0.3, -1);
    this.handScene.add(rim);
    this.handScene.add(this.handCam);
    /* White core, crossed yellow jets and a short orange pressure front, along the barrel's +X. */
    this.flash = new THREE.Group();
    const layer = (x: number, length: number, height: number, width: number, color: number, opacity: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(length, height, width),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      m.position.x = x;
      this.flash.add(m);
    };
    layer(.054, .112, .025, .025, 0xfff9bf, 1);
    layer(.058, .092, .064, .014, 0xffbe32, .85);
    layer(.065, .084, .014, .056, 0xffbe32, .85);
    layer(.048, .048, .048, .048, 0xff7515, .5);
    layer(.129, .061, .014, .014, 0xff921e, .8);
    this.flash.visible = false;
    this.flash.position.copy(v3(this.fit.muzzle));
    /* ⚡ ROWSONLY: the light stands beside the flash, not in it: hiding the flash took the light away with it, and every
       shot then swapped the gun's shaders for ones with a light and back. Its brightness is 0 between shots. */
    this.flashLight.position.copy(this.flash.position);
    this.holder.add(this.flash, this.flashLight);
    this.fx.name = "gun_world_fx";
    this.fx.add(this.worldLight, this.wounds.group, this.cases.mesh, this.cutGroup);
    this.cutGroup.name = "gun_cuts";
    this.holeMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }

  /** Take take `t` in hand (A..F): its model and its sounds. Full rounds again. */
  setTake(t: string, url: string) {
    this.unwear ??= useTune.subscribe((a, b) => { if (a.all !== b.all) this.wear(); });
    /* 🔫 C117: put away in the middle of a reload and taken out again: it starts from rest (what was loaded stays loaded) */
    if (t === this.take && url === this.url && this.model) { this.state.cancel(); this.cancelFire(); this.wear(); return; }
    this.cancelFire();
    this.ads.hide();
    /* 🔫 WAVE22 (J: "clicking the other guns ... keeping the old gun in my hand"): a different gun puts the old one away now,
       not when (or if) the new one finishes loading, and a slow old load can never land in the new gun's hand */
    if (url !== this.url) this.dropModel();
    this.take = t; this.url = url; setGunInHand(url, this.handOwner);
    // Seed the shared panel once. Explicit Semi/Auto choices survive re-equips.
    const store = useBallistics.getState(), id = this.gunId();
    const fresh = !Object.hasOwn(store.guns, id);
    const settings = this.settings();
    if (fresh && /b23r/i.test(this.gunName())) {
      let saved = false;
      try { saved = !!JSON.parse(localStorage.getItem("polio.ballistics.v1." + id) ?? "{}")?.mode; } catch { /* session only */ }
      if (!saved) useBallistics.setState(s => ({ guns: { ...s.guns, [id]: { ...settings, mode: "Burst", burstCount: 3, gapMs: 80 } } }));
    }
    this.wear();
    this.state.refill();
    const weapon = recoilWeaponOf(this.gunName());
    this.feel = gunFeel(this.gunName(), weapon); this.recoil.feel = this.feel;
    this.audio.load(`${t} ${url}`);
    this.state.when = Object.fromEntries(Object.entries(GUN_CUES[this.audio.kind]!).map(([c, q]) => [c, Object.fromEntries(q)]));
    let p = this.cache.get(url);
    if (!p) {
      p = import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => ({ scene: g.scene, clips: g.animations }));
      this.cache.set(url, p);
    }
    void p.then(({ scene, clips }) => {
      if (this.take !== t || this.url !== url || this.cache.get(url) !== p) return;
      this.endGhost();
      if (this.model) this.holder.remove(this.model);
      this.mixer?.stopAllAction();
      this.model = scene;
      const burstPistol = /b23r/i.test(this.gunName());
      this.slide = scene.getObjectByName("g_slide") ?? scene.getObjectByName("slide")
        ?? scene.getObjectByName("g_bolt") ?? scene.getObjectByName("bolt") ?? null;
      scene.traverse((o) => {
        // Hand and world effects are emitted once per actual shot.
        if (burstPistol && /^(?:g_)?(?:flash|casing)(?:_?\d+)?$/i.test(o.name)) o.visible = false;
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
        for (const mt of mats) { mt.envMapIntensity = 1.15; mt.needsUpdate = true; }
      });
      this.mixer = new THREE.AnimationMixer(scene);
      this.actions.clear(); this.drivenSlides.clear();
      const clipLengths: Record<string, number> = {};
      const locks = !!this.slide && locksOpen(this.gunName(), this.feel.kind), own = handClips(clips, burstPistol, locks);
      this.settles = own.settles;
      /* the first 1911s keep their cards' timings */
      this.marks = /gun1911b_[a-f]\.glb/i.test(url) ? {} : own.marks;
      this.state.when = { ...this.state.when, ...this.marks };
      this.brass = brassPlan(this.gunName(), this.feel.kind, own.backAt);
      for (const c of own.clips) {
        const act = this.mixer.clipAction(c);
        if (this.slide && c.tracks.some(t => t.name === this.slide!.name + ".position" &&
          t.values.some((x, i) => i % 3 === 0 && Math.abs(x - t.values[0]!) > .001))) this.drivenSlides.add(act);
        this.actions.set(c.name, act);
        clipLengths[c.name] = c.duration;
        // Support GLBs whose clips are named without the `g_` prefix (`idle`, `fire`, `reload`, etc.).
        {
          const alias = "g_" + c.name.toLowerCase().replace(/^g_/, "");
          if (!this.actions.has(alias)) this.actions.set(alias, act);
          if (clipLengths[alias] === undefined) clipLengths[alias] = c.duration;
        }
      }
      for (const [key, fallback] of [["g_fire_last", "g_fire"], ["g_reload_empty", "g_reload"], ["g_empty", "g_idle"]] as const) {
        const action = this.actions.get(fallback);
        if (!this.actions.has(key) && action) {
          this.actions.set(key, action);
          clipLengths[key] = action.getClip().duration;
        }
      }
      /* a gun with no look-over clip is turned by the hand all the same */
      clipLengths.g_inspect ??= 2.6;
      /* its points are measured as it rests (the flash and the case put away) */
      const idle = this.actions.get("g_idle"); if (idle) { idle.reset().play(); this.mixer.update(0); }
      this.rest.clear();
      for (const c of clips) for (const t of c.tracks) {
        const at = t.name.lastIndexOf("."), o = /^\.(position|quaternion)$/.test(t.name.slice(at)) ? scene.getObjectByName(t.name.slice(0, at)) : undefined;
        if (o && !this.rest.has(o)) this.rest.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
      }
      const body = scene.getObjectByName("g_root") ?? scene.getObjectByName("root"), at = body && this.rest.get(body);
      this.body = body && at ? { o: body, p: at.p.clone(), q: at.q.clone() } : null;
      this.carry = new PoseCarry(this.rest.keys());
      this.readSlide(clips, locks);
      const { all, parts } = measure(scene), box = { min: all.min.toArray() as [number, number, number], max: all.max.toArray() as [number, number, number] };
      // Multi-material glTF nodes carry their name on the group, not the meshes.
      scene.traverse(o => {
        const name = o.name.toLowerCase().replace(/^g_/, "");
        if (!/^(sight_front|sight_rear|front_sight|rear_sight|barrel|slide|trigger|grip|mag|magazine|handguard)$/.test(name)) return;
        const bounds = new THREE.Box3().setFromObject(o, true);
        if (!bounds.isEmpty()) parts[name] = { min: bounds.min.toArray(), max: bounds.max.toArray() };
      });
      all.getCenter(this.mid); this.size = Math.max(...all.getSize(new THREE.Vector3()).toArray()); this.demo = null;
      // These six takes bake both sights into the slide. Keep the hand fit,
      // but put the eye at the blade tips measured in this take's idle pose.
      this.fit = /gun1911b_[a-f]\.glb/i.test(url)
        ? { ...FIT_1911, sight: [FIT_1911.sight[0], parts.slide?.max[1] ?? FIT_1911.sight[1], 0] }
        : gunFit(box, parts);
      this.holder.add(scene);
      this.follow = withHandNames(scene, clips, () => { this.looking.hold(scene); return new Follow(scene, () => this.playing); });
      this.readWorks(own.clips);
      this.pumpRest = this.feel.kind === "shotgun" && clips.some(c => c.tracks.some(t => /pump(_forend)?\.position$/i.test(t.name))) ? this.follow.boltHandle() : null;
      this.flashBox = parts.flash;
      if (this.shown) this.takeOut();
      this.state.len = clipLengths;
      this.flash.position.copy(v3(this.fit.muzzle)); this.flashLight.position.copy(this.flash.position);
      this.playing = "";
      this.wear();
    }).catch(() => { if (this.cache.get(url) === p) this.cache.delete(url); });
  }

  /** 🎬 C131MOVES: a look over cut short is put down, not dropped: the turn eases home from where the hand had it. */
  private easeTurn(dt: number, to: Turn): Turn {
    if (to.lift > 0 || to.roll || to.yaw || to.tip) { this.turnAge = 0; return this.turned = this.turnFrom = to; }
    this.turnAge += dt; const w = 1 - smooth01(this.turnAge / .24), f = this.turnFrom;
    return this.turned = w > 0 ? { ...to, lift: f.lift * w, roll: f.roll * w, yaw: f.yaw * w, tip: f.tip * w } : to;
  }
  /** When each clip works a bolt on the right side, so the hand has hold before it moves (after every shot of a bolt rifle). */
  private readWorks(clips: readonly THREE.AnimationClip[]) {
    this.works.clear(); this.onMag = this.onBolt = 0; this.boltAt = null;
    this.magPath.reset(); this.boltPath.reset();
    const bolt = this.follow?.["bolt"]; if (!bolt) return;
    for (const [k, span] of boltSpans(clips, bolt.name, this.follow!["boltSide"] === "right", k => this.marks["g_" + k]?.mag_in)) {
      /* a bolt that is home and only turning shut lets the hand go in its last moments, so a reload never leaves it there */
      const home = this.marks["g_" + k]?.slide_home;
      this.works.set("g_" + k, home !== undefined && home > span.from ? { from: span.from, to: Math.min(span.to, home + .1) } : span);
    }
  }

  /** 🔫 C117: what rides with the slide, and how far it stands back when it locks, from the gun's own clips. */
  private readSlide(clips: readonly THREE.AnimationClip[], locks: boolean) {
    this.riders = []; this.lockTravel = 0;
    const slide = this.slide; if (!slide) return;
    const of = (re: RegExp) => clips.find(c => re.test(c.name)), track = (c?: THREE.AnimationClip) => c?.tracks.find(t => t.name === slide.name + ".position");
    const fire = of(/^(g_)?fire$/i), t = track(fire), st = fire && t ? firstStroke(fire) : null;
    if (fire && t && st) {
      const moved = (k: THREE.KeyframeTrack) => k.values[keyAt(k, st.back) * 3]! - k.values[0]!;
      for (const k of fire.tracks) {
        if (k === t || !/\.position$/.test(k.name) || ROOT_TRACK.test(k.name) || /casing|flash|mag|trigger/i.test(k.name)) continue;
        const o = this.model!.getObjectByName(k.name.slice(0, -9));
        let inside = false; for (let p = o?.parent; p; p = p.parent) if (p === slide) inside = true;
        if (o && !inside && Math.abs(moved(k) - moved(t)) < st.travel * .25) this.riders.push(o);
      }
    }
    if (!locks) return;
    const last = track(of(/^(g_)?fire_last$/i)), held = last ? last.values[0]! - last.values[(last.times.length - 1) * 3]! : 0;
    this.lockTravel = held > .008 ? held : st && t ? st.travel : this.fit.long ? .046 : .032;
  }

  /** The gun in hand put away: its model, its clips, its moves. `lower`: it is seen going down while the next one loads. */
  private dropModel(lower = true) {
    this.endGhost();
    const down = lower && this.shown && this.inHand && !this.outside && !this.over && this.looked.k <= 0;
    this.leaving = AWAY_S; this.inHand = false; this.offWas = null; this.thrown = THROW_S; this.reached = PART_S;
    this.shiftSlide(0);
    this.follow?.proceduralReload?.(0);
    this.looking.hold(null);
    this.slide = null; this.drivenSlides.clear(); this.carry = null; this.works.clear(); this.onMag = this.onBolt = 0; this.boltAt = null;
    this.riders = []; this.lockTravel = 0; this.rest.clear(); this.body = null; this.settles.clear(); this.marks = {}; this.pumpRest = null;
    this.queued = -1; this.brassDue = []; this.heat = this.sprint = 0; this.tip = { x: 0, y: 0 };
    this.state.len = {};
    this.settleAt = null; this.adsSettle = 0;
    this.handPush = this.camKick = this.lensBack = 0;
    this.hasOptic = this.sightMeasured = false;
    /* FABLEGUNS: a look over or a raise cut by a swap is not carried into the next gun (the settle above is C138's, these are C131MOVES's) */
    this.turned = this.turnFrom = NO_TURN; this.turnAge = 1; this.aimFor = 0; this.aimSince = 1; this.magPath.reset(); this.boltPath.reset();
    this.aim = this.quick = this.load = this.flashFrames = this.flashPower = 0;
    this.recoil.reset();
    this.lag.set(0, 0, 0, 0);
    if (this.model) this.holder.remove(this.model);
    if (down && this.model) {
      /* its clip is left where it is until it is gone: stopping it now would show the parts it hides */
      const group = new THREE.Group();
      group.position.copy(this.holder.position); group.quaternion.copy(this.holder.quaternion); group.scale.copy(this.holder.scale);
      group.add(this.model); this.view.add(group);
      this.ghost = { group, model: this.model, mixer: this.mixer, t: 0, from: [group.position.y, this.right.group.position.y, this.left.group.position.y] };
    } else this.mixer?.stopAllAction();
    this.model = null; this.mixer = null; this.actions.clear(); this.follow = null;
    this.playing = ""; this.demo = null; this.lastStart = -1; this.aimWant = false; this.locked = false;
  }
  /** The gun before this one is out of the picture. It is only let go of: `cache` owns it and frees it, once. */
  private endGhost() {
    const g = this.ghost; if (!g) return;
    this.ghost = null;
    g.mixer?.stopAllAction(); g.group.remove(g.model); g.group.removeFromParent();
  }
  private stepGhost(dt: number) {
    const g = this.ghost; if (!g) return;
    g.t = dt > 0 ? g.t + dt : AWAY_S;
    const by = awayPose(g.t).y;
    [g.group, this.right.group, this.left.group].forEach((o, i) => { o.position.y = g.from[i]! + by; });
    if (g.t >= AWAY_S) this.endGhost();
  }
  /** Put away for something that is no gun, and still on its way down (it is drawn, and does nothing else). */
  get goingAway() { return this.leaving < AWAY_S; }
  /** One frame of that. False once it is gone. A frame that takes no time ends it: it is never left half way. */
  stepAway(dt: number) {
    if (!this.goingAway) return false;
    this.leaving = dt > 0 ? this.leaving + dt : AWAY_S;
    this.view.position.y = this.leftFrom + awayPose(this.leaving).y;
    return this.goingAway;
  }
  private shiftSlide(distance: number) {
    const by = this.slideShift - distance;
    if (by) { if (this.slide) this.slide.position.x += by; for (const o of this.riders) o.position.x += by; }
    this.slideShift = distance;
  }
  gunName() { return this.as ?? this.take + " " + fileOf(this.url); }
  gunId() { return this.as ?? this.url; }
  settings() { return useBallistics.getState().load(this.gunId(), this.gunName()); }
  /** Every turn while the gun is out, drawn or not: true when a spent case lying still is due to go, so one more frame is needed. */
  casesDue(dt: number) { return this.shown && this.cases.rest(dt); }
  cancelFire() { this.trigger.cancel(); this.queued = -1; }

  pull(down: boolean, ctx: GunCtx | null) {
    this.down = down;
    if (!down) { this.trigger.release(); return; }
    if (this.over || !ctx) return;
    this.demo = null;
    /* 🔫 C117: a click a moment too soon (the slide still moving, a burst still going) was thrown away: it waits its turn */
    if (!this.fire(ctx, true) && this.settings().mode !== "Auto") this.queued = this.clock;
  }
  private fire(ctx: GunCtx, press = false) {
    const settings = this.settings();
    const result = this.trigger.tick(this.state, settings, press);
    if (result === "dry") {
      postFeel("gun_empty", 1);
      this.recoil.jolt(-38);
      /* 🔫 WAVE22: dry with rounds left: the pull reloads (empty and none left: the test centre refills it after a moment) */
      if (autoReloadOnDry(this.state)) this.reload();
    }
    if (result === "shot" || result === "last") this.shoot(ctx, settings);
    return result;
  }
  /** A burst's later rounds and a waiting click, from inside the frame: along the camera as you last saw it, kick and all. */
  private fireInFrame(ctx: GunCtx) {
    const waiting = this.queued >= 0;
    if (waiting && this.clock - this.queued > .26) this.queued = -1;
    if (!this.trigger.active && this.queued < 0) return;
    const cam = ctx.camera, q = cam.quaternion.clone();
    cam.rotateX(this.tip.x); cam.rotateY(this.tip.y);
    if (this.trigger.active) this.fire(ctx);
    else {
      this.trigger.release();
      if (this.fire(ctx, true)) { this.queued = -1; if (!this.down) this.trigger.release(); }
    }
    cam.quaternion.copy(q); cam.updateMatrixWorld();
  }
  /** Right button held: aim down the sights. */
  aimDown(on: boolean) {
    if (on && !this.aimWant) this.applySight();
    if (on && !this.aimWant) {
      /* the sights come up out of a look over: it is put down first, or the gun was aimed while still being turned about */
      if (this.state.act === "inspect") this.state.cancel();
      if (this.demo) this.demo = null;
    }
    if (on && !this.aimWant && !this.locked) postFeel("gun_ads", 1);
    this.aimWant = on; this.locked = false;
  }
  /** 🔨 ANVILFORGE: the sights stay up until the right button is pressed and let go. */
  lockAim() { this.locked = true; }
  private locked = false;
  /** Where the eye looks through: the iron sights, or the dot of a sight that is on. */
  private eyeAt = v3(FIT_1911.sight);
  /** 🔨 ANVILFORGE: the set from the anvil on this gun (again when he changes it). */
  wear() {
    this.worn = this.atRest(() => wearSet(this.model, this.url, this.gunName()));
    for (const key of ["aim", "zoom", "reload"] as const) {
      const value = this.worn.tune[key];
      if (!Number.isFinite(value) || value <= 0) this.worn.tune[key] = PLAIN_HAND[key];
    }
    this.findMuzzle();
    const t = this.worn.tune, w = this.state.w, full = this.state.mag >= this.state.magLimit;
    w.includesChamber = !!rifleDefaults(this.gunName());
    w.magazine = Math.round(t.rounds); w.reserve = w.magazine * 4; w.damage = t.damage; w.damage_min = Math.round(t.damage * 0.625); w.rpm_max = t.rate;
    w.falloff_start_blocks = GUN_1911.falloff_start_blocks * t.range;
    w.falloff_end_blocks = GUN_1911.falloff_end_blocks * t.range;
    if (full || this.state.mag > this.state.magLimit) this.state.mag = this.state.magLimit;
    this.lamp.set(this.fx, this.shown ? this.worn.light : null);
    this.syncSight();
    this.partMoved();
    this.onChange?.();
  }
  /** A part went on or came off this gun while it is in the hand: the hand goes to it; a light or a laser is a push of the thumb. */
  private partMoved() {
    const model = this.model, was = this.offWas, off = partOff(this.url);
    this.offWas = model ? { model, off } : null;
    if (!model || was?.model !== model || !this.shown || !this.inHand || this.outside || this.over || this.looked.k > 0) return;
    const moved = partsMoved(was.off, off); if (!moved.length) return;
    const box = new THREE.Box3(); let light = false;
    this.holder.updateWorldMatrix(true, true);
    model.traverse(o => {
      const s = slotOf(o.name); if (!s || !moved.includes(groupOf(s.slot))) return;
      if (s.kind === "Light" || s.kind === "Laser") light = true; else box.expandByObject(o);
    });
    if (light) this.switched = 0;
    if (!box.isEmpty()) { this.holder.worldToLocal(box.getCenter(this.partAt)); this.reached = 0; }
  }
  /** Where the flash, the smoke and the tracer start: the end of the barrel, or of what is screwed on it now. */
  private findMuzzle() {
    if (!this.model) return;
    const now = this.atRest(() => shownBoxes(this.model!));
    if (!now) return;
    if (this.flashBox) now.parts.flash = this.flashBox;
    /* the first six 1911s keep the muzzle set for them by hand, and only a silencer moves it */
    const muzzle: GunFit["muzzle"] = /gun1911b_[a-f]\.glb/i.test(this.url)
      ? [Math.max(FIT_1911.muzzle[0], now.can?.max[0] ?? -9), FIT_1911.muzzle[1], FIT_1911.muzzle[2]] : muzzleNow(now.all, now.parts, now.can);
    this.fit = { ...this.fit, muzzle };
    this.flash.position.copy(v3(muzzle)); this.flashLight.position.copy(this.flash.position);
  }
  /** It comes up into the hand from low. */
  private takeOut() { this.drawn = this.outside ? DRAW_S : 0; this.stood = 0; this.modeWas = ""; this.switched = SWITCH_S; }
  reload() { const ok = this.state.reload(); if (ok) { this.cancelFire(); postFeel("gun_reload", 1); } return ok; }
  inspect() { const ok = !this.aimWant && this.state.inspect(); if (ok) this.cancelFire(); return ok; }
  /** 🔫 GUNHAND: one of the gun's own moves, in your hand now. The real thing where it can be done; else its clip, once. */
  playMove(clip: string): boolean {
    const a = this.actions.get(clip); if (!a) return false;
    this.demo = null;
    if (clip === "g_inspect" && this.inspect()) return true;
    if (clip === "g_reload" && this.state.chambered && this.reload()) return true;
    if (clip === "g_reload_empty" && !this.state.chambered && this.reload()) return true;
    if (this.state.busy()) return false;
    this.aimWant = false; this.demo = { clip, left: a.getClip().duration * (/idle|empty$/.test(clip) ? 2 : 1), from: ++this.demos }; this.lastStart = -1;
    this.onChange?.(); return true;
  }
  file() { return this.url; }
  /** The world view's narrowing while aiming (a multiplier on the FOV); relaxes back out during reload. */
  zoom() {
    const raw = this.ads.sample?.zoom ?? 1 - (1 - 1 / this.worn.tune.zoom) * this.aim;
    return 1 + (raw - 1) * (1 - Math.max(this.load, this.lensBack));
  }

  private shoot(ctx: GunCtx, settings: GunSettings) {
    const weaponName = this.gunName();
    this.drawn = DRAW_S;
    if (!detectSpecialWeapon(weaponName)) this.audio.play("shot", this.worn.tune.volume, 0.97 + Math.random() * 0.06);
    const motion = shotMotion(weaponName,this.state.shots);
    const kick = Math.max(0, settings.kickScale ?? 1);
    /* 🎯 WIRE_ADS_RECOIL: the weapon's own seeded kick from its 32 (an AWM barely varies, the Olympia a lot) on the family's base */
    const recoilAs = recoilWeaponOf(weaponName);
    if (recoilAs) {
      const sk = seededKick(recoilAs, this.state.shots);
      let turn = 0;
      this.recoil.kick(this.aim, () => (turn++ % 2 ? sk.roll : sk.yaw), this.worn.tune.kick * shotProfile(weaponName).strength * sk.strength * kick,
        { ...motion.shape, back: motion.shape.back * sk.back });
    } else this.recoil.kick(this.aim, motion.rand, this.worn.tune.kick * motion.strength * kick, motion.shape);
    /* 🫨 FEELPACK: the shot in the view as well as the hand: a punch of width and a nod, smaller down the sights and
       smaller again in a quick string (J, ANVILFORGE: "firing constantly is shaking the camera way too much"). */
    /* 🔫 WAVE22 (J: "the pistol firing constantly is shaking the camera way too much"): pistols calm exponentially in a string */
    if (kick) postFeel("gun_fire", kick * cameraShake(weaponName, this.aim, this.quick).feel, Math.random() < 0.5 ? -1 : 1);
    this.quick = Math.min(6, this.quick + 1);
    this.flashPower = this.worn.tune.flash * Math.max(0, settings.flashScale ?? 1);
    this.flashUntil = this.clock + this.feel.flash.ms / 1000;
    this.flashFrames = this.flashPower > 0 ? 2 : 0;
    this.heat = Math.min(1.4, this.heat + this.feel.heat * Math.min(1.5, this.flashPower)); this.shotAt = this.clock;
    this.flash.rotation.x = Math.random() * Math.PI;
    const size = (2.6 / this.fit.scale) * (.9 + Math.random() * .2) * this.flashPower * this.feel.flash.size * (1 - .44 * this.aim);
    this.flash.scale.set(size, size, size);
    this.flashLight.position.x = this.fit.muzzle[0] + .035 * size;
    /* where the muzzle and the port are in the world (the hand pass is its own view: go through the screen) */
    this.holder.updateMatrixWorld(true);
    const muzzle = this.muzzleAt(ctx.camera);
    this.worldLight.position.copy(muzzle);
    /* the bullet: from the eye along the look, strayed by the spread */
    const cam = ctx.camera;
    cam.updateMatrixWorld();
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const cone = slideSpread(ctx.slide, this.aim);
    const sp = D(spreadDeg(this.aim, ctx.moving, this.quick - 1) * cone);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sp;
    const right = new THREE.Vector3(1, 0, 0).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    if (this.flashPower > 0) this.smoke(muzzle, dir, this.flashPower);
    if (this.brass.when === "shot") this.brassDue.push(this.clock + this.brass.delay);
    const center = dir.clone();
    /* ⚡ PERF-03: the range probe and every pellet of this shell share one measure of each body */
    this.bodies = new ShotBodies();
    try {
      let pattern: { x: number; y: number }[] = shotPattern(weaponName,this.state.shots,this.aim);
      /* 🎯 WIRE_ADS_RECOIL: buckshot fans by how far the target is (wide and shredding up close), as Wave 9 throws it */
      if (pattern.length > 1) {
        const near = this.cast(eye, center, ctx), vox = ctx.world && ctx.blocks ? ctx.blocks.target(ctx.world, eye, center, 60) : null;
        const fan = buckshotOffsets(recoilAs, Math.min(near?.dist ?? 60, vox?.dist ?? 60), this.state.shots, this.aim, pattern.length);
        if (fan) { pattern = fan.pellets; this.shred.cells = fan.cells; }
      }
      const shot = { ...deriveBallistics(weaponName, settings, this.state.w.damage, pattern.length), ...settings, caliber: gunCaliber(weaponName, recoilAs) };
      this.shred.shots++;
      for (const [index, offset] of pattern.entries()) {
        dir.copy(center).addScaledVector(right, offset.x * cone).addScaledVector(up, offset.y * cone).normalize();
        this.pellet(eye, dir, ctx, weaponName, index, pattern.length, muzzle, shot);
      }
    } finally { this.bodies = null; }
    this.onChange?.();
  }

  private muzzleAt(cam: THREE.PerspectiveCamera) { return this.outside?.(this.fit.muzzle) ?? this.toWorld(v3(this.fit.muzzle), cam, 0.9); }
  /** 🔫 C117: a sound of the gun's own workings is felt in the hand too: the magazine seats, the slide slams home. */
  private work(sound: string, cam: THREE.PerspectiveCamera) {
    const felt = reloadFree(this.aim);
    if (sound === "mag_in") this.recoil.jolt(34 * felt, -.35 * felt);
    if (sound === "slide_home") this.recoil.jolt(-46 * felt, -.5 * felt);
    if (sound === "mag_out" && this.brass.when === "reload") for (let i = 0; i < Math.min(this.brass.count, this.state.w.magazine + 1); i++) this.eject(cam, .45);
  }
  private eject(cam: THREE.PerspectiveCamera, push = 1) {
    this.holder.updateMatrixWorld(true);
    this.casing(this.outside?.(this.fit.port) ?? this.toWorld(v3(this.fit.port), cam, 0.55), cam, push);
  }
  /** Pellets share one carve budget. Recast from the eye after a break so range falloff
   * stays relative to the muzzle and only the energy left over can hit the next cell. */
  private pellet(eye: THREE.Vector3, dir: THREE.Vector3, ctx: GunCtx, name: string, index: number, count: number, muzzle: THREE.Vector3,
    shot: GunSettings & ReturnType<typeof deriveBallistics> & { caliber: Caliber }) {
    const { world, blocks } = ctx;
    let from = eye, travelled = 0;
    let retained = 1;
    const chipScale = Math.max(0, shot.chipScale ?? 1);
    let end: THREE.Vector3 | null = null;
    const met = new Set<string>();
    this.shred.pellets++;
    for (let step = 0; step < 8 && travelled < 150;) {
      const nearest = this.cast(from, dir, ctx, met);
      const hit = nearest && travelled + nearest.dist <= 150 ? nearest : null;
      if (hit && !hit.creature) blocks?.index(ctx.worldRoot, hit.point);
      const vox = world && blocks ? blocks.target(world, from, dir, Math.min(150 - travelled, hit ? hit.dist + 0.35 : 150)) : null;
      if (vox && blocks && world && vox.kind === "plant") {
        /* a plant in the way is cut down, the round goes on */
        const at = from.clone().addScaledVector(dir, vox.dist);
        blocks.breakAt(world, vox.at, "plant"); this.debris.throw(at, dir.clone().multiplyScalar(1.2), materialOf("plant"), 2, 0.8); this.shred.plants++;
        step++;
        continue;
      }
      const useVox = !!vox && (!hit || vox.dist <= hit.dist + 0.35) && !(hit?.creature && hit.dist < vox.dist);
      if (!useVox || !vox || !world || !blocks) {
        end = hit ? hit.point : from.clone().addScaledVector(dir, 80);
        if (!hit) { if (step || travelled) this.shred.through++; break; }
        const dist = travelled + hit.dist;
        if (hit.creature) {
          const remaining = retained * energyAt(name, dist) / energyAt(name, 0);
          const base = roundOf(count > 1 ? "shotgun" : name);
          const round = {
            ...base,
            force: shot.impact * remaining * (this.worn.tune.volume < 0.6 ? .8 : 1),
            hole: .075 * (shot.bulletMm / 9) * Math.sqrt(Math.max(.15, remaining) / count),
            bulletMm: shot.bulletMm, power: shot.power, pellets: count,
            canBurstHead: shot.canBurst, canBreakTusk: shot.canBreakTusk,
          };
          /* how much of the body lies along the round, before it is hit */
          const deep = hit.mesh ? pathThrough((this.bodies ?? new ShotBodies()).box(hit.creature.root), hit.point, dir) : 0;
          const w = hit.mesh ? this.strike(hit.creature, hit.mesh, dir, round, "canBurstHead" in base) : null;
          /* Split the whole shot across pellets without rounding each share up. Tusk hits deal 0 HP damage but anger the mob. */
          const total = w?.zone === "tusk" ? 0 : retained * damageAt(dist, { ...this.state.w, damage: shot.damage, damage_min: Math.round(shot.damage * .625) }) * (w?.stopped ? w.through ?? 0 : w?.zone === "head" ? this.state.w.headshot_x : 1);
          const dmg = Math.round(total * (index + 1) / count) - Math.round(total * index / count);
          if (!w?.stopped || dmg > 0) hit.creature.hurt(hurtPush(dir.x * (w?.stopped ? w.through ?? 0 : 1), dir.z * (w?.stopped ? w.through ?? 0 : 1)), shot.canBurst && w?.burst ? 1e6 : dmg / 40, {
            point: hit.point.clone(), damage: dmg, zone: w?.zone, burst: shot.canBurst && !!w?.burst, caliber: shot.caliber,
          });
          if (!w?.stopped && isRayGunName(name, shot.caliber)) this.rayGunBody(hit.creature, ctx, muzzle, dir, w?.zone === "head");
          this.bodies?.touched();
          this.hits.push({ id: hit.creature.id, dist: Math.round(dist * 10) / 10, damage: dmg, at: performance.now() });
          if (this.hits.length > 20) this.hits.shift();
          this.hitUntil = this.clock + 0.15;
          this.popDamage(dmg, w?.stopped ? "Hide stopped round" : w?.zone === "tusk" ? "Tusk chipped (angry)" : w?.zone, met.size);
          met.add(hit.creature.id);
          const left = count > 1 || !w || w.stopped || w.zone === "tusk" || met.size >= BODIES_A_ROUND || isRayGunName(name, shot.caliber) ? 0
            : powerPast(hit.creature.name ?? hit.creature.root.name, shot.impact * remaining, deep);
          if (left > 0) {
            retained *= left / (shot.impact * remaining);
            travelled = dist; from = hit.point.clone(); step++;
            continue;
          }
        } else {
          this.impacts++;
          this.burst(hit.point, hit.normal, this.tex.spark, count > 1 ? 2 : 9, 4.5);
          this.dust(hit.point, hit.normal);
          this.hole(hit.point, hit.normal, Math.sqrt(shot.bulletMm / (9 * count)));
          this.debris.throw(hit.point, hit.normal.clone().multiplyScalar(2), materialOf("stone"), 3);
          if (isRayGunName(name, shot.caliber)) this.rayGunSplash(hit.point, hit.normal, dir, ctx);
        }
        break;
      }
      /* a block of the world */
      // Recasts start just inside the next cell. Charge the full path for adjacent layers.
      const inset = travelled && vox.dist === 0 ? 1e-6 : 0;
      let dist = travelled + vox.dist - inset;
      const at = eye.clone().addScaledVector(dir, dist);
      const normal = vox.face.some((v) => v) ? new THREE.Vector3(...vox.face) : dir.clone().negate();
      if (!hit || hit.creature) blocks.index(ctx.worldRoot, at);
      const mat = materialOf(vox.kind), key = vox.at.join(",");
      let volume = this.volumes.get(key);
      const entry = cellEntry(at, vox.at);
      // Measure the remaining path from the first solid point, in blocks.
      const across = () => cellAcross(entry, dir);
      if (volume && !mat.embed) {
        const solid = this.solidIn(vox, entry, dir);
        if (!solid) {
          // Skip the entire cell, including its original mesh. Empty space costs no penetration.
          travelled = dist + across() + 1e-6;
          from = eye.clone().addScaledVector(dir, travelled);
          continue;
        }
        entry.copy(solid.entry);
        if (solid.normal) normal.copy(solid.normal);
        dist += solid.distance / 16;
        if (dist > 150) break;
        at.addScaledVector(dir, solid.distance / 16);
      }
      step++;
      const power = shot.impact * retained * energyAt(name, dist) / energyAt(name, 0) / count;
      const thickness = Math.max(1e-6, across());
      const penetration = resolvePenetration(vox.kind, power, thickness);
      const e = power * count * chipScale;
      this.impacts++; this.shred.blocks++; this.shred.energy.push(Math.round(e * 100) / 100); if (this.shred.energy.length > 60) this.shred.energy.shift();
      const colour = blocks.colourAt(world, ...vox.at);
      // Grass gets its tint from the atlas, not the white instance colour.
      if (mat.name === "grass") colour.set(normal.y > 0 ? mat.colour : materialOf("dirt").colour);
      else if (colour.getHex() === 0x7a7a7a || colour.getHex() === 0xffffff) colour.set(mat.colour);
      end = at;
      const hard = ["steel", "stone", "ore", "bedrock"].includes(mat.name);
      if (hard) this.burst(at, normal, this.tex.spark, count > 1 ? 2 : mat.name === "steel" ? 10 : 5, mat.name === "steel" ? 6 : 4);
      if (penetration.embedBullet || mat.embed) {
        this.embedBullet(at, normal);
        break;
      }
      this.dust(at, normal, colour);
      /* 🔫 WAVE22: a Ray Gun bolt splashes: the thin top skin blows away, a shallow scorch, mobs at the centre lose legs */
      if (isRayGunName(name, shot.caliber)) { this.rayGunSplash(at, normal, dir, ctx); break; }
      if (!e) break;
      const protectedBlock = blocks.models.has(key) || !Number.isFinite(mat.hp);
      const energy = e / count;
      this.debris.throw(at.clone().addScaledVector(normal, .06), normal.clone().multiplyScalar(1.4 + Math.min(energy, 4)), mat, count > 1 ? 2 : 5, 1.1, colour, true);
      const result = protectedBlock ? null : this.damage.hit(key, mat, energy);
      if (!result) {
        this.hole(at, normal, Math.sqrt(shot.bulletMm / (9 * count)), vox.at);
        break;
      }
      // Energy affects the cut and penetration, never the collapse decision.
      if (!volume) {
        if (this.volumes.size >= this.damage.cap) this.forgetBlock(this.volumes.keys().next().value!);
        volume = new ChipVolume();
        this.volumes.set(key, volume);
      }
      // A through shot cuts a channel even if the rest of the cube stays standing.
      volume.carve(entry, dir, energy, penetration.stopsBullet ? result.damage : Math.max(result.damage, mat.hp), mat);
      // Glass has no chipped state: the hit that breaks it shatters the whole pane.
      if (!volume.collapsed && !(mat.name === "glass" && result.broke)) {
        this.shred.chipped++;
        if (!this.chipBlock(vox, hit?.mesh, volume, mat)) {
          this.hole(at, normal, Math.sqrt(shot.bulletMm / (9 * count)) * (2 - volume.remaining / volume.cut.length), vox.at);
        }
      } else {
        blocks.breakAt(world, vox.at, "block", true);
        this.forgetBlock(key);
        this.shred.broke++;
        this.throwBlock(vox.at, dir.clone().multiplyScalar(Math.min(5, energy)).addScaledVector(normal, 1.5), mat, energy, colour);
        this.dust(at, normal, colour, 2.5);
      }
      if (penetration.stopsBullet || !power) break;
      retained *= penetration.remainingPower / power;
      travelled = dist + thickness + 1e-6;
      from = eye.clone().addScaledVector(dir, travelled);
    }
    this.tracer(muzzle, end ?? eye.clone().addScaledVector(dir, 80), shot.velocity);
  }

  /** What is left of a block along a line from `entry` (sixteenths of it): where the line meets it, or null when it goes clean
   *  through what was shot out of it. The one answer rounds and beams share. */
  private solidIn(vox: { at: readonly [number, number, number]; kind: string }, entry: THREE.Vector3, dir: THREE.Vector3) {
    const volume = materialOf(vox.kind).embed ? undefined : this.volumes.get(vox.at.join(","));
    return volume ? volume.traceHole(entry, dir) : { entry, normal: null, distance: 0 };
  }
  /** The first thing of the world on a line, holes and all: a line through a hole goes on to what is behind it. */
  lineHit(world: World, blocks: Pick<BlockEdits, "target">, from: THREE.Vector3, dir: THREE.Vector3, reach: number): Target | null {
    const at = new THREE.Vector3();
    for (let gone = 0, n = 0; gone < reach && n < 256; n++) {
      const vox = blocks.target(world, at.copy(from).addScaledVector(dir, gone), dir, reach - gone);
      if (!vox) return null;
      const dist = gone + vox.dist, entry = cellEntry(at.copy(from).addScaledVector(dir, dist), vox.at), solid = this.solidIn(vox, entry, dir);
      if (solid) {
        const met = dist + solid.distance / 16;
        return met > reach ? null : met === vox.dist ? vox : { ...vox, dist: met };
      }
      gone = dist + cellAcross(entry, dir) + 1e-6;
    }
    return null;
  }

  /** Only replace a full, axis-aligned terrain cube. Never resize a scene prop or a
   * different block seen through a cut. Fall back to a surface mark on other meshes. */
  private chipBlock(vox: Target, hit: THREE.Intersection | undefined, volume: ChipVolume, mat: Material) {
    const key = vox.at.join(",");
    let cut = this.cuts.get(key);
    if (cut && !cut.intact()) { this.clearCuts(key); cut = undefined; }
    if (!cut) {
      if (!(hit?.object instanceof THREE.InstancedMesh) || hit.instanceId === undefined) return false;
      const [x, y, z] = vox.at;
      const matrix = new THREE.Matrix4();
      hit.object.getMatrixAt(hit.instanceId, matrix);
      if (!matrix.equals(new THREE.Matrix4().makeTranslation(x + .5, y + .5, z + .5))) return false;
      if (this.cuts.size >= 40) this.clearCuts(this.cuts.keys().next().value!);
      cut = new ChippedBlock(hit.object, hit.instanceId, volume);
      this.cuts.set(key, cut);
    }
    return cut.draw(mat, this.cutGroup);
  }

  /** Cut blocks that were broken since, or that the world drew again, are let go of. Every frame of Play, gun in hand or not. */
  tidyCuts(blocks?: Pick<BlockEdits, "broken"> | null) {
    for (const [key, cut] of this.cuts) {
      if (blocks?.broken.has(key)) this.forgetBlock(key);
      else if (!cut.intact()) this.clearCuts(key);
    }
  }
  /** Every cut block whole to look at again (Play is over). */
  clearCuts(key?: string) {
    if (key !== undefined) {
      this.cuts.get(key)?.dispose();
      this.cuts.delete(key);
    } else {
      for (const cut of this.cuts.values()) cut.dispose();
      this.cuts.clear();
    }
  }

  private forgetBlock(key: string) {
    this.volumes.delete(key);
    this.damage.forget(key);
    this.clearCuts(key);
  }

  /** 🔫 WAVE22: every living creature as the Ray Gun rules see it (the middle of its box), and the way back to it. */
  private rayMobs(ctx: GunCtx) {
    const mobs: RayGunMob[] = [], byId = new Map<string, GunTarget>(), box = new THREE.Box3(), mid = new THREE.Vector3();
    for (const c of (typeof ctx.creatures === "function" ? ctx.creatures() : null) ?? []) {
      if (c.alive?.() === false || !c.root.parent) continue;
      box.setFromObject(c.root).getCenter(mid);
      mobs.push({ id: c.id, kind: c.name ?? c.root.name ?? c.id, at: [mid.x, mid.y, mid.z] });
      byId.set(c.id, c);
    }
    return { mobs, byId };
  }
  /** A bolt into a body: blasted back along the bolt, both arms thrown off with its momentum (one behind is staggered). */
  private rayGunBody(target: GunTarget, ctx: GunCtx, muzzle: THREE.Vector3, dir: THREE.Vector3, head: boolean) {
    const { mobs, byId } = this.rayMobs(ctx);
    if (!byId.has(target.id)) return;
    const plan = rayGunBodyPlan(muzzle.toArray() as V3, dir.toArray() as V3, mobs, target.id, this.state.shots * 7919 + 1);
    this.applyRayGun(plan.affected, byId, target.id, head);
  }
  /** A bolt on the ground: the splash's own rules on the real blocks around it, then on whoever stands in its tight push. */
  private rayGunSplash(at: THREE.Vector3, normal: THREE.Vector3, dir: THREE.Vector3, ctx: GunCtx, radius = 2) {
    const { world, blocks } = ctx;
    const surface: SurfaceBlock[] = [];
    const cx = Math.floor(at.x + normal.x * 0.01), cy = Math.floor(at.y + normal.y * 0.01), cz = Math.floor(at.z + normal.z * 0.01);
    /* the ground it reads reaches as far as the scaled splash does (the rules scale `radius` themselves) */
    const reach = Math.ceil(splashRadius(getPhysicsSettings(), radius));
    if (world && blocks) {
      for (let x = cx - reach; x <= cx + reach; x++) for (let z = cz - reach; z <= cz + reach; z++) for (let y = cy - 2; y <= cy + 1; y++) {
        const kind = blocks.kindOf(world, x, y, z);
        if (!kind || /^(air|water|lava|empty|none)$/.test(kind)) continue;
        surface.push({ at: [x, y, z], kind: splashSurfaceKind(kind) });
      }
    }
    const { mobs, byId } = this.rayMobs(ctx);
    const plan = rayGunSplashPlan(at.toArray() as V3, dir.toArray() as V3, surface, mobs, radius, this.state.shots * 104729 + 3);
    this.raygun.splashes++;
    if (world && blocks) {
      for (const b of plan.splash.cleared) {
        blocks.breakAt(world, b.at as [number, number, number], /foliage|grass_tuft/.test(b.kind) ? "plant" : "block", true);
        this.raygun.cleared++;
      }
      for (const d of plan.splash.debris) {
        const p = new THREE.Vector3(d.at[0] + 0.5, d.at[1] + 0.5, d.at[2] + 0.5);
        this.debris.throw(p, p.clone().sub(at).setY(0).normalize().multiplyScalar(2.2).add(new THREE.Vector3(0, 2.6, 0)),
          materialOf(/glass/.test(d.kind) ? "glass" : /snow/.test(d.kind) ? "snow" : "plant"), 2, 0.7);
      }
      for (const sc of plan.splash.scorched) {
        const top = new THREE.Vector3(sc.at[0] + 0.5, sc.at[1] + 1, sc.at[2] + 0.5);
        this.hole(top, new THREE.Vector3(0, 1, 0), 1.6 + sc.depth * 1.4, sc.at as [number, number, number]);
        this.raygun.scorched++;
      }
    }
    this.burst(at, normal, this.tex.spark, 14, 5.5);
    this.dust(at, normal, new THREE.Color(0x4dff7a), 1.8);
    this.applyRayGun(plan.mobs.affected, byId, null, false);
  }
  /** What the rules decided, on the creatures: the push and the damage through their own hurt (so AI, ragdolls and sound
   *  react as for any round), and the limbs off and flying through the wounds. */
  private applyRayGun(outcomes: readonly RayGunOutcome[], byId: Map<string, GunTarget>, alreadyHit: string | null, head: boolean) {
    for (const o of outcomes) {
      const t = byId.get(o.id); if (!t) continue;
      const imp = o.knockbackImpulse;
      const by = o.state === "killed" || o.state === "fatal_leg_loss" ? 1e6 : o.state === "crawling" || o.state === "blasted" ? 0.6 : 0.15;
      const point = new THREE.Box3().setFromObject(t.root).getCenter(new THREE.Vector3());
      /* the one the bolt already hurt only takes more if the rules kill it (a head shot already did what a head shot does) */
      if (t.id !== alreadyHit || (o.state === "killed" && !head))
        t.hurt(hurtPush(imp[0], imp[2]), by, { point, damage: by >= 1e6 ? 999 : Math.round(by * 40), zone: o.legsSevered ? "limb" : "body", caliber: "raygun" });
      if (o.state !== "staggered") this.raygun.blasted++;
      if (o.detached.length) {
        const n = this.wounds.blastLimbs(t, o.detached);
        this.raygun.limbs += n;
        if (o.legsSevered) this.raygun.legs += n;
      }
      this.bodies?.touched();
    }
  }

  private strike(target: GunTarget, hit: THREE.Intersection, dir: THREE.Vector3,
    round: ReturnType<typeof roundOf> & { canBurstHead: boolean; canBreakTusk: boolean }, guarded: boolean) {
    if (!round.canBurstHead || !round.canBreakTusk) {
      const mesh = hit.object as THREE.SkinnedMesh;
      let part = hit.object;
      if (mesh.isSkinnedMesh && hit.face) {
        const { skinIndex, skinWeight } = mesh.geometry.attributes;
        const i = hit.face.a;
        let best = 0;
        for (let j = 1; j < 4; j++) if (skinWeight!.getComponent(i, j) > skinWeight!.getComponent(i, best)) best = j;
        part = mesh.skeleton.bones[skinIndex!.getComponent(i, best)] ?? part;
      }
      const names: string[] = [];
      for (let p: THREE.Object3D | null = part; p && p !== target.root; p = p.parent) names.push(p.name);
      // The tusk animation chips below 2 units and shortens the mesh above it.
      if (!round.canBreakTusk && names.some(n => /tusk|horn|antler|ivory|fang/i.test(n))) round.force = Math.min(round.force, 1.99);
      // Older wound renderers count every head hit, even at zero force. Keep those
      // hits out of the counter until the renderer supports canBurstHead.
      if (!guarded && !round.canBurstHead && zoneOf(names, 1, true) === "head") {
        const box = new THREE.Box3().setFromObject(target.root), size = box.getSize(new THREE.Vector3());
        const name = target.name ?? target.root.name;
        const zone = zoneOf(names, (hit.point.y - box.min.y) / Math.max(.1, size.y), size.y > Math.max(size.x, size.z) * 1.1);
        const stopped = round.force < hideOf(size.y, madeOf(name).stuff);
        const normal = dir.clone().negate();
        if (!stopped) this.wounds.chips(hit.point, normal, zone, name);
        const mark = this.hole(hit.point, normal, round.hole / .112);
        mark.name = "wound_mark";
        part.attach(mark);
        return { zone, stopped, burst: false, through: stopped ? stoppedShare(round.force, hideOf(size.y, madeOf(name).stuff), name) : undefined };
      }
    }
    return this.wounds.strike(target, hit, dir, round);
  }
  /** 💥 BLAST96: a broken block's pieces: as many as its material breaks into, more for a harder hit, within the pool. */
  private throwBlock(at: [number, number, number], push: THREE.Vector3, mat: Material, energy: number, colour?: THREE.Color) {
    const n = Math.max(8, Math.round(mat.shards * Math.min(2.8, 1.5 + energy * 0.3)));
    this.debris.throw(new THREE.Vector3(at[0] + 0.5, at[1] + 0.5, at[2] + 0.5), push, mat, n, 2.5 + mat.brittle, colour);
  }
  /**
   * 💥 BLAST96: an explosion of `power` at `point`: it spreads out block by block (open air carries it, a block that breaks
   * lets most of it on, one that holds shields what is behind), every block it reaches takes the falloff, the broken ones fly
   * outward in pieces, and bodies take it by distance (a quarter behind a block that held). `small`: a round's own charge
   * (no flash of its own, no feel). Returns what it did.
   */
  blastAt(ctx: GunCtx, point: THREE.Vector3, power: number, small = false) {
    const world = ctx.world, blocks = ctx.blocks, R = blastRadius(power);
    let broke = 0, reached = 0, hurt = 0;
    if (world && blocks) {
      blocks.index(ctx.worldRoot, point);
      const res = propagate([point.x, point.y, point.z], power, (x, y, z) => blocks.solid(world, x, y, z), (x, y, z) => blocks.kindOf(world, x, y, z), this.damage);
      let budget = small ? 24 : 160;
      for (const c of res) {
        reached++;
        if (!c.broke || !c.material) continue;
        const colour = blocks.colourAt(world, ...c.at);
        blocks.breakAt(world, c.at, c.material.name === "plant" ? "plant" : "block", true);
        this.forgetBlock(c.at.join(","));
        broke++;
        if (budget > 0) {
          const out = new THREE.Vector3(c.at[0] + 0.5 - point.x, c.at[1] + 0.5 - point.y, c.at[2] + 0.5 - point.z).normalize().multiplyScalar(2 + c.energy * 2.5);
          out.y += 1.5 + Math.random() * 2;
          const n = Math.min(budget, Math.max(2, Math.round(c.material.shards * 0.6)));
          this.debris.throw(new THREE.Vector3(c.at[0] + 0.5, c.at[1] + 0.5, c.at[2] + 0.5), out, c.material, n, 1.4 + c.material.brittle, colour);
          budget -= n;
        }
      }
    }
    /* bodies in reach, by distance, shielded by a block that held between */
    const box = new THREE.Box3(), mid = new THREE.Vector3();
    for (const c of ctx.creatures()) {
      if (c.alive && !c.alive()) continue;
      box.setFromObject(c.root); if (box.isEmpty()) continue;
      box.getCenter(mid);
      const d = Math.max(0, box.distanceToPoint(point));
      if (d >= R) continue;
      const to = mid.clone().sub(point), len = to.length();
      const shielded = !!(world && blocks && len > 0.3 && blocks.target(world, point, to.clone().normalize(), Math.max(0, len - 0.5)));
      const dmg = Math.round(blastHurt(power, d, shielded) * this.state.w.damage * 1.5);
      if (dmg <= 0) continue;
      const n = Math.hypot(to.x, to.z) || 1;
      c.hurt([to.x / n, to.z / n], 1, { point: mid.clone(), damage: dmg, zone: "body", burst: dmg >= this.state.w.damage * 4 });
      this.hits.push({ id: c.id, dist: Math.round(d * 10) / 10, damage: dmg, at: performance.now() }); if (this.hits.length > 20) this.hits.shift();
      hurt++;
    }
    if (!small) {
      this.shred.blasts++;
      this.worldLight.position.copy(point); this.blastUntil = this.clock + 0.12;
      for (let i = 0; i < Math.min(8, 2 + Math.round(power * 1.5)); i++) {
        const s = this.sprite(this.tex.puff, false, 0x8f8576, 0.6);
        s.position.copy(point); s.scale.setScalar(0.4 + Math.random() * 0.4 * R);
        this.add({ obj: s, t: 0, life: 1.4 + Math.random(), vel: new THREE.Vector3(Math.random() - 0.5, 0.4 + Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(2 + power), grow: 0.8, fade: true, kind: "smoke" });
      }
      this.burst(point, new THREE.Vector3(0, 1, 0), this.tex.spark, 18, 6 + power * 2);
      postFeel("gun_fire", Math.min(2, 0.6 + power * 0.25), Math.random() < 0.5 ? -1 : 1);
    }
    const out = { broke, reached, hurt, radius: Math.round(R * 100) / 100 };
    this.shred.lastBlast = out;
    return out;
  }
  /** 💥 BLAST96: a charge thrown where you look (G with a gun in hand): it goes off on the first block or body, 40 blocks out at most. */
  throwBlast(ctx: GunCtx | null = this.last, power = 6) {
    if (!ctx) return null;
    if (!this.outside && !this.over) this.thrown = 0;
    const cam = ctx.camera; cam.updateMatrixWorld();
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const hit = this.cast(eye, dir, ctx), vox = ctx.world && ctx.blocks ? ctx.blocks.target(ctx.world, eye, dir, 40) : null;
    const d = Math.min(hit?.dist ?? 40, vox?.dist ?? 40, 40);
    const at = eye.clone().addScaledVector(dir, Math.max(0.5, d - 0.3));
    this.audio.play("shot", Math.min(1.4, this.worn.tune.volume * 1.3), 0.55);
    return this.blastAt(ctx, at, power);
  }
  /** 💥 BLAST96: forget the damage blocks have taken and every piece in the air (a new world, a test). */
  resetShred() { this.clearEmbedded(); this.clearCuts(); this.volumes.clear(); this.damage.reset(); this.debris.reset(); this.shred = BLAST_STATS(); }

  resetWorld() {
    this.last = null;
    this.cancelFire();
    this.dropModel(false);
    // Invalidate a pending take even when the next slot has no gun.
    this.take = this.url = "";
    releaseGunInHand(this.handOwner);
    this.unwear?.();
    this.unwear = null;
    this.eyeWas = null;
    this.pace.set(0, 0, 0);
    this.weight.reset();
    this.state.refill();
    this.flash.visible = false;
    this.worldLight.intensity = this.blastUntil = this.impacts = 0;
    this.struck = "";
    for (const f of this.live) this.done(f);
    this.live = [];
    this.cases.clear();
    for (const h of this.holes) h.removeFromParent();
    this.holes = [];
    this.resetShred();
    this.wounds.resetWorld();
  }

  /** A point on the model, through the hand view's screen and out into the world, `dist` blocks from the eye. */
  private toWorld(p: THREE.Vector3, cam: THREE.PerspectiveCamera, dist: number) {
    const v = this.holder.localToWorld(p.clone());
    v.project(this.handCam);
    const w = new THREE.Vector3(v.x, v.y, 0.5).unproject(cam);
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    return eye.clone().add(w.sub(eye).normalize().multiplyScalar(dist));
  }

  /** ⚡ PERF-03: the bodies as this shot found them, only while its pellets are flying. */
  private bodies: ShotBodies | null = null;
  private cast(eye: THREE.Vector3, dir: THREE.Vector3, ctx: GunCtx, met?: ReadonlySet<string>): { point: THREE.Vector3; normal: THREE.Vector3; dist: number; creature?: GunTarget; mesh?: THREE.Intersection } | null {
    const ray = new THREE.Raycaster(eye, dir, 0.05, 150);
    let best: { point: THREE.Vector3; normal: THREE.Vector3; dist: number; creature?: GunTarget; mesh?: THREE.Intersection } | null = null;
    const roots = [ctx.worldRoot, ...ctx.extraRoots].filter((r): r is THREE.Object3D => !!r && r.visible);
    const h = castNearest(ray, roots, (o) => o.visible && !THIN.test(o.name));
    if (h) {
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate();
      best = { point: h.point.clone(), normal: n, dist: h.distance, mesh: h }; this.struck = h.object.name;
    }
    const bodies = this.bodies ?? new ShotBodies(), at = new THREE.Vector3();
    for (const c of ctx.creatures()) {
      if (met?.has(c.id)) continue;
      const box = bodies.box(c.root);
      if (box.isEmpty()) continue;
      const h = ray.ray.intersectBox(box, at);
      if (!h) continue;
      if (h.distanceTo(eye) >= (best?.dist ?? 150)) continue;
      /* 🔫 GUNHAND: the body itself, not the box round it: a round between its legs goes by */
      ray.far = best?.dist ?? 150;
      const m = bodies.cast(ray, c.root, (o) => seenAt(o) && !/^wound/.test(o.name) && !/^wound/.test(o.parent?.name ?? ""));
      if (m && m.distance < (best?.dist ?? 150)) best = { point: m.point.clone(), normal: dir.clone().negate(), dist: m.distance, creature: c, mesh: m };
    }
    return best;
  }

  private add(f: Fx) { this.fx.add(f.obj); this.live.push(f); if (this.live.length > 160) this.done(this.live.shift()!); }
  /* ⚡ ROWSONLY: a puff, spark or tracer that is over is kept for the next shot. Each one was made new and never freed. */
  private spareSprites: THREE.Sprite[] = [];
  private spareLines: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = [];
  private done(f: Fx) {
    f.obj.removeFromParent();
    if ((f.obj as THREE.Sprite).isSprite) this.spareSprites.push(f.obj as THREE.Sprite);
    else if (f.kind === "tracer") this.spareLines.push(f.obj as THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>);
  }
  private sprite(map: THREE.Texture, additive: boolean, color = 0xffffff, opacity = 1) {
    const kept = this.spareSprites.pop();
    if (kept) {
      const m = kept.material;
      m.map = map; m.color.set(color); m.opacity = m.userData.o0 = opacity;
      m.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      kept.position.set(0, 0, 0); kept.rotation.set(0, 0, 0); kept.scale.set(1, 1, 1);
      return kept;
    }
    return new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true }));
  }
  private tracer(from: THREE.Vector3, to: THREE.Vector3, velocity: number) {
    const kept = this.spareLines.pop();
    if (kept) {
      const p = kept.geometry.attributes.position as THREE.BufferAttribute;
      p.setXYZ(0, from.x, from.y, from.z); p.setXYZ(1, to.x, to.y, to.z); p.needsUpdate = true;
      kept.geometry.computeBoundingSphere();
      kept.material.opacity = 0.55;
    }
    const l = kept ?? new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.add({ obj: l, t: 0, life: Math.max(.04, from.distanceTo(to) / velocity), kind: "tracer", fade: true });
  }
  private smoke(at: THREE.Vector3, dir: THREE.Vector3, scale: number) {
    for (let i = 0; i < this.feel.smoke; i++) {
      const s = this.sprite(this.tex.puff, false, 0xcfcfcf, .25 - .09 * this.aim);
      s.position.copy(at).addScaledVector(dir, 0.05 + i * 0.06);
      s.scale.setScalar((0.08 + i * 0.03) * scale);
      this.add({ obj: s, t: 0, life: .32 + i * .09, vel: dir.clone().multiplyScalar(.9 - i * .2).add(new THREE.Vector3((Math.random() - .5) * .25, .38, 0)), grow: .85, fade: true, kind: "smoke" });
    }
  }
  /** 🔫 C117: a hot barrel smokes by itself once the string is over: thin wisps that rise, fewer as it cools. */
  private wisps(dt: number, cam: THREE.PerspectiveCamera) {
    this.heat = Math.max(0, this.heat - dt * .32);
    if (this.heat < .22 || this.clock - this.shotAt < .14 || this.clock < this.wispAt) return;
    this.wispAt = this.clock + .075 + (1.4 - this.heat) * .05;
    this.holder.updateMatrixWorld(true);
    const s = this.sprite(this.tex.puff, false, 0xd9d9d9, Math.min(.2, .16 * this.heat) * (1 - .55 * this.aim));
    s.position.copy(this.muzzleAt(cam)); s.scale.setScalar(.035);
    this.add({ obj: s, t: 0, life: .7, vel: new THREE.Vector3((Math.random() - .5) * .08, .42, (Math.random() - .5) * .08), grow: .7, fade: true, kind: "smoke" });
  }
  private casing(at: THREE.Vector3, cam: THREE.PerspectiveCamera, push = 1) {
    const turn = new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(cam.matrixWorld), fwd = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const vel = right.multiplyScalar((2.2 + Math.random() * 0.8) * push).add(new THREE.Vector3(0, (2.4 + Math.random() * 0.7) * push, 0)).addScaledVector(fwd, -0.4 + Math.random() * 0.3);
    this.cases.throw(at, turn, vel, new THREE.Vector3(14 + 12 * Math.random(), 20, 16 * Math.random() - 8));
  }
  private burst(at: THREE.Vector3, normal: THREE.Vector3, map: THREE.Texture, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const s = this.sprite(map, map === this.tex.spark);
      s.position.copy(at).addScaledVector(normal, 0.02);
      s.scale.setScalar(0.035 + Math.random() * 0.03);
      const v = normal.clone().multiplyScalar(speed * (0.4 + Math.random() * 0.6)).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(speed * 0.8));
      this.add({ obj: s, t: 0, life: 0.25 + Math.random() * 0.25, vel: v, fade: true, kind: "spark" });
    }
  }
  private dust(at: THREE.Vector3, normal: THREE.Vector3, colour = new THREE.Color(0xb9ab95), scale = 1) {
    const s = this.sprite(this.tex.puff, false, colour.getHex(), 0.55);
    s.position.copy(at).addScaledVector(normal, 0.06);
    s.scale.setScalar(0.16 * scale);
    this.add({ obj: s, t: 0, life: 0.7, vel: normal.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.15, 0)), grow: 0.6, fade: true, kind: "dust" });
  }
  private hole(at: THREE.Vector3, normal: THREE.Vector3, scale = 1, cell?: [number, number, number]) {
    const m = new THREE.Mesh(this.holeGeo, this.holeMat);
    m.scale.setScalar(scale); m.position.copy(at).addScaledVector(normal, 0.004);
    m.lookAt(at.clone().add(normal));
    if (cell) m.userData.cell = cell.join(",");
    else m.rotateZ(Math.random() * Math.PI);
    this.fx.add(m);
    this.holes.push(m);
    if (this.holes.length > 40) this.holes.shift()!.removeFromParent();
    return m;
  }

  /** One drawn frame (after the eye is placed): clips, kick on the view, effects. True while something moves. */
  frame(ctx: GunCtx): boolean {
    const dt = Math.min(0.1, ctx.dt);
    this.last = ctx;
    this.clock += dt;
    if (this.fx.parent !== ctx.scene) ctx.scene.add(this.fx);
    if (this.shown && this.model) this.inHand = true;
    this.quick = Math.max(0, this.quick - dt * 2.5);
    /* rounds, clip sounds */
    const pace = this.state.busy() ? this.worn.tune.reload : 1;
    for (const s of this.state.step(dt * pace, dt)) { this.audio.play(s); this.work(s, ctx.camera); }
    this.state.stepSandboxAmmo(dt);
    if (dt) this.fireInFrame(ctx);
    while (this.brassDue.length && this.brassDue[0]! <= this.clock) { this.brassDue.shift(); this.eject(ctx.camera); }
    if (dt) this.wisps(dt, ctx.camera);
    this.tidyCuts(ctx.blocks);
    if (ctx.blocks?.broken.size) {
      for (let i = this.holes.length - 1; i >= 0; i--) {
        const hole = this.holes[i]!;
        if (ctx.blocks.broken.has(hole.userData.cell)) {
          hole.removeFromParent();
          this.holes.splice(i, 1);
        }
      }
    }
    /* the clip on the model */
    this.shiftSlide(0);
    this.carry?.undo();
    this.follow?.proceduralReload?.(0);
    if (this.demo && (this.state.act || (this.demo.left -= dt) <= 0)) this.demo = null;
    const want = this.state.act ? ACT_CLIP[this.state.act] : this.demo ? this.demo.clip : this.state.slideLocked ? "g_empty" : "g_idle";
    const started = this.demo ? -1 - this.demo.from : this.state.starts;
    if (want !== this.playing || ((this.state.act || this.demo) && started !== this.lastStart)) {
      this.lastStart = started;
      const next = this.actions.get(want), old = this.actions.get(this.playing);
      if (next) this.carry?.from(moveBlend(this.playing, want, !!old && old.time < old.getClip().duration - .05));
      if (!next) {
        this.mixer?.stopAllAction();
        this.playing = want;
      }
      if (next) {
        for (const [, a] of this.actions) if (a !== next) a.stop();
        next.reset();
        const loop = want === "g_idle" || want === "g_empty";
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = true;
        next.play();
        /* what is left to ease away is measured from the clip's own first frame: a slide that starts back at once is as quick as ever */
        this.mixer!.update(0); this.carry?.ease(0); this.carry?.undo();
        this.playing = want;
      }
    }
    /* the clip moves each part from where it left it (`carry.undo`), not from where the hand steadied it */
    const body = this.body;
    this.mixer?.update(dt * pace);
    this.carry?.ease(dt);
    const action = this.actions.get(want), clipAt = action?.time ?? 0, marks = this.marks[this.playing];
    const inReload = /reload/.test(this.playing) ? action : undefined, long = inReload?.getClip().duration ?? 0;
    if (body) {
      body.p.copy(body.o.position); body.q.copy(body.o.quaternion);
      /* 🔫 C117: aimed, the idle's own sway no longer walks the sights off the middle; a reload cut short is eased home */
      /* 🎬 C131MOVES (J: "reloading while aiming is kind of odd it shouldnt disrupt the ads"): aimed, only the magazine, the bolt and the hand move */
      const calm = inReload ? Math.max(1 - reloadFree(this.aim), this.settles.has(this.playing) ? smooth01((clipAt - long + .3) / .3) : 0) : /idle|empty/.test(this.playing) ? smooth01(this.aim) : 0, home = this.rest.get(body.o);
      if (calm > 0 && home) { body.o.position.lerp(home.p, calm); body.o.quaternion.slerp(home.q, calm); }
      this.carry?.saw(body.o);
    }
    if (this.slide) this.shiftSlide(this.slideBack(action, clipAt, marks));
    /* 🎛 SANDGUN2: an inspect is the hand turning the gun, not the gun turning in a still fist */
    const turn = this.easeTurn(dt, this.looking.step(dt * pace, this.playing, this.actions.get(this.playing)?.getClip().duration ?? this.state.len.g_inspect ?? 2.4));
    if (body) this.carry?.saw(body.o);
    /* aim */
    const aimTo = (this.aimWant || this.locked) ? 1 : 0;
    /* a reload leaves the sights where they are (J: "it shouldnt disrupt the ads"); a sniper only gives back some of its zoom meanwhile */
    const reloading = /^reload/.test(this.state.act ?? "");
    const ads = this.shown && !this.outside ? this.ads.frame(this, !!aimTo && (reloading || !this.state.busy()), dt * this.worn.tune.aim) : undefined;
    const aimWas = this.aim;
    if (ads) this.aim = ads.aim;
    else {
      this.aimSince = aimTo === this.aimFor ? this.aimSince + dt : dt; this.aimFor = aimTo;
      this.aim = stepAim(this.aim, aimTo, dt * this.worn.tune.aim * aimPace(this.aimSince));
    }
    this.lensBack += ((ads && reloading ? .35 : 0) - this.lensBack) * (1 - Math.exp(-dt * 8)); if (this.lensBack < 1e-3) this.lensBack = 0;
    if (aimWas <= .85 && this.aim > .85) this.settleAt = 0;
    else if (this.settleAt !== null && (this.settleAt += dt) > .35) this.settleAt = null;
    this.adsSettle = this.settleAt === null ? 0 : Math.exp(-16 * this.settleAt) * Math.sin(36 * this.settleAt) * (1 - this.settleAt / .35);
    /* the kick */
    const kicking = this.recoil.step(dt);
    const cam = ctx.camera;
    /* 🔨 ANVILFORGE (J: "the pistol firing constantly is shaking the camera way too much"): the hand takes the kick, the
       view only a hint of it, less again for shots close together */
    const shake = cameraShake(this.gunName(), this.aim, this.quick), capDeg = shake.capDeg;
    /* 🔫 C117: and a string walks the view up and to the gun's own side a little, under the same limit, and gives it back */
    const walk = this.feel.climbView * (1 - .3 * this.aim), breathe = aimBreath(this.clock, this.outside ? 0 : this.aim, this.feel.breath, ctx.moving);
    this.camKick = Math.max(-capDeg, Math.min(capDeg, this.recoil.pitch * shake.gain + this.recoil.climb * walk));
    this.tip = { x: D(this.camKick + breathe.pitch), y: D(Math.max(-capDeg, Math.min(capDeg, this.recoil.yaw * shake.gain * 0.5 - this.recoil.drift * walk)) + breathe.yaw) };
    cam.rotateX(D(this.camKick));
    cam.rotateX(D(breathe.pitch));
    cam.rotateY(this.tip.y);
    this.lamp.aim(cam);
    /* the gun in the hand view */
    const e = this.aim, sway = 1 - e;
    const heavy = this.feel.inertia, follow = 1 - Math.exp(-dt * heavy.follow), trail = .7 + .55 * heavy.drag;
    this.lag.x += (ctx.bob.x - this.lag.x) * follow;
    this.lag.y += (ctx.bob.y - this.lag.y) * follow;
    this.lag.z += (ctx.sway[0] - this.lag.z) * follow;
    this.lag.w += (ctx.sway[1] - this.lag.w) * follow;
    this.view.position.set(this.lag.x * sway, this.lag.y * sway, 0);
    this.view.rotation.set(-this.lag.z * sway * trail, -this.lag.w * sway * trail + D(this.recoil.yaw - this.recoil.drift * .5), -.25 * this.lag.w * sway * trail, "ZXY");
    /* 🎯 WIRE_ADS_RECOIL: one breath at the common pivot, so the arms and the gun rise together (75% less aimed) */
    const breath = coupledBreath(this.clock, e);
    const breathing = sway * (ctx.slide ? 1 - ctx.slide.blend * ctx.slide.cfg.swayDamping : 1);
    this.view.position.y += breath.y * breathing;
    this.view.position.z += breath.z * breathing;
    this.view.rotation.z += breath.roll * breathing;
    this.handCam.position.z = -(ads?.lean ?? 0);
    if (ads) {
      this.view.position.x += ads.x;
      this.view.position.y += ads.y;
      this.view.position.z += ads.pull + ads.z;
      this.view.rotation.z += ads.tilt;
    }
    const reload = /reload/i.test(this.playing) ? this.actions.get(this.playing) : null;
    const key = this.state.act === "reload_empty" ? "g_reload_empty" : "g_reload";
    const sample = this.state.busy() ? this.state.t / (this.state.len[key] || CLIP_S[key])
      : reload ? reload.time / reload.getClip().duration : 0;
    /* 🎯 WIRE_ADS_RECOIL: the bar only goes forward within one reload (the rounds' clock and the clip's tail no longer fight) */
    /* which reload this is: the rounds' own, its clip finishing (same one), or a shown clip alone (-2) */
    const reloadRun = this.state.busy() ? this.state.starts : reload ? (this.reloadRun === -1 ? -2 : this.reloadRun) : -1;
    if (reloadRun === -1) this.reloadBar = 0;
    else this.reloadBar = reloadBarStep(this.reloadBar, sample, reloadRun !== this.reloadRun).progress;
    this.reloadRun = reloadRun;
    const progress = this.reloadBar;
    this.follow?.proceduralReload?.(reload ? 0 : progress);
    /* 🔫 C117: a reload whose clip says when its magazine and slide move nods, and lifts the gun, at those moments */
    const timed = inReload && marks?.mag_in !== undefined, beat = timed ? reloadBeat(clipAt, long, marks!) : progress;
    const free1 = reloadFree(e);
    this.load += (free1 * (timed ? reloadHold(clipAt, long) : reloadShakeOffset(progress, e).hold) - this.load) * (1 - Math.exp(-dt * (timed ? 14 : 8)));
    const walking = ctx.moving && !ctx.slide?.active;
    const r = this.recoil, kick = { pitch: r.pitch + r.climb, back: r.back, up: r.up, roll: r.roll, yaw: r.yaw - r.drift * 0.5, side: r.side * (1 - 0.55 * e) };
    /* aimed, a nod of the reload would take the sights off what you look at */
    placeGun(this.holder, this.fit, e, kick, this.eyeAt, this.load * free1, turn, ctx.flying ? "fly" : walking ? "walk" : "rest", dt, free1 > 0 ? beat : 0, this.adsSettle);
    // View-space metres, applied before either hand follows the grip. Ease back onto the sight line in ADS.
    const { handX = 0, handY = 0, handZ = 0 }: GunSettings = this.settings();
    if (handX || handY || handZ) {
      this.holder.position.x += handX * (1 - e);
      this.holder.position.y += handY * (1 - e);
      this.holder.position.z += handZ * (1 - e);
      this.holder.updateMatrix();
    }
    // placeGun's shared preview pose puts the rear sight at .52/.80 m.
    // Bring that pivot forward in Play, preserving recoil and optic offsets.
    // Also apply live per-gun ADS tuning (GunTune: adsSize/adsDist/adsPersp/adsX/adsY) + all 7 global ADS pose axes (PoseControls).
    const adsBlend = e * (1 - turn.lift) * (1 - this.load * free1);
    const look = adsView(this.gunName(), adsBlend);
    const gunTune = this.url ? partValues(this.url, "gun") : {};
    scaleFirstPersonGun(this.holder, this.fit, e, this.eyeAt, gunTune.fpScale, gunTune.fpWidth);
    const adsPose = poseFor("ads");
    const userAdsScale = Math.max(0.35, Math.min(2.2, finiteOr(gunTune.adsSize, defaultAdsSize(this.gunName())) * (1 + adsPose.size / 100)));
    const effectiveScale = 1 + (look.scale * userAdsScale - 1) * adsBlend;
    this.adsScale = effectiveScale;
    const adsDist = finiteOr(gunTune.adsDist, 0) + adsPose.reach * 0.01;
    const camPull = (ads?.pull ?? 0) + (ads?.z ?? 0) + (ads?.lean ?? 0);
    const optics = solveAdsOptics({
      baseFov: HAND_FOV * (1 - 0.12 * adsBlend),
      gun: look.gun,
      long: this.fit.long,
      name: this.gunName(),
      hasOptic: this.hasOptic || this.usesBakedScope,
      eyeOverride: AN94.test(this.gunName()) && !this.hasOptic ? .34 : undefined,
      adsDist,
      adsPersp: gunTune.adsPersp,
      aimBlend: adsBlend,
      camPull,
    });
    const depth = optics.eyeDist;
    const { fov, extraDist } = optics;
    if (this.handCam.fov !== fov) {
      this.handCam.fov = fov;
      this.handCam.updateProjectionMatrix();
    }
    if (effectiveScale !== 1 || adsBlend > 0) {
      // Align a slanted sight line axis smoothly onto the view's -Z bore line during ADS.
      if (adsBlend > 0 && this.eyeAxis.x < 1) {
        const pivot = this.eyeAt.clone().applyMatrix4(this.holder.matrix);
        // Correct only the scaled sight slope. The wrist still carries recoil and the settling flick.
        const curAxis = this.eyeAxis.clone().multiply(this.holder.scale).applyQuaternion(this.holder.quaternion).normalize();
        const barrel = new THREE.Vector3(1, 0, 0).applyQuaternion(this.holder.quaternion);
        const fix = new THREE.Quaternion().setFromUnitVectors(curAxis, barrel);
        const stepFix = new THREE.Quaternion().slerp(fix, adsBlend);
        this.holder.quaternion.premultiply(stepFix);
        this.holder.position.sub(pivot).applyQuaternion(stepFix).add(pivot);
        this.holder.updateMatrix();
      }
      const pivot = this.eyeAt.clone().applyMatrix4(this.holder.matrix);
      if (effectiveScale !== 1) {
        this.holder.scale.multiplyScalar(effectiveScale);
        this.holder.position.sub(pivot).multiplyScalar(effectiveScale).add(pivot);
      }
      applyAdsPoseAngles(this.holder, this.eyeAt, adsBlend, adsPose);
      const adsX = finiteOr(gunTune.adsX, 0) + adsPose.out * 0.005;
      const adsY = finiteOr(gunTune.adsY, 0) - adsPose.down * 0.005;
      this.holder.position.x += adsX * adsBlend;
      this.holder.position.y += adsY * adsBlend;
      this.holder.position.z += (((this.fit.long ? .52 : .8) - depth) - adsDist) * adsBlend - extraDist;
      this.holder.updateMatrix();
      /* 🎯 C138: a turn leaves the muzzle a hair behind, about the rear sight: that stays in the middle, the front post drifts and
         comes back. Nothing once the mouse rests. Also add subtle walk-cadence cant around the sight line while moving in ADS. */
      const behind = (v: number) => Math.abs(v) < 1e-5 ? 0 : Math.max(-.014, Math.min(.014, -v * .14 * e)) * adsBlend;
      const tiltX = behind(this.lag.z), tiltY = behind(this.lag.w);
      const walkRoll = walking ? Math.max(-.018, Math.min(.018, -this.lag.x * 0.55 * adsBlend)) : 0;
      if (tiltX || tiltY || walkRoll) {
        const mid = this.eyeAt.clone().applyMatrix4(this.holder.matrix), turnBy = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, tiltY, walkRoll));
        this.holder.quaternion.premultiply(turnBy);
        this.holder.position.sub(mid).applyQuaternion(turnBy).add(mid);
        this.holder.updateMatrix();
      }
    }
    /* both hands on it, in your skin: the right works the bolt lever, the left follows the magazine & charging handle */
    const contact = reload ? reloadReach(reload.time, reload.getClip().duration, this.state.when?.[this.playing]) : reloadReach(progress, 1);
    const free = (1 - e) * (1 - this.load) * (1 - turn.lift), grip = v3(this.fit.grip);
    const tuck = ctx.slide?.blend ? poseSlideGun(this.holder, grip.clone(), ctx.slide, free) : 0;
    const flipLoose = ctx.wallJump?.active
      ? poseWallJumpGun(this.holder, grip.clone(), this.eyeAt, ctx.wallJump, e, (1 - this.load) * (1 - turn.lift))
      : 0;
    /* 🔫 C117: a sprint, and the gun's own weight as you set off, strafe, jump and land; all of it gone down the sights */
    this.bodyMoves(ctx, dt);
    const glide = (1 - (ctx.slide?.blend ?? 0)) * (1 - (ctx.wallJump?.blend ?? 0));
    poseAboutGrip(this.holder, grip, sprintPose(this.sprint, this.stride, this.fit.long), free * glide);
    poseAboutGrip(this.holder, grip, this.weight.step(dt, this.pace.x, this.pace.y, this.pace.z, heavy), (1 - e) * (1 - .6 * this.load) * (1 - turn.lift) * (1 - (ctx.wallJump?.blend ?? 0)));
    /* taken out, and its fire switch moved: gone down the sights, and never while time stands still */
    const mode = this.settings().mode;
    if (this.modeWas && this.modeWas !== mode) this.switched = 0;
    this.modeWas = mode;
    this.stood = dt > 0 ? 0 : this.stood + 1;
    if (this.stood > 1) { this.drawn = DRAW_S; this.switched = SWITCH_S; this.thrown = THROW_S; this.reached = PART_S; }
    if (this.drawn < DRAW_S) { poseAboutGrip(this.holder, grip, drawPose(this.drawn, this.fit.long), 1 - e); this.drawn += dt; }
    if (this.switched < SWITCH_S) { poseAboutGrip(this.holder, grip, switchPose(this.switched), free); this.switched += dt; }
    // Correct in camera space after every movement, including wall jumps and recoil yaw.
    if (adsBlend > 0) {
      const rear = this.eyeAt.clone().applyMatrix4(this.holder.matrix).applyQuaternion(this.view.quaternion);
      const dz = clampAdsRearZ(rear.z + this.view.position.z - this.handCam.position.z, adsBlend, MIN_ADS_EYE_DIST);
      if (dz < 0) {
        this.holder.position.add(rear.set(0, 0, dz).applyQuaternion(this.view.quaternion.clone().invert()));
        this.holder.updateMatrix();
      }
    }
    const activeAction = this.actions.get(this.playing);
    /* the gun's matrices brought up to date once, the holder where it stays; everything asked below reads them */
    this.follow?.refresh?.();
    let bolt = this.follow?.boltWork?.(activeAction?.time, false) ?? null;
    /* 🔫 C117: the rack in the gun's own times. A slide that stands open the whole reload used to pull the hand off the magazine */
    const leftHand = !!this.follow && this.follow["boltSide"] === "left", knob = this.follow?.boltHandle?.(false) ?? null, handle = leftHand ? knob : null;
    const check = this.pressing(turn.lift > 0 && leftHand ? this.state.t / (this.state.len.g_inspect || 2.6) : 0);
    if (this.follow) bolt = boltHand(leftHand ? "left" : "right", !!timed, clipAt, marks, bolt, knob);
    if (handle && check.hand > 1e-3) bolt = { side: "left", amount: check.hand, point: handle };
    /* 🎬 C131MOVES: a bolt on the right is in the hand before it lifts, all the way back and home, after every shot and at the end of a reload */
    const span = this.follow ? this.works.get(this.playing) : undefined;
    if (/fire/.test(this.playing) && !leftHand) bolt = null; // it cycles on its own
    if (span && knob) bolt = { side: leftHand ? "left" : "right", amount: boltReach(clipAt, span), point: knob };
    if (bolt) { this.boltAt = new THREE.Vector3(...this.boltPath.step(bolt.point.toArray(), dt)); this.boltHand = bolt.side; }
    this.onBolt = stepReach(this.onBolt, bolt?.amount ?? 0, dt); this.onMag = stepReach(this.onMag, contact, dt);
    bolt = this.boltAt && this.onBolt > 1e-3 ? { side: this.boltHand, amount: this.onBolt, point: this.boltAt } : null;
    if (this.follow) {
      /* FABLEGUNS: the night's one read of the gun's matrices (every question below asks with `false`), and C131MOVES's
         hand that travels with the magazine. */
      const on: Parameters<typeof gunArms>[4] = {
        now: p => this.pumpRest && p === this.fit.off ? this.follow!.now(p, false).add(this.follow!.boltHandle(false)!.sub(this.pumpRest)) : this.follow!.now(p, false),
        magazinePalm: () => { const p = this.follow!.magazinePalm(false); return p && new THREE.Vector3(...this.magPath.step(p.toArray(), dt)); },
        /* a reload with no times of its own and no bolt move read from its clip still has its rack found by hand, as on the live site */
        ...(!timed && !this.pumpRest && !span ? { boltHandle: () => this.follow!.boltHandle(false) } : {}),
      };
      if (this.pumpRest) bolt = null;
      gunArms(this.right, this.left, this.holder, this.fit, on, e, this.onMag, this.load * free1, turn, bolt, beat, true, true);
      // reach() rebuilds the arm from the clip each frame, so the tuck never accumulates.
      const leftBusy = Math.max(this.onMag, bolt?.side === "left" ? bolt.amount : 0);
      const drop = Math.max(tuck, flipLoose * 0.12) * (1 - leftBusy);
      this.left.group.position.y -= drop;
      this.left.group.position.z += drop * .35;
      /* 🎯 WIRE_ADS_RECOIL (J: "guns are covered and colliding with left hand too much"): the support hand kept off the
         receiver, magazine and grip (down and out to the left, in the gun's own axes); never while it works the magazine or rack */
      const clear = supportHandPush(this.gunName(), this.handPush, dt);
      this.handPush = clear.push;
      const away = (1 - leftBusy) * (1 - turn.lift) * HAND_CLEAR_GAIN;
      if (clear.push > 0 && away > 0) {
        const off = new THREE.Vector3(0, clear.offset.y, clear.offset.z).multiplyScalar(0.01 * away)
          .multiply(this.holder.scale).applyQuaternion(this.holder.quaternion);
        this.left.group.position.add(off);
      }
      /* a charge thrown, a part put on or taken off: the left hand's own, unless it is at the magazine or the bolt */
      if (away > 0 && !this.over && this.looked.k <= 0) {
        const by = (1 - leftBusy) * (1 - turn.lift);
        if (this.thrown < THROW_S) { const h = throwHand(this.thrown); this.left.group.position.add(new THREE.Vector3(h.x, h.y, h.z).multiplyScalar(by)); }
        if (this.reached < PART_S) this.left.group.position.add(this.partAt.clone().applyMatrix4(this.holder.matrix)
          .sub(this.follow.now(this.fit.off, false).applyMatrix4(this.holder.matrix)).clampLength(0, .45).multiplyScalar(partReach(this.reached) * by));
      }
    }
    if (this.thrown < THROW_S) this.thrown += dt;
    if (this.reached < PART_S) this.reached += dt;
    this.stepGhost(dt);
    const turning = this.looked.place(this.holder, this.mid, this.size, this.over, dt || (this.over || this.looked.k > 0 ? 1 / 60 : 0), [this.right, this.left]);
    const falling = this.wounds.step(dt, ctx.heightAt);
    /* flash */
    const pulse = this.flashPower * Math.max(this.flashFrames === 2 ? 1 : this.flashFrames * .2, (this.flashUntil - this.clock) / (this.feel.flash.ms / 1000), 0);
    this.flash.visible = pulse > 0;
    if (pulse) this.flash.scale.x = this.flash.scale.y * (.45 + .55 * pulse / this.flashPower);
    if (dt > 0) this.flashFrames = Math.max(0, this.flashFrames - 1);
    this.flashLight.intensity = 3 * pulse * this.feel.flash.light;
    this.worldLight.intensity = Math.max(7 * pulse * this.feel.flash.light, 5 * Math.max(0, (this.blastUntil - this.clock) / .12));
    /* 💥 BLAST96: the pieces fly and land on the blocks (as broken now) or the ground */
    if (this.debris.mesh.parent !== this.fx) this.fx.add(this.debris.mesh);
    const world = ctx.world, blocks = ctx.blocks;
    const pieces = this.debris.step(dt, world && blocks ? (x, y, z) => blocks.solid(world, x, y, z) : null, (x, z) => ctx.heightAt(x, z));
    /* effects in the world */
    const g = -9.8;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i]!;
      f.t += dt;
      if (f.t >= f.life) { this.done(f); this.live.splice(i, 1); continue; }
      if (f.vel) {
        if (f.kind === "spark") f.vel.y += g * dt;
        if (f.kind === "smoke" || f.kind === "dust") f.vel.multiplyScalar(Math.exp(-dt * 2.2));
        f.obj.position.addScaledVector(f.vel, dt);
      }
      if (f.grow) f.obj.scale.multiplyScalar(1 + f.grow * dt * 2);
      if (f.fade) {
        const mm = (f.obj as THREE.Sprite).material as THREE.Material & { opacity: number };
        if (mm) mm.opacity = Math.max(0, (mm.userData.o0 ??= mm.opacity) * (1 - f.t / f.life));
      }
    }
    const cases = this.cases.step(dt, ctx.heightAt, at => this.audio.play("case_eject", 0.8, 1, at));
    this.drawHud(ctx);
    return cases || !!this.ghost || this.thrown < THROW_S || this.reached < PART_S || this.state.refilling || pieces || kicking || turning || falling || !!this.demo || this.live.length > 0 || this.flash.visible || !!this.state.act || Math.abs(this.aim - aimTo) > 0 || this.settleAt !== null || this.quick > 0 || this.trigger.active
      /* 🔫 C117: a click waiting, brass on its way, a barrel still smoking, the breath down the sights, the gun catching up */
      || this.queued >= 0 || this.brassDue.length > 0 || this.heat >= .22 || (this.shown && e > 0) || this.sprint > 0 || this.drawn < DRAW_S || this.switched < SWITCH_S || !!this.carry?.busy || this.turnAge < .24 || this.lensBack > 0 || this.onMag > 0 || this.onBolt > 0 || !this.weight.still || !!ctx.wallJump?.active;
  }

  /** 🔫 C117: how far back the slide stands now, past what its own clip does: a stroke where a gun has none, held open on the last
   *  round until a reload lets it go, and drawn back a little by the off hand in a look over. */
  private slideBack(action: THREE.AnimationAction | undefined, at: number, marks: Record<string, number> | undefined) {
    const s = this.state, driven = !!action && this.drivenSlides.has(action);
    if (s.act === "fire" || s.act === "fire_last") {
      if (driven) return 0;
      const stroke = blowback(s.t, this.fit.long);
      return s.act === "fire_last" && this.lockTravel && s.t > .022 ? Math.max(stroke, this.lockTravel) : stroke;
    }
    if (s.act === "inspect") return s.slideLocked ? this.lockTravel : driven ? 0 : this.lockShare() * pressCheck(s.t / (s.len.g_inspect || 2.6)).pull;
    if (!s.slideLocked || !this.lockTravel) return 0;
    const slide = this.slide!, home = this.rest.get(slide)?.p.x, already = home === undefined ? 0 : Math.max(0, home - slide.position.x);
    /* the clip's own slide takes over once it is as far back */
    if (s.act === "reload_empty" && marks?.slide_release !== undefined) {
      const go = smooth01((at - marks.slide_release) / Math.max(.02, marks.slide_home! - marks.slide_release));
      return driven && go > 0 ? 0 : Math.max(0, this.lockTravel * (1 - go) - already);
    }
    return Math.max(0, this.lockTravel - already);
  }
  private lockShare() { return this.pumpRest || this.follow?.["boltSide"] !== "left" || !this.lockTravel ? 0 : this.lockTravel * .42; }
  private pressing(p: number) { return this.state.act === "inspect" && this.lockShare() && !this.state.slideLocked ? pressCheck(p) : { hand: 0, pull: 0 }; }
  /** How the body moves, from the eye itself: its speed across, up and ahead, whether that is a sprint, and the stride. */
  private bodyMoves(ctx: GunCtx, dt: number) {
    const cam = ctx.camera, at = cam.position, was = this.eyeWas;
    if (!was) this.eyeWas = at.clone();
    if (was && dt > 0) {
      const v = at.clone().sub(was).divideScalar(dt); was.copy(at);
      /* a teleport, a respawn or a cut is not a run */
      if (v.lengthSq() > 900 || this.outside) v.set(0, 0, 0);
      const flat = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0);
      if (flat.lengthSq() < 1e-6) flat.set(0, 0, -1); flat.normalize();
      const ease = 1 - Math.exp(-dt * 14);
      this.pace.x += (v.x * -flat.z + v.z * flat.x - this.pace.x) * ease;
      this.pace.y += (v.y - this.pace.y) * ease;
      this.pace.z += (v.x * flat.x + v.z * flat.z - this.pace.z) * ease;
    }
    const speed = Math.hypot(this.pace.x, this.pace.z);
    this.sprinting = ctx.moving && !ctx.flying && !ctx.slide?.active && sprintingAt(this.sprinting, this.pace.z, speed);
    const hold = this.aimWant || this.locked || this.state.act !== null || this.trigger.active || this.queued >= 0 || this.clock - this.shotAt < .4;
    this.sprint = stepSprint(this.sprint, this.sprinting && !hold && !this.outside, dt, hold);
    if (this.sprint > 0) this.stride = (this.stride + dt * Math.min(9, speed) * .6 * Math.PI) % (Math.PI * 2);
  }

  /** After the world: the hand pass (depth cleared), at 70°, with the studio light and reflections. */
  overlay(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    if (!this.shown && !this.goingAway) return;
    if (this.outside && !this.over) { this.ads.hide(); this.hudHost = renderer.domElement.parentElement; return; }
    if (this.envFor !== renderer) {
      this.envFor = renderer;
      void import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
        if (this.envFor !== renderer) return;
        const pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
        try {
          const next = pm.fromScene(room, 0.04);
          this.environment?.dispose();
          this.environment = next;
          this.handScene.environment = next.texture;
        } finally { room.dispose(); pm.dispose(); }
        this.onChange?.();
      }).catch(() => {});
    }
    this.hudHost = renderer.domElement.parentElement;
    this.ads.attach(this.hudHost);
    if (this.scoped()) {
      (this.lens ??= new ScopeLens()).render(renderer);
      return;
    }
    if (this.handCam.aspect !== camera.aspect) {
      this.handCam.aspect = camera.aspect;
      this.handCam.updateProjectionMatrix();
    }
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    lightHand(renderer, this.handScene, () => renderer.render(this.handScene, this.handCam));
    renderer.autoClear = auto;
  }

  /** In the hand or not. Put away it goes down out of the view (`stepAway`), unless `now`: Play is over, or it was not to be seen. */
  show(on: boolean, now = false) {
    /* put away after it was out: the lock goes with it (it is set before the gun is in the hand) */
    const away = this.shown && !on;
    if (on || now) this.leaving = AWAY_S;
    else if (away && this.inHand && this.model && !this.outside && !this.over && this.looked.k <= 0) {
      this.leaving = 0; this.leftFrom = this.view.position.y;
      this.flash.visible = false; this.flashLight.intensity = 0;
    }
    if (!on) this.endGhost();
    if (this.shown !== on) this.inHand = false;
    if (away) { this.locked = false; this.ads.hide(); }
    this.ads.setHeld(on);
    if (this.shown !== on) this.lamp.set(this.fx, on ? this.worn.light : null);
    if (on && !this.shown && this.model && !this.over) this.takeOut();
    this.shown = on;
    this.fx.visible = on;
    /* the effects go out of sight with the gun; the blocks it cut stay, in the world itself */
    const cutsIn = on ? this.fx : this.fx.parent ?? this.fx;
    if (this.cutGroup.parent !== cutsIn) cutsIn.add(this.cutGroup);
    /* 🔫 C117: once, as it goes out of sight. Seen from outside (F5) this is called every frame, and it let go of the trigger and
       the sights every time: a burst was one round, Auto never ran and the gun never came up to the eye */
    if (away) { this.cancelFire(); this.aimWant = false; this.aim = 0; this.settleAt = null; this.adsSettle = 0; this.sprint = 0; this.eyeWas = null; this.pace.set(0, 0, 0); this.weight.reset(); this.tip = { x: 0, y: 0 };
      /* the last shot goes with it: out again, it neither kicks, flashes nor throws a case */
      this.recoil.reset(); this.handPush = this.camKick = this.quick = this.flashFrames = this.flashPower = this.heat = 0; this.brassDue = []; }
    this.hudShown(on, on && !!this.hudParts?.ads);
  }

  /** The whole HUD on or off, and the mark the page's styles read while the sights are up. */
  private hudShown(on: boolean, ads: boolean) {
    const p = this.hudParts;
    if (!this.hud || !p) return;
    if (p.on !== on) { p.on = on; this.hud.style.display = on ? "" : "none"; }
    if (p.ads !== ads) { p.ads = ads; this.hud.toggleAttribute("data-gun-ads", ads); }
  }

  /** `row`: which body of the same round this is, so each number has a line of its own. */
  private popDamage(n: number, zone?: string, row = 0) {
    if (!this.hud) return;
    const d = document.createElement("div");
    d.textContent = zone ? `${n} · ${zone}` : String(n);
    d.setAttribute("data-gun-damage", "");
    d.style.cssText = "position:absolute;left:calc(50% + 14px);top:calc(50% - " + (26 + 18 * row) + "px);font:700 15px Inter,system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 2px #000;transition:transform .6s ease-out,opacity .6s;pointer-events:none";
    this.hud.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = "translate(10px,-22px)"; d.style.opacity = "0"; });
    setTimeout(() => d.remove(), 700);
  }

  private drawHud(ctx: GunCtx) {
    const host = this.hudHost;
    if (!host || typeof document === "undefined") return;
    if (!this.hud || this.hud.parentElement !== host) {
      this.hud?.remove();
      const h = document.createElement("div");
      h.setAttribute("data-gun-hud", "");
      h.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:3;font-family:Inter,system-ui,sans-serif";
      h.innerHTML = `<div data-gun-cross style="position:absolute;left:50%;top:50%;width:0;height:0">${[0, 1, 2, 3].map((i) => `<i data-bar="${i}" style="position:absolute;background:#fff;box-shadow:0 0 1px #000;${i < 2 ? "width:2px;height:7px;left:-1px;top:0" : "width:7px;height:2px;top:-1px;left:0"}"></i>`).join("")}</div>`
        + `<i data-gun-sight-glow style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:1px;opacity:0"></i>`
        + `<div data-gun-hit style="position:absolute;left:50%;top:50%;width:0;height:0;display:none">${[45, 135, 225, 315].map((r) => `<i style="position:absolute;left:-1px;top:-11px;width:2px;height:6px;background:#fff;transform-origin:1px 11px;transform:rotate(${r}deg)"></i>`).join("")}</div>`;
      host.appendChild(h);
      this.hud = h;
      this.hudParts = {
        cross: h.querySelector<HTMLElement>("[data-gun-cross]")!, bars: [...h.querySelectorAll<HTMLElement>("[data-bar]")],
        pip: h.querySelector<HTMLElement>("[data-gun-sight-glow]")!, hit: h.querySelector<HTMLElement>("[data-gun-hit]")!,
        on: true, ads: false, gap: NaN, opacity: 1, glow: 0, glowLook: "", hitOn: false,
      };
    }
    const p = this.hudParts!;
    this.hudShown(this.shown, this.shown && !this.outside && this.aim > .01);
    const gap = 5 + spreadDeg(this.aim, ctx.moving, this.quick) * slideSpread(ctx.slide, this.aim) * 9 + this.recoil.pitch * 0.12;
    if (!(Math.abs(gap - p.gap) <= 0.25)) {
      p.gap = gap;
      /* on whole screen pixels, so a moved bar stays as sharp as a laid-out one */
      const dpr = window.devicePixelRatio || 1, near = Math.round(gap * dpr) / dpr, far = -near - 7;
      p.bars.forEach((b, i) => { const at = i % 2 ? near : far; b.style.transform = i < 2 ? `translate3d(0,${at}px,0)` : `translate3d(${at}px,0,0)`; });
    }
    const opacity = Math.max(0, 1 - this.aim * 1.6);
    if (fadeMoved(p.opacity, opacity)) { p.opacity = opacity; p.cross.style.opacity = String(opacity); }
    /* 🔫 WAVE22: the custom sight's glow accent: shown for explicit Sight Editor picks and naturally emissive defaults (Ray Gun, Deagle),
       never stamped as an unrequested square over real 3D iron/scope meshes. */
    const allowGlow = this.sightExplicit || this.sight.id === "raygun_inline" || this.sight.id === "deagle_tactical";
    const g = this.sight.glow, show = !allowGlow || this.worn.dot || this.scoped() || (this.hasOptic && !this.sightExplicit)
      ? 0 : g.intensity * Math.max(0, (this.aim - 0.55) / 0.45);
    if (fadeMoved(p.glow, show)) { p.glow = show; p.pip.style.opacity = String(Math.round(show * 100) / 100); }
    if (show > 0) {
      const look = `0 0 ${Math.round(3 + 6 * g.intensity)}px ${g.color}`;
      if (p.glowLook !== look) { p.glowLook = look; p.pip.style.background = g.color; p.pip.style.boxShadow = look; }
    }
    const hitOn = this.clock < this.hitUntil;
    if (p.hitOn !== hitOn) { p.hitOn = hitOn; p.hit.style.display = hitOn ? "" : "none"; }
    /* 🔫 GUNHAND: the rounds show once, over the hotbar (PlayBar), where nothing cuts them off */
  }

  /** 🔫 GUNHAND: what Select can point at. */
  passNow(): HandPassNow { return { scene: this.handScene, cam: this.handCam, roots: [...(this.model ? [{ root: this.model, name: "gun", kind: "gun" as const }] : []), { root: this.right.group, name: "right arm", kind: "arm" as const }, { root: this.left.group, name: "left arm", kind: "arm" as const }] }; }
  /** 🎭 SKINFIT: what the body in third person copies. */
  mirror(): Mirror { return { url: this.url, name: this.take, clip: this.playing, loop: this.playing === "g_idle" || this.playing === "g_empty", starts: this.state.starts, aim: Math.max(this.aim, this.state.act === "fire" || this.state.act === "fire_last" ? 1 : 0), swing: 0 }; }
  /** Tests and the bar. */
  info() {
    const s = this.state;
    return {
      take: this.take, refilling: s.refilling, loaded: s.loaded, mag: s.mag, chambered: s.chambered, reserve: s.reserve, slideLocked: s.slideLocked, act: s.act, shots: s.shots,
      aim: Math.round(this.aim * 1000) / 1000, clip: this.playing,
      reloadBar: Math.round(this.reloadBar * 1000) / 1000, adsScale: Math.round(this.adsScale * 1000) / 1000, handPush: Math.round(this.handPush * 100) / 100, modelLoaded: !!this.model, clips: [...this.actions.keys()],
      set: this.worn.tune, lamp: this.lamp.on, locked: this.locked,
      kind: this.feel.kind, sprint: Math.round(this.sprint * 100) / 100, climb: Math.round(this.recoil.climb * 1000) / 1000,
      kick: Math.round(this.recoil.pitch * 1000) / 1000, camKick: Math.round(this.camKick * 1000) / 1000,
      sight: { id: this.sight.id, kind: this.sight.kind, y: this.sight.y, z: this.sight.z, glow: this.sight.glow.intensity }, raygun: { ...this.raygun }, flash: this.flash.visible, light: this.worldLight.intensity,
      fit: this.fit, outside: !!this.outside,
      fx: this.live.length + this.cases.count, cases: this.cases.count, wounds: this.wounds.info(), over: Math.round(this.looked.k * 100) / 100, demo: this.demo?.clip ?? null, holes: this.holes.length + this.cuts.size, impacts: this.impacts, struck: this.struck, shred: { ...this.shred, energy: this.shred.energy.slice(-12), debris: this.debris.count, thrown: this.debris.thrown, damaged: this.damage.size },
      hits: this.hits.length, lastHit: this.hits[this.hits.length - 1] ?? null, sounds: this.audio.played.slice(-8),
      /* each creature's box middle (for tests that aim at one) */
      targets: (this.last?.creatures() ?? []).map((c) => { const b = new THREE.Box3().setFromObject(c.root), m = b.getCenter(new THREE.Vector3()); return { id: c.id, at: [m.x, m.y, m.z].map((v) => Math.round(v * 100) / 100) }; }),
    };
  }

  dispose() {
    this.envFor = null;
    this.handScene.environment = null;
    this.environment?.dispose();
    this.environment = undefined;
    // Each GLTFLoader result belongs to this instance, including loads still in flight.
    for (const pending of this.cache.values()) void pending.then(({ scene }) => {
      const owned = new Set<{ dispose(): void }>();
      scene.traverse(node => {
        const mesh = node as THREE.SkinnedMesh;
        if (mesh.geometry) owned.add(mesh.geometry);
        if (mesh.skeleton) owned.add(mesh.skeleton);
        if (mesh.material) for (const mat of [mesh.material].flat()) {
          if (owned.has(mat)) continue;
          owned.add(mat);
          for (const [key, value] of Object.entries(mat))
            if (key !== "envMap" && value instanceof THREE.Texture) owned.add(value);
        }
      });
      for (const resource of owned) resource.dispose();
    }, () => {});
    this.cache.clear();
    this.dropModel(false);
    this.lens?.dispose();
    this.ads.hide();
    this.unwear?.(); this.unwear = null;
    releaseGunInHand(this.handOwner);
    for (const f of this.live) this.done(f);
    this.live = [];
    for (const s of this.spareSprites) s.material.dispose();
    for (const l of this.spareLines) { l.geometry.dispose(); l.material.dispose(); }
    this.spareSprites = []; this.spareLines = [];
    for (const h of this.holes) h.removeFromParent();
    this.holes = [];
    this.holeGeo.dispose(); this.holeMat.dispose();
    this.clearEmbedded();
    for (const part of this.flash.children) if (part instanceof THREE.Mesh) {
      part.geometry.dispose(); part.material.dispose();
    }
    for (const texture of Object.values(this.tex)) texture.dispose();
    this.clearCuts(); this.cutGroup.removeFromParent();
    this.cases.dispose();
    this.debris.dispose(); this.volumes.clear(); this.damage.reset();
    this.fx.removeFromParent();
    this.hud?.remove();
    this.hud = null; this.hudParts = null;
    this.right.dispose(); this.left.dispose(); this.wounds.dispose();
  }
}

