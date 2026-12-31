/**
 * 🌊 SIMVIEW2 step 0: one more model living in the model view's world beside the first (a "guest" of its sandbox). It
 * lives by the same brain as the first (`life.ts`: moves played in place while it is walked along a wander route, rests,
 * an act now and then), stands on the generated ground, and is pushed apart from the others by the viewer each frame.
 * The viewer (`models/viewer.ts`) owns the list; the behaviour pane drives one through `play`, `walkTo`, `setSize`.
 */
import { settleBy } from "./herd";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadBody } from "./light";
import { flashPart, unflashPart } from "./oneBody";
import { actAfter, auditFacts, factsOf, inPlaceTravel, kindOf, pick, strideOf, restFor, rng, sortClips, turnTo, wanderTo, type ClipFacts } from "./life";
import { actBy, deathClip, fastMove, freshStatus, hit, moveFor, restBy, revive, speedBy, type Mood, type Status } from "./status";
import { FALL_FROM, bodyParts, clipFor, fallDamage, groundClip, inPart, type Scene } from "./scenes";
import { wearJSpider } from "./looks";
import type { Order as SmartOrder } from "./smart/field";
import { Mind, natureOf, type Choice, type Needs, type Sense } from "./mind";
import { mcStatsFor } from "./mc";
import { doingWords } from "./plainName";
import { GETUP_S } from "./charge";
import { blockProps } from "./blockprops";
import { accelOf, makeFighter, massOf, stepFight, takeDodge, takeHit, turnRateOf, windUpOf, type FightEvent, type Fighter } from "./fight";
import { fillClips, swimsHere, swimBob } from "./clipshare";
import { Breath } from "./breath";
import { MOVE_TUNE, blendTime, moveSettings, strideCadence, swimFor, type ClipNow } from "./moveTune";
import { blendInto, mendLoop } from "./blend";
import { registerSettings } from "@/features/tune/registry";
import { Stitch, chainOpening, pairsOpening } from "./stitch";
import { BITE, biteStyleOf, startBite, stepBite, type Bite } from "./bite";
import { LegStand } from "./legReach";
import { footPace, noseWay } from "./gait";
import { Patrol, mayBe, sheetOf, type Sheet, classifyLoaded, fileOf } from "./behave";
import { isStaticPropOrStructure } from "./brain";
import { Ragdoll } from "./ragdoll";
import { Drips } from "./drip";
import { TUNE } from "./senses";
import { damageBy } from "./mobDamage";

/* 🏃 MOBMOVE: the movement sliders, in the Tune panel as soon as creatures are loaded. */
registerSettings(moveSettings());

type Sort = ReturnType<typeof sortClips>;

/**
 * J (2 Dec, mammoth pane: "Charge|mammoth …" rows repeated): a file that keeps each animation as one clip per part
 * ("Charge|mammoth_leg_FL", "Charge|mammoth_trunk" …) becomes one clip per animation, every part's tracks together, so
 * the pane lists it once and its life plays the whole body, not one part at a time.
 */
export function mergeParts(clips: readonly THREE.AnimationClip[]): THREE.AnimationClip[] {
  const by = new Map<string, THREE.AnimationClip[]>();
  for (const c of clips) { const i = c.name.indexOf("|"), k = (i > 0 ? c.name.slice(0, i) : c.name).trim(); by.set(k, [...(by.get(k) ?? []), c]); }
  return [...by].map(([k, cs]) => {
    if (cs.length === 1) return cs[0]!;
    const seen = new Set<string>();
    const tracks = cs.flatMap((c) => c.tracks).filter((t) => (seen.has(t.name) ? false : (seen.add(t.name), true)));
    return new THREE.AnimationClip(k, Math.max(...cs.map((c) => c.duration)), tracks);
  });
}

/** Lines that hang from a creature (silk, a dragline, web threads): never its feet. */
const HANGS = /silk|dragline|web|thread|strand|rope/i;
/**
 * 🌫 SANDREAL (J, 10 Dec: "godzilla starts floating whenever he does his lazer beam"): what a creature shoots, breathes or
 * glows with (`gz_beam`, a shock ring, a glow shell, flames) is never a part it stands on. The beam's far end reached
 * below the ground a long way off, so the world lifted the whole body until that end "touched".
 */
export const EFFECT = /(^|_)(beam|ray|laser|lazer|breath|flame|flames|fire|blast|bolt|glow|aura|ring|shock|shockwave|spark|sparks|smoke|steam|mist|vapou?r|trail|flash|fx|vfx)(_|\d|$)/i;
/** A part that never bears weight: a hanging line or an effect. */
const notBody = (name: string) => HANGS.test(name) || EFFECT.test(name);
/**
 * 🌫 SANDREAL (J, 10 Dec, a line from the titanoboa down to the grass: it hangs in the air): is this part shrunk away by
 * the clip (drawn at under a hundredth of its own size, or smaller than a twentieth of a block)? A clip keeps what is not in the shot at scale 0 or
 * 0.001 until its moment (the titanoboa's prey and shed skin, a beam not yet fired): a speck at its own spot, often on
 * the ground under the origin. Counted as a contact it "touched" there and the body stayed up above it (0.6 blocks
 * slithering, 1.6 on its swim). Nothing to see, nothing to stand on. The world matrices must be up to date.
 */
const speck = new THREE.Box3();
export function shrunk(o: THREE.Object3D, _root?: THREE.Object3D): boolean {
  /* against the biggest it has been drawn (under a hundredth of it: the clip shrank it away), or by what is drawn now:
     under a twentieth of a block all round. Never by the scales between its parts: a body may carry 0.01 on one part
     and 100 on the next (the kraken does). */
  const sc = Math.max(Math.abs(o.scale.x), Math.abs(o.scale.y), Math.abs(o.scale.z)), top = Math.max(sc, biggest.get(o) ?? 0);
  if (top > (biggest.get(o) ?? 0)) biggest.set(o, top);
  if (sc < top * 0.01) return true;
  const b = ownBox(o, speck);
  return b.isEmpty() || b.max.x - b.min.x + (b.max.y - b.min.y) + (b.max.z - b.min.z) < 0.05;
}
const biggest = new WeakMap<THREE.Object3D, number>();
/**
 * 🌫 SANDREAL: one part's OWN box in the world (its mesh only). `Box3.setFromObject` takes in every part below it too, so
 * in a body built as a chain (Godzilla: `gz_seg_00` holds every other segment, the head and the beam) each "part" was
 * the whole creature, beam and all, 235 blocks wide: the ground under it was the highest hill under any corner of that,
 * and Godzilla stood 1 to 3 blocks over the grass when calm and 70 up when the beam came out. The world matrices must
 * be up to date. Also far cheaper: no walk down the tree per part.
 */
export function ownBox(o: THREE.Object3D, out: THREE.Box3): THREE.Box3 {
  const m = o as THREE.Mesh & { boundingBox?: THREE.Box3 | null; computeBoundingBox?: () => void };
  if (m.boundingBox !== undefined) { if (m.boundingBox === null) m.computeBoundingBox?.(); if (m.boundingBox) return out.copy(m.boundingBox).applyMatrix4(o.matrixWorld); }
  const geo = m.geometry;
  if (!geo) return out.makeEmpty();
  if (geo.boundingBox === null) geo.computeBoundingBox();
  return geo.boundingBox ? out.copy(geo.boundingBox).applyMatrix4(o.matrixWorld) : out.makeEmpty();
}
/**
 * J (2 Dec: "why is the spider still floating"): how far the creature's lowest foot sits above (or below) its origin,
 * as posed now: its body's visible meshes, props, set pieces and hanging lines left out. The world stands it on that foot.
 */
export function footGap(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[]): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  body.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh || notBody(o.name)) return;
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (skip.includes(p) || notBody(p.name)) return;
    const b = ownBox(o, new THREE.Box3());
    if (!b.isEmpty() && !shrunk(o, root)) box.union(b);
  });
  return box.isEmpty() ? 0 : box.min.y - root.position.y;
}

/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:50: "its prompt tag is way higher than it should be, make it look like a actual in game
 * minecraft name tag right over its head"): where a creature's name tag sits, as posed now: over its head (the part
 * named head, else the body's middle), just above the top of its body (props and hanging lines left out).
 */
const heads = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
export function tagSpot(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], out = new THREE.Vector3()): THREE.Vector3 | null {
  const box = new THREE.Box3();
  for (const b of partBoxes(root, body, skip)) box.union(b);
  if (box.isEmpty()) return null;
  let head = heads.get(body);
  if (head === undefined) {
    head = null;
    body.traverse((o) => { if (!head && /(^|_)head$|_head_|cephalo|carapace$/i.test(o.name)) head = o; });
    heads.set(body, head);
  }
  if (head) { (head as THREE.Object3D).getWorldPosition(out); if (!box.containsPoint(out.clone().setY(box.min.y))) box.getCenter(out); }
  else box.getCenter(out);
  return out.setY(box.max.y);
}

type Ground = (x: number, z: number) => number | null;
/** Its parts' boxes as posed now (body meshes only: props, set pieces and hanging lines left out). */
/* 🧹 SANDFIX (J, 6 Dec: "sandbox so laggy"): this runs for every creature several times a frame. Whether a mesh counts
   (not a hanging line, not under a prop) is asked once per mesh and prop list, not by walking its parents and testing
   a regex on each every frame; the boxes are a shared pool the caller reads at once (never kept across calls). */
const counts = new WeakMap<THREE.Object3D, { skip: readonly THREE.Object3D[]; n: number; ok: boolean }>();
const pool: THREE.Box3[] = [];
function partBoxes(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], fresh = false): THREE.Box3[] {
  if (!fresh) root.updateMatrixWorld(true);
  const out: THREE.Box3[] = [];
  body.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    let c = counts.get(o);
    if (!c || c.skip !== skip || c.n !== skip.length) {
      let ok = !notBody(o.name);
      for (let p: THREE.Object3D | null = o; ok && p && p !== root; p = p.parent) if (skip.includes(p) || notBody(p.name)) ok = false;
      c = { skip, n: skip.length, ok };
      counts.set(o, c);
    }
    if (!c.ok) return;
    const b = ownBox(o, (pool[out.length] ??= new THREE.Box3()));
    if (!b.isEmpty() && !shrunk(o, root)) out.push(b);
  });
  return out;
}
/** The highest ground under a box (its middle, and its corners when it is wider than a block). */
function groundUnder(b: THREE.Box3, ground: Ground): number | null {
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  let g = ground(cx, cz);
  if (b.max.x - b.min.x > 1 || b.max.z - b.min.z > 1)
    for (const [x, z] of [[b.min.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.min.z], [b.max.x, b.max.z]] as const) { const h = ground(x, z); if (h !== null && (g === null || h > g)) g = h; }
  return g;
}
/**
 * 🦶 GROUNDUP (J, 2 Dec: "these snakes ( they are floating at some point in their animations"): how far its contact parts
 * stand above the ground under each of them, as posed now: the smallest gap over its parts (feet, belly segments, tail),
 * each against the ground under that part, not under the origin. 0 = the lowest contact touches; null = no ground found.
 */
export function contactGap(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground, fresh = false): number | null {
  const parts = partBoxes(root, body, skip, fresh);
  let best = Infinity;
  const band = contactBand(parts);
  for (const b of parts) { if (b.min.y > band) continue; const g = groundUnder(b, ground); if (g !== null) best = Math.min(best, b.min.y - g); }
  return best === Infinity ? null : best;
}
/**
 * 🪂 SANDGROUND (🧫 SIMTEST, 10 Dec: the T-rex 19 blocks over the ground in Big cave, Godzilla 1 to 3 up on bumpy land):
 * the parts it stands on are the ones low on its body as posed now (feet, a belly, a tail on the ground): the bottom
 * 15% of its height, at least a third of a block. Every part counted, a tail held over a ledge or a raised head over a
 * hill set the height of the whole body, so the feet hung in the air.
 */
function contactBand(parts: readonly THREE.Box3[]): number {
  let lo = Infinity, hi = -Infinity;
  for (const b of parts) { if (b.min.y < lo) lo = b.min.y; if (b.max.y > hi) hi = b.max.y; }
  return lo + Math.max(0.35, (hi - lo) * 0.15);
}
/**
 * 🪂 SANDGROUND: how far its lowest part stands over the ground under that part, as posed now (tests and the pane:
 * 0 = standing on it; negative = in it). The ground under its own middle was asked before, so a T-rex on a slope
 * read 19 blocks up while its feet stood on the rise.
 */
export function standGap(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground): number | null {
  const g = contactGap(root, body, skip, ground);
  return g === null ? null : Math.round(g * 100) / 100;
}
/**
 * ⚡ SANDPERF2 (J, 6 Dec: "optimize" the sandbox): lifts a creature whose world matrices are up to date by `dy` and keeps
 * them up to date: a lift of its root only moves every part's world spot by the same step, so that step is added to
 * each part's matrix instead of working out the whole skeleton again (one full update per creature per frame, not four).
 */
export function liftFresh(root: THREE.Object3D, dy: number) {
  if (!dy) return;
  root.position.y += dy;
  root.updateMatrix();
  const p = root.parent?.matrixWorld.elements;
  const sx = p ? p[4]! * dy : 0, sy = p ? p[5]! * dy : dy, sz = p ? p[6]! * dy : 0;
  root.traverse((o) => { const e = o.matrixWorld.elements; e[12] += sx; e[13] += sy; e[14] += sz; });
}
/**
 * 🦑 CREATURESIM (J, 7 Dec 01:04: "floating damn kraken wth"): how far its highest part stays under the water's top, as
 * posed now: the smallest (surface − part top) over its parts that are over water. The kraken's jet swim stands its arms
 * up 31 blocks, so swimming at mid depth it stuck 24 blocks out of the sea. Negative = out of the water; null = no water.
 */
