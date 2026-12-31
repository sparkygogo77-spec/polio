/**
 * 🔫 GUNHAND: what a round does to a creature in the sandbox: a hole as big as the round, with what is inside it showing; blocks
 * that fly out; a head that comes apart. The numbers are in woundRules.ts. All loose blocks are one drawn thing.
 */
import * as THREE from "three";
import { flashPart, unflashPart } from "../creatures/oneBody.ts";
import { corpseHits } from "../creatures/villagerFall.ts";
import { injuries, Ragdoll, SkeletonRig, type Injury } from "../creatures/ragdoll.ts";
import { boneForZone, classifyMobKind, solveMobDeath, slamThreshold, type Hit } from "../creatures/boneBreak.ts";
import type { DetachedLimb } from "./woundRules.ts";
import { deathPose, type Death } from "./killCam.ts";
import { roundShape, HOLES, LOOSE, allowsHeadBurst, allowsLimbSever, limbJointOf, headBlocks, headShots, hideOf, madeOf, matterOf, zoneOf, type Round, type Zone } from "./woundRules.ts";
import { getPixelGoreSettings } from "./physicsSettings.ts";
import {
  TORSO_EMPTY,
  TORSO_FULL,
  TORSO_MATTER_COLORS,
  WEAPON_SHAPE_PROFILES, WEAPON_SHAPES, CorpseSim,
  blastTorso,
  carveTorso as carveTorsoGrid,
  cleaveTorso,
  skeletonizeTorso,
  torsoCountGone,
  torsoExposedMatter,
  torsoMatterCounts,
  type DecayStage,
  type TorsoMatter,
  type WeaponShape,
} from "./pixelGore.ts";

type Bit = { on: boolean; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; t: number; life: number };
type Struck = { id: string; root: THREE.Object3D; name?: string; alive?: () => boolean };
type Dragger = { x: number; y: number; z: number; eyeLift?: number };
const validDragger = (p: Dragger) => p && [p.x, p.y, p.z, p.eyeLift ?? 1.62].every(Number.isFinite);
type Gone = { root: THREE.Object3D; undo: () => void; alive?: () => boolean; died: boolean; t: number; stump?: THREE.Object3D; limb?: THREE.Group; /** put out of sight for good, to keep the number of limbs down */ spent?: boolean; velocity?: THREE.Vector3; spin?: THREE.Vector3 };
type Patient = { injury: Injury; alive?: Struck["alive"]; age: number; falling?: Ragdoll | ReturnType<typeof standInFall>; started?: boolean };
/** `jaw`: it struck the jaw. `zone` still says "head" then, so the gun pays a headshot for it. */
export type Wound = { zone: Exclude<Zone, "jaw">; jaw?: boolean; stopped: boolean; /** of a stopped round: how much of a full hit still gets through */ through?: number; burst: boolean; bones?: ReturnType<SkeletonRig["hit"]> };
/** What a round its hide stopped still does, as a share of a full hit: by how near it came to going through, a quarter at the very
 *  most. Iron and stone feel nothing. A round that does go through is not asked here (0). */
export function stoppedShare(force: number, hide: number, name: string): number {
  if (!(force > 0) || !(hide > force) || madeOf(name).stuff === "stone" || /iron|steel/i.test(name)) return 0;
  return 0.25 * (force / hide);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), C = new THREE.Color();
const W = new THREE.Vector3(), M3 = new THREE.Matrix3(), PART = new THREE.Box3();
const UNIT = new THREE.BoxGeometry(1, 1, 1);
/** Most severed limbs in sight at once; past that the oldest goes. */
export const LIMBS_SHOWN = 48;
/** Every hole's flat splatter: one square, scaled to the hole. */
const SQUARE = new THREE.PlaneGeometry(1, 1);
const noRay = () => {};
/** What this scene was last drawn with, so a cut skin's shader is built for exactly that before it is worn. */
type View = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; target: THREE.WebGLRenderTarget | null };

/** The stepped inside of a hole, all its blocks in one shape. One hole wide and one deep: the mesh is scaled to the round.
 *  A crater (a torso opened up) is as deep as it is wide, with three rings of rib and flesh going in.
 *  Supports PixelGore+ weapon shapes: bullet, slash, cleave, crush, and blast. */
function pitGeometry(outer: string, mid: string, core: string, rib?: string, shape: WeaponShape = "bullet") {
  const at: number[] = [], normal: number[] = [], tint: number[] = [], index: number[] = [];
  const p = UNIT.attributes.position!, n = UNIT.attributes.normal!, crater = rib !== undefined;
  const block = (colour: string, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const from = at.length / 3; C.set(colour);
    for (let i = 0; i < p.count; i++) {
      at.push(p.getX(i) * sx + x, p.getY(i) * sy + y, p.getZ(i) * sz + z);
      normal.push(n.getX(i), n.getY(i), n.getZ(i)); tint.push(C.r, C.g, C.b);
    }
    for (const i of UNIT.index!.array) index.push(from + i);
  };
  const e = 0.006;

  if (shape === "slash") {
    // Elongated narrow horizontal gash with tapered ends and deep dark seam
    block(outer, 0.86, 0.18, 0.56, 0, 0.24, -0.22);
    block(mid, 0.86, 0.18, 0.56, 0, -0.24, -0.22);
    block(outer, 0.14, 0.34, 0.42, 0.44, 0, -0.18);
    block(outer, 0.14, 0.34, 0.42, -0.44, 0, -0.18);
    block(core, 0.72, 0.26, 0.78, 0, 0, -0.36);
    if (rib) block(rib, 0.42, 0.08, 0.14, 0, 0.04, -0.42);
  } else if (shape === "cleave") {
    // Deep vertical V-split axe cleave with stepped inward cheeks and exposed bone at bottom of cleft
    block(outer, 0.22, 0.88, 0.58, 0.26, 0, -0.20);
    block(outer, 0.22, 0.88, 0.58, -0.26, 0, -0.20);
    block(mid, 0.16, 0.78, 0.52, 0.14, 0, -0.42);
    block(mid, 0.16, 0.78, 0.52, -0.14, 0, -0.42);
    block(core, 0.18, 0.72, 0.36, 0, 0, -0.62);
    block(rib ?? "#e9e2cf", 0.08, 0.52, 0.12, 0, 0, -0.54);
  } else if (shape === "crush") {
    // Broad bruised shallow concave dent
    const bruise = "#4a2138";
    block(bruise, 0.82, 0.16, 0.34, 0, 0.34, -0.10);
    block(bruise, 0.82, 0.16, 0.34, 0, -0.34, -0.10);
    block(outer, 0.16, 0.54, 0.32, 0.34, 0, -0.10);
    block(outer, 0.16, 0.54, 0.32, -0.34, 0, -0.10);
    block(mid, 0.56, 0.52, 0.26, 0, 0, -0.24);
    block(core, 0.34, 0.32, 0.18, 0, 0, -0.30);
  } else if (shape === "blast") {
    // Wide ragged crater exposing layered voxel ribs, vertical spine, and deep dark organ/heart core
    // Ragged outer collar
    block(outer, 0.78, 0.18, 0.28, 0.03, 0.38, -0.10);
    block(mid, 0.74, 0.18, 0.28, -0.04, -0.38, -0.10);
    block(mid, 0.18, 0.62, 0.26, 0.38, -0.03, -0.10);
    block(outer, 0.18, 0.62, 0.26, -0.38, 0.03, -0.10);
    // Inner flesh cavity walls
    block(mid, 0.62, 0.12, 0.42, 0, 0.26, -0.26);
    block(mid, 0.62, 0.12, 0.42, 0, -0.26, -0.26);
    // Only a fleshy torso crater exposes anatomy, never stone, wood or exit marks.
    if (rib) {
      for (const ry of [-0.18, 0, 0.18]) {
        block(rib, 0.56, 0.07, 0.10, 0, ry, -0.28);
      }
      block("#d8d0be", 0.12, 0.56, 0.12, 0, 0, -0.44);
      block("#6e0e14", 0.18, 0.20, 0.14, -0.11, 0.05, -0.40);
    }
    block(core, 0.46, 0.46, 0.08, 0, 0, -0.56);
  } else {
    // Default "bullet" path: exact 5-block dent or 3-ring crater (preserves existing wound-rounds / zombie-jaw invariants)
    const ez = crater ? e : 0.03;
    const span = 0.62, t = 0.18, off = span * 0.44, d = crater ? 0.34 : 1;
    block(mid, span, t, d * 0.72, 0, off, -d * 0.18);
    block(outer, span, t, d * 0.72, 0, -off, -d * 0.18);
    block(mid, t, span * 0.68, d * 0.72 - ez * 2, off, 0, -d * 0.18);
    block(outer, t, span * 0.68, d * 0.72 - ez * 2, -off, 0, -d * 0.18);
    if (!crater) block(core, 0.42 - e * 2, 0.42 - e * 2, 1, 0, 0, -0.42);
    else {
      block(core, 0.28, 0.28, 0.06, 0, 0, -0.53);
      for (let layer = 0; layer < 3; layer++) {
        const wide = 0.62 - layer * 0.13, edge = (wide - 0.08) / 2, z = -(0.08 + layer * 0.17);
        for (const side of [-1, 1]) {
          block(layer === 1 ? rib : mid, wide - e * 2, 0.08, 0.19, 0, side * edge, z);
          block(layer === 2 ? "#36080c" : outer, 0.08, wide - 0.12, 0.19 - e * 2, side * (edge - e * 2), 0, z);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  return g;
}

/** 🔫 WAVE22: a part a Ray Gun outcome names, found by the model's own names (armL, Left_Arm, leg.R, RightLeg...). */
export function limbNameTest(part: DetachedLimb["part"]): (name: string) => boolean {
  const [side, kind] = part.split("_") as ["left" | "right", "arm" | "leg"];
  const s = side === "left" ? "(left|l)" : "(right|r)";
  const k = kind === "arm" ? "(arm|upper ?arm|shoulder)" : "(leg|upper ?leg|thigh|hip)";
  const re = new RegExp(`^(${s} ?${k}|${k} ?${s})( ?upper)?$`);
  return (name: string) => re.test(name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim());
}
/** Blocks per second from the rules (60 is the bolt) down to what a thrown limb in this world travels: the bolt's own
 *  direction kept, capped so an arm crosses a room, not the map. */
export function limbLaunch(v: readonly [number, number, number], cap = 9): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1, k = Math.min(cap, l * 0.18) / l;
  return [v[0] * k, v[1] * k, v[2] * k];
}

/** Wounds owns plain stand-ins only. Use their actual voxel pivots for hinges
 * and their visible bounds for floor contact, including a missing head/limb.
 * Also provides a grounded fall if the rigid body solver cannot start. */
function standInFall(root: THREE.Object3D, hit: Hit, floor: (x: number, z: number) => number) {
  root.updateWorldMatrix(true, true);
  const base = root.position.clone(), home = root.quaternion.clone();
  const origin = root.getWorldPosition(new THREE.Vector3());
  const box = visibleBody(root), height = box.max.y - box.min.y;
  const [dx,,dz] = hit.direction ?? [0, 0, 1];
  const forward = new THREE.Vector3(0, 0, -1).transformDirection(root.matrixWorld);
  const victim = { id: "body", x: origin.x, y: box.min.y, z: origin.z,
    yaw: Math.atan2(-forward.x, -forward.z), pitch: 0 };
  const death: Death = { victim, killer: { ...victim, id: "source", x: origin.x - dx, z: origin.z - dz },
    time: 0, weapon: hit.weaponKind ?? "bullet", zone: hit.hitZone ?? "body", groundY: floor(origin.x, origin.z) };
  const joints: { node: THREE.Object3D; rest: THREE.Quaternion; kind: string; side: number }[] = [];
  root.traverseVisible(node => {
    if (node === root || node instanceof THREE.Mesh || !node.parent) return;
    const kind = limbJointOf([node.name]);
    if (kind && kind !== limbJointOf([node.parent.name]))
      joints.push({ node, rest: node.quaternion.clone(), kind, side: Math.sign(node.position.x) || 1 });
  });
  let elapsed = 0;
  return {
    settled: false,
    step(dt: number) {
      if (this.settled || !root.parent || !Number.isFinite(dt) || dt <= 0) return;
      elapsed += dt;
      const pose = deathPose(death, elapsed, { impulse: hit.impact ?? 1 });
      root.quaternion.copy(home);
      root.rotateY(pose.yaw - victim.yaw);
      root.rotateX(pose.tilt);
      for (const { node, rest, kind, side } of joints) {
        node.quaternion.copy(rest);
        if (kind === "hip") node.rotateX(pose.knee / 2);
        if (kind === "knee") node.rotateX(-pose.knee);
        if (kind === "elbow") node.rotateX(side < 0 ? pose.left.elbow : pose.right.elbow);
        if (kind === "shoulder") node.rotateZ(side * Math.min(.68, elapsed));
      }
      const pos = origin.clone();
      // Most root pivots are at the feet. Account for what the tilt already moved.
      const pivot = (box.min.y + height / 2 - origin.y) * Math.sin(pose.tilt);
      pos.x += (pose.hip.x - victim.x) * height / 1.8 - Math.sin(pose.yaw) * pivot;
      pos.z += (pose.hip.z - victim.z) * height / 1.8 - Math.cos(pose.yaw) * pivot;
      root.position.copy(root.parent.worldToLocal(pos.clone()));
      root.updateWorldMatrix(false, true);
      const bounds = visibleBody(root), center = bounds.getCenter(new THREE.Vector3());
      const drop = Math.max(0, victim.y - death.groundY! - 4.905 * elapsed * elapsed);
      pos.y += floor(center.x, center.z) - bounds.min.y + (pose.state === "settled" ? 0 : drop);
      root.position.copy(root.parent.worldToLocal(pos));
      root.updateWorldMatrix(false, true);
      this.settled = pose.state === "settled";
    },
    undo() {
      root.position.copy(base); root.quaternion.copy(home);
      for (const { node, rest } of joints) node.quaternion.copy(rest);
      root.updateWorldMatrix(true, true);
    },
  };
}

export class Wounds {
  readonly group = new THREE.Group();
  private mesh = new THREE.InstancedMesh(UNIT, new THREE.MeshLambertMaterial(), LOOSE);
  private bits: Bit[] = Array.from({ length: LOOSE }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0, t: 0, life: 0 }));
  private next = 0;
  private holes: THREE.Object3D[] = [];
  private mats = new Map<string, THREE.MeshLambertMaterial>();
  private holeMats = new Map<string, THREE.MeshBasicMaterial>();
  /** One shape per set of colours, and one paint for all of them (the colours are in the shape). */
  private pits = new Map<string, THREE.BufferGeometry>();
  private pitMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private view: View | undefined;
  private warm: THREE.Group | undefined;
  /** Holes made so far: the next one's splatter shape (the list itself stays full once it is). */
  private cut = 0;
  private heads = new Map<string, number>();
  /** Jaws knocked loose, with how they hung before. */
  private jaws = new Map<THREE.Object3D, { root: THREE.Object3D; was: number; alive?: Struck["alive"]; died: boolean }>();
  private gone: Gone[] = [];
  /** Each shot skeleton's rig: its broken-off bones lie in our group, and dust takes them too. */
  private bones = new Map<THREE.Object3D, SkeletonRig>();
  private patients = new Map<THREE.Object3D, Patient>();
  /** PixelGore+: per-creature 4×4×4 voxel torso masks (64-bit BigInt). */
  private torsos = new Map<string, bigint>();
  /** PixelGore+: lightweight corpse decay & fire-char visual state with original mesh restore snapshots. */
  private corpseVisuals = new Map<THREE.Object3D, {
    stage: DecayStage;
    charred: number;
    saved: Map<THREE.Mesh, { visible: boolean; original: Skin; worn: Skin; colors: (THREE.Color | undefined)[] }>;
  }>();
  private fourLegged = new Set<string>();
  private targets = new Map<string, Struck>();
  private bodies = new CorpseSim();
  bodyWorld?: () => Pick<import("../world/world").World, "waterAt" | "blockAt" | "solid"> | undefined;
  private pull?: { id: string; player: Dragger };

  releaseBody() {
    if (this.pull) this.bodies.releaseDrag(this.pull.id, "local");
    this.pull = undefined;
  }

  dragNearest(player: Dragger) {
    this.releaseBody();
    if (!validDragger(player) || !getPixelGoreSettings().corpseDragging) return false;
    let nearest = 3, id: string | undefined;
    for (const body of this.bodies.corpses.values()) {
      const [x, y, z] = body.pos;
      if (body.draggedBy || this.targets.get(body.id)?.alive?.() !== false) continue;
      const distance = Math.hypot(x - player.x, y - (player.y - (player.eyeLift ?? 1.62)), z - player.z);
      if (distance <= nearest) { nearest = distance; id = body.id; }
    }
    if (!id || !this.bodies.startDrag(id, "local").ok) return false;
    this.pull = { id, player };
    return true;
  }

  private forgetTarget(id: string, root: THREE.Object3D) {
    if (this.pull?.id === id) this.releaseBody();
    this.restoreCorpse(root);
    this.targets.delete(id);
    this.bodies.corpses.delete(id);
    this.torsos.delete(id);
    this.fourLegged.delete(id);
    this.heads.delete(id);
    this.clearHoles(root);
  }

  private clearHoles(root: THREE.Object3D) {
    this.holes = this.holes.filter(h => {
      if (!root.getObjectById(h.id)) return true;
      h.removeFromParent();
      return false;
    });
  }

  private stepBodies(dt: number, floor: (x: number, z: number) => number) {
    const pg = getPixelGoreSettings();
    if (!pg.corpseDragging) this.releaseBody();
    const world = this.bodies.corpses.size || this.pull ? this.bodyWorld?.() : undefined;
    let moving = false;
    for (const [id, target] of this.targets) {
      const { root, alive } = target;
      const dead = alive?.() === false;
      if (!root.parent || (!dead && (this.bodies.get(id) || this.corpseVisuals.has(root)))) {
        this.forgetTarget(id, root);
        moving = true;
        continue;
      }
      if (!dead || this.corpseVisuals.get(root)?.stage === "dust") continue;
      const pos = root.getWorldPosition(new THREE.Vector3());
      if (![pos.x, pos.y, pos.z].every(Number.isFinite)) {
        this.forgetTarget(id, root);
        continue;
      }
      const kind = target.name || root.name || id;
      const body = this.bodies.get(id) ?? this.bodies.spawn({ id, kind, torsoMask: this.torsoMaskOf(id),
        bloodColor: madeOf(kind).blood, pos: pos.toArray() });
      if (body.four) this.fourLegged.add(id);
      body.pos = pos.toArray();
      if (this.pull?.id === id) {
        const { x, y, z, eyeLift = 1.62 } = this.pull.player;
        if (!validDragger(this.pull.player) || body.draggedBy !== "local" ||
            Math.hypot(x - pos.x, y - eyeLift - pos.y, z - pos.z) > 5) this.releaseBody();
        else {
          const ground = floor(pos.x, pos.z);
          let delta = 0;
          // Validate the whole pull before recording any trail or moving the body.
          const result = this.bodies.stepDrag(id, [x, pos.y, z], dt, "local", (nx, nz) => {
            const steps = Math.ceil(Math.hypot(nx - pos.x, nz - pos.z) * 10);
            for (let i = 1; i <= steps; i++) {
              const px = pos.x + (nx - pos.x) * i / steps, pz = pos.z + (nz - pos.z) * i / steps;
              delta = floor(px, pz) - ground;
              if (!Number.isFinite(delta) || Math.abs(delta) > 1 || world?.solid(px, pos.y + .25, pz)) return false;
            }
            return true;
          });
          if (!body.draggedBy) this.releaseBody();
          if (result.moved) {
            const next = new THREE.Vector3(...body.pos);
            next.y += delta;
            body.pos = next.toArray();
            root.position.copy(root.parent.worldToLocal(next));
            root.updateWorldMatrix(false, true);
            if (result.trailAdded)
              this.bit(pos.setY(ground + .015), new THREE.Vector3(), .04, body.bloodColor!, 8);
          }
          moving = true;
        }
      }
    }
    if (this.bodies.corpses.size || this.bodies.bloodTrail.length) {
      const bodies = [...this.bodies.corpses.values()];
      const terrain = world ?? (bodies.length && pg.fireAndWater ? this.bodyWorld?.() : undefined);
      this.bodies.step(dt, {
        enableDecay: pg.corpseDecay, decayMinutes: pg.decayMinutes, enableFireWater: pg.fireAndWater,
        groundAt: floor,
        waterAt: (x, z) => terrain?.waterAt(x, z) ?? null,
        fireAt: ({ pos: [x, y, z] }) => /^(?:minecraft:)?(?:fire|soul_fire|lava)$/.test(terrain?.blockAt(x, y, z) ?? ""),
      });
      for (const body of bodies) {
        const root = this.targets.get(body.id)!.root;
        if (pg.fireAndWater && body.inWater && root.parent) {
          const pos = root.getWorldPosition(new THREE.Vector3());
          if (pos.y !== body.pos[1]) {
            root.position.copy(root.parent.worldToLocal(pos.setY(body.pos[1])));
            root.updateWorldMatrix(false, true);
            moving = true;
          }
        }
        const rec = this.corpseVisuals.get(root);
        if ((rec?.stage ?? "fresh") !== body.stage || (rec?.charred ?? 0) !== body.charred) {
          this.setCorpseStage(root, body.stage, body.charred, body.id);
          if (body.removed && this.pull?.id === body.id) this.releaseBody();
          moving = true;
        }
      }
    }
    return moving;
  }

  private rigOf(root: THREE.Object3D) {
    const rig = injuries.get(root)?.rig ?? new SkeletonRig(root, this.group);
    this.bones.set(root, rig);
    return rig;
  }
  /** `loose` is the rig's own list of what lies about; it is only read here. */
  private looseBones(root: THREE.Object3D) { return this.bones.get(root)?.["loose"] ?? []; }
  /** Undone (a revive, or the body gone): the rig has taken its bones back. */
  private tidyBones() {
    for (const root of [...this.bones.keys()]) if (!this.looseBones(root).length && !injuries.get(root)?.rig && !this.patients.has(root)) this.bones.delete(root);
  }
  /** Dust takes a body's stumps, severed limbs and broken bones out of sight. They are only hidden: `undo` still makes it whole on a revive. */
  private showGore(root: THREE.Object3D, on: boolean) {
    for (const { group } of this.looseBones(root)) group.visible = on;
    for (const g of this.gone) {
      if (g.root !== root) continue;
      if (g.stump) g.stump.visible = on;
      if (g.limb) g.limb.visible = on && !g.spent;
    }
    if (on) this.trimLimbs();
  }
  private trimLimbs() {
    let shown = 0;
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const g = this.gone[i]!;
      if (!g.limb?.visible || ++shown <= LIMBS_SHOWN) continue;
      g.spent = true;
      g.limb.visible = false;
    }
  }

  private restoreCorpse(root: THREE.Object3D) {
    const rec = this.corpseVisuals.get(root);
    if (!rec) return;
    if (rec.stage === "dust") this.showGore(root, true);
    for (const [mesh, { visible, original, worn, colors }] of rec.saved) {
      mesh.visible = visible;
      ownSkin(mesh, current => current === worn ? original : current);
      list(worn).forEach((mat, i) => {
        if (mat !== list(original)[i]) mat.dispose();
        else if (colors[i]) (mat as THREE.MeshBasicMaterial).color.copy(colors[i]);
      });
    }
    this.corpseVisuals.delete(root);
  }

  private remember(c: Struck, injury: Injury) {
    injuries.set(c.root,injury);
    this.patients.set(c.root,{ injury, alive: c.alive, age: 0 });
  }

  /** Collision normal points away from the surface, in world coordinates. */
  impact(c: Struck, speed: number, normal: THREE.Vector3, hitZone = "chest") {
    if (speed < slamThreshold || classifyMobKind(c.name || c.root.name || c.id) !== "skeleton") return;
    const rig = this.rigOf(c.root);
    rig.impact(speed,normal.toArray(),hitZone);
    this.remember(c,{kind:"skeleton",scenario:"wall-slam",hit:{impactSpeed:speed,normal:normal.toArray(),hitZone},rig});
  }
  bursts = 0; made = 0; stopped = 0;
  constructor() {
    this.group.name = "gun_wounds"; this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
    for (let i = 0; i < LOOSE; i++) { this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); this.mesh.setColorAt(i, C.set("#fff")); }
    this.group.add(this.mesh);
    // Drawn once at no size with the first picture, so the first real hole has no shader left to build.
    const warm = this.warm = new THREE.Group(); warm.name = "wound_warm"; warm.scale.setScalar(1e-6);
    for (const m of [new THREE.Mesh(SQUARE, this.holeMat(["#7a1010", "#4a0808"], false, 0)), new THREE.Mesh(this.pit("#7a1010", "#4a0808", "#120202"), this.pitMat)]) {
      m.frustumCulled = false; m.raycast = noRay; warm.add(m);
    }
    this.group.add(warm);
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      const v = (this.view ??= { renderer, scene, camera, target: null });
      v.renderer = renderer; v.scene = scene; v.camera = camera; v.target = renderer.getRenderTarget();
    };
  }
  private pit(outer: string, mid: string, core: string, rib?: string, shape: WeaponShape = "bullet") {
    const key = `${shape}:${outer},${mid},${core},${rib ?? ""}`;
    let g = this.pits.get(key); if (!g) this.pits.set(key, (g = pitGeometry(outer, mid, core, rib, shape))); return g;
  }

  /** PixelGore+: returns the current 64-bit voxel torso mask for creature `id` (0n = intact). */
  torsoMaskOf(id: string): bigint {
    return this.torsos.get(id) ?? TORSO_FULL;
  }

  /**
   * PixelGore+: carves creature `id`'s 4×4×4 voxel torso grid using the weapon's shape
   * (bullet tunnel, sword/axe cleave, crush dent, or ragged blast crater) and returns carved anatomy counts.
   */
  carveTorso(
    id: string,
    origin: readonly [number, number, number],
    dir: readonly [number, number, number],
    power: number,
    shape: WeaponShape = "bullet",
    four = false,
  ): {
    mask: bigint;
    prevMask: bigint;
    newlyCarved: number;
    totalCarved: number;
    matter: Record<TorsoMatter, number>;
    exposed: TorsoMatter[];
  } {
    const prevMask = this.torsos.get(id) ?? TORSO_FULL;
    if (!WEAPON_SHAPES.includes(shape)) shape = "bullet";
    if (!Number.isFinite(power) || power <= 0 || !Array.isArray(origin) || !Array.isArray(dir) ||
        origin.length !== 3 || dir.length !== 3 || ![...origin, ...dir].every(Number.isFinite)) {
      return { mask: prevMask, prevMask, newlyCarved: 0, totalCarved: torsoCountGone(prevMask),
        matter: torsoMatterCounts(prevMask, prevMask, four), exposed: torsoExposedMatter(prevMask, four) };
    }
    if (four) this.fourLegged.add(id);
    const profile = WEAPON_SHAPE_PROFILES[shape];
    const breaksSpine = power >= profile.breaksSpineMinForce;
    let next: bigint;
    if (shape === "slash") {
      next = cleaveTorso(prevMask, origin, [0, 1, 0], 0.14, Math.min(0.95, 0.45 + power * 0.16), breaksSpine, four);
    } else if (shape === "cleave") {
      next = cleaveTorso(prevMask, origin, [1, 0, 0], 0.18, Math.min(1.05, 0.55 + power * 0.18), breaksSpine, four);
    } else if (shape === "blast") {
      next = blastTorso(prevMask, origin, Math.min(0.85, 0.34 + power * 0.08), breaksSpine, four);
    } else if (shape === "crush") {
      next = blastTorso(prevMask, origin, Math.min(0.55, 0.24 + power * 0.06), breaksSpine, four);
    } else {
      next = carveTorsoGrid(prevMask, origin, dir, power, four);
    }
    this.torsos.set(id, next);
    const matter = torsoMatterCounts(next, prevMask, four);
    const newlyCarved = torsoCountGone(next & ~prevMask);
    const totalCarved = torsoCountGone(next);
    return { mask: next, prevMask, newlyCarved, totalCarved, matter, exposed: torsoExposedMatter(next, four) };
  }

  /**
   * PixelGore+: lightweight corpse decay & fire-char tint helper for a creature's meshes.
   * Restores original material colours on `"fresh"` (with `charred = 0`) or `dispose()`.
   */
  setCorpseStage(
    root: THREE.Object3D,
    stage: DecayStage,
    charred: 0 | 1 | 2 | 3 = 0,
    id?: string,
  ): { stage: DecayStage; charred: 0 | 1 | 2 | 3; tintHex: string; torsoMask?: bigint } {
    let rec = this.corpseVisuals.get(root);
    if (stage === "dust" || rec?.stage === "dust") {
      this.restoreCorpse(root);
      rec = undefined;
      if (stage === "dust") this.clearHoles(root);
    }
    if (stage === "fresh" && !charred) {
      this.restoreCorpse(root);
      return { stage, charred, tintHex: "#ffffff", torsoMask: id === undefined ? undefined : this.torsoMaskOf(id) };
    }
    if (!rec) {
      const saved: Map<THREE.Mesh, { visible: boolean; original: Skin; worn: Skin; colors: (THREE.Color | undefined)[] }> = new Map();
      root.traverse(o => {
        if (!(o instanceof THREE.Mesh) || o.name.startsWith("wound") || o.parent?.name.startsWith("wound")) return;
        ownSkin(o, original => {
          // Crater skins are already private and carry a live shader patch.
          const copies = list(original).map(mat => {
            if (stage === "dust" || uncut.has(mat)) return mat;
            const copy = mat.clone();
            copy.onBeforeCompile = mat.onBeforeCompile;
            copy.customProgramCacheKey = mat.customProgramCacheKey;
            copy.onBeforeRender = mat.onBeforeRender;
            return copy;
          });
          const worn = copies.every((m, i) => m === list(original)[i]) ? original : Array.isArray(original) ? copies : copies[0]!;
          const colors = copies.map(m => stage !== "dust" && "color" in m && m.color instanceof THREE.Color ? m.color.clone() : undefined);
          saved.set(o, { visible: o.visible, original, worn, colors });
          return worn;
        });
      });
      rec = { stage, charred, saved };
      this.corpseVisuals.set(root, rec);
    }
    rec.stage = stage;
    rec.charred = charred;

    // Stage tint target & blend strength
    const stageTarget =
      stage === "rotting" ? new THREE.Color("#5d6b45")
        : stage === "skeletal" ? new THREE.Color("#e6e0cd")
          : stage === "dust" ? new THREE.Color("#3b3532")
            : new THREE.Color("#ffffff");
    const stageBlend = stage === "rotting" ? 0.45 : stage === "skeletal" ? 0.72 : stage === "dust" ? 0.85 : 0;
    const charColor = new THREE.Color("#1c1917");
    const charBlend = charred === 0 ? 0 : charred === 1 ? 0.28 : charred === 2 ? 0.58 : 0.86;

    const preview = new THREE.Color("#ffffff").lerp(stageTarget, stageBlend).lerp(charColor, charBlend);

    for (const [mesh, orig] of rec.saved) {
      list(orig.worn).forEach((mat, i) => {
        const color = orig.colors[i];
        if (color) (mat as THREE.MeshBasicMaterial).color.copy(color).lerp(stageTarget, stageBlend).lerp(charColor, charBlend);
      });
      mesh.visible = stage !== "dust" && orig.visible;
    }
    if (stage === "dust") this.showGore(root, false);

    let torsoMask: bigint | undefined;
    if (id !== undefined) {
      const cur = this.torsos.get(id) ?? TORSO_FULL;
      if (stage === "skeletal") {
        torsoMask = skeletonizeTorso(cur, this.fourLegged.has(id));
        this.torsos.set(id, torsoMask);
      } else if (stage === "dust") {
        torsoMask = TORSO_EMPTY;
        this.torsos.set(id, torsoMask);
      } else {
        torsoMask = cur;
      }
    }
    return { stage, charred, tintHex: "#" + preview.getHexString(), torsoMask };
  }
  private mat(c: string) { let m = this.mats.get(c); if (!m) this.mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c }))); return m; }
  private bit(at: THREE.Vector3, v: THREE.Vector3, s: number, colour: THREE.ColorRepresentation, life: number) {
    const i = this.next; this.next = (this.next + 1) % LOOSE;
    const b = this.bits[i]!; b.on = true; b.p.copy(at); b.v.copy(v); b.s = s; b.t = 0; b.life = life;
    b.r.set(Math.random() * 3, Math.random() * 3, 0); b.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
    this.mesh.setColorAt(i, C.set(colour)); this.mesh.instanceColor!.needsUpdate = true;
  }
  private spray(at: THREE.Vector3, way: THREE.Vector3, n: number, s: number, colours: readonly string[], speed: number) {
    for (let i = 0; i < n; i++) this.bit(at, W.copy(way).multiplyScalar(speed * (0.4 + Math.random() * 0.7)).add(V.set(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(speed * 0.6)), s * (0.75 + Math.random() * 0.5), colours[i % colours.length]!, 5 + Math.random() * 3);
  }

  /** A round lands on a creature. `hit`: the triangle met. */
  strike(c: Struck, hit: THREE.Intersection, dir: THREE.Vector3, round: Round): Wound {
    if (!c?.root || !hit?.object || !round || !Number.isFinite(round.force) || round.force <= 0 || !Number.isFinite(round.hole) || round.hole <= 0 ||
        (round.impact != null && !Number.isFinite(round.impact)) || (round.bulletMm != null && !Number.isFinite(round.bulletMm)) ||
        (this.corpseVisuals.get(c.root)?.stage === "dust" && c.alive?.() === false) ||
        !hit?.point?.toArray().every(Number.isFinite) || !dir?.toArray().every(Number.isFinite) || !dir.lengthSq())
      return { zone: "body", stopped: true, burst: false };
    const name = c.name || c.root.name || c.id, box = visibleBody(c.root), tall = Math.max(0.1, box.max.y - box.min.y), share = (hit.point.y - box.min.y) / tall, { stuff, blood } = madeOf(name);
    const width = round.hole * Math.min(3, Math.max(1, Math.sqrt(tall/2.2)));
    const bone = boneAt(hit), names: string[] = [];
    for (let o: THREE.Object3D | null = bone; o && o !== c.root; o = o.parent) names.push(o.name);
    const struck = zoneOf(names, share, tall > Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 1.1), jaw = struck === "jaw", zone = struck === "jaw" ? "head" : struck, inside = matterOf(zone, stuff);
    const n = surfaceNormal(hit,dir);
    // A head or limb is thin: its holes are held to a share of the part, so none eats the part itself.
    const thin = zone === "head" || zone === "limb" ? boneMinAxis(hit, tall) : undefined;
    if (zone === "tusk") {
      // Pure dry ivory/bone chipping (zero blood): scales with bullet size & power, shortens/snaps on heavy rounds
      const chip = Math.min(0.48, 0.085 * round.force);
      this.hole(bone, hit.point, n, width * 0.65, ["#d8d0be", "#9e947d"], true);
      this.spray(hit.point, n, Math.min(12, Math.max(3, Math.round(round.force * 2.5))), 0.055, ["#ece6d4", "#cfc7ae", "#8c7f68"], 3.1);
      if (hit.object instanceof THREE.Mesh && chip >= 0.16 && hit.object.scale.y > 0.35) {
        hit.object.scale.multiplyScalar(1 - Math.min(0.35, chip * 0.6));
      }
      return { zone, stopped: false, burst: false };
    }
    /* the hide stops a weak round: a dent and dust, as in the game */
    if (round.force < hideOf(tall, stuff)) { this.stopped++; this.hole(bone, hit.point, n, width * 0.7, ["#3a3632"], true, undefined, thin); this.spray(hit.point, n, 3, 0.05, ["#8d857a"], 1.6); return { zone, jaw, stopped: true, burst: false, through: stoppedShare(round.force, hideOf(tall, stuff), name) }; }
    const prior = this.targets.get(c.id);
    if (prior && (prior.root !== c.root || (c.alive?.() && (this.bodies.get(c.id) || this.corpseVisuals.has(c.root)))))
      this.forgetTarget(c.id, prior.root);
    // Remove the tint before a new opening is cloned. The next frame reapplies it to the new skin.
    this.restoreCorpse(c.root);
    this.targets.set(c.id, c);
    const kind = classifyMobKind(name);
    const weaponKind = round.weaponKind ?? "bullet";
    const scenario = zone === "head" && weaponKind === "bullet" ? "headshot" : weaponKind;
    const strike: Hit = { weaponKind, hitZone: round.hitZone ?? zone, impact: round.impact ?? round.force,
      bulletMm: round.bulletMm, direction: dir.toArray(), canBurstHead: allowsHeadBurst(round) };
    const corpse = corpseHits.get(c.root);
    corpse?.(dir,round.force,bone);
    if (kind === "skeleton") {
      this.spray(hit.point,n,5,.045,matterOf(zone,"bone"),2.8);
      this.made++;
      if (corpse) return { zone, jaw, stopped:false, burst:false };
      const rig = this.rigOf(c.root);
      strike.hitZone = round.hitZone ?? skeletonContact(hit,names,zone,c.root);
      const bones = rig.hit(strike);
      this.remember(c,{kind,scenario,hit:strike,rig});
      return { zone: bones.critical ? "head" : zone, stopped:false, burst:false, bones };
    }
    if (!corpse && c.alive?.() !== false) {
      if (kind === "humanoid" && zone === "limb" && !round.hitZone) {
        const joint = limbJointOf(names);
        if (joint === "hip" || joint === "knee" || (!joint && share < .4)) strike.hitZone = "leg";
      }
      this.remember(c,{kind,scenario,hit:strike});
    }
    const crater = zone === "body" && blood && hit.object instanceof THREE.Mesh ? hit.object : undefined;
    const pg = getPixelGoreSettings();
    const shape = roundShape(round, pg.weaponShape);
    const shapeProfile = WEAPON_SHAPE_PROFILES[shape];
    // A zombie's jaw has no room for a hole: it is knocked further open and chips fly.
    if (jaw && kind === "zombie") this.dropJaw(c, bone, round.force);
    else this.hole(bone, hit.point, n, width, blood ? [blood, ...inside.slice(1)] : inside, false, crater, thin, shape);
    this.made++;
    const baseSpray = Math.max(2, Math.round((crater ? 12 : 5) * shapeProfile.sprayMultiplier));
    let sprayColours = blood ? [blood, ...inside] : inside;
    if (zone === "body" && blood && pg.torsoVoxelCarving && hit.object instanceof THREE.Mesh) {
      const mesh = hit.object;
      const source = mesh instanceof THREE.SkinnedMesh ? mesh : mesh.geometry;
      if (!source.boundingBox) source.computeBoundingBox();
      const bounds = source.boundingBox!;
      const size = bounds.getSize(new THREE.Vector3()).max(V.setScalar(1e-6));
      // The hit and its ray must use the same normalized mesh space, excluding prior decals.
      const inverse = mesh.matrixWorld.clone().invert();
      const point = hit.point.clone().applyMatrix4(inverse).sub(bounds.min).divide(size).clampScalar(0, 1);
      const ray = dir.clone().transformDirection(inverse).divide(size);
      const carved = this.carveTorso(c.id, [point.x, point.y, 1 - point.z], [ray.x, ray.y, -ray.z], round.force, shape, kind === "animal" || kind === "mammoth");
      if (carved.newlyCarved > 0) {
        const organColours = (Object.entries(carved.matter) as [TorsoMatter, number][])
          .filter(([, count]) => count > 0)
          .map(([m]) => TORSO_MATTER_COLORS[m]);
        if (organColours.length) sprayColours = blood ? [blood, ...organColours] : organColours;
      }
    }
    this.spray(hit.point, n, baseSpray, crater ? .075 : .06, sprayColours, crater ? 3.6 : 2.4);
    // Trace back from beyond the struck mesh. A gap or open surface has no invented exit.
    if (round.force >= 2 && zone !== "head") {
      const depth = box.getSize(new THREE.Vector3()).length() + .05;
      const back = dir.clone().negate();
      const exit = new THREE.Raycaster(hit.point.clone().addScaledVector(dir,depth),back,0,depth-.01)
        .intersectObject(hit.object,false).find(x=>surfaceNormal(x,back).dot(dir)>.02);
      if (exit && hit.point.distanceTo(exit.point) <= round.force * .7) {
        this.hole(boneAt(exit),exit.point,surfaceNormal(exit,back),width*1.6,blood?[blood,...inside]:inside,false,undefined,thin,shape);
        this.spray(exit.point,dir,8,.07,inside,4);
      }
    }
    if (zone === "limb") {
      const joint = limbJointOf(names);
      if (joint) {
        let cut: THREE.Object3D | null = null;
        for (let o: THREE.Object3D | null = bone; o && o !== c.root; o = o.parent) {
          const kind = limbJointOf([o.name]);
          if (kind === joint) cut = o;
          else if (kind || /body|torso|chest|robe/i.test(o.name)) break;
        }
        if (cut?.visible && allowsLimbSever(round)) this.sever(c, cut, hit, dir, inside, round.force);
      }
    }
    if (zone !== "head" || !strike.canBurstHead) return { zone, jaw, stopped: false, burst: false };
    if (kind === "zombie") {
      const plan = solveMobDeath(kind,scenario,strike);
      if (plan.motion !== "limp" || !plan.burst) return { zone, jaw, stopped:false, burst:false };
    }
    const head = headOf(c.root, bone, hit), hb = head ? head.box : new THREE.Box3().setFromCenterAndSize(hit.point.clone().addScaledVector(dir, tall * 0.07), V.setScalar(tall * 0.2)), size = hb.getSize(new THREE.Vector3());
    const shots = (this.heads.get(c.id) ?? 0) + 1; this.heads.set(c.id, shots);
    if (!head || shots < headShots(round.force, Math.max(size.x, size.z))) return { zone, jaw, stopped: false, burst: false };
    this.burst(c, head, hb, size, dir, inside, hit, round);
    return { zone, jaw, stopped: false, burst: true };
  }

  /** The jaw knocked further open, more for a harder round, and left hanging. What poses the model each frame reads how far
   *  from the jaw's `userData.jawDrop` (`zombies/figure.ts`, `nightMobs.ts`); a model nothing poses is turned here. */
  private dropJaw(c: Struck, part: THREE.Object3D, force: number) {
    let jaw: THREE.Object3D | null = null;
    for (let o: THREE.Object3D | null = part; o && o !== c.root; o = o.parent) if (zoneOf([o.name], 1, true) === "jaw") jaw = o;
    if (!jaw) return;
    if (!this.jaws.has(jaw)) this.jaws.set(jaw, { root: c.root, was: jaw.rotation.x, alive: c.alive, died: false });
    const had = Number(jaw.userData.jawDrop) || 0, drop = Math.min(0.45, had + 0.16 * Math.min(2.5, Math.max(0.5, force)));
    jaw.userData.jawDrop = drop;
    jaw.rotation.x += drop - had;
  }
  private healJaw(jaw: THREE.Object3D) {
    const j = this.jaws.get(jaw); if (!j) return;
    jaw.rotation.x = j.was; delete jaw.userData.jawDrop; this.jaws.delete(jaw);
  }

  private sever(c: Struck, cut: THREE.Object3D, hit: THREE.Intersection, dir: THREE.Vector3, inside: string[], force: number) {
    const part = subtree(c.root, cut);
    if (!part) return;
    const limb = new THREE.Group(), size = part.box.getSize(new THREE.Vector3());
    limb.name = "severed_limb";
    part.box.getCenter(limb.position);
    // Freeze visible rigid voxels in world space, sharing geometry and materials.
    cut.traverseVisible(o => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o.parent?.name.startsWith("wound")) return;
      const piece = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
      piece.position.sub(limb.position);
      limb.add(piece);
    });
    if (!limb.children.length) {
      const piece = new THREE.Mesh(UNIT, this.mat("#" + skinOf(hit).getHexString()));
      piece.scale.copy(size); limb.add(piece);
    }
    this.group.add(limb);
    const at = cut.getWorldPosition(new THREE.Vector3());
    // A plain box has its origin in the middle, unlike a shoulder or elbow pivot.
    if (cut instanceof THREE.Mesh) {
      if (!cut.geometry.boundingBox) cut.geometry.computeBoundingBox();
      const b = cut.geometry.boundingBox;
      if (b) cut.localToWorld(b.getCenter(at).setY(b.max.y));
    }
    const s = THREE.MathUtils.clamp(Math.min(size.x, size.y, size.z) * .85, .08, .42);
    const stump = this.stump(part.under, at, s, inside, cut.getWorldQuaternion(new THREE.Quaternion()));
    const restore = part.hide();
    this.spray(at, dir, 12, .05, inside, 3.5);
    const velocity = dir.clone().multiplyScalar(Math.min(5, 1.2 + force * .6));
    velocity.y += 2;
    this.gone.push({ root: c.root, alive: c.alive, died: c.alive?.() === false, t: 0, stump, limb, velocity,
      undo: () => { restore(); stump.removeFromParent(); limb.removeFromParent(); } });
    this.trimLimbs();
  }

  /**
   * 🔫 WAVE22 (J: "ray gun shot mobs should be blasted back with their arms flying off them in appropriate random
   * disconnected directions but of course considering the momentum of my bullet"): the limbs the Ray Gun rules threw, off
   * this creature and away on their own velocity and spin. The real part when the model names one, else a skin-coloured
   * block where it would be. Returns how many came off.
   */
  blastLimbs(c: Struck, limbs: readonly DetachedLimb[]): number {
    if (this.corpseVisuals.get(c.root)?.stage === "dust" && c.alive?.() === false) return 0;
    let n = 0;
    const body = visibleBody(c.root), size = body.getSize(new THREE.Vector3()), mid = body.getCenter(new THREE.Vector3());
    const { stuff, blood } = madeOf(c.name || c.root.name || c.id), inside = matterOf("limb", stuff), gore = blood ? [blood, ...inside] : inside;
    for (const d of limbs) {
      const test = limbNameTest(d.part);
      let cut: THREE.Object3D | null = null;
      c.root.traverse((o) => { if (!cut && o !== c.root && o.visible && test(o.name)) cut = o; });
      const part = cut ? subtree(c.root, cut) : null;
      const limb = new THREE.Group(); limb.name = "severed_limb";
      let restore: () => void = () => {};
      if (cut && part) {
        const top = cut as THREE.Object3D;
        part.box.getCenter(limb.position);
        top.traverseVisible(o => {
          if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o.parent?.name.startsWith("wound")) return;
          const piece = new THREE.Mesh(o.geometry, o.material);
          o.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
          piece.position.sub(limb.position);
          limb.add(piece);
        });
        if (!limb.children.length) { const piece = new THREE.Mesh(UNIT, this.mat(gore[0]!)); piece.scale.copy(part.box.getSize(new THREE.Vector3())); limb.add(piece); }
        restore = part.hide();
      } else {
        /* no part by that name (a plain model): a block of its size where the limb would hang */
        const arm = d.part.endsWith("arm"), left = d.part.startsWith("left") ? -1 : 1;
        const w = Math.max(0.08, Math.min(size.x, size.z) * 0.25), h = Math.max(0.2, size.y * (arm ? 0.35 : 0.4));
        limb.position.set(mid.x + left * Math.max(size.x, size.z) * 0.35, body.min.y + size.y * (arm ? 0.62 : 0.22), mid.z);
        const piece = new THREE.Mesh(UNIT, this.mat("#" + new THREE.Color(stuff === "flesh" ? "#b98b6b" : stuff === "dry" ? "#5d6b45" : "#cfc7ae").getHexString()));
        piece.scale.set(w, h, w); limb.add(piece);
      }
      this.group.add(limb);
      const v = new THREE.Vector3(...limbLaunch(d.velocity));
      const stumpAt = limb.position.clone();
      if (cut) {
        const top = cut as THREE.Object3D;
        top.getWorldPosition(stumpAt);
        if (top instanceof THREE.Mesh) {
          if (!top.geometry.boundingBox) top.geometry.computeBoundingBox();
          const b = top.geometry.boundingBox;
          if (b) top.localToWorld(b.getCenter(stumpAt).setY(b.max.y));
        }
      }
      this.spray(stumpAt, v.clone().normalize(), 8, .05, gore, 3.2);
      const stump = cut ? this.stump((cut as THREE.Object3D).parent ?? c.root, stumpAt, THREE.MathUtils.clamp(Math.min(size.x, size.z) * 0.2, .08, .3), gore, (cut as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion())) : null;
      this.gone.push({ root: c.root, alive: c.alive, died: c.alive?.() === false, t: 0, stump: stump ?? undefined, limb, velocity: v, spin: new THREE.Vector3(...d.spin).multiplyScalar(0.5),
        undo: () => { restore(); stump?.removeFromParent(); limb.removeFromParent(); } });
      this.made++; n++;
    }
    this.trimLimbs();
    return n;
  }

  /** A head's blocks, outward and on along the shot. */
  scatter(mid: THREE.Vector3, size: THREE.Vector3, dir: THREE.Vector3, skin: THREE.ColorRepresentation, inside: string[], force: number) {
    this.bursts++; const push = Math.min(7, 3 + force);
    for (const b of headBlocks([size.x, size.y, size.z])) {
      const at = mid.clone().add(V.set(...b.at)), out = at.clone().sub(mid).normalize();
      this.bit(at, out.multiplyScalar(1.6 + Math.random() * 1.4).addScaledVector(dir, push * (0.3 + Math.random() * 0.7)).add(V.set(0, 1.5 + Math.random() * 1.8, 0)), b.s * 0.92, b.layer === 0 ? skin : b.layer === 1 ? inside[1] ?? skin : inside[2] ?? inside[0]!, 9 + Math.random() * 3);
    }
  }
  /** A few blocks out of a body that was hit. */
  chips(at: THREE.Vector3, way: THREE.Vector3, zone: Zone, name: string) { const { stuff, blood } = madeOf(name), inside = matterOf(zone, stuff); this.spray(at, way, 5, 0.06, blood ? [blood, ...inside] : inside, 2.4); }
  private burst(c: Struck, head: Head, box: THREE.Box3, size: THREE.Vector3, dir: THREE.Vector3, inside: string[], hit: THREE.Intersection, round: Round) {
    this.heads.delete(c.id);
    const mid = box.getCenter(new THREE.Vector3());
    this.scatter(mid, size, dir, skinOf(hit), inside, round.force);
    const undo = head.hide(), stump = this.stump(head.under, new THREE.Vector3(mid.x, box.min.y, mid.z), Math.max(0.1, Math.min(size.x, size.z) * 0.5), inside);
    this.gone.push({ root: c.root, undo: () => { undo(); stump.removeFromParent(); }, stump, alive: c.alive, died: false, t: 0 });
  }
  /** What is left on the neck: flesh with the bone in the middle. */
  private stump(on: THREE.Object3D, at: THREE.Vector3, s: number, inside: string[], rotation?: THREE.Quaternion) {
    const g = new THREE.Group(); g.name = "wound_stump";
    const a = new THREE.Mesh(UNIT, this.mat(inside[0]!)), b = new THREE.Mesh(UNIT, this.mat(inside[1] ?? inside[0]!)); a.scale.set(s, s * 0.25, s); b.scale.set(s * 0.35, s * 0.45, s * 0.35); g.add(a, b);
    if (rotation) g.quaternion.copy(rotation);
    g.position.copy(at); pin(g, on); return g;
  }
  /** Crisp 16x16 pixel-art jagged wound decal matching the real Minecraft mod look (works in browser & Node tests). */
  private holeMat(colours: string[], dent: boolean, variant: number, shape: WeaponShape = "bullet") {
    const key = `${shape}:${dent ? "d" : "w"}:${colours.join(",")}:${variant}`;
    let m = this.holeMats.get(key);
    if (m) return m;
    const S = 16, data = new Uint8Array(S * S * 4);
    const rgb = (hex: string) => {
      const col = new THREE.Color(hex).convertLinearToSRGB();
      return [Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255)];
    };
    const outer = rgb(colours[0] ?? "#7a1010"), rim = rgb(colours[1] ?? "#4a0909"), core = rgb(dent ? "#282522" : "#120404");
    const bruise = rgb("#4b213b");
    const seed = (variant * 73 + 19) & 255;
    const h = (x: number, y: number) => Math.sin((x + seed) * 12.9898 + (y + seed * 0.5) * 78.233) * 43758.5453;
    const rnd = (x: number, y: number) => { const v = h(x, y); return v - Math.floor(v); };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - 7.5, dy = y - 7.5;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const jag = (rnd(x, y) - 0.5) * 2.1 + Math.sin(angle * 5 + seed) * 0.85;
        let px: number[] | null = null;
        if (shape === "slash") {
          const adx = Math.abs(dx), ady = Math.abs(dy + dx * 0.14);
          const taper = Math.max(0, 1 - adx / 7.5);
          const band = ady + (rnd(x, y) - 0.5) * 0.9;
          if (adx < 6.8 && band < 1.1 * taper) px = core;
          else if (adx < 7.2 && band < 2.2 * taper + 0.5) px = rim;
          else if (adx < 7.6 && band < 3.4 * taper + 0.7) px = outer;
          else if (!dent && ady < 4.5 && rnd(x * 3, y * 3) > 0.88) px = outer;
        } else if (shape === "cleave") {
          const adx = Math.abs(dx), ady = Math.abs(dy);
          const taper = Math.max(0, 1 - ady / 7.6);
          const band = adx + (rnd(x, y) - 0.5) * 1.0;
          if (ady < 6.8 && band < 1.4 * taper + 0.35) px = core;
          else if (ady < 7.3 && band < 2.9 * taper + 0.6) px = rim;
          else if (ady < 7.7 && band < 4.2 * taper + 0.7) px = outer;
          else if (!dent && adx < 5.0 && rnd(x * 3, y * 3) > 0.86) px = outer;
        } else if (shape === "crush") {
          const r = Math.hypot(dx * 0.88, dy * 0.95) + jag * 0.8;
          if (r < 2.6) px = core;
          else if (r < 4.8) px = rim;
          else if (r < 6.8) px = bruise;
          else if (r < 7.5 && rnd(x * 2, y * 2) > 0.55) px = bruise;
        } else if (shape === "blast") {
          const r = dist + jag * 1.15;
          if (r < 7.4 && Math.max(Math.abs(dx), Math.abs(dy)) >= 4.2) {
            px = r < 5.4 ? rim : outer;
          } else if (dist < 7.8 && rnd(x * 3, y * 3) > 0.78) {
            px = outer;
          }
        } else {
          const r = dist + jag;
          if (r < (dent ? 2.8 : 2.9)) px = core;
          else if (r < (dent ? 4.4 : 4.8)) px = rim;
          else if (r < (dent ? 5.4 : 6.4)) px = outer;
          else if (!dent && dist < 7.6 && rnd(x * 3, y * 3) > 0.84) px = outer;
          if (variant >= 4 && Math.max(Math.abs(dx), Math.abs(dy)) < 4) px = null;
        }
        if (px) {
          const o = (y * S + x) * 4;
          data[o] = px[0]!; data[o + 1] = px[1]!; data[o + 2] = px[2]!; data[o + 3] = 255;
        }
      }
    }
    const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    // One pass: a see-through two-sided paint is otherwise drawn twice, with its shader looked up again both times, every frame.
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.holeMats.set(key, m);
    return m;
  }
  /** 3D stepped recessed bloody dark voxel indent (replaces flat 2D sticker holes with real 3D weapon-shaped wound depth!). */
  private hole(on: THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3, s: number, colours: string[], dent: boolean, crater?: THREE.Mesh, thin?: number, shape: WeaponShape = "bullet") {
    const g = new THREE.Group(); g.name = "wound_hole";
    g.userData.weaponShape = shape;
    const w = crater ? Math.min(s * 2.3, .38) : Math.min(s, 0.22, thin === undefined ? Infinity : Math.min(0.085, thin * 0.28));
    const depth = Math.min(dent ? w * 0.14 : w * 0.34, (thin ?? Infinity) * 0.18);
    const outerCol = dent ? (colours[0] ?? "#3a3632") : (colours[0] ?? "#7a1010");
    const midCol = dent ? "#24211e" : (colours[1] ?? "#4a0808");
    const coreCol = dent ? "#181614" : "#120202";
    const variant = this.cut++ % 4;
    const openCenter = Boolean(crater) || shape === "blast";
    const ribCol = crater || shape === "cleave" ? (colours[2] ?? "#e9e2cf") : undefined;

    let sx = w, sy = w, sz = crater ? w : depth;
    let decalSx = crater ? w * 1.15 : w, decalSy = crater ? w * 1.15 : w;
    if (shape !== "bullet") {
      const profile = WEAPON_SHAPE_PROFILES[shape];
      const maxSpan = thin !== undefined ? Math.min(0.18, thin * 0.55) : 0.48;
      const maxDepth = thin !== undefined ? thin * 0.24 : 0.42;
      sx = Math.min(maxSpan, w * profile.widthScale);
      sy = Math.min(maxSpan, w * profile.heightScale);
      sz = Math.min(maxDepth, (openCenter ? w : depth) * profile.depthScale);
      const lipMul = openCenter ? 1.18 : 1.08;
      decalSx = sx * lipMul;
      decalSy = sy * lipMul;
    }

    // Outer flush jagged pixel-art splatter lip. A crater or blast is open in the middle, so its internal ribs/organs show.
    const decal = new THREE.Mesh(SQUARE, this.holeMat(colours, dent, openCenter ? variant + 4 : variant, shape));
    decal.scale.set(decalSx, decalSy, 1); decal.position.z = 0.003;
    // Collar walls, core and (in a crater/blast) layered ribs, spine & organs: one drawn thing, really recessed.
    const inside = new THREE.Mesh(this.pit(outerCol, midCol, coreCol, ribCol, shape), this.pitMat);
    inside.scale.set(sx, sy, sz);
    decal.raycast = inside.raycast = g.raycast = noRay;
    g.add(decal, inside);
    g.position.copy(at); g.lookAt(W.copy(at).add(n)); pin(g, on);
    if (crater) { const close = openCrater(crater, g, new THREE.Vector3(sx, sy, sz), this.view); g.addEventListener("removed", close); }
    this.holes.push(g); if (this.holes.length > HOLES) this.holes.shift()!.removeFromParent();
  }

  /** One frame: blocks fall, bounce and lie; a creature brought back gets its head back. True while something moves. */
  step(dt: number, floor: (x: number, z: number) => number): boolean {
    if (!Number.isFinite(dt) || dt < 0) return false;
    let moving = this.stepBodies(dt, floor);
    if (this.warm && this.view) { this.warm.removeFromParent(); this.warm = undefined; }
    for (const [root,patient] of this.patients) {
      const { injury, alive, falling, started } = patient;
      patient.age += dt;
      // Guest.die takes ownership synchronously. Plain props and stand-ins
      // have no Guest, so their fall is driven by this same wounds clock.
      if (!started && injuries.get(root) !== injury) { this.patients.delete(root); continue; }
      const dead = alive?.() === false;
      if (!root.parent || (started && !dead) || (!alive && patient.age > 12)) {
        if (falling) falling.undo();
        else if (!started) injury.rig?.undo();
        injuries.delete(root); this.patients.delete(root); moving = true; continue;
      }
      if (dead && !started && !corpseHits.has(root) && injury.kind !== "villager") {
        patient.started = true;
        if (injury.kind === "humanoid" && root.getObjectByProperty("isSkinnedMesh", true) === undefined
            && root.getObjectsByProperty("isGroup", true).some(n => limbJointOf([n.name]) === "knee")) {
          injuries.delete(root);
          patient.falling = standInFall(root, injury.hit, floor);
          patient.falling.step(dt);
        } else void Ragdoll.start(root.name,root,root,[],floor,null).then(r => {
          if (this.patients.get(root) === patient) patient.falling = r;
          else r.undo();
        }).catch(() => {
          // The fall never started: without this the creature stands there dead and the view redraws for good.
          if (this.patients.get(root) !== patient) return;
          injury.rig?.undo();
          if (injuries.get(root) === injury) injuries.delete(root);
          if (root.parent) patient.falling = standInFall(root, injury.hit, floor);
          else this.patients.delete(root);
        });
        moving = true;
      } else if (falling) {
        falling.step(dt);
        if (falling instanceof Ragdoll && falling.failed) {
          falling.undo();
          patient.falling = standInFall(root, injury.hit, floor);
          moving = true;
        } else moving ||= !falling.settled;
      } else if (started) {
        // Keep drawing while Rapier loads, even after the last particle sleeps.
        moving = true;
      } else if (!started) {
        if (injury.rig) moving = injury.rig.step(dt,floor) || moving;
        else { injuries.delete(root); this.patients.delete(root); }
      }
    }
    if (this.bones.size) this.tidyBones();
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const g = this.gone[i]!; g.t += dt;
      const alive = g.alive?.() ?? true; if (!alive) g.died = true;
      /* one with no life of its own (a plain model) has it back after a while, to be shot at again */
      if ((g.died && alive) || (!g.died && g.t > 12) || !g.root.parent) { g.undo(); this.gone.splice(i, 1); moving = true; continue; }
      const { limb, velocity: v } = g;
      if (limb?.visible && v && dt > 0) {
        moving = true;
        v.y -= 14 * dt;
        limb.position.addScaledVector(v, dt);
        if (g.spin) { limb.rotation.x += g.spin.x * dt; limb.rotation.y += g.spin.y * dt; limb.rotation.z += g.spin.z * dt; }
        else { limb.rotation.x += 5.6 * dt; limb.rotation.z += 3.1 * dt; }
        const gap = PART.setFromObject(limb).min.y - floor(limb.position.x, limb.position.z);
        if (gap <= 0) {
          limb.position.y -= gap;
          if (v.y < -1.6) v.multiplyScalar(.35).setY(-v.y);
          else if (v.y <= 0) { g.velocity = undefined; g.spin = undefined; }
        }
      }
    }
    for (const [jaw, j] of this.jaws) {
      const alive = j.alive?.() ?? true; if (!alive) j.died = true;
      if (!j.root.parent) this.jaws.delete(jaw);
      else if (j.died && alive) { this.healJaw(jaw); moving = true; }
    }
    if (dt <= 0) return false;
    for (let i = 0; i < LOOSE; i++) {
      const b = this.bits[i]!; if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); moving = true; continue; }
      if (b.v.lengthSq() > 0) {
        b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt; moving = true;
        const y = floor(b.p.x, b.p.z) + b.s / 2;
        if (b.p.y < y && b.v.y < 0) { b.p.y = y; if (b.v.y > -1.2) { b.v.set(0, 0, 0); b.r.x = b.r.z = 0; } else { b.v.y *= -0.32; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.5); } }
      }
      const s = b.s * Math.min(1, (b.life - b.t) * 2); if (s < b.s) moving = true;
      this.mesh.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(b.r), V.setScalar(s)));
    }
    if (moving) this.mesh.instanceMatrix.needsUpdate = true;
    return moving;
  }
  info() {
    let torsoCarved = 0;
    for (const mask of this.torsos.values()) torsoCarved += torsoCountGone(mask);
    return { holes: this.holes.length, loose: this.bits.filter((b) => b.on).length, bursts: this.bursts, made: this.made, stopped: this.stopped, headless: this.gone.filter(g => !g.limb).length, torsoCarved };
  }
  /** Release the previous arena's actors and effects, keeping the render pools for the next round. */
  resetWorld() {
    for (const root of this.corpseVisuals.keys()) this.restoreCorpse(root);
    this.releaseBody();
    this.targets.clear();
    this.heads.clear();
    this.bodies.clear();
    this.fourLegged.clear();
    this.torsos.clear();
    for (const [root,patient] of this.patients) {
      patient.falling?.undo();
      if (injuries.get(root) === patient.injury) {
        patient.injury.rig?.undo();
        injuries.delete(root);
      }
    }
    this.patients.clear();
    for (const jaw of [...this.jaws.keys()]) this.healJaw(jaw);
    for (const g of this.gone) g.undo();
    this.gone = [];
    this.tidyBones();
    for (const h of this.holes) h.removeFromParent();
    this.holes = [];
    this.bits.forEach((bit, i) => {
      bit.on = false;
      this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = this.cut = this.bursts = this.made = this.stopped = 0;
  }
  dispose() {
    this.resetWorld();
    this.bodyWorld = undefined;
    this.group.removeFromParent(); this.mesh.material.dispose(); this.mesh.dispose(); for (const m of this.mats.values()) m.dispose(); this.mats.clear(); for (const m of this.holeMats.values()) { m.map?.dispose(); m.dispose(); } this.holeMats.clear();
    for (const g of this.pits.values()) g.dispose(); this.pits.clear(); this.pitMat.dispose(); this.view = undefined; this.warm = undefined;
    for (const m of retired.splice(0)) m.dispose(); }
}

/** Keeps where it is in the world, and its size, on a part that may be scaled. */
function pin(g: THREE.Object3D, on: THREE.Object3D) {
  on.updateWorldMatrix(true,false);
  g.updateMatrix();
  g.matrix.premultiply(M.copy(on.matrixWorld).invert());
  g.matrixAutoUpdate = false;
  on.add(g);
}

function skeletonContact(hit: THREE.Intersection, names: string[], zone: Zone, root: THREE.Object3D) {
  const name = names.find(n => /rib|jaw|skull|head|neck|pelvis|spine|arm|leg|elbow|hand|knee|shin|foot|chest|torso|body/i.test(n)) ?? zone;
  const left = root.worldToLocal(hit.point.clone()).x >= 0;
  const m = hit.object;
  if (m instanceof THREE.Mesh && m.geometry.type === "BoxGeometry") {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    if (b) {
      const local = m.worldToLocal(hit.point.clone());
      const h = (local.y-b.min.y)/Math.max(.001,b.max.y-b.min.y);
      if (/^(head|skull)$/i.test(name) && h < .2) return "jaw";
      if (/arm|leg/i.test(name) && !/upper|lower|fore/i.test(name) && h < .5)
        return boneForZone(name,left).replace("_upper","_lower");
      if (/body|torso|chest|ribcage/i.test(name)) {
        if (h < .2) return "pelvis";
        if (h < .4) return "spine_lower";
        return boneForZone("chest",local.x >= (b.min.x+b.max.x)/2,h > .74 ? 1 : h > .56 ? 2 : 3);
      }
    }
  }
  return boneForZone(name,left);
}

function surfaceNormal(hit: THREE.Intersection, dir: THREE.Vector3) {
  const n = hit.face ? hit.face.normal.clone().applyNormalMatrix(M3.getNormalMatrix(hit.object.matrixWorld)) : dir.clone().negate();
  return n.dot(dir)>0 ? n.negate() : n;
}

/** The struck part's thinnest side, in blocks. A skin has no box of its own per bone: a tenth of the creature's height. */
function boneMinAxis(hit: THREE.Intersection, tall: number) {
  const m = hit.object;
  if (!(m instanceof THREE.Mesh) || m instanceof THREE.SkinnedMesh) return tall * .1;
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  const size = m.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(m.getWorldScale(new THREE.Vector3()));
  return Math.min(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)) || tall * .1;
}