export function surfaceGap(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], water: Ground): number | null {
  let best = Infinity;
  for (const b of partBoxes(root, body, skip)) { const top = water((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2); if (top !== null) best = Math.min(best, top - b.max.y); }
  return best === Infinity ? null : best;
}
/** 🐾 MOBWALK: how tall its body stands as posed now (world blocks; 0 = nothing drawn). */
export function bodyTall(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[]): number {
  let lo = Infinity, hi = -Infinity;
  for (const b of partBoxes(root, body, skip)) { lo = Math.min(lo, b.min.y); hi = Math.max(hi, b.max.y); }
  return hi > lo ? hi - lo : 0;
}
/** 🐾 MOBWALK: the water a creature of the water needs where it lives: its whole body under the top (at least 2 blocks). */
export const depthFor = (tall: number) => Math.max(2, tall + 0.5);
/**
 * 🐾 MOBWALK (J, 9 Dec, on the kraken in a shallow lake: "its disobeying the water level physics it needs to be in the
 * water when its swimming and not as high as this"): a creature of the water is held under the water's top in every
 * pose, resting or acting too, not only while it swims; where the water is too shallow for that it goes down into the
 * bed rather than stand out of the sea. `keep`: how far under the top its highest part stays. Returns the drop (≤ 0).
 */
export function keepUnder(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], water: Ground, keep: number): number {
  const s = surfaceGap(root, body, skip, water);
  if (s === null || s >= keep) return 0;
  liftFresh(root, s - keep);
  return s - keep;
}
/** 🔫 GUNHAND: the red of a hit, one for every creature (each hit made its own and never let it go). */
let RED: THREE.MeshStandardMaterial | null = null;
/**
 * 🦶 GROUNDUP: a long body made of many segments (a snake's `_seg_N` parts, siblings under one motion node) follows the
 * land: after the clip has posed it, each segment is raised or lowered by the land's rise under it (against the ground
 * under the whole body's middle), eased along the chain, so the clip's own shape (a raised head) rides on the hills.
 * `undo` before the clip poses it again (a segment without a position key keeps what was put on it).
 */
export class Bend {
  private segs: THREE.Object3D[];
  private put: number[] = [];
  constructor(body: THREE.Object3D) {
    const s: THREE.Object3D[] = [];
    body.traverse((o) => { if (/_seg_?\d+$/i.test(o.name)) s.push(o); });
    s.sort((a, b) => Number(/(\d+)$/.exec(a.name)![1]) - Number(/(\d+)$/.exec(b.name)![1]));
    this.segs = s.length >= 8 && s.every((o) => o.parent === s[0]!.parent) ? s : [];
    /* 🐊 BITEFIGHT: the head, legs and tail beside the segments go up and down with the segment nearest them (bent
       alone, the segments left the head behind: 0.29 blocks open at the neck on a bumpy bed) */
    if (this.segs.length) for (const o of this.segs[0]!.parent!.children) {
      if (this.segs.includes(o) || /silk|dragline|web|thread|strand|rope|blood|chunk|fish|prey|cave|hammock|larder|lantern/i.test(o.name)) continue;
      let best = 0, far = Infinity;
      this.segs.forEach((g, i) => { const d = g.position.distanceTo(o.position); if (d < far) { far = d; best = i; } });
      this.ride.push([o, best]);
    }
  }
  private ride: [THREE.Object3D, number][] = [];
  get on() { return this.segs.length > 0; }
  undo() { this.segs.forEach((o, i) => { o.position.y -= this.put[i] ?? 0; }); for (const [o, i] of this.ride) o.position.y -= this.put[i] ?? 0; this.put = []; }
  apply(root: THREE.Object3D, ground: Ground, at: THREE.Vector3) {
    if (!this.segs.length) return;
    /* 🐊 CROCWALK (J, 3 Dec: "my croc starts flying for some reason when i pause?"): paused, the clip never re-poses the
       segments, so the last bend is taken off here first; bent again on top of it each frame, the body sank further into
       the low ground and the ground step lifted the whole creature higher and higher. */
    this.undo();
    const mid = ground(at.x, at.z);
    if (mid === null) return;
    root.updateMatrixWorld(true);
    const v = new THREE.Vector3(), raw = this.segs.map((o) => { o.getWorldPosition(v); const g = ground(v.x, v.z); return g === null ? 0 : g - mid; });
    const scale = this.segs[0]!.parent!.getWorldScale(new THREE.Vector3()).y || 1;
    /* eased over 5 segments either side: a block's step becomes a ramp along the body */
    this.put = raw.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 5); k <= Math.min(raw.length - 1, i + 5); k++) { s += raw[k]!; n++; } return s / n / scale; });
    this.segs.forEach((o, i) => { o.position.y += this.put[i]!; });
    for (const [o, i] of this.ride) o.position.y += this.put[i]!;
    root.updateMatrixWorld(true);
  }
}

/** 🦶 GROUNDUP: the scene a clip was made for (🧰 MODELFIX's table: swims at the water, climbs on a trunk, a wall, a ceiling). */
export type ClipScene = "land" | "water" | "tree" | "wall" | "ceiling";
/** What a clip's name says it climbs, or null. Whole words only: a "swallow" is no wall, a "change" no hang, a "street" no tree. */
export function climbOf(clip: string): "tree" | "wall" | "ceiling" | null {
  if (/ceiling|wake_pounce|(?<!c)hang/i.test(clip)) return "ceiling";
  if (/(?<!s)wall/i.test(clip)) return "wall";
  if (/climb|(?<!s)tree/i.test(clip)) return "tree";
  return null;
}
/** 🧍 C127: a move made up from the rig's parts (`clipshare.ts` MADE_NAME), not one the file was animated with. */
const MADE = /^made_/i;
/** 🧍 C127: people never climb a set piece: villagers, the Vesper Regent, player skins. */
const PEOPLE = /villager|vesper|regent|player_?skin|humanoid|(^|[^a-z])(human|person|npc)([^a-z]|$)/i;
/**
 * 🧍 C127 (J, 23 Dec: a "giant brown vertical pillar standing on Boris"): `who` is the creature's name and file. Every
 * file with no climb of its own is given `made_climb`, which read as a tree clip, so a trunk was put through a villager.
 * Only a real climb, on a creature that is not a person, gets a trunk, a wall or a ceiling.
 */
export function sceneOf(clip: string, who = ""): ClipScene {
  const climb = climbOf(clip);
  if (climb && !MADE.test(clip) && !PEOPLE.test(who)) return climb;
  if (/swim|jet|drift|dive|breach|ink_retreat/i.test(clip)) return "water";
  return "land";
}
/**
 * 🦶 GROUNDUP (brief: "when one plays, the sandbox puts what it needs there (a tree to climb, a ceiling, a wall)"): while a
 * tree, wall or ceiling clip plays, a block set piece stands where the body reaches: a trunk close beside it up past its
 * top (never through its middle), a wall at its front, a ceiling just over it. Gone when the clip ends.
 */
export class Scenery {
  private mesh: THREE.Mesh | null = null;
  kind: ClipScene = "land";
  show(kind: ClipScene, root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground, heading: number) {
    this.kind = kind;
    const parent = root.parent;
    if (kind === "land" || kind === "water" || !parent) { this.hide(); return; }
    if (!this.mesh) {
      this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6b6258, roughness: 0.95 }));
      this.mesh.name = "groundup_scenery"; this.mesh.castShadow = this.mesh.receiveShadow = true;
    }
    if (this.mesh.parent !== parent) parent.add(this.mesh);
    const box = new THREE.Box3(), f = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    /* how far its parts reach to its side (along f.z, -f.x): the trunk stands just past that */
    let side = -Infinity;
    for (const b of partBoxes(root, body, skip)) { box.union(b); side = Math.max(side, Math.max(b.min.x * f.z, b.max.x * f.z) + Math.max(-b.min.z * f.x, -b.max.z * f.x)); }
    if (box.isEmpty()) { this.hide(); return; }
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), g = ground(c.x, c.z) ?? box.min.y;
    const m = this.mesh, mat = m.material as THREE.MeshStandardMaterial;
    m.visible = true; m.rotation.set(0, heading, 0);
    if (kind === "tree") {
      const w = Math.max(0.8, Math.min(2.5, Math.min(s.x, s.z) * 0.35)), top = Math.max(box.max.y + 2, g + 4);
      const off = side - (c.x * f.z - c.z * f.x) + w / 2, x = c.x + f.z * off, z = c.z - f.x * off, foot = Math.min(g, ground(x, z) ?? g);
      mat.color.setHex(0x5a3d22); m.scale.set(w, top - foot, w); m.position.set(x, (top + foot) / 2, z);
    } else if (kind === "wall") {
      const reach = Math.max(s.x, s.z) / 2 + 0.5, top = Math.max(box.max.y + 2, g + 6);
      mat.color.setHex(0x7a746c); m.scale.set(Math.max(s.x, s.z) + 4, top - g, 1); m.position.set(c.x + f.x * reach, (top + g) / 2, c.z + f.z * reach);
    } else {
      mat.color.setHex(0x55504a); m.scale.set(s.x + 4, 1, s.z + 4); m.position.set(c.x, box.max.y + 0.5, c.z);
    }
  }
  hide() { this.kind = "land"; if (this.mesh) this.mesh.visible = false; }
  dispose() { this.kind = "land"; this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); (this.mesh?.material as THREE.Material | undefined)?.dispose(); this.mesh = null; }
}