function visibleBody(root: THREE.Object3D) {
  const box = new THREE.Box3(), part = PART;
  root.traverseVisible(o=>{
    const mesh=o as THREE.SkinnedMesh;
    if (!mesh.isMesh || /dragline|prey|boulder|web_|^wound/.test(o.name) || /^wound/.test(o.parent?.name ?? "")) return;
    const source = mesh.isSkinnedMesh ? mesh : mesh.geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    if (source.boundingBox) box.union(part.copy(source.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  return box.isEmpty()?box.setFromObject(root):box;
}
/** The part a triangle moves with: its mesh, or on a skin the bone that holds it most. */
function boneAt(h: THREE.Intersection): THREE.Object3D {
  const m = h.object as THREE.SkinnedMesh;
  if (!m.isSkinnedMesh || !h.face) return m;
  const ix = m.geometry.attributes.skinIndex!, w = m.geometry.attributes.skinWeight!, a = h.face.a; let best = 0;
  for (let i = 1; i < 4; i++) if (w.getComponent(a, i) > w.getComponent(a, best)) best = i;
  return m.skeleton.bones[ix.getComponent(a, best)] ?? m;
}
type Head = { box: THREE.Box3; under: THREE.Object3D; hide: () => () => void };
/** The whole head: the highest part up the chain still named one, and all that hangs on it. */
function headOf(root: THREE.Object3D, part: THREE.Object3D, hit: THREE.Intersection): Head | null {
  let top: THREE.Object3D | null = null;
  for (let o: THREE.Object3D | null = part; o && o !== root; o = o.parent) if (/head|skull/i.test(o.name)) top = o;
  top ??= part === hit.object && !(part as THREE.SkinnedMesh).isSkinnedMesh && part !== root ? part : (part as THREE.Bone).isBone ? part : null;
  return top && top !== root ? subtree(root, top) : null;
}
function subtree(root: THREE.Object3D, top: THREE.Object3D): Head | null {
  if (!top.parent) return null;
  const node = top, box = new THREE.Box3(), kin = new Set<THREE.Object3D>(); node.traverse((o) => kin.add(o));
  root.traverseVisible((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isMesh || !m.visible) return;
    if (!m.isSkinnedMesh) { if (kin.has(m) && !/^wound/.test(m.parent?.name ?? "")) box.expandByObject(m); return; }
    const ix = m.geometry.attributes.skinIndex!, w = m.geometry.attributes.skinWeight!, ours = m.skeleton.bones.map((b) => kin.has(b));
    for (let i = 0; i < ix.count; i++) { let b = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, b)) b = k; if (ours[ix.getComponent(i, b)]) box.expandByPoint(m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld)); }
  });
  if (box.isEmpty()) return null;
  return { box, under: node.parent!, hide: () => {
    const was = node.scale.clone(), seen = node.visible;
    /* a bone drawn by a skin is shrunk to nothing every frame (a clip may set its size back) */
    if ((node as THREE.Bone).isBone) { const small = () => { node.scale.setScalar(1e-4); }; small(); const up = node.updateMatrixWorld; node.updateMatrixWorld = function (f) { small(); this.updateMatrix(); up.call(this, true || f); }; return () => { node.updateMatrixWorld = up; node.scale.copy(was); }; }
    node.visible = false; return () => { node.visible = seen; };
  } };
}
/** The skin's colour where it was struck (its texture's own pixel, else the material's colour). */
function skinOf(h: THREE.Intersection): THREE.Color {
  const m = h.object as THREE.Mesh, mt = (Array.isArray(m.material) ? m.material[h.face?.materialIndex ?? 0] : m.material) as THREE.MeshStandardMaterial, c = mt?.color?.clone() ?? new THREE.Color("#b98b6b"), img = mt?.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!img || !h.uv) return c;
  const data = (img as unknown as { data?: Uint8Array }).data;
  if (data instanceof Uint8Array && data.length === img.width * img.height * 4) {
    const uv = mt.map!.transformUv(h.uv.clone());
    const px = Math.max(0, Math.min(img.width - 1, Math.floor(uv.x * img.width)));
    const py = Math.max(0, Math.min(img.height - 1, Math.floor(uv.y * img.height)));
    const i = 4 * (py * img.width + px);
    if (data[i + 3]! > 20) c.setRGB(data[i]! / 255, data[i + 1]! / 255, data[i + 2]! / 255, THREE.SRGBColorSpace);
  }
  return c;
}

// Cut only this actor's skin, never a shared material. The local boxes follow
// the hit bone even on a skinned mesh. Leave raycasting intact for later hits.
const MAX_CUTS = 8;
/** `frame`: from the struck mesh's own space into the hole's. Fixed for a hole on the mesh itself; for one on a bone it is
 *  worked out again only when the bone or the mesh has moved (`at`, `on`). */
type Cut = { hole: THREE.Object3D; width: THREE.Vector3; frame: THREE.Matrix4; at?: THREE.Matrix4; on?: THREE.Matrix4 };
type Skin = THREE.Material | THREE.Material[];
type Opening = { cuts: Cut[]; wear: () => void; restore: () => void };
const openings = new WeakMap<THREE.Mesh, Opening>();
/** The last few cut skins taken off. Kept a while so their shaders are still there for the next creature of that kind. */
const retired: THREE.Material[] = [], RETIRED = 16;
/** Which skin a cut one was made from: something may put a cut skin back after its craters are gone, and one is never cut twice. */
const uncut = new WeakMap<THREE.Material, THREE.Material>();
const list = (s: Skin) => Array.isArray(s) ? s : [s];
const plain = (s: Skin): Skin => Array.isArray(s) ? s.some((m) => uncut.has(m)) ? s.map((m) => uncut.get(m) ?? m) : s : uncut.get(s) ?? s;
const same = (a: Skin, b: Skin) => { const x = list(a), y = list(b); return x.length === y.length && x.every((m, i) => m === y[i]); };