/** A file's props (`<prefix>_prey|chunk|crab|splash|fish`): shown only while a clip moves them, as the first model's are. */
export function propsOf(root: THREE.Object3D, body: THREE.Object3D): THREE.Object3D[] {
  const prefix = body.name.split("_")[0] ?? "";
  if (!prefix) return [];
  const re = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish|boat|rowboat|shark|boulder|wolf)`, "i");
  const out: THREE.Object3D[] = [];
  root.traverse((o) => { if (o !== body && re.test(o.name) && !(o.parent && re.test(o.parent.name))) out.push(o); });
  return out;
}

/**
 * J (2 Dec, spiderhunt_spider_sleep_hall: "the spider should be freeroaming", its clip's cave and web hanging in the
 * sky): the file's set pieces (top-level parts that do not hold the body and that no clip moves) are dropped in a world;
 * the creature roams the generated ground instead of standing on its clip's little stage.
 */
export function setPieces(scene: THREE.Object3D, body: THREE.Object3D, clips: readonly THREE.AnimationClip[]): THREE.Object3D[] {
  const moved = new Set<string>();
  for (const c of clips) for (const t of c.tracks) moved.add(t.name.slice(0, t.name.lastIndexOf(".")));
  const holdsBody = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = body; p; p = p.parent) if (p === o) return true; return false; };
  const out: THREE.Object3D[] = [];
  for (const top of scene.children) {
    if (holdsBody(top)) continue;
    let any = false, mesh = false;
    top.traverse((o) => { if (moved.has(THREE.PropertyBinding.sanitizeNodeName(o.name))) any = true; if ((o as THREE.Mesh).isMesh) mesh = true; });
    if (mesh && (!any || STAGE_PIECE.test(top.name))) out.push(top);
  }
  /* 🌊 SIMVIEW3 (J, 2 Dec 03:23: "all the spider models are stuck in the hammock thing"): a cave, a hammock, a web or a
     lantern of the take's stage is dropped even when a clip sways it, wherever it hangs, unless it holds the body. */
  scene.traverse((o) => {
    if (o === scene || out.includes(o) || holdsBody(o) || !STAGE_PIECE.test(o.name)) return;
    for (let p: THREE.Object3D | null = o.parent; p; p = p.parent) if (out.includes(p) || p === body) return;
    out.push(o);
  });
  return out;
}
/** A take's stage, by name (the spider takes' "<clip> cave", "<clip> web", "spider_web_<stage>", "lantern", "cave fill"). */
export const STAGE_PIECE = /(^|[ _])(cave|hammock|web|larder|lantern|fill|stage|backdrop)([ _.]|$)|^spider_web_/i;

/** Measure a loaded scene's horizontal + vertical body bounds (skipping effect meshes) for the oversized-scenery safety net. */
export function measureFootprint(root: THREE.Object3D): [number, number, number] {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (EFFECT.test(p.name)) return;
    const b = ownBox(o, tmp);
    if (!b.isEmpty()) box.union(b);
  });
  if (box.isEmpty()) return [0, 0, 0];
  const s = box.getSize(new THREE.Vector3());
  if (![s.x, s.y, s.z].every(Number.isFinite)) return [0, 0, 0];
  return [s.x, s.y, s.z];
}

/** How wide a model stands (half its longer side on the ground), from its body's own meshes: props and set pieces left out. */
export function bodyRadius(root: THREE.Object3D, props: readonly THREE.Object3D[]): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (props.includes(p) || EFFECT.test(p.name)) return;
    box.union(ownBox(o, new THREE.Box3()));
  });
  if (box.isEmpty()) box.setFromObject(root);
  const s = box.getSize(new THREE.Vector3());
  return Math.max(0.3, Math.max(s.x, s.z) / 2);
}
/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:23 on titanoboa: "it also should look directly at you or its meals"): its head turns (yaw,
 * up to 70° either way, eased) to face what it looks at. Put back before the clip plays each frame, so a head no clip
 * moves never winds round.
 */
export class HeadLook {
  readonly head: THREE.Object3D | null;
  private pre = new THREE.Quaternion();
  private had = false;
  yaw = 0;
  /** 🦣 MOTION96: the most it may turn (radians). A spider's head is one piece with its body (no neck): it never turns on its own. */
  readonly most: number;
  /** 🦣 MOTION96: the creature's front in the head parent's own frame, taken the first time it looks (`heading` alone
   *  missed every turn the clip itself makes: a wall clip's 180° root turn read as a 70° head twist). */
  private front: THREE.Vector3 | null = null;
  private up: THREE.Vector3 | null = null;
  constructor(body: THREE.Object3D) {
    let head: THREE.Object3D | null = null;
    body.traverse((o) => { if (!head && /(^|_)(head|skull)(_|$)|_head\d*$/i.test(o.name) && !/headlight|header/i.test(o.name)) head = o; });
    this.head = head;
    this.most = /spider|tarantula|scorpion|(^|_)tick|(^|_)mite/i.test(`${body.name} ${(head as THREE.Object3D | null)?.name ?? ""}`) ? 0 : 1.22;
  }
  /** Before the clip plays: the head as it was before the turn was added. */
  restore() { if (this.head && this.had) { this.head.quaternion.copy(this.pre); this.had = false; } }
  /** After the clip played: turn the head toward `at` from a body facing `heading` (world yaw). */
  apply(heading: number, at: THREE.Vector3 | null, dt: number, clip = "") {
    const h = this.head;
    if (!h) return;
    void clip;
    /* 🦣 MOTION96: a fused head (a spider's) keeps the clip's own pose in every clip, not only the dash. */
    if (!this.most) { this.yaw = 0; return; }
    const parent = h.parent;
    const pw = parent ? parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    if (!this.front) { const inv = pw.clone().invert(); this.front = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).applyQuaternion(inv); this.up = new THREE.Vector3(0, 1, 0).applyQuaternion(inv); }
    /* Its real front now (the clip's own turns, tips and climbs included); on a wall or upside down it does not look. */
    const fw = this.front.clone().applyQuaternion(pw);
    const upright = Math.abs(fw.y) < 0.6 && this.up!.clone().applyQuaternion(pw).y > 0.3;
    let want = 0;
    if (at && upright) {
      const p = h.getWorldPosition(new THREE.Vector3());
      /* A target on top of it (an item opened at its own spot) has no direction: it does not chase that noise round. */
      if (Math.hypot(at.x - p.x, at.z - p.z) > 0.3) want = Math.max(-this.most, Math.min(this.most, turnTo(Math.atan2(fw.x, fw.z), Math.atan2(at.x - p.x, at.z - p.z))));
    }
    this.yaw += (want - this.yaw) * Math.min(1, dt * 5);
    if (Math.abs(this.yaw) < 1e-3) return;
    this.pre.copy(h.quaternion); this.had = true;
    const world = pw.clone().multiply(h.quaternion);
    const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).multiply(world);
    h.quaternion.copy(pw.invert().multiply(turned));
  }
}

/** 🦖 C129FIGHT: your gun hands a hit over as its damage / 40; a body takes it as the villagers do (damage / 6), so 20 health is a few rounds, not twenty. */
export const YOUR_HIT = 40 / 6;
/** Another creature of the sandbox, as a guest sees it (to fight, chase or flee). */
export type Foe = {
  id: string; at: () => THREE.Vector3 | null; radius: () => number; hurt: (by: number, blow?: Blow) => boolean; dead: () => boolean;
  /** ⚔ FIGHTS: how it stands in a fight now (read only), its parts a blow can land on, and a dodge it makes. */
  fighter?: () => Fighter | null; parts?: () => string[]; dodge?: (from: { x: number; z: number }) => void;
};
/** ⚔ FIGHTS: a blow from another creature (who, where on the body, the hit that landed: its knockback). */
export type Blow = { from: string; part?: string; hit?: Extract<FightEvent, { kind: "hit" }> };
/** The others round it, as its mind sees them (the viewer hands them each frame). */
export type Other = { id: string; name: string; at: THREE.Vector3; radius: number; dead: boolean; hunter: number };
/** The water of the world it lives in (the viewer's generated world). */
export type Wet = { water: (x: number, z: number) => number | null; nearest: (x: number, z: number, deep?: number) => [number, number] | null };

export type GuestState = { status: Status; id: string; name: string; state: string; doing: string; at: number[]; heading: number; travelled: number; radius: number; size: number; clips: { name: string; duration: number; running: boolean }[]; moves: string[]; rests: string[]; acts: string[]; water: boolean; inWater: boolean; scene: string; foe: string | null; parts: string[]; why: string; pieces: number; headYaw: number | null; y: number; feet: number | null; needs: Needs; action: string | null; thinks: string; log: { t: number; action: string; why: string }[]; behave: BehaveState };
/** 🪶 LIGHTMOBS: the parts a clip moves, worked out once for each clip (every track of every clip was read again each frame: 23 ms with ten krakens). */
const clipMoves = new WeakMap<THREE.AnimationClip, Set<string>>();
const movesOf = (c: THREE.AnimationClip) => { let m = clipMoves.get(c); if (!m) clipMoves.set(c, (m = new Set(c.tracks.map((t) => t.name.slice(0, t.name.indexOf(".")))))); return m; };

/** 🦖 BEHAVE: its sheet, where it is on its patrol, how wet it is, its ragdoll. */
export type BehaveState = { sheet: string | null; habitat: string | null; stop: number | null; stops: number; home: number[] | null; wet: number; drops: number; shed: number; ragdoll: "loading" | "falling" | "settled" | null };

const SWIM = /swim|paddle|glide|cruise|jet|propel|drift/i;

export class Guest {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly clips: THREE.AnimationClip[];
  readonly base = new THREE.Vector3();
  private sort: Sort;
  private motion: string;
  private forward: number;
  /** 🎞 ANIMAUDIT: the way its body is turned against where it goes: its front at rest, a move's own line while it plays (eased). */
  private face = 0;
  heading: number;
  private own: { r: number };
  private props: THREE.Object3D[];
  private body: THREE.Object3D;
  /** How far the origin is lifted so the lowest foot stands on the ground (at size 1). */
  private lift = 0;
  /** What a pose that reaches lower than the rest pose adds, so a foot never goes into the ground (checked 5 times a second). */
  private dip = 0;
  private dipLeft = 0;
  size = 1;
  state: "rest" | "move" | "act" | "dead" | "fall" = "rest";
  /** The Creatures room's statuses: mood, health, dead (`status.ts`). */
  readonly status: Status = freshStatus();
  target: [number, number] | null = null;
  private restLeft = 1;
  private actLeft = 4;
  private speed = 0;
  private r: () => number;
  private action: THREE.AnimationAction | null = null;
  /** 🦖 C129FIGHT: its own step, a little quicker or slower than the next one's (its ground speed goes with it). */
  private gaitK = 1;
  private baseName = "";
  private inPlace = new Map<string, THREE.AnimationClip>();
  travelled = 0;
  /** Its own pace (the pane's slider): 0 holds it on its frame. */
  pace = 1;
  /** Off: it stands still and only does what the pane asks. */
  auto = true;
  /** 🌫 SANDREAL3: a held thing (a lantern, a ring), not an animal: it never thinks, wanders or follows. */
  readonly item: boolean;
  /** 🏙️ CITY96: architecture (a floating city): it plays its own loop where it was put; no mind, no needs, no hits, no anvil. */
  readonly isCityScenery: boolean;
  /** 💍 ITEMFIX: a block (gold_block_A): it stands on the block grid, one block big, solid and still, and plays nothing. */
  readonly block: boolean;
  /** 🌊 SIMVIEW3: it lives in water (a shark, a fish, a crab of the sea floor): placed in water and kept there. */
  readonly water: boolean;
  /** 🦖 BEHAVE: its researched behaviour sheet (`behave.ts`), its patrol round, its ragdoll once dead, the water running off it. */
  readonly sheet: Sheet | null;
  private patrol: Patrol | null = null;
  private patrolGoal: [number, number] | null = null;
  private rag: Ragdoll | null = null;
  private ragging = false;
  private fallId = 0;
  private drips: Drips | null = null;
  /** The world's water (set by the viewer). */
  wet: Wet | null = null;
  /** 🪂 SANDGROUND: how far its body at a spot would be past the edge of the land (0: on it); the stage sets it. */
  pastEdge: ((x: number, z: number) => number) | null = null;
  /** 🕷 MOBSET: its air under water (a creature of the land; `breath.ts`). */
  readonly breath: Breath;
  /** What it fights, chases or flees (a scenario or a click while its pane is open), and until when. */
  foe: Foe | null = null;
  task: { kind: "fight" | "chase" | "flee"; left: number } | null = null;
  private strikeLeft = 0;
  /** The scenario playing now (the pane shows it) and why it does what it does. */
  scene = "";
  why = "";
  /** Where its head looks (the viewer sets the camera; a foe wins). */
  lookAt: (() => THREE.Vector3 | null) | null = null;
  private headLook: HeadLook;
  private fallFrom = 0;
  private vy = 0;
  private topple = 0;
  private reds: THREE.Mesh[] = [];
  private redLeft = 0;
  private climbs = new Set<string>();
  private then: string | null = null;
  readonly nodes: string[] = [];
  /** 🌊 SIMVIEW3 part B (J: "ensure things have free random will"): its mind (needs, a weighted random pick, why). */
  mind!: Mind;
  /** The others round it and a foe for one of them (set by the viewer). */
  others: (() => Other[]) | null = null;
  foeOf: ((id: string) => Foe | null) | null = null;
  private arrived = false;
  /** 🧠 SMARTMOBS: what its brain (`smart/field.ts`) last told it to do: a new one about four times a second; null: it
   *  lives by its plain mind as before. While the order is "free" that mind picks its patrols, rests and looks. */
  smart: SmartOrder | null = null;
  private smartDone: SmartOrder | null = null;
  private hurry = 0;
  private smartAs = "";
  /** It does what its brain says now (not a click, a scenario or a clip J pressed). */
  get minded() { return !!this.smart && this.auto && !this.mind.held && !this.holding && !this.status.dead && this.state !== "fall"; }
  /** One order acted out with its own clips: fight, go there (creeping, walking, running), or stand and eat, drink, sleep, watch. True: its plain mind waits. */
  private obey(t: number): boolean {
    const o = this.smart!, f = this.fighter, fresh = o !== this.smartDone;
    if (f && (f.air || this.bite || f.phase === "down" || f.phase === "getup" || f.phase === "launched" || f.phase === "strike" || f.phase === "impact")) return true;
    this.smartDone = o;
    if (fresh && o.act === "attack" && o.target) {
      if (this.task?.kind === "fight" && this.foe?.id === o.target) { this.task.left = Math.max(this.task.left, 4); return true; }
      const foe = this.foeOf?.(o.target) ?? null;
      if (foe && !foe.dead() && foe.at()) { this.hurry = 0; this.go("fight", foe, true); this.task!.left = 6; this.why = o.say; this.smartAs = "attack"; return true; }
    }
    if (o.act === "attack" && this.task) return true;
    /* Its brain thought better of the fight. */
    if (this.task) { this.task = null; this.foe = null; this.fighter = null; this.scene = ""; this.fightPhase = ""; this.restNow(1); }
    if (o.act === "free") { if (this.smartAs) { this.smartAs = ""; this.hurry = 0; this.mind.left = 0; this.why = ""; } if (o.say) this.why = o.say; return false; }
    if (o.say) this.why = o.say;
    const to = o.via ?? o.goal, names = () => this.clips.map((c) => c.name);
    if (o.pace !== "still" && to && Math.hypot(to[0] - this.base.x, to[1] - this.base.z) > Math.max(0.6, this.radius * 0.5)) {
      const hurry = o.pace === "run" ? 2 : o.pace === "creep" ? 0.6 : 1;
      if (this.state !== "move" || this.hurry !== hurry) { this.hurry = hurry; if (!this.walkTo(to[0], to[1])) this.restNow(5); }
      else if (fresh) this.target = [to[0], to[1]];
      this.smartAs = "go";
      return true;
    }
    this.hurry = 0;
    /* Standing: the clip that goes with it, once or round and round; its body turned to what it watches. */
    const as = o.act === "drink" && /^lifts/.test(o.say) ? "look" : o.act;
    if (this.smartAs !== as || this.state === "move" || (this.state === "rest" && (as === "eat" || as === "drink") && clipFor("eat", names()))) {
      const eat = as === "eat" || as === "drink" ? clipFor("eat", names()) : null, roar = as === "roar" && this.smartAs !== "roar" ? names().find((n) => /roar|trumpet|bellow|howl|threat/i.test(n) && groundClip(n)) ?? null : null;
      if (eat || roar) { this.state = "act"; this.target = null; this.setBase((eat ?? roar)!, true); }
      else if (this.state !== "rest" || this.smartAs !== as) this.restNow(1e9, as === "sleep" ? clipFor("sleep", names()) ?? undefined : undefined);
      this.smartAs = as;
    }
    if (o.face) {
      const turn = turnTo(this.heading, Math.atan2(o.face[0] - this.base.x, o.face[1] - this.base.z)), most = Math.min((1.3 * t) / Math.sqrt(this.size), turnRateOf(this.mass) * 0.6 * t);
      /* 🦣 MOTION96: what it watches stands on it (an item opened at its spot): no direction, so it does not spin after the noise. */
      const near = Math.hypot(o.face[0] - this.base.x, o.face[1] - this.base.z) < Math.max(0.8, this.radius);
      if (!near && Math.abs(turn) > 0.12) this.heading += Math.max(-most, Math.min(most, turn));
      this.lookSpot = new THREE.Vector3(o.face[0], this.base.y + 1, o.face[1]);
    } else this.lookSpot = null;
    return true;
  }
  private lookSpot: THREE.Vector3 | null = null;
  private threatSeen = false;
  /** ⚔ FIGHTS: its side of a fight (the engine in `fight.ts`), what it sent out this frame (hits, steps: the viewer
   *  shakes the camera and draws waves), its speed now (heavy ones gain it slowly), and how far to its next footfall. */
  fighter: Fighter | null = null;
  events: FightEvent[] = [];
  private cur = 0;
  private strideLeft = 1;
  private fightPhase = "";

  private constructor(readonly id: string, public name: string, readonly url: string, root: THREE.Object3D, clips: THREE.AnimationClip[], readonly floor: boolean, readonly y: number, seed: number, water = false) {
    this.root = root;
    /* 🦖 BEHAVE: its behaviour sheet; one of the water (a reef crab: J, "shouldnt be able to leave water") is never let out of it. */
    this.sheet = sheetOf(name + " " + url);
    try { this.who = name + " " + decodeURIComponent(url); } catch { this.who = name + " " + url; }
    /* 🌫 SANDREAL3 + 🏙️ CITY96 + runtime footprint safety net (>= 5.5 m non-creature => scenery). */
    const dims = measureFootprint(root);
    const loadedKind = classifyLoaded(name, url, dims, root);
    this.isCityScenery = loadedKind === "scenery";
    this.block = loadedKind === "block";
    this.item = loadedKind !== null;
    if (this.item) this.auto = false;
    this.water = !this.item && (water || this.sheet?.habitat === "water");
    this.breath = new Breath(id);
    clips = mergeParts(clips);
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.r = rng(seed);
    /* A creature is drawn as a shell (J, 1 Dec: no inner box faces when the camera comes near); keep double-sided faces on scenery/items. */
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (!this.item) for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; } });
    if (!this.item) {
      /* 🐺 PACKHUNT: no round boulder, no sculpted wolf among its props. */
      blockProps(root, clips);
      /* J (03:25: "what happened to my spider recolor?"): every spider wears his colours. */
      wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
    }
    let look: THREE.Object3D | null = null;
    root.traverse((o) => { if (!look && /_(root|body)$/i.test(o.name)) look = o; });
    const body: THREE.Object3D = look ?? root.children[0] ?? root;
    const prefix = (body.name.split("_")[0] ?? "").toLowerCase();
    let motion: THREE.Object3D | null = null;
    if (prefix) root.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
    if (!motion) { let o: THREE.Object3D = body; while (o.parent && o.parent !== root) o = o.parent; motion = o; }
    this.motion = THREE.PropertyBinding.sanitizeNodeName((motion as THREE.Object3D).name);
    if (this.item) {
      this.sort = { moves: [], rests: clips.map((c) => c.name), acts: [], speed: {}, dir: {}, once: [], forward: null };
      this.forward = 0;
      this.gaitK = 1;
      this.face = 0;
      this.heading = 0;
      this.body = body;
      this.bend = new Bend(body);
      this.stitch = new Stitch(body);
      this.props = [];
      this.own = { r: Math.max(0.3, Math.max(dims[0], dims[2]) / 2) };
      this.headLook = new HeadLook(body);
      this.mind = new Mind(natureOf(name + " " + url, this.own.r), rng(seed * 7 + 3));
      this.mind.held = true;
      body.traverse((o) => { if (o.name) this.nodes.push(o.name); });
      return;
    }
    /* A clip whose travel climbs (a sleep that goes up the wall into its hammock) is never one it does by itself;
       🕷 SPIDERACT: nor one that tips it onto a wall or ceiling, or moves a prey prop (life.ts `needsPlace`). */
    const san = THREE.PropertyBinding.sanitizeNodeName, propNames = propsOf(root, body).map((o) => san(o.name));
    const reach = Math.max(0.3, new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()).length() * 0.12);
    const facts: ClipFacts[] = clips.map((c) => {
      const f = factsOf(c, this.motion, san(body.name), propNames);
      /* 🧍 C127: nor a climb it has nothing to climb on (a made one, or a person's): `made_climb` was sorted as a REST. */
      if ((f.rise ?? 0) > 1.5 || (climbOf(c.name) && sceneOf(c.name, this.who) === "land")) this.climbs.add(c.name);
      /* 🎞 ANIMAUDIT: its stride along its own nose, and whether it ends where it starts. */
      const a = auditFacts(f, c, this.motion, reach);
      /* 🦖 C129FIGHT: a walk made on the spot is moved at the pace its own feet go. */
      if (!/^made_/i.test(c.name) && /walk|run|trot|gallop|stalk|crawl|roam/i.test(c.name) && Math.hypot(a.travel[0], a.travel[2]) <= 0.3) { const p = footPace(root, c); if (p) return { ...a, stride: p, paced: true }; }
      return a;
    });
    this.sort = sortClips(facts);
    const keep = (list: string[]) => { const k = list.filter((n) => !this.climbs.has(n)); return k.length ? k : list; };
    this.sort.rests = keep(this.sort.rests); this.sort.acts = this.sort.acts.filter((n) => !this.climbs.has(n));
    const nose = this.sort.forward === null ? noseWay(root) : null;
    this.forward = this.sort.forward ?? (nose ? Math.atan2(nose[0], nose[1]) : 0);
    this.gaitK = 0.92 + this.r() * 0.16;
    this.face = this.forward;
    this.heading = this.forward;
    this.body = body;
    this.bend = new Bend(body);
    this.stitch = new Stitch(body);
    this.props = propsOf(root, body);
    for (const p of setPieces(root, body, clips)) p.visible = false;
    this.own = { r: bodyRadius(body, this.props) };
    for (const p of this.props) p.visible = false;
    this.headLook = new HeadLook(body);
    this.mind = new Mind(natureOf(name + " " + url, this.own.r), rng(seed * 7 + 3));
    body.traverse((o) => { if (o.name) this.nodes.push(o.name); });
  }

  /** Reads the file and makes the guest (not yet in a scene). */
  static async load(id: string, name: string, url: string, opts: { floor: boolean; y: number; water?: boolean }): Promise<Guest> {
    /* 🪶 LIGHTMOBS: its light body (same parts, clips and look) when it has one. */
    const gltf = await loadBody(new GLTFLoader(), url);
    const seed = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
    /* 🕷 MOBSET: the species' whole movement set (borrowed from a same-rig sibling, else made). */
    /* 💍 ITEMFIX + runtime footprint safety net: scenery, items, blocks, and oversized non-creature GLBs skip fillClips completely (ZERO made_eat/made_sleep/made_walk!). */
    const dims = measureFootprint(gltf.scene);
    const loadedKind = classifyLoaded(name, url, dims, gltf.scene);
    const skipFill = loadedKind !== null || isStaticPropOrStructure(name) || isStaticPropOrStructure(fileOf(url));
    const ownClips = mergeParts(gltf.animations ?? []);
    const clips = skipFill ? ownClips : await fillClips(url, gltf.scene, ownClips).catch(() => ownClips);
    const g = new Guest(id, name, url, gltf.scene, clips, opts.floor, opts.y, seed, !!opts.water);
    if (!g.item) g.measureSwims();
    if (g.isCityScenery) {
      const ambient = clips.find((c) => /(^|[_ .-])(idle|ambient|loop|rest)([_ .-]|$)/i.test(c.name)) ?? clips[0];
      if (ambient) g.hold(ambient.name);
    } else if (g.item) {
      const idle = clips.find((c) => /(^|[_ .-])(idle|rest)([_ .-]|$)/i.test(c.name));
      if (idle) g.hold(idle.name);
    } else {
      g.restNow(1 + g.r() * 2);
    }
    g.mixer.update(0);
    g.lift = -footGap(g.root, g.body, g.props);
    if (!g.item) g.measureTall();
    g.weigh();
    if (g.block) g.blockSize();
    return g;
  }

  /** 💍 ITEMFIX: a block is one block big, whatever size its file is. */
  private blockSize() {
    this.mixer.stopAllAction();
    this.root.scale.setScalar(1); this.root.quaternion.identity(); this.root.updateMatrixWorld(true);
    const s = new THREE.Box3().setFromObject(this.root).getSize(new THREE.Vector3()), long = Math.max(s.x, s.y, s.z);
    if (long > 1e-4) this.setSize(1 / long);
    this.heading = this.face;
  }
  /** 💍 ITEMFIX: the block cell it fills, as the play layer counts them (x, y, z of its lowest corner). */
  cell(): [number, number, number] { return [Math.floor(this.base.x), Math.round(this.base.y), Math.floor(this.base.z)]; }
  /** 💍 ITEMFIX: a block sits square in its cell on the ground and does nothing else. */
  private stillBlock(ground: (x: number, z: number) => number | null) {
    const x = Math.floor(this.base.x) + 0.5, z = Math.floor(this.base.z) + 0.5, g = ground(x, z);
    this.base.set(x, g === null ? this.base.y : Math.round(g), z);
    this.state = "rest"; this.target = null; this.task = null;
    this.root.position.copy(this.base); if (this.floor) this.root.position.y += this.lift * this.size;
    this.root.quaternion.identity();
    this.root.updateMatrixWorld(true);
  }

  /** Its radius on the ground (half its longer side), at its size now. */
  get collisionHeight() { return this.restTall > 0 ? this.restTall * this.size : 2 * this.radius; }
  get radius() { return this.own.r * this.size; }

  setSize(f: number) { if (!Number.isFinite(f) || f <= 0) return; this.size = Math.max(0.05, f); this.root.scale.setScalar(this.size); this.weigh(); }
  private r0: number | null = null;
  /** 🐂 SANDLAB (J, 9 Dec: "hitbox"): its hit radius against its body's own (1 = as measured); a number sets it. */
  hitbox(k?: number): number {
    if (this.r0 === null) this.r0 = this.own.r;
    if (k !== undefined && isFinite(k)) { this.own.r = this.r0 * Math.max(0.2, Math.min(4, k)); this.weigh(); }
    return Math.round((this.own.r / this.r0) * 100) / 100;
  }
  /** 🐂 SANDLAB (J: "swap relevant animations"): the clip it uses first for walking, resting or acting. */
  prefer(role: "moves" | "rests" | "acts", name: string): boolean {
    if (!this.clips.some((c) => c.name === name)) return false;
    const l = this.sort[role], i = l.indexOf(name);
    if (i >= 0) l.splice(i, 1);
    l.unshift(name);
    return true;
  }
  /** Its clips for walking, resting and acting, first used first. */
  roles(): { moves: string[]; rests: string[]; acts: string[] } { return { moves: [...this.sort.moves], rests: [...this.sort.rests], acts: [...this.sort.acts] }; }
  /** ⚔ FIGHTS: its mass (from its size: radius cubed) and so its health; a hurt one keeps its share. */
  get mass() { return massOf(this.radius); }
  private weigh() {
    /* ⚔ FIGHTS 2: its Minecraft mob's health (mc.ts), in half-hearts. */
    const max = mcStatsFor(this.name + " " + this.url, this.radius).health, share = this.status.maxHp ? this.status.hp / this.status.maxHp : 1;
    this.status.maxHp = max; this.status.hp = this.status.dead ? 0 : Math.max(1, Math.round(max * share));
  }
  /** Its forward speed now (blocks/s): the rings' "can be heard" grows with it. */
  speedNow() { return this.fighter ? Math.abs(this.fighter.speed) : this.state === "move" ? this.cur : 0; }

  /** Swims (off the ground, in mid water) rather than walking the bed. */
  private get swims() { return (this.water && !this.floor) || swimsHere(this.sort.moves, !!this.groundFn && this.inWater(this.groundFn)); }
  /** The water's depth where it is (0 on dry land). */
  private depthAt(x: number, z: number, ground: (x: number, z: number) => number | null): number {
    const top = this.wet?.water(x, z) ?? null, g = ground(x, z);
    return top === null || g === null ? 0 : top - g;
  }
  inWater(ground: (x: number, z: number) => number | null) { return this.depthAt(this.base.x, this.base.z, ground) > Math.max(1, Math.min(3, this.radius * 0.4)); }
  /** How deep the water must be for it to swim there (a megalodon wants more than a fish). 🐾 MOBWALK: a creature of
   *  the water wants its whole resting body under the top (the kraken stands 18 blocks: it was let into 4-deep water). */
  private get deepNeed() { return this.water && this.restTall > 0 ? depthFor(this.restTall * this.size) : Math.max(2, Math.min(4, this.radius * 0.5)); }
  /** 🐾 MOBWALK: the water it needs (the sandbox sets it out where the water is this deep). */
  get needDepth() { return this.deepNeed; }
  /** 🐾 MOBWALK: how tall it stands at rest at size 1 (measured when it loads; 0 = not measured). */
  private restTall = 0;
  /** 🐾 MOBWALK: measures how tall it stands at rest (the middle of its rests, each at its tallest), at size 1, once when
   *  it loads (tests call it after building one by hand). A show of its arms taller than that (the kraken's slam) dips
   *  into the bed where it must, never out of the water. The pose drawn next frame is its own again. */
  measureTall() {
    const m = new THREE.AnimationMixer(this.root), k = Math.max(1e-6, this.root.scale.y), hs: number[] = [];
    for (const n of this.sort.rests) {
      const c = this.inPlaceOf(n); if (!c) continue;
      const a = m.clipAction(c).play(); let h = 0;
      for (const f of [0, 0.25, 0.5, 0.75]) { m.setTime(c.duration * f); this.root.updateMatrixWorld(true); h = Math.max(h, bodyTall(this.root, this.body, this.props) / k); }
      a.stop(); m.uncacheAction(c); hs.push(h);
    }
    m.uncacheRoot(this.root);
    hs.sort((a, b) => a - b);
    if (!hs.length) { this.root.updateMatrixWorld(true); hs.push(bodyTall(this.root, this.body, this.props) / k); }
    this.restTall = hs[Math.floor(hs.length / 2)]!;
  }
  /** A walker with no swim stays out of water deeper than its knees. */
  get keepsDry() { return !this.water && !this.sort.moves.some((n) => SWIM.test(n)); }

  /** Stands it at a spot (the ground found there when it walks on the floor; mid water when it swims). */
  place(x: number, z: number, ground: (x: number, z: number) => number | null) {
    const g = ground(x, z);
    this.base.set(x, this.floor ? g ?? this.y : this.swimY(x, z, ground) ?? this.y, z);
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
  }
  /** The height a swimmer keeps over a spot: the middle of the water, its body clear of the bed and the surface. */
  private swimY(x: number, z: number, ground: (x: number, z: number) => number | null): number | null {
    const top = this.wet?.water(x, z) ?? null, g = ground(x, z);
    if (top === null || g === null) return null;
    const half = Math.min(this.radius * 0.35, (top - g) / 2);
    /* 🥊 CONTACT: in a fight it swims at its foe's height (down to a crab on the bed), so its jaw can really reach it. */
    const foe = this.task?.kind === "fight" ? this.foe?.at() : null, want = foe ? foe.y + Math.min(1, this.foe!.radius() * 0.4) : g + (top - g) * 0.45;
    return Math.max(g + half + 0.3, Math.min(top - half - 0.3, want));
  }
  /** Its lowest foot's height above the ground under it now (tests: 0 = standing on it). */
  feet(ground: (x: number, z: number) => number | null): number | null {
    if (!this.floor) return null;
    /* 🪂 SANDGROUND: against the ground under its low parts (its feet), not under its middle */
    return standGap(this.root, this.body, this.props, ground);
  }

  private inPlaceOf(name: string): THREE.AnimationClip | null {
    const c = this.clips.find((x) => x.name === name);
    if (!c) return null;
    if (!this.inPlace.has(name)) {
      const k = c.clone();
      const turn = c.tracks.find((t) => t.name === `${this.motion}.quaternion`);
      k.tracks = k.tracks.filter((t) => t.name !== `${this.motion}.quaternion`).map((t) => {
        if (t.name !== `${this.motion}.position`) return t;
        /* In place: no travel and (🌊 SIMVIEW3) no climb either, so a sleep clip never lifts it into the air.
           🎞 ANIMAUDIT: a move keeps the file's own surge and sway about its steady line (`inPlaceTravel`). */
        const nt = t.clone(); nt.values = this.sort.moves.includes(name) && !this.climbs.has(name) ? strideOf(t.times, t.values, turn?.times, turn?.values).sway : inPlaceTravel(t.times, t.values, false, this.climbs.has(name)); return nt;
      });
      this.inPlace.set(name, k);
    }
    return this.inPlace.get(name)!;
  }

  /** 🌫 SANDREAL: the clip for playing round and round: its end eased back onto its start where they differ (`mendLoop`). */
  private looped = new Map<string, THREE.AnimationClip>();
  private loopOf(name: string): THREE.AnimationClip | null {
    const c = this.inPlaceOf(name);
    if (!c) return null;
    let k = this.looped.get(name);
    if (!k) { k = mendLoop(c, blendTime(this.radius), (n, d, t) => new THREE.AnimationClip(n, d, t)); this.looped.set(name, k); }
    return k;
  }

  private setBase(name: string, once = false) {
    const clip = once ? this.inPlaceOf(name) : this.loopOf(name);
    if (!clip) return;
    const next = this.mixer.clipAction(clip);
    /* 🌫 SANDREAL (J, 10 Dec: "animations swap abruptly"): one clip blends into the next over a time that fits its size,
       each from the weight it has now (`blend.ts`); the clip it is already looping carries on where it is (picked again
       it used to jump back to its first frame). */
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    blendInto(next, (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.slice(), blendTime(this.radius, once ? clip.duration : undefined), once);
    /* 🦖 C129FIGHT: a loop is joined at its own spot, so two of a kind never step together. */
    if (!once && this.action !== next) next.time = this.r() * clip.duration;
    this.action = next;
    this.baseName = name;
    if (!climbOf(name)) this.scenery.hide();
  }

  private restNow(seconds?: number, name?: string) {
    if (this.isCityScenery) { this.state = "rest"; this.target = null; this.cur = 0; return; }
    const r = name ?? pick(this.r, this.sort.rests);
    this.state = "rest"; this.target = null; this.cur = 0;
    this.restLeft = seconds ?? restBy(this.status.mood, restFor(this.r));
    /* 🎞 ANIMAUDIT: a rest whose end is not its start (a constrict, a shed) plays once and holds its last pose. */
    if (r) this.setBase(r, this.sort.once.includes(r));
  }

  /** Its moves that fit where it is: swims in water, walks on land (J: "a swimming clip never plays on land"). */
  private movesHere(ground: ((x: number, z: number) => number | null) | null): string[] {
    const all = this.sort.moves, swim = all.filter((n) => SWIM.test(n)), walk = all.filter((n) => !SWIM.test(n));
    /* 🦑 CREATURESIM: a creature of the sea bed only swims with a pose that fits the water here (the kraken's jet is 35
       blocks tall, the sea 3 to 29 deep): else it crawls the bed. */
    if (this.swims && this.floor && this.water && ground && walk.length) { const fit = this.fitting(swim, ground); return fit.length ? fit : walk; }
    if (this.swims) return swim.length ? swim : all;
    const wet = ground ? this.inWater(ground) : false;
    return wet ? (swim.length ? swim : walk) : walk;
  }
  /** 🦑 CREATURESIM: how tall each swim stands it (at size 1, in place), measured once when it loads. */
  private tall = new Map<string, number>();
  private measureSwims() {
    const m = new THREE.AnimationMixer(this.root), box = new THREE.Box3();
    for (const n of this.sort.moves.filter((x) => SWIM.test(x))) {
      const c = this.inPlaceOf(n); if (!c) continue;
      const a = m.clipAction(c).play(); let h = 0;
      for (const f of [0, 0.25, 0.5, 0.75]) { m.setTime(c.duration * f); box.makeEmpty(); for (const b of partBoxes(this.root, this.body, this.props)) box.union(b); if (!box.isEmpty()) h = Math.max(h, (box.max.y - box.min.y) / Math.max(1e-6, this.root.scale.y)); }
      a.stop(); m.uncacheAction(c); this.tall.set(n, h);
    }
    m.uncacheRoot(this.root);
  }
  /** The swims whose pose fits the water where it is now. */
  private fitting(swims: string[], ground: (x: number, z: number) => number | null): string[] {
    const d = this.depthAt(this.base.x, this.base.z, ground);
    return swims.filter((n) => (this.tall.get(n) ?? 0) * this.size <= d * 0.95);
  }
  private groundFn: ((x: number, z: number) => number | null) | null = null;

  /** Walks to a spot over the ground with its slowest move (J, 0g: "click on the floor and it will travel to it"). */
  walkTo(x: number, z: number, move?: string) {
    if (this.status.dead || this.state === "fall" || this.isCityScenery || this.item) return false;
    /* A creature of the water goes to the water nearest the spot: never onto land. */
    if (this.water && this.wet && this.wet.water(x, z) === null) { const w = this.wet.nearest(x, z, this.deepNeed); if (!w) return false; [x, z] = w; }
    const fast = fastMove(this.status.mood) || !!this.task || this.hurry > 1;
    /* 🏃 MOBMOVE (J: "its speed should be depending on distance"): a swimmer not told which swim picks it by how far. */
    const swim = !move && this.swims ? swimFor(this.movesHere(this.groundFn), this.sort.speed, Math.hypot(x - this.base.x, z - this.base.z)) : null;
    const m = move ?? swim?.move ?? moveFor(this.movesHere(this.groundFn), this.sort.speed, fast);
    if (!m) { this.target = null; return false; }
    this.state = "move"; this.speed = (swim?.speed ?? this.sort.speed[m] ?? 1) * speedBy(this.status.mood) * (this.task || this.hurry > 1 ? 1.25 : this.hurry > 0 && this.hurry < 1 ? this.hurry : 1); this.target = [x, z];
    if (this.baseName !== m || this.action?.loop !== THREE.LoopRepeat) this.setBase(m);
    return true;
  }

  setMood(m: Mood) { this.status.mood = m; this.mind.mood = m; if (m === "enraged" && (this.mind.action === "rest" || this.mind.action === "sleep") && !this.mind.held) this.mind.left = 0; if (this.state === "rest") this.restLeft = Math.min(this.restLeft, restBy(m, 3)); this.actLeft = Math.min(this.actLeft, actBy(m, 4)); }

  /**
   * A hit (J: "instant damage … like in game"): its hurt clip once; at no health its death clip, then it lies still.
   * 🌊 SIMVIEW3: on one part of its body (J: "getting hurt in specific area"): that part alone flashes red.
   */
  hurt(by = 4, part?: string, blow?: Blow): boolean {
    if (this.status.dead || this.isCityScenery || this.item) return false;
    this.flash(part);
    this.mind?.feel("hit");
    /* 🦖 C129FIGHT (J: "hed be dead by this many bullets"): every round counts. The game's half second of safety after a
       hit is for teeth and claws; it threw away most of a burst. */
    const shot = blow?.from === "you";
    if (shot && by < 1e5) by *= YOUR_HIT;
    /* ⚔ FIGHTS: the blow's knockback and stagger land on its fighter; struck while not fighting, it turns on the one
       that hit it (or runs, when it is the more afraid). */
    if (blow?.hit) {
      const foe = this.foeOf?.(blow.from) ?? null;
      /* 🎬 MOBMOVE2: a blow that throws it takes it off whatever else it was doing: it must fly and land. */
      if (!this.fighter && foe && (!this.task || blow.hit.launch)) {
        const n = this.mind.now() as Record<string, number>;
        const scared = !blow.hit.launch && (n.fear ?? 0) > 0.6 && (foe.radius() > this.radius * 1.3);
        this.go(scared ? "flee" : "fight", foe, true);
        this.why = scared ? `hit by ${blow.from}: running` : `hit by ${blow.from}: fighting back`;
      }
      if (shot && this.mass > blow.hit.mass) { /* too heavy for a bullet to stop */ }
      else if (this.fighter) { this.fighter.hp = this.status.hp; if (shot) this.fighter.inv = 0; takeHit(this.fighter, shot ? { ...blow.hit, damage: by } : blow.hit); by = this.fighter.lastTaken; if (by <= 0) return false; }
      else { this.base.x += blow.hit.dir[0] * blow.hit.knock * 0.25; this.base.z += blow.hit.dir[1] * blow.hit.knock * 0.25; }
    }
    const killed = hit(this.status, by);
    if (this.fighter) this.fighter.hp = this.status.hp;
    if (killed) { const h = blow?.hit; this.die(h ? [h.dir[0] * h.knock * this.mass * 0.3, this.mass * 0.5, h.dir[1] * h.knock * this.mass * 0.3] : undefined); return true; }
    const h = clipFor("hurt", this.clips.map((c) => c.name));
    if (h && !this.task) { this.state = "act"; this.target = null; this.setBase(h, true); }
    return false;
  }
  /** True while asleep, eating or drinking — unable to dodge an incoming strike. */
  get unaware(): boolean {
    return this.scene === "sleep" || this.scene === "eat" || this.smartAs === "sleep" || this.smartAs === "eat" || this.smartAs === "drink" || /^(sleeping|eating)\b/i.test(this.why);
  }
  /** ⚔ FIGHTS: it saw a strike coming and hopped aside. */
  dodge(from: { x: number; z: number }) {
    if (this.unaware) return;
    if (this.fighter) takeDodge(this.fighter, from, this.r);
    else if (!this.status.dead && !this.item) {
      /* Not in a fight of its own, so nothing carries a push: it steps aside here. It stood still while the blow was thrown away. */
      const nx = this.base.x - from.x, nz = this.base.z - from.z, n = Math.max(1e-6, Math.hypot(nx, nz)), side = this.r() < 0.5 ? 1 : -1, hop = Math.min(2, 0.4 + this.radius * 0.5);
      this.base.x += ((-nz / n) * side + (nx / n) * 0.3) * hop; this.base.z += ((nx / n) * side + (nz / n) * 0.3) * hop;
    }
    this.why = "dodged";
  }
  private flash(part?: string) {
    this.unflash();
    const red = (RED ??= new THREE.MeshStandardMaterial({ color: "#ff2a2a", emissive: "#a00000", roughness: 0.6 }));
    this.root.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (part) { let on = false; for (let p: THREE.Object3D | null = m; p && p !== this.root; p = p.parent) if (inPart(p.name, part)) { on = true; break; } if (!on) return; }
      this.reds.push(m);
      flashPart(m, red);
    });
    this.redLeft = 0.45;
  }
  private unflash() { for (const m of this.reds) unflashPart(m); this.reds = []; }

  private die(push?: [number, number, number]) {
    this.state = "dead"; this.target = null; this.task = null; this.foe = null; this.fighter = null;
    this.scenery.hide(); /* the ragdoll's frames never reach `keepFeetUp`, so its trunk stayed up */
    /* 🦖 BEHAVE (J: "I need proper dead physics"): it goes limp from the pose it died in and falls by physics (`ragdoll.ts`); its
       death clip only while the engine loads, or if it cannot. */
    if (this.groundFn && !this.ragging && !this.rag) {
      this.ragging = true;
      const fall = ++this.fallId;
      const ground = this.groundFn, water = this.wet?.water ?? null, dens = this.sheet?.habitat === "water" ? 1.6 : 0.95;
      /* Its clip is left where it was (not stopped: a stopped clip snaps the parts back to the file's pose); the mixer is no longer run. */
      void Ragdoll.start(this.id, this.root, this.body, this.props, ground, water, { density: dens, push }).then((r) => { if (fall !== this.fallId || this.state !== "dead") { r.cancel(); return; }
        this.ragging = false;
        if (r.failed) { this.ragging = false; this.topple = 0.0001; this.why = "dead (no physics: " + r.failed + ")"; } else this.rag = r; });
      return;
    }
    const d = deathClip(this.clips.map((c) => c.name));
    if (d) this.setBase(d, true); else { this.mixer.stopAllAction(); this.action = null; this.baseName = ""; this.topple = 0.0001; }
  }

  revive() { this.fallId++; this.rag?.undo(); this.rag = null; this.ragging = false; revive(this.status); this.fighter = null; this.topple = 0; this.scene = ""; this.task = null; this.foe = null; this.mind.held = false; this.mind.left = 0; this.restNow(2); }

  /** The pane's parts of its body a hit can land on. */
  parts(): string[] { return bodyParts(this.nodes); }

  /**
   * 🌊 SIMVIEW3: a scenario button of its pane (`scenes.ts`). Fight, chase and flee need the creature to go for (the
   * viewer hands the nearest); the others it acts out where it is, then it carries on by itself.
   */
  doScene(s: Scene, opts: { part?: string; foe?: Foe | null } = {}) {
    if (this.isCityScenery || this.item) return;
    const names = this.clips.map((c) => c.name);
    if (s !== "die" && this.status.dead) this.revive();
    this.scene = s;
    this.mind.held = true; this.mind.left = Math.max(this.mind.left, 6);
    switch (s) {
      case "die": if (!this.status.dead) { this.flash(); this.status.hp = 0; this.status.dead = true; this.die(); } this.why = "you pressed Dying"; return;
      case "hurt": this.hurt(4, opts.part); this.why = `hit on the ${(opts.part ?? "body").toLowerCase()}`; return;
      case "fall": {
        const g = this.groundFn?.(this.base.x, this.base.z) ?? this.base.y;
        this.fallFrom = g + FALL_FROM; this.base.y = this.fallFrom; this.vy = 0; this.state = "fall"; this.target = null; this.task = null;
        const r = pick(this.r, this.sort.rests); if (r) this.setBase(r);
        this.why = `dropped from ${FALL_FROM} blocks`;
        return;
      }
      case "eat": { const c = clipFor("eat", names); if (c) { this.state = "act"; this.target = null; this.setBase(c, true); } else this.restNow(5); this.why = "eating"; return; }
      case "sleep": { const c = clipFor("sleep", names); this.restNow(14, c ?? undefined); this.why = "sleeping"; return; }
      case "fight": case "chase": case "flee":
        if (!opts.foe) { this.why = "no one near to " + s; this.scene = ""; return; }
        this.go(s, opts.foe); return;
    }
  }

  /** J (03:28: "if i click on something while on its pane it should attack and try to kill it"): it goes for a creature. */
  go(kind: "fight" | "chase" | "flee", foe: Foe, byMind = false) {
    if (this.status.dead || this.isCityScenery || this.item || foe.id === this.id) return;
    this.mind.held = !byMind;
    this.foe = foe; this.task = { kind, left: kind === "fight" ? 60 : kind === "chase" ? 14 : 9 }; this.scene = kind; this.strikeLeft = 0;
    if (kind === "fight") {
      const n = this.mind.now() as Record<string, number>;
      this.fighter = makeFighter({ id: this.id, name: this.name + " " + this.url, x: this.base.x, z: this.base.z, heading: this.heading, r: this.radius, walk: this.walkTop(), hp: this.status.hp, maxHp: this.status.maxHp, fear: n.fear ?? 0.2, anger: Math.max(0.45, n.aggression ?? 0.5) }, this.r);
      this.fighter.speed = this.state === "move" ? this.cur : 0;
      this.fightPhase = "";
    } else this.fighter = null;
    this.why = kind === "fight" ? `going for ${foe.id}` : kind === "chase" ? `chasing ${foe.id}` : `fleeing ${foe.id}`;
    if (!this.sort.moves.length) this.why += " (it has no walking clip: it strikes only what comes into reach)";
  }

  /** A clip pressed in its pane: a move sets off somewhere, a rest rests, anything else plays once and it carries on. */
  /** 🧰 SANDPANELS: the clip J plays on a loop where it stands (its mind and walking off are off meanwhile), or "". */
  holding = "";
  /** 🧰 SANDPANELS (J: "I need a way for my animations to be properly playable in the sandbox"): one clip on a loop, from its start, where it stands, until `letLive`. */
  hold(name: string) {
    if (!this.clips.some((x) => x.name === name) || this.status.dead) return;
    this.holding = name; this.auto = false; this.mind.held = true; this.task = null; this.pressed = name; this.why = "you are playing " + name;
    this.state = "rest"; this.target = null; this.cur = 0; this.restLeft = Infinity;
    /* 🌫 SANDREAL (J, 10 Dec: "animations swap abruptly"): the clip you press blends in from what it was doing. It was
       reset after the blend was set, which drops the blend: the new clip came in at full weight on one frame (in Node,
       Godzilla's tail moved 5.9 blocks on that frame, 0.2 a frame after it). Pressed again, it starts over, blended. */
    this.setBase(name);
    if (this.action) this.action.time = 0;
  }
  /** 🧰 SANDPANELS: the held clip lets go; it lives on its own again. */
  letLive() {
    if (!this.holding) return;
    if (this.isCityScenery || this.item) return;
    this.holding = ""; this.auto = true; this.mind.held = false;
    this.restNow(1);
  }

  play(name: string) {
    if (this.isCityScenery || this.item) { this.hold(name); return; }
    const c = this.clips.find((x) => x.name === name);
    if (!c || this.status.dead) return;
    /* A clip you press overrides its mind for that one thing (it picks again when it is done). */
    this.mind.held = true; this.why = "you pressed " + name; this.pressed = name;
    if (this.sort.moves.includes(name)) {
      /* A swim pressed on land: it goes to the nearest water first, then swims (J: "when swimming it needs to be placed in water"). */
      if (SWIM.test(name) && !this.water && this.groundFn && !this.inWater(this.groundFn) && this.wet) {
        const w = this.wet.nearest(this.base.x, this.base.z, 1.5);
        if (w) { const walk = this.movesHere(this.groundFn)[0]; this.then = name; this.walkTo(w[0], w[1], walk); this.why = "going to the water to swim"; }
        return;
      }
      const [x, z] = this.wanderSpot(); this.walkTo(x, z, name); return;
    }
    const kind = kindOf({ name, duration: c.duration, travel: [0, 0, 0] });
    if (this.sort.rests.includes(name) && kind !== "act") { this.restNow(8, name); return; }
    this.state = "act"; this.target = null;
    this.setBase(name, true);
  }

  /** Somewhere to wander: water spots only for a creature of the water. */
  private wanderSpot(free = false): [number, number] {
    /* 🦖 BEHAVE: with a sheet it walks its patrol, stop after stop (a nest at the end of each round), never a random spot. */
    if (this.sheet && !free && this.sort.moves.length) {
      const ok = (x: number, z: number) => this.onLand(x, z) && (!this.wet || !this.groundFn || mayBe(this.sheet!.habitat, this.depthAt(x, z, this.groundFn), this.deepNeed, !this.keepsDry));
      this.patrol ??= new Patrol(this.base.toArray(), this.radius, this.sheet, this.r, ok);
      /* A stop not yet reached stays its goal (a fresh choice of "patrol" does not skip it). */
      const g = this.patrolGoal;
      if (g && Math.hypot(g[0] - this.base.x, g[1] - this.base.z) > Math.max(1.2, this.radius * 0.6) && ok(g[0], g[1])) return g;
      for (let k = 0; k < this.patrol.stops.length; k++) { const s = this.patrol.next(); if (ok(s[0], s[1])) { this.patrolGoal = s; return s; } }
    }
    const reach = Math.max(6, this.radius * 4);
    for (let k = 0; k < 8; k++) {
      const s = wanderTo(this.r, this.base.toArray(), this.base.toArray(), { min: [-1e4, -1e4, -1e4], max: [1e4, 1e4, 1e4] }, 1, reach);
      if (!this.onLand(s[0], s[1])) continue;
      if (!this.wet || !this.groundFn) return s;
      const d = this.depthAt(s[0], s[1], this.groundFn);
      if (this.water ? d >= this.deepNeed : !this.keepsDry || d < 0.5) return s;
    }
    /* 🐾 MOBWALK: no water deep enough for all of it anywhere near: the deepest it finds will do (the bed takes the rest). */
    return this.water ? this.wet?.nearest(this.base.x, this.base.z, this.deepNeed) ?? this.wet?.nearest(this.base.x, this.base.z, Math.max(2, Math.min(4, this.radius * 0.5))) ?? [this.base.x, this.base.z] : [this.base.x, this.base.z];
  }

  /** 🪂 SANDGROUND: is all of it on the land at a spot? */
  private onLand(x: number, z: number): boolean { return !this.pastEdge || this.pastEdge(x, z) <= 0; }
  /** 🪂 SANDGROUND: a step that takes it further past the land's edge is not taken (one already out may come back). */
  private stepOff(x: number, z: number): boolean {
    if (!this.pastEdge) return false;
    const to = this.pastEdge(x, z);
    return to > 0 && to > this.pastEdge(this.base.x, this.base.z) - 1e-6;
  }

  /** What it notices round it now: smaller ones to hunt, bigger hunters near, its own kind. */
  private sense(): Sense {
    /* 🧠 SMARTMOBS: prey, danger and its own kind are its brain's business; the plain mind only fills the quiet. */
    if (this.smart) { const n = this.clips.map((c) => c.name); return { prey: false, threat: false, kin: false, canEat: !!clipFor("eat", n), canSleep: this.sort.rests.length > 0, canMove: this.sort.moves.length > 0 }; }
    const list = (this.others?.() ?? []).filter((o) => !o.dead && o.id !== this.id);
    const me = this.radius, near = (o: Other, d: number) => Math.hypot(o.at.x - this.base.x, o.at.z - this.base.z) < d;
    const kind = (n: string) => (n.split(/[_\s-]/)[0] ?? "").replace(/\d+/g, "").toLowerCase();
    const threat = list.some((o) => o.hunter > 0.5 && o.radius > me * 1.5 && near(o, 14 + o.radius * 2));
    if (threat && !this.threatSeen) this.mind.feel("threat");
    this.threatSeen = threat;
    const names = this.clips.map((c) => c.name);
    return {
      prey: list.some((o) => o.radius < me * 1.3 && near(o, 60)), threat, kin: list.some((o) => kind(o.name) === kind(this.name) && near(o, 80)),
      canEat: !!clipFor("eat", names), canSleep: this.sort.rests.length > 0, canMove: this.sort.moves.length > 0,
    };
  }

  /** Acts out what its mind picked, with its own clips (J: "no clip plays without a reason from the mind"). */
  private enact(c: Choice) {
    const names = this.clips.map((x) => x.name);
    this.why = c.why; this.lookSpot = null;
    const list = (this.others?.() ?? []).filter((o) => !o.dead && o.id !== this.id);
    const dist = (o: Other) => Math.hypot(o.at.x - this.base.x, o.at.z - this.base.z);
    const nearestBy = (ok: (o: Other) => boolean) => list.filter(ok).sort((a, b) => dist(a) - dist(b))[0] ?? null;
    switch (c.action) {
      case "wander": { const [x, z] = this.wanderSpot(); if (!this.walkTo(x, z)) this.restNow(c.seconds); return; }
      case "explore": {
        const [x, z] = this.wanderSpot(true);
        const k = 2.2, tx = this.base.x + (x - this.base.x) * k, tz = this.base.z + (z - this.base.z) * k;
        const okHere = !this.wet || !this.groundFn || (this.water ? this.depthAt(tx, tz, this.groundFn) >= this.deepNeed : !this.keepsDry || this.depthAt(tx, tz, this.groundFn) < 0.5);
        if (!this.walkTo(okHere ? tx : x, okHere ? tz : z)) this.restNow(c.seconds);
        return;
      }
      case "rest": this.restNow(c.seconds); return;
      case "sleep": { this.restNow(c.seconds, clipFor("sleep", names) ?? undefined); return; }
      case "look": {
        this.restNow(c.seconds);
        const a = this.r() * Math.PI * 2;
        this.lookSpot = new THREE.Vector3(this.base.x + Math.sin(a) * 10, this.base.y + 1, this.base.z + Math.cos(a) * 10);
        return;
      }
      case "eat": { const e = clipFor("eat", names); if (e) { this.state = "act"; this.target = null; this.setBase(e, true); } else this.restNow(c.seconds); this.mind.feel("ate"); return; }
      case "hunt": case "flee": {
        const food = this.sheet?.food ?? [];
        const o = c.action === "hunt" ? nearestBy((x) => food.includes(x.name)) ?? nearestBy((x) => x.radius < this.radius * 1.3 && !x.id.startsWith("prey:")) : nearestBy((x) => x.hunter > 0.5 && x.radius > this.radius * 1.2);
        const foe = o ? this.foeOf?.(o.id) ?? null : null;
        if (!foe) { const [x, z] = this.wanderSpot(); if (!this.walkTo(x, z)) this.restNow(c.seconds); return; }
        this.go(c.action === "hunt" ? "fight" : "flee", foe, true);
        this.why = c.why + ` (${o!.name})`;
        if (this.task) this.task.left = c.seconds;
        return;
      }
      case "follow": {
        const kind = (n: string) => (n.split(/[_\s-]/)[0] ?? "").replace(/\d+/g, "").toLowerCase();
        const o = nearestBy((x) => kind(x.name) === kind(this.name)) ?? nearestBy(() => true);
        if (!o) { this.restNow(c.seconds); return; }
        const d = Math.max(0.1, dist(o)), keep = this.radius + o.radius + 1.5;
        if (d <= keep * 1.2) { this.restNow(c.seconds); return; }
        if (!this.walkTo(o.at.x - ((o.at.x - this.base.x) / d) * keep, o.at.z - ((o.at.z - this.base.z) / d) * keep)) this.restNow(c.seconds);
        return;
      }
    }
  }

  /** Fight, chase or flee: where it heads each frame, and the strikes. */
  private stepTask(t: number) {
    const task = this.task!, foe = this.foe!;
    task.left -= t;
    const at = foe.at();
    if (!at || task.left <= 0 || (task.kind !== "flee" && foe.dead())) { this.task = null; this.foe = null; this.scene = ""; this.why = at && foe.dead() ? `killed ${foe.id}` : ""; this.mind.held = false; this.mind.left = 0; this.restNow(1); return; }
    const dx = at.x - this.base.x, dz = at.z - this.base.z, far = Math.hypot(dx, dz), reach = this.radius + foe.radius() + 0.1;
    if (task.kind === "flee") { const k = 12 / Math.max(0.1, far); this.walkTo(this.base.x - dx * k, this.base.z - dz * k); return; }
    if (task.kind === "chase" && far > reach) { this.walkTo(at.x, at.z); return; }
  }

  /** Its top speed (blocks/s): its fastest move at its size (0: it has no walk, it strikes only what comes to it). */
  private walkTop(): number {
    const m = moveFor(this.movesHere(this.groundFn), this.sort.speed, true);
    /* 🦖 C129FIGHT: with one gait it hurries on that gait (its legs go as much faster). */
    const only = this.sort.moves.filter((n) => !SWIM.test(n)).length < 2 ? 1.6 : 1;
    return m ? strideCadence(this.size, Math.max(0.3, this.sort.speed[m] ?? 1)).speed * speedBy(this.status.mood) * only * this.gaitK : 0;
  }

  /**
   * ⚔ FIGHTS (J: "give me good fights"): one frame of its fight, by the engine (`fight.ts`): approach, circle, wind up,
   * a strike that lands only on contact, knockback by mass, stagger, recover. Its clips follow the phase: the walk at
   * the pace it really moves (feet planted), the strike drawn back slowly then driven, the hurt when staggered.
   */
  private stepFight(t: number, ground: (x: number, z: number) => number | null) {
    const task = this.task!, foe = this.foe!, f = this.fighter!;
    task.left -= t;
    const at = foe.at();
    /* 🎬 MOBMOVE2: a thrown or downed one finishes its fall and gets up before the fight can end. */
    const thrown = !!f.air || f.phase === "down" || f.phase === "getup";
    if (!thrown && (!at || task.left <= 0 || foe.dead())) {
      this.task = null; this.foe = null; this.fighter = null; this.scene = ""; this.mind.held = false; this.mind.left = 0;
      this.why = at && foe.dead() ? `killed ${foe.id}` : ""; if (at && foe.dead()) this.mind.feel("kill");
      this.restNow(1); return;
    }
    const them = foe.fighter?.() ?? { ...makeFighter({ id: foe.id, x: at?.x ?? this.base.x, z: at?.z ?? this.base.z, r: foe.radius(), walk: 0 }), /* a cow or a fish has no dodge of its own, so it is never ready to make one: what touches it lands */ phase: foe.dodge ? "recover" as const : "stagger" as const };
    f.x = this.base.x; f.z = this.base.z; f.r = this.radius; f.mass = this.mass; f.hp = this.status.hp; f.maxHp = this.status.maxHp;
    f.walk = this.walkTop();
    const was = [f.x, f.z];
    /* 🐊 BITEFIGHT: its jaw is in: it holds and rolls, or shakes, instead of fighting on */
    if (this.bite && this.biting(f, them, foe, t)) return;
    /* In small steps, so a slow frame never carries a lunge through the foe (and a hit still needs contact). */
    /* 🧠 SMARTMOBS: at something tiny next to it it does not circle and draw back for a second and a half: it runs it down and snaps. */
    const tiny = this.minded && !f.air && foe.radius() < this.radius * 0.4;
    const n = Math.min(20, Math.ceil(t / 0.04)), out: FightEvent[] = [];
    if (tiny) out.push(...this.snap(f, foe, them, t));
    else for (let k = 0; k < n && f.phase !== "dead"; k++) out.push(...stepFight(f, them, t / n, this.r));
    for (const e of out) {
      this.events.push(e);
      if (e.kind === "hit") {
        const parts = foe.parts?.() ?? [];
        const part = parts.length ? parts[Math.floor(this.r() * parts.length)] : undefined;
        if (foe.hurt(e.damage, { from: this.id, part, hit: e })) { this.events.push({ kind: "death", from: this.id, to: foe.id, at: [e.at[0], e.at[1]] }); }
        this.why = `${e.blocked ? "blocked by" : "hit"} ${foe.id}${part ? " on the " + part.toLowerCase() : ""}`;
        /* 🐊 BITEFIGHT: a croc's or a shark's bite that lands stays in */
        const style = biteStyleOf(`${this.name} ${this.url}`);
        if (style && !e.blocked && !foe.dead() && !this.bite) { this.bite = startBite(style); this.why = `bit ${foe.id}`; }
      } else if (e.kind === "dodge") { foe.dodge?.({ x: f.x, z: f.z }); this.why = `${foe.id} dodged`; }
      else if (e.kind === "whiff") this.why = "missed";
    }
    /* A creature of the water stays in it; a walker stays out of deep water (it is held where it was). */
    if (this.wet && (this.water ? this.depthAt(f.x, f.z, ground) < this.deepNeed * 0.5 : this.keepsDry && this.depthAt(f.x, f.z, ground) > 0.8)) { f.x = was[0]!; f.z = was[1]!; f.vx = f.vz = 0; }
    this.base.x = f.x; this.base.z = f.z; this.heading = f.heading; this.travelled += Math.hypot(f.x - was[0]!, f.z - was[1]!);
    this.state = "act"; this.target = null;
    this.fightClips(f);
  }

  /** 🧠 SMARTMOBS: prey far smaller than itself: straight after it at its run, and a quick bite once its jaws are over it (none when it is not in front of them). */
  private snap(f: Fighter, foe: Foe, them: Fighter, t: number): FightEvent[] {
    const dx = them.x - f.x, dz = them.z - f.z, d = Math.max(1e-6, Math.hypot(dx, dz)), need = f.r + them.r, turn = turnTo(f.heading, Math.atan2(dx, dz));
    f.t -= t; f.charging = false;
    const most = Math.max(0.9, turnRateOf(f.mass)) * t;
    f.heading += Math.max(-most, Math.min(most, turn));
    const out: FightEvent[] = [];
    if (f.phase === "windup") {
      if (f.t <= 0) {
        f.phase = "strike"; f.t = 0.25;
        if (d < need + 1.2 && Math.abs(turn) < 0.7) out.push({ kind: "hit", from: this.id, to: foe.id, at: [them.x, them.z], gap: 0, damage: Math.round(Math.max(1, f.mc.damage) * TUNE.damage * damageBy(this.id) * 100) / 100, knock: 1.5, dir: [dx / d, dz / d], mass: f.mass, speed: Math.abs(f.speed), blocked: false });
        else out.push({ kind: "whiff", from: this.id, to: foe.id, at: [f.x + (dx / d) * f.r, f.z + (dz / d) * f.r] });
      }
    } else if (f.phase === "strike") { if (f.t <= 0) { f.phase = "recover"; f.t = 0.5; } }
    else if (f.phase === "recover") { if (f.t <= 0) f.phase = "approach"; }
    else { f.phase = "approach"; if (d < need + 0.5 && Math.abs(turn) < 0.5) { f.phase = "windup"; f.t = 0.25; } }
    const want = f.phase === "recover" ? 0 : d < need * 0.8 ? 0 : f.walk * (Math.abs(turn) > 1 ? 0.4 : 1), acc = Math.max(4, accelOf(f.mass)) * t;
    f.speed += Math.max(-acc * 2, Math.min(acc, want - f.speed));
    f.x += Math.sin(f.heading) * f.speed * t; f.z += Math.cos(f.heading) * f.speed * t;
    return out;
  }

  /** 🐊 BITEFIGHT: the bite it is in now (`bite.ts`), and the tears it made (tests). */
  private bite: Bite | null = null;
  bites: { kind: string; damage: number; to: string }[] = [];
  /** 🐊 BITEFIGHT: one step of its bite: tears to the held one, its roll and head shake drawn, its clip. False when it let go. */
  private biting(f: Fighter, them: Fighter, foe: Foe, t: number): boolean {
    const b = this.bite!;
    const s = stepBite(b, { mass: f.mass, damage: f.mc.damage }, { mass: them.mass }, t, this.r);
    const dx = them.x - f.x, dz = them.z - f.z, n = Math.max(1e-6, Math.hypot(dx, dz));
    for (const h of s.hits) {
      const e: Extract<FightEvent, { kind: "hit" }> = { kind: "hit", bite: h.kind, grip: true, from: this.id, to: foe.id, at: [them.x - (dx / n) * them.r, them.z - (dz / n) * them.r], gap: 0, damage: h.damage, knock: 0, dir: [dx / n, dz / n], mass: f.mass, speed: 0, blocked: false };
      this.events.push(e);
      this.bites.push({ kind: h.kind, damage: h.damage, to: foe.id });
      if (this.bites.length > 40) this.bites.shift();
      if (foe.hurt(e.damage, { from: this.id, hit: e })) { this.events.push({ kind: "death", from: this.id, to: foe.id, at: e.at }); b.done = true; }
      this.why = h.kind === "roll" ? `death-rolling ${foe.id}` : h.kind === "clamp" ? `clamped on ${foe.id}` : `shaking ${foe.id}`;
    }
    if (b.done) { this.bite = null; f.tumble = 0; f.phase = "recover"; f.t = 0.6; f.hold = 0; if (b.freed) this.why = `${foe.id} broke free`; return false; }
    f.phase = "recover"; f.t = 0.3; f.hold = 0.5; f.speed = 0; f.tumble = s.roll || undefined;
    f.heading = Math.atan2(dx, dz);
    this.heading = f.heading + s.yaw;
    const names = this.clips.map((c) => c.name);
    const want = b.style === "clamp" && b.t >= BITE.rollAfter ? names.find((x) => /death_?roll|roll/i.test(x)) : names.find((x) => /bite|shake|thrash|tear/i.test(x));
    if (want && this.baseName !== want) this.setBase(want);
    this.state = "act"; this.target = null;
    return true;
  }

  private fightClips(f: Fighter) {
    const names = this.clips.map((c) => c.name), entered = this.fightPhase !== f.phase;
    this.fightPhase = f.phase;
    const strike = clipFor("strike", names), dur = (n: string | null) => this.clips.find((c) => c.name === n)?.duration ?? 1;
    /* 👁 SIGHT: a fighter rests and moves only with clips made on the ground (never a climb or a hang). */
    const rests = this.sort.rests.filter(groundClip);
    const rest = () => { if (!rests.includes(this.baseName) || this.action?.loop !== THREE.LoopRepeat) { const r = rests[0] ?? this.sort.rests[0]; if (r) this.setBase(r); } };
    switch (f.phase) {
      case "charge": {
        const m = names.find((n) => /charge|dash|gallop|(^|_)run/i.test(n) && groundClip(n)) ?? moveFor(this.movesHere(this.groundFn).filter(groundClip), this.sort.speed, true);
        if (!m) return;
        if (this.baseName !== m || this.action?.loop !== THREE.LoopRepeat) this.setBase(m);
        const natural = Math.max(0.3, this.sort.speed[m] ?? 1) * this.size * MOVE_TUNE.stride;
        this.action?.setEffectiveTimeScale(Math.max(0.15, Math.min(4, Math.abs(f.speed) / natural)));
        this.why = `charging ${this.foe?.id ?? "it"}`;
        return;
      }
      case "impact":
        if (entered && strike) { this.setBase(strike, true); this.action?.setEffectiveTimeScale(dur(strike) / Math.max(0.1, f.charger?.impact ?? 0.5)); }
        return;
      case "launched": case "down": case "getup": {
        const h = clipFor("hurt", names);
        if (f.phase === "launched" && entered) { if (h) this.setBase(h, true); else rest(); }
        else if (f.phase !== "launched" && entered) rest();
        this.why = f.phase === "launched" ? "thrown" : f.phase === "down" ? "crashed down" : `getting up (${GETUP_S} s)`;
        return;
      }
      case "windup":
        if (f.charging) {
          /* The tell: its roar or trumpet over the wind-up (the strike's draw-back when it has none). */
          const roar = names.find((n) => /roar|trumpet|bellow|threat|rear/i.test(n) && groundClip(n)) ?? null, c = roar ?? strike;
          if (entered && c) { this.setBase(c, true); this.action?.setEffectiveTimeScale((dur(c) * (roar ? 1 : 0.45)) / (f.charger?.wind ?? 1)); }
          this.why = `about to charge ${this.foe?.id ?? "it"}`;
          return;
        }
        /* The draw-back: the strike's first half stretched over the wind-up (a heavy one draws back slowly). */
        if (entered && strike) { this.setBase(strike, true); this.action?.setEffectiveTimeScale((dur(strike) * 0.45) / windUpOf(f.mass)); }
        this.why = `winding up at ${this.foe?.id ?? "it"}`;
        return;
      case "strike":
        if (entered && strike && this.baseName === strike) this.action?.setEffectiveTimeScale(1.6);
        else if (entered && strike) { this.setBase(strike, true); this.action?.setEffectiveTimeScale(1.6); }
        return;
      case "stagger": {
        const h = clipFor("hurt", names);
        if (entered && h) this.setBase(h, true);
        else if (entered) rest();
        return;
      }
      case "recover":
        if (!this.action || !this.action.isRunning() || this.action.loop === THREE.LoopRepeat) rest();
        return;
      default: {
        /* Moving: its walk (or its fastest move when it runs) at the pace it really goes; standing: a rest. */
        const moves = this.movesHere(this.groundFn).filter(groundClip);
        if (Math.abs(f.speed) < 0.08 || !moves.length) { if (!this.action || !this.action.isRunning() || this.action.loop === THREE.LoopRepeat) rest(); return; }
        const m = moveFor(moves, this.sort.speed, Math.abs(f.speed) > f.walk * 0.6)!;
        if (this.baseName !== m || this.action?.loop !== THREE.LoopRepeat) this.setBase(m);
        const natural = Math.max(0.3, this.sort.speed[m] ?? 1) * this.size * MOVE_TUNE.stride;
        this.action?.setEffectiveTimeScale(Math.max(0.15, Math.min(4, Math.abs(f.speed) / natural)));
      }
    }
  }

  /** Each frame: walk, turn, rest, act; stands on the ground (or swims in mid water); the clip plays. */
  step(dt: number, ground: (x: number, z: number) => number | null) {
    this.groundFn = ground;
    if (this.block) { this.stillBlock(ground); return; }
    if (this.isCityScenery || this.item) {
      this.scenery.hide();
      this.root.position.copy(this.base);
      if (this.floor) this.root.position.y += this.lift * this.size;
      this.root.rotation.y = this.heading - this.face;
      this.mixer.timeScale = this.pace;
      this.mixer.update(dt);
      return;
    }
    if (this.fighter && (this.task?.kind !== "fight" || !this.foe)) this.fighter = null;
    const pace = this.pace, t = dt * pace;
    this.headLook.restore();
    if (this.redLeft > 0 && (this.redLeft -= dt) <= 0) this.unflash();
    if (this.state === "dead" && (this.rag || this.ragging)) {
      this.rag?.step(dt * pace);
      if (!this.rag?.failed) return;
      /* The engine gave up on it (a pose it could not hold): it topples as before. */
      this.why = "dead (" + this.rag.failed + ")"; this.rag = null; this.topple = 0.0001;
    }
    if (this.state === "dead") {
      this.root.position.copy(this.base); if (this.floor) this.root.position.y += this.lift * this.size;
      if (this.topple > 0) { this.topple = Math.min(1, this.topple + dt * 1.6); this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading - this.face).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (Math.PI / 2) * this.topple * this.topple)); }
      this.mixer.timeScale = pace; this.bend.undo(); this.stitch.undo(); this.mixer.update(dt); this.knit(); if (!this.keepFeetUp(dt, ground)) this.root.updateMatrixWorld(true); this.underWater(); return;
    }
    if (this.state === "fall") {
      this.scenery.hide();
      this.vy -= 32 * t; this.base.y += this.vy * t;
      const g = ground(this.base.x, this.base.z) ?? 0;
      if (this.base.y <= g) {
        this.base.y = g; const dmg = fallDamage(this.fallFrom - g);
        this.state = "rest"; this.why = `fell ${Math.round(this.fallFrom - g)} blocks: ${dmg} damage`;
        if (dmg > 0 && this.hurt(dmg)) this.why += ", it died";
        else if (this.state === "rest") this.restNow(3);
      }
    } else if (this.fighter && this.task?.kind === "fight" && this.foe) this.stepFight(t, ground);
    else if (this.task && this.foe && this.state !== "act") this.stepTask(t);
    else if (this.task && this.foe && this.state === "act" && (!this.action || !this.action.isRunning())) this.stepTask(t);
    if (this.fighter) { /* the fight moved it */ }
    else if (this.state === "move" && this.target) {
      const p = this.base, dx = this.target[0] - p.x, dz = this.target[1] - p.z, far = Math.hypot(dx, dz);
      if (far < Math.max(0.6, this.radius * 0.5)) {
        if (this.then) { const n = this.then; this.then = null; this.play(n); } else if (!this.task) { this.arrived = true; this.mind.held = false; this.pressed = ""; this.restNow(30); }
      } else {
        /* ⚔ FIGHTS (J: "slow HEAVY really physics movements"): it turns and gains speed by its weight; its walk plays
           at the pace it really goes (feet planted, no sliding); each footfall goes out as a step (the shake). */
        const turn = turnTo(this.heading, Math.atan2(dx, dz)), most = Math.min((1.3 * t) / Math.sqrt(this.size), turnRateOf(this.mass) * 0.6 * t);
        this.heading += Math.max(-most, Math.min(most, turn));
        const want = strideCadence(this.size, Math.max(0.3, this.speed)).speed * this.gaitK * (Math.abs(turn) > 1.2 ? 0.35 : 1);
        this.cur += Math.max(-accelOf(this.mass) * t, Math.min(accelOf(this.mass) * t, want - this.cur));
        /* 🎞 ANIMAUDIT: against the clip's OWN speed, not the speed asked for: hunting (×1.25) or enraged (×1.35) it
           went faster while its walk played at 1, so every step slid a quarter of its length. */
        const natural = Math.max(0.05, (this.sort.speed[this.baseName] ?? this.speed) * this.size * MOVE_TUNE.stride);
        this.action?.setEffectiveTimeScale(Math.max(0.15, Math.min(4, this.cur / natural)));
        /* 🐊 CROCWALK: near the spot it slows so its turning circle fits in what is left (else it circles the spot). */
        const go = Math.min(this.cur * t, most * far * 0.5);
        if ((this.strideLeft -= go) <= 0) { this.strideLeft = (0.9 + 0.9 * this.radius) * MOVE_TUNE.stride; this.events.push({ kind: "step", from: this.id, at: [p.x, p.z], mass: this.mass, speed: this.cur }); }
        const nx = p.x + Math.sin(this.heading) * go, nz = p.z + Math.cos(this.heading) * go;
        /* A creature of the water never swims onto land: it turns back and picks somewhere else. */
        /* 🐾 MOBWALK: one caught in water too shallow for it may still head out (no shallower) toward deeper water. */
        const dn = this.wet && this.water ? this.depthAt(nx, nz, ground) : 0, deeper = this.water && dn >= this.depthAt(p.x, p.z, ground) - 1e-3;
        if (this.stepOff(nx, nz) || (this.wet && (this.water ? dn < this.deepNeed * 0.75 && !deeper : this.keepsDry && this.depthAt(nx, nz, ground) > 0.5))) { if (!this.task) { const [x, z] = this.wanderSpot(); this.target = [x, z]; } }
        else { p.x = nx; p.z = nz; this.travelled += go; }
        /* A walker that reaches the water swaps to its swim (and back on land). */
        if (!this.then && this.baseName && this.baseName !== this.pressed && !this.movesHere(ground).includes(this.baseName)) { const m = moveFor(this.movesHere(ground), this.sort.speed, fastMove(this.status.mood) || !!this.task); if (m) this.setBase(m); }
      }
    } else if (this.state === "act") {
      if (!this.action || !this.action.isRunning()) { if (this.task) this.state = "rest"; else { this.arrived = true; this.mind.held = false; if (this.scene !== "sleep") this.scene = ""; this.restNow(30); } }
    } else if (this.state === "rest" && !this.auto) {
      this.restLeft -= t;
    }
    /* Its mind: needs drift; when what it does is over it picks again (a weighted random draw), and says why. */
    if (this.minded && this.obey(t)) { this.arrived = false; this.mind.left = Math.min(this.mind.left, 0.5); }
    else if (this.auto && this.state !== "fall" && !this.task) {
      if (this.mind.held && this.state === "rest" && (this.restLeft -= t) <= 0) { this.mind.held = false; this.scene = ""; this.mind.left = 0; }
      this.mind.mood = this.status.mood;
      const c = this.mind.tick(t, this.sense(), this.arrived);
      this.arrived = false;
      if (c) this.enact(c);
    }
    if (this.state !== "fall") {
      if (this.swims) {
        /* 🕷 MOBSET (J: "this one should be swimming"): a walker in water treads water with its swim, rising and sinking. */
        const sw = !this.holding && !this.water && this.state === "rest" && !SWIM.test(this.baseName) ? this.sort.moves.find((n) => SWIM.test(n)) : undefined;
        if (sw) this.setBase(sw);
        /* Low on air (or not yet full after coming up), a land swimmer rises to the surface to breathe. */
        const top = this.wet?.water(this.base.x, this.base.z) ?? null;
        if (!this.water && top !== null) this.breath.surfacing = this.breath.air < 6 || (this.breath.surfacing && this.breath.air < 14);
        const y = !this.water && top !== null && this.breath.surfacing ? top - this.radius * 0.15 : this.swimY(this.base.x, this.base.z, ground); if (y !== null && !this.settling) this.base.y += (y + (this.water ? 0 : swimBob(this.mixer.time, this.radius)) - this.base.y) * settleBy(t, 3.3);
      }
      else if (this.floor) { const g = ground(this.base.x, this.base.z); if (g !== null) this.base.y += (g - this.base.y) * settleBy(t, 9.75); }
    }
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
    if (this.fighter) this.root.position.y += this.fighter.y;
    /* 🎞 ANIMAUDIT: while a move plays the body is turned so that clip's own stride points where it goes. */
    { const want = this.state === "move" && !this.fighter ? this.sort.dir[this.baseName] ?? this.forward : this.forward; this.face += Math.max(-2.5 * t, Math.min(2.5 * t, turnTo(this.face, want))); }
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading - this.face);
    if (this.fighter?.tumble) {
      /* 🎬 MOBMOVE2: it rolls about its own middle, not its feet. */
      /* 🐊 BITEFIGHT: a death roll turns it about its own length (its nose's way in the file), a throw about its side */
      const axis = this.bite ? new THREE.Vector3(Math.sin(this.face), 0, Math.cos(this.face)) : new THREE.Vector3(0, 0, 1);
      const mid = new THREE.Vector3(0, this.radius * 0.5, 0), q = this.root.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, this.fighter.tumble));
      this.root.position.add(mid.clone().applyQuaternion(this.root.quaternion)).sub(mid.clone().applyQuaternion(q));
      this.root.quaternion.copy(q);
    }
    if (this.state === "rest" && !this.fighter) this.action?.setEffectiveTimeScale(MOVE_TUNE.animSpeed);
    this.mixer.timeScale = pace;
    this.bend.undo();
    this.stitch.undo();
    this.mixer.update(dt);
    this.knit();
    const fresh = this.state !== "fall" && this.keepFeetUp(dt, ground);
    if (!fresh) this.root.updateMatrixWorld(true);
    if (this.state !== "fall") this.underWater();
    /* 🦖 BEHAVE (J: "water being carried up over it as it comes out the water"): wet parts out of the water shed drops. */
    if (this.wet && this.root.parent) {
      this.drips ??= new Drips(Math.max(0.06, this.radius * 0.035));
      if (this.drips.points.parent !== this.root.parent) this.root.parent.add(this.drips.points);
      this.drips.step(dt, partBoxes(this.root, this.body, this.props, true), this.wet.water, ground, this.r);
    }
    /* 🕷 MOBSET: a land creature under water holds its breath, bubbles rising, then drowns (`breath.ts`). */
    if (!this.water && this.wet) { const head = this.body.getWorldPosition(new THREE.Vector3()); head.y += this.radius * 0.4; const top = this.wet.water(head.x, head.z); const d = this.breath.step(dt, top !== null && head.y < top, head, top, this.root.parent, this.size); if (d) this.hurt(d); }
    const foeAt = this.foe?.at() ?? null;
    this.headLook.apply(this.heading, foeAt ? foeAt.clone().setY(foeAt.y + this.foe!.radius() * 0.5) : this.lookAt?.() ?? this.lookSpot, dt * MOVE_TUNE.animSpeed, this.baseName);
    if (this.headLook.yaw) this.stitch.rejoin(this.headLook.head);
    if (this.props.length) {
      const on = (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning()).map((a) => a.getClip());
      for (const o of this.props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = on.some((c) => movesOf(c).has(n)); }
    }
  }

  /** How many parts of a take's stage (cave, hammock, web) still show (tests: 0). */
  piecesShown(): number { let n = 0; this.root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && STAGE_PIECE.test(o.name)) n++; }); return n; }
  /** What it is thinking, in a line (its pane and the label over it). */
  thinks(): string {
    if (this.item) return "";
    if (this.status.dead) return "dead";
    if (this.state === "fall") return "falling";
    if (this.scene && this.mind.held) return this.why || this.scene;
    return this.why || doingWords(this.state, this.baseName);
  }

  /** Where its head looks now (tests): the turn added to the clip's own, radians. */
  headYaw(): number | null { return this.headLook.head ? Math.round(this.headLook.yaw * 100) / 100 : null; }

  /**
   * 🦶 GROUNDUP (J, 2 Dec: "these snakes ( they are floating at some point in their animations we need this solved)"):
   * every frame, as the clip has posed it, it stands on the ground under its contact parts: a long body bends over the
   * hills, then the whole is moved so its lowest contact touches (a clip made floating comes down, a crouch comes up).
   * A swimmer is only kept out of the bed (and a resting fish of the sea settles on it); a leap in a fight stays up.
   */
  private keepFeetUp(dt: number, ground: (x: number, z: number) => number | null): boolean {
    /* off the bed only while it really swims (a swim clip, or a fish of the sea on the move); a crab acting in water stands on the bed */
    const swims = this.state !== "dead" && this.swims && (!this.water || this.inWater(ground)) && (sceneOf(this.baseName, this.who) === "water" || (this.water && this.state === "move" && (!this.floor || SWIM.test(this.baseName))));
    if (!this.floor && !swims && !this.water) { this.scenery.hide(); return false; }
    /* a tree, wall or ceiling clip stands on the ground but keeps its climb (its set piece stands there) */
    /* 👁 SIGHT: in a fight it stands on the ground (no trunk, no climb onto the other's body); only a leap lifts it. */
    const fighting = !!this.fighter && this.task?.kind === "fight";
    const scene = this.state === "dead" || fighting ? "land" : sceneOf(this.baseName, this.who);
    this.scenery.show(scene, this.root, this.body, this.props, ground, this.heading);
    if (!swims && this.floor && scene === "land") this.bend.apply(this.root, ground, this.base);
    const up = swims || (this.fighter && this.fighter.y > 0.05) || scene === "tree" || scene === "wall" || scene === "ceiling";
    /* 🦵 LEGFIX: a guest on legs stands on all of them (tipped with the ground, each foot on its own ground), as the first model does. */
    this.legs?.undo(this.root);
    if (!up && this.floor && scene === "land") {
      this.legs ??= new LegStand(this.root, this.props);
      const g = this.legs.on ? this.legs.stand(this.root, ground, dt > 0 ? dt : undefined) : null;
      if (g !== null) { this.dip = 0; this.lastGap = Math.round(g * 100) / 100; return false; }
    }
    /* 🦑 CREATURESIM: a creature of the water swims inside it: its posed body is held under the top (the bed still wins below). */
    /* ⚡ SANDPERF2: the pose is worked out once (the first gap below); the lifts after it move the matrices along. */
    let under = 0, fresh = false;
    if (swims && this.water && this.wet) { const s = surfaceGap(this.root, this.body, this.props, this.wet.water), keep = Math.min(0.5, this.radius * 0.05); fresh = true; if (s !== null && s < keep) { under = s - keep; liftFresh(this.root, under); } }
    const gap = contactGap(this.root, this.body, this.props, ground, fresh);
    this.dip = 0;
    if (gap === null) { this.dip = under; return true; }
    this.dip = up ? Math.max(0, -gap) : -gap;
    liftFresh(this.root, this.dip);
    this.dip += under;
    if (swims && this.settling) this.base.y -= Math.max(0, gap) * Math.min(1, dt * 1.5);
    this.lastGap = Math.round((gap + this.dip) * 100) / 100;
    return true;
  }
  /** 🏃 MOBMOVE: which clip it plays, how fast, and where in it. */
  clipNow(): ClipNow {
    const a = this.action, c = this.clipTime();
    return { name: this.name, clip: a ? this.baseName : "", rate: a ? a.getEffectiveTimeScale() * this.pace : 0, time: c?.time ?? 0, duration: c?.duration ?? 0 };
  }
  /** 🦶 GROUNDUP: what it plays now, for the dock (its base clip, or the act on top). */
  clipTime(): { time: number; duration: number } | null {
    const a = this.action;
    if (!a) return null;
    const d = a.getClip().duration;
    return d > 0 ? { time: Math.min(d, Math.max(0, a.time)), duration: d } : null;
  }
  /** 🦶 GROUNDUP (J: "rewind ... ALL of them"): puts what it plays at a time (the dock's scrubber), standing on the ground. */
  seekTo(seconds: number, ground: (x: number, z: number) => number | null) {
    for (const a of (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) {
      if (!a.enabled) continue;
      const d = a.getClip().duration;
      a.time = d > 0 ? ((seconds % d) + d) % d : 0;
    }
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
    this.bend.undo();
    this.stitch.undo();
    this.mixer.update(0);
    this.knit();
    if (this.keepFeetUp(0, ground)) this.underWater(); else { this.root.updateMatrixWorld(true); this.underWater(); }
  }
  /** 🐾 MOBWALK (tests): how far its highest part is under the water's top now (negative: out of it; null: no water). */
  waterGap(): number | null { return this.wet ? surfaceGap(this.root, this.body, this.props, this.wet.water) : null; }
  /** 🐾 MOBWALK: a creature of the water, posed now, is held under the water's top (`keepUnder`). */
  private underWater() {
    if (!this.water || !this.wet || this.rag || this.ragging) return; /* dead too, unless the ragdoll holds it */
    this.dip += keepUnder(this.root, this.body, this.props, this.wet.water, Math.min(0.5, this.radius * 0.05));
  }
  /** 🦶 GROUNDUP (tests): its contact gap on the pose drawn now. */
  contact(ground: (x: number, z: number) => number | null) { return contactGap(this.root, this.body, this.props, ground); }
  /** 🖼 SHOWCASE: just over its head, at the top of its body (its name tag's spot). */
  tagAt(out?: THREE.Vector3): THREE.Vector3 | null { return tagSpot(this.root, this.body, this.props, out); }
  /** Its lowest contact's height above the ground under that part, after it was stood (tests: 0 = touching). */
  lastGap: number | null = null;
  private readonly bend: Bend;
  /** 🦵 LEGFIX: its legs (found the first time it stands; none: it stands by its lowest part). */
  private legs: LegStand | null = null;
  /** 🐊 BITEFIGHT: a long body of loose parts (the croc's segments) joined again after every pose (`stitch.ts`). */
  private readonly stitch: Stitch;
  private knit() {
    if (!this.stitch.on) return;
    const m = this.mixer as unknown as { _actions: THREE.AnimationAction[]; _nActiveActions: number }, on = m._actions.slice(0, m._nActiveActions);
    this.stitch.blend(on.map((a) => ({ clip: a.getClip(), time: a.time, weight: a.getEffectiveWeight() })));
    this.stitch.apply();
  }
  /** 🐊 BITEFIGHT (tests): the widest opening between its body's loose parts now, in blocks (0 = whole). */
  bodyGap(): { gap: number; at: string; pairs: number } { const c = chainOpening(this.stitch.chain), p = pairsOpening(this.stitch.pairs), w = p.gap > c.gap ? p : c; return { ...w, pairs: this.stitch.pairs.length }; }
  /** 🦶 GROUNDUP: the clip you pressed (or spawned it on): kept even where the world would pick another move. */
  private pressed = "";
  private readonly scenery = new Scenery();
  /** 🧍 C127: its name and file, as `sceneOf` reads them (is it a person?). */
  private readonly who: string;
  /** A fish of the sea resting: it sinks to the bed instead of hanging in mid water. */
  private get settling() { return this.water && this.state === "rest" && !this.task && !this.fighter; }

  stateNow(): GuestState {
    const running = new Set((this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning()).map((a) => a.getClip().name));
    return {
      status: { ...this.status }, id: this.id, name: this.name, state: this.state, doing: this.baseName, at: this.base.toArray().map((x) => Math.round(x * 100) / 100), heading: Math.round(this.heading * 100) / 100,
      travelled: Math.round(this.travelled * 100) / 100, radius: Math.round(this.radius * 100) / 100, size: this.size,
      clips: this.clips.map((c) => ({ name: c.name, duration: c.duration, running: running.has(c.name) })), moves: this.sort.moves, rests: this.sort.rests, acts: this.sort.acts,
      water: this.water, inWater: this.groundFn ? this.inWater(this.groundFn) : false, scene: this.scene, foe: this.foe?.id ?? null, parts: this.parts(), why: this.why, pieces: this.piecesShown(), headYaw: this.headYaw(), y: Math.round(this.root.position.y * 100) / 100, feet: this.groundFn ? this.feet(this.groundFn) : null, needs: this.mind.now(), action: this.task ? this.task.kind : this.mind.action, thinks: this.thinks(), log: this.mind.log.slice(-40),
      behave: { sheet: this.sheet?.id ?? null, habitat: this.sheet?.habitat ?? null, stop: this.patrol?.at ?? null, stops: this.patrol?.stops.length ?? 0, home: this.patrol ? [...this.patrol.home] : null, wet: Math.round((this.drips?.wetness ?? 0) * 100) / 100, drops: this.drips?.count ?? 0, shed: this.drips?.shed ?? 0, ragdoll: this.rag ? (this.rag.settled ? "settled" : "falling") : this.ragging ? "loading" : null },
    };
  }

  dispose() {
    this.fallId++; this.rag?.undo(); this.drips?.dispose();
    this.breath.dispose(this.id);
    this.scenery.dispose();
    this.unflash();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry?.dispose();
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) {
        if (!mat) continue;
        for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
        mat.dispose();
      }
    });
  }
}