/** The skin under a hit's red flash. `change` may put another in its place; the flash stays on top either way. */
function ownSkin(mesh: THREE.Mesh, change?: (own: Skin) => Skin): Skin {
  const seen = mesh.material;
  unflashPart(mesh);
  const own = mesh.material, flashing = own !== seen;
  if (change) mesh.material = change(own);
  if (flashing) flashPart(mesh, seen as THREE.Material);
  return own;
}

/** A copy of a skin that leaves out what is inside its craters. Same source shader, same patched one: the key says so. */
function craterSkin(source: THREE.Material, frames: { value: THREE.Matrix4[] }, count: { value: number }, aim: (drawn: THREE.Object3D) => void) {
  // As the source is now: what patches it later patches this copy too, and must not be in the shader twice.
  const mat = source.clone(), before = source.onBeforeCompile, key = "wound-crater:" + source.customProgramCacheKey();
  const compile: THREE.Material["onBeforeCompile"] = (shader, renderer) => {
    before.call(source, shader, renderer);
    // A shader without these has nowhere to cut: it keeps its skin, with the hole's splatter on it.
    if (!shader.vertexShader.includes("#include <project_vertex>") || !shader.fragmentShader.includes("#include <clipping_planes_fragment>")) return;
    shader.uniforms.craterFrames = frames;
    shader.uniforms.craterCount = count;
    shader.vertexShader = "varying vec3 woundAt;\n" + shader.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\nwoundAt = transformed;");
    shader.fragmentShader = `varying vec3 woundAt;
      uniform mat4 craterFrames[${MAX_CUTS}];
      uniform int craterCount;
      ` + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      for (int i = 0; i < ${MAX_CUTS}; i++) {
        if (i >= craterCount) break;
        vec3 p = (craterFrames[i] * vec4(woundAt, 1.)).xyz;
        if (max(abs(p.x), abs(p.y)) < .286 && abs(p.z) < .12) discard;
      }`);
  };
  // The light lab patches whatever is in the scene once. It has already done this one, through its source.
  if (/\|lab/.test(key)) Object.defineProperties(mat, {
    onBeforeCompile: { get: () => compile, set: noRay }, customProgramCacheKey: { get: () => () => key, set: noRay },
  });
  else { mat.onBeforeCompile = compile; mat.customProgramCacheKey = () => key; }
  mat.onBeforeRender = (renderer, scene, camera, geometry, object, group) => {
    source.onBeforeRender(renderer, scene, camera, geometry, object, group);
    aim(object as unknown as THREE.Object3D);
  };
  uncut.set(mat, source);
  return mat;
}

function openCrater(mesh: THREE.Mesh, hole: THREE.Object3D, width: THREE.Vector3, view?: View) {
  let state = openings.get(mesh);
  if (state) state.wear(); // a look put on over it since may have taken it off
  else {
    const original = plain(ownSkin(mesh)), cuts: Cut[] = [];
    const frames = { value: Array.from({ length: MAX_CUTS }, () => new THREE.Matrix4()) }, count = { value: 0 };
    const aim = (drawn: THREE.Object3D) => {
      count.value = Math.min(cuts.length, MAX_CUTS);
      // Creatures of many parts are drawn as one body (oneBody.ts), whose corners are not in this mesh's own space.
      const joined = drawn !== mesh && (drawn as THREE.Mesh).geometry !== mesh.geometry;
      for (let i = 0; i < count.value; i++) {
        const cut = cuts[cuts.length - 1 - i]!;
        if (joined) { intoHole(frames.value[i]!.copy(cut.hole.matrixWorld), cut.width).multiply(drawn.matrixWorld); continue; }
        if (cut.at && cut.on && !(cut.at.equals(cut.hole.matrixWorld) && cut.on.equals(mesh.matrixWorld))) {
          cut.at.copy(cut.hole.matrixWorld); cut.on.copy(mesh.matrixWorld);
          intoHole(cut.frame.copy(cut.at), cut.width).multiply(cut.on);
        }
        frames.value[i]!.copy(cut.frame);
      }
    };
    const copies = list(original).map(source => craterSkin(source, frames, count, aim));
    const worn: Skin = Array.isArray(original) ? copies : copies[0]!;
    let ready = !view;
    const opened: Opening = state = { cuts,
      wear: () => { if (ready && openings.get(mesh) === opened) ownSkin(mesh, (own) => same(plain(own), original) ? worn : own); },
      restore: () => {
        ownSkin(mesh, (own) => own === worn ? original : own);
        openings.delete(mesh);
        // Nothing is cut any more, wherever it is still worn, and a kept skin does not hold on to its creature.
        count.value = 0;
        copies.forEach((m, i) => { m.onBeforeRender = list(original)[i]!.onBeforeRender; });
        retired.push(...copies);
        while (retired.length > RETIRED) retired.shift()!.dispose();
      } };
    openings.set(mesh, opened);
    if (view) { const done = () => { ready = true; opened.wear(); }; void readied(mesh, worn, view).then(done, done); }
    else opened.wear();
  }
  // `pin` has just set the hole's place on its parent.
  const cut: Cut = hole.parent === mesh ? { hole, width, frame: intoHole(hole.matrix.clone(), width) }
    : { hole, width, frame: new THREE.Matrix4(), at: new THREE.Matrix4().makeScale(0, 0, 0), on: new THREE.Matrix4() };
  state.cuts.push(cut);
  const { cuts, restore } = state;
  return () => {
    const i = cuts.indexOf(cut); if (i < 0) return;
    cuts.splice(i, 1);
    if (!cuts.length) restore();
  };
}
/** A hole's own matrix, turned round (in place) to lead into it, one hole wide. */
function intoHole(m: THREE.Matrix4, width: THREE.Vector3) { return m.invert().premultiply(M.makeScale(1 / width.x, 1 / width.y, 1 / width.z)); }

/** Has the graphics card build a cut skin's shader on the side, as this scene draws it. Until it is ready the creature
 *  keeps its own skin with the hole's splatter on it, so a shot never waits for a shader. */
async function readied(mesh: THREE.Mesh, worn: Skin, { renderer, scene, camera, target }: View): Promise<unknown> {
  const own = mesh.material, before = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
  let ready: Promise<unknown>;
  try {
    mesh.material = worn; renderer.setRenderTarget(target);
    ready = renderer.compileAsync(mesh, camera, scene);
  } finally { mesh.material = own; renderer.setRenderTarget(before, face, level); }
  return ready;
}
