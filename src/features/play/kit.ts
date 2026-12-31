import { initialRing, type Ring, type exportRing } from "./ringLab.ts";
import { corps } from "./hotbar.ts";
/**
 * ✋ PLAYHAND: your body in sandbox Play: the hand (the game's arm, swaying, bobbing and swinging as in the game), the item
 * in it (the lantern under test hanging lower left, as in J's game, or a block in the fist), the hotbar, hits on
 * creatures, and breaking and placing blocks. The stage calls `frame()` each drawn frame while you Play; the Flyer calls
 * `attack()` and `use()` for the mouse buttons and `slot()` for keys 1 to 0.
 */
import * as THREE from "three";
import { consumeAimMenu } from "./adsInput";
import { GameArm, armRest } from "@/features/playtest/arm";
import { faceRingOutward } from "../models/held/ringOrientation.ts";
import { handScale } from "@/features/playtest/fov";
import type { World } from "../world/world.ts";
import { HandMotion, type HandPose } from "./hand.ts";
import { slideDefaults, type SlideFrame } from "./modPhysics.ts";
import type { WallJumpFrame } from "./wallJump.ts";
import { comfortAmount } from "../playtest/feel/comfort";
import { NightPack, type Egg } from "./nightMobs";
import { Hotbar, type HeldItem } from "./hotbar.ts";
import { BlockEdits, type Target } from "./blocks.ts";
import { bobView, shakeView } from "../playtest/physics.ts";
import { GunPlay, type GunHit } from "./gun.ts";
import { faceTurn } from "./ports.ts";
import { HeldPlay, type Mirror } from "./held.ts";
import type { Over } from "./lookOver.ts";
import { HopBody, hopHands } from "./handMoves.ts";
import type { HandPassNow, HandRoot } from "../models/select/held";
import { DoomHands, gauntlet } from "@/features/skins/doom/hands";
import { ShadowMe } from "./shadowMe";
import type { Power } from "@/features/skins/doom/rig";
import { DoomBeamLab } from "./doomBeamLab";
import { MountainLiftLab } from "./mountainLift";
import { SpecialWeaponsFx } from "./specialWeaponsFx";
import { CELL_CM, chipCells, simulateShot, weapons } from "./recoilAndPellets.ts";
import type { Cell } from "./craterSim.ts";
import { KillCam, deathPose, type Actor, type Death, type DeathPose, type KillCamSettings, type KillCamView, type Point } from "./killCam.ts";
import type { BlastEvent } from "./killstreakTablet.ts";
import { boundStage } from "../tune/stageSettings";

/** Project the frag disk onto XZ. Outer rays fly lower and lose speed with spread. */
export function computeCraterShrapnel(radius: number, depth: number, seed: number) {
  const { hits } = simulateShot("frag", radius, seed);
  const spread = weapons.frag.radiusCm + radius * weapons.frag.spreadCmPerM;
  const rim: { x: number; y: number }[] = [];
  const rays = hits.map(({ x, y }) => {
    const distance = Math.hypot(x, y);
    const fraction = distance / spread;
    const dx = distance ? x / distance : 1, dz = distance ? y / distance : 0;
    const reach = radius + Math.SQRT1_2;
    rim.push({ x: Math.round(dx * reach) * CELL_CM, y: Math.round(dz * reach) * CELL_CM });
    const lift = 1.6 - fraction;
    const speed = Math.sqrt(20 * (radius + depth)) / (1 + fraction);
    const horizontal = speed / Math.hypot(1, lift);
    return { vx: dx * horizontal, vy: lift * horizontal, vz: dz * horizontal };
  });
  // Blocks are indivisible. A seeded starting percentage spreads whole breaks
  // across the hits while retaining the solver's stacking and 100% cap.
  let credit = (Math.imul(seed, 0x9e3779b1) >>> 0) / 4294967296 * 100;
  const chips = chipCells(rim).filter(({ damagePercent }) => {
    credit += damagePercent;
    if (credit < 100) return false;
    credit -= 100;
    return true;
  }).map(({ x, y }) => ({ x, z: y }));
  return { rays, chips };
}

/** Short-lived fragments share one draw call per blast and never become pickups. */
export class CraterEdits extends BlockEdits {
  private burstAt = new THREE.Matrix4();
  private bursts = new Set<{ mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
    rays: ReturnType<typeof computeCraterShrapnel>["rays"]; age: number }>();

  burst([x,y,z]: Cell, rays: ReturnType<typeof computeCraterShrapnel>["rays"]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.11,.1,.32),
      new THREE.MeshLambertMaterial({ color: 0x807b77 }), rays.length);
    mesh.position.set(x+.5,y+1.2,z+.5);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.group.add(mesh);
    this.bursts.add({ mesh, rays, age: 0 });
  }

  private clearBursts(expiredOnly = false) {
    for (const burst of this.bursts) {
      const { mesh } = burst;
      if (expiredOnly && mesh.count) continue;
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      this.bursts.delete(burst);
    }
  }

  override resetTerrain() { this.clearBursts(); super.resetTerrain(); }
  override dispose() { this.clearBursts(); super.dispose(); }

  override step(dt: number, eye: THREE.Vector3, base: World) {
    for (const burst of this.bursts) {
      const { mesh, rays } = burst;
      const t = burst.age += dt;
      mesh.count = 0;
      for (const { vx, vy, vz } of rays) {
        const y = vy*t - 10*t*t;
        if (y < -.2) continue;
        this.burstAt.makeRotationY(Math.atan2(vx, vz)).setPosition(vx*t, y, vz*t);
        mesh.setMatrixAt(mesh.count++, this.burstAt);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.clearBursts(true);
    return super.step(dt, eye, base) || this.bursts.size > 0;
  }
}

const D = THREE.MathUtils.degToRad;
/** The lantern's place in the view (70° hand pass, metres in front of the eye), measured off J's screenshot: lower
 *  left, about a third of the view tall. The pivot is its handle. */
const LANTERN_AT = new THREE.Vector3(-0.46, 0.06, -1);
const LANTERN_H = 0.42;

/** One draw per prop. The same unit cube also fits between two ragdoll joints. */
class LabBoxes extends THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> {
  private part = new THREE.Object3D();
  private tint = new THREE.Color();
  constructor(name: string, capacity: number) {
    super(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false }), capacity);
    this.name = name;
    this.frustumCulled = false;
    this.count = 0;
    this.raycast = () => {};
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0, tilt = 0, roll = 0) {
    const p = this.part;
    p.position.set(x, y, z);
    p.scale.set(w, h, d);
    p.rotation.set(tilt, yaw, roll, "YXZ");
    p.updateMatrix();
    this.setMatrixAt(this.count, p.matrix);
    this.setColorAt(this.count++, this.tint.setHex(color));
  }
  flush() {
    this.instanceMatrix.needsUpdate = true;
    if (this.instanceColor) this.instanceColor.needsUpdate = true;
  }
  override dispose() {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    super.dispose();
    return this;
  }
}

function tacticalTablet() {
  const pad = new LabBoxes("play_tablet", 48);
  pad.material.fog = false;
  pad.box(0, 0, 0, .58, .36, .042, 0x242e34);
  pad.box(0, 0, .022, .51, .30, .008, 0x0a252d);
  for (let i = -4; i <= 4; i++) pad.box(i*.052, 0, .027, .002, .29, .001, 0x20515b);
  for (let i = -2; i <= 2; i++) pad.box(0, i*.052, .027, .5, .002, .001, 0x20515b);
  pad.box(0, 0, .03, .064, .005, .004, 0x80ffee);
  pad.box(0, 0, .03, .005, .064, .004, 0x80ffee);
  for (const s of [-1, 1]) {
    pad.box(s*.14, s*.066, .03, .014, .014, .005, 0xff9755);
    pad.box(s*.28, .155, 0, .055, .065, .064, 0x465859);
    pad.box(s*.28, -.06, 0, .052, .21, .063, 0x10181d);
    pad.box(s*.285, -.118, .01, .102, .135, .117, 0xab7859);
    pad.box(s*.249, -.077, .063, .066, .075, .04, 0xe3b18b);
    pad.box(s*.32, -.215, .073, .119, .18, .12, 0x364947, 0, -.5, s*.32);
    pad.box(s*.298, -.177, .052, .124, .037, .128, 0x1b292c, 0, -.5, s*.32);
  }
  pad.box(.21, .165, .024, .028, .008, .006, 0x78ff94);
  pad.flush();
  return pad;
}

function drawBody(mesh: LabBoxes, body: DeathPose, jacket: number) {
  const { hip, chest, skull, yaw, tilt } = body;
  const limb = (a: Point, b: Point, w: number, d: number, color: number) => {
    const dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z;
    const side = dx*Math.cos(yaw) - dz*Math.sin(yaw);
    const back = dz*Math.cos(yaw) + dx*Math.sin(yaw);
    mesh.box((a.x+b.x)/2, (a.y+b.y)/2, (a.z+b.z)/2, w, Math.hypot(dx, dy, dz), d, color,
      yaw, Math.atan2(back, dy), Math.atan2(-side, Math.hypot(back, dy)));
  };
  limb(hip, chest, .39, .28, jacket);
  mesh.box(skull.x, skull.y, skull.z, .31, .30, .29, 0xd9a57d, yaw, tilt);
  mesh.box(skull.x+.094*Math.sin(yaw)*Math.sin(tilt), skull.y+.094*Math.cos(tilt),
    skull.z+.094*Math.cos(yaw)*Math.sin(tilt), .33, .14, .31, 0x343739, yaw, tilt);
  for (const l of [body.left, body.right]) {
    limb(l.thigh, l.kneecap, .18, .20, 0x41546b);
    limb(l.kneecap, l.ankle, .17, .19, 0x273448);
    limb(l.shoulder, l.joint, .15, .16, jacket);
    limb(l.joint, l.hand, .14, .15, 0xb88464);
  }
}

type LiveBlast = Pick<BlastEvent, "craterRadius" | "craterDepth" | "killRadius" | "visualScale">;

export type Creature = { id: string; root: THREE.Object3D; name?: string; /** false once it lies dead */ alive?: () => boolean; hurt: (dir: [number, number], by?: number, hit?: GunHit) => void; /** fire or beam contact on a limb/zone */ ignite?: (where?: string) => void };
export type PlayCtx = {
  dt: number;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  /** The world's drawn group (its chunks), for the blocks you can reach. */
  worldRoot: THREE.Object3D | null;
  world: World;
  look: { yaw: number; pitch: number };
  eye: THREE.Vector3;
  onGround: boolean;
  slide?: SlideFrame;
  wallJump?: WallJumpFrame;
  flying?: boolean;
  creatures: () => Creature[];
  /** 🏃 ONESTEP: the landing shake now (degrees) and the body's clock (seconds), as Play shows it. */
  shake?: { deg: number; t: number };
};

export class PlayKit {
  onTogglePartRate?: () => void;
  /** On the camera: sways and bobs. */
  readonly hand = new THREE.Group();
  readonly arm = new GameArm(true);
  private armInner: THREE.Object3D;
  /** 🔨 ANVIL: the other fist (the same arm, mirrored), up only while your hands are bare. */
  private other = new GameArm(true, true);
  private armTail: THREE.Matrix4;
  /** The block in the fist (inside the arm). */
  ring: Ring = initialRing;
  profile?: Parameters<typeof exportRing>[1];
  private band = new THREE.Mesh(new THREE.TorusGeometry(.115,.033,6,16),
    new THREE.MeshBasicMaterial({ depthTest:false, toneMapped:false, transparent:true }));
  private shapes = {
    block:new THREE.BoxGeometry(),
    dome:new THREE.SphereGeometry(.5,24,12,0,Math.PI*2,0,Math.PI/2),
    orb:new THREE.IcosahedronGeometry(.5,1),
    wave:new THREE.TorusGeometry(.5,.035,6,48).rotateX(Math.PI/2),
  };
  private construct = new THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>(this.shapes.block,new THREE.MeshBasicMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide }));
  private castAt = -Infinity;
  castRing() {
    const now = performance.now()/1000;
    if (now-this.castAt < this.ring.cooldown || !this.ctx) return;
    this.castAt = now;
    this.ctx.scene.add(this.construct);
    this.construct.position.copy(this.ctx.camera.position);
    this.construct.quaternion.copy(this.ctx.camera.quaternion);
    this.construct.translateZ(-4);
    if (["Dome","Bridge","Shockwave"].includes(this.ring.power)) this.construct.translateY(-1.25);
  }
  private ringFrame() {
    const r=this.ring, now=performance.now()/1000, t=now-this.castAt;
    const pulse=.8+.2*Math.sin(now*r.pulse*.055);
    this.band.material.color.set(corps[r.corps]).multiplyScalar(r.glow/100*pulse);
    this.band.scale.setScalar(.8+r.aura*.002);
    const obj=this.construct;
    obj.visible=t<1.5;
    if (!obj.visible) return;
    obj.geometry = r.power==="Dome" ? this.shapes.dome : r.power==="Blast" ? this.shapes.orb :
      r.power==="Shockwave" ? this.shapes.wave : this.shapes.block;
    obj.material.color.copy(this.band.material.color);
    obj.material.opacity=r.opacity/100*Math.min(1,(1.5-t)*3);
    const w=r.width/100, a=r.aura/100, travel=t*r.flight/100;
    const sizes:Record<Ring["power"],[number,number,number]>={
      Blast:[w,w,1+4*t], Beam:[.16*w,.16*w,7], Wall:[4*a,3*a,.2],
      Dome:[3*a,3*a,3*a], Bridge:[2*w,.15,7], Shockwave:[6*t*a,.1,6*t*a],
      Tether:[.06*w,.06*w,7], Flight:[w,.15,1+travel*5],
    };
    obj.scale.set(...sizes[r.power]);
  }
  private fistItem = new THREE.Group();
  /** Empties the fist and frees what was made for it. The ring's band is shared: it stays live until the kit closes. */
  private clearFist() {
    this.fistItem.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m === this.band) return;
      m.geometry.dispose();
      for (const mat of [m.material].flat()) mat.dispose();
    });
    this.fistItem.clear();
  }
  /** Reused by every frame(), so a drawn frame makes no new ones. */
  private lookDir = new THREE.Vector3();
  private feetAt = new THREE.Vector3();
  private armTurn = new THREE.Matrix4();
  private combinedCreatures: Creature[] = [];
  /** The world's creatures and the night's, in one reused list, filled again at each call: read it at once, never keep it. */
  private mergeCreatures(world: Creature[]) {
    const all = this.combinedCreatures;
    all.length = 0;
    for (const c of world) all.push(c);
    for (const c of this.night.targets) all.push(c);
    return all;
  }
  /** The lantern: pivot at its handle (inside the hand, not the arm). */
  private lantern = new THREE.Group();
  private lanternUrl: string | null = null;
  readonly motion = new HandMotion();
  readonly hotbar = new Hotbar();
  readonly edits = new CraterEdits();
  pose: HandPose | null = null;
  /** 🔫 GUNHAND: Mark up holds the view: nothing in the hand starts, fires or moves. */
  frozen = false;
  attacking = false;
  aim: Target | null = null;
  hits: { id: string; at: number }[] = [];
  private last = new THREE.Vector3(NaN, 0, 0);
  private bobOn = { x: 0, y: 0, rz: 0, rx: 0 };
  readonly night = new NightPack();
  spawnNight(eggs: readonly Egg[]) {
    this.night.eyeLift = this.eyeLift;
    if (this.ctx) this.night.spawn(this.ctx, eggs);
  }
  private nightQueue: readonly Egg[] = [];
  /** These mobs come in on the next Play frame, round where you stand then (the world may be changing right now, or Play not
   *  be on yet). A new list replaces one still waiting. */
  queueNight(eggs: readonly Egg[]) { this.nightQueue = eggs; }
  slideBlend = 0;
  /** The jump out of a slide, as your body does it in third person. */
  readonly hopBody = new HopBody();
  private ctx: PlayCtx | null = null;
  private shown = true;
  private tabletOverride: { lookPitchRad: number; raised: number } | null = null;
  private tablet?: LabBoxes;
  private blast?: { mesh: LabBoxes; age: number; scale: number; shake: number };
  readonly liveKillCam = new KillCam();
  liveKillView: KillCamView = { phase: "live" };
  private clock = 0;
  private actors: Actor[] = [];
  /** When the kill cam next needs the actors' places: it keeps 25 a second, so finding every creature on every frame was wasted. */
  private recordAt = 0;
  private rival?: Actor;
  private death?: Death;
  private bodies?: LabBoxes;
  private hiddenKiller?: THREE.Object3D;
  private get overriding() { return !!this.tabletOverride || !!this.death; }

  private stage() {
    const stage = boundStage();
    return stage?.flyer?.kit === this ? stage : null;
  }

  private syncView() {
    if (this.overriding) {
      this.attack(false);
      this.useUp();
      this.edits.show(null);
      this.aim = null;
    }
    this.showHands();
    const ctx = this.ctx;
    if (!ctx) return;
    const { camera, eye, look } = ctx;
    camera.position.copy(eye);
    camera.rotation.set(this.tabletOverride?.lookPitchRad ?? look.pitch, look.yaw, 0, "YXZ");
    this.attach(camera, ctx.scene);
    camera.updateMatrixWorld();
    this.stage()?.wakeFights();
  }

  setTabletState(open: boolean, lookPitchRad = -.95) {
    if (open && !this.shown) return;
    if (!open && !this.tabletOverride) return;
    this.tabletOverride = open ? { lookPitchRad, raised: this.tabletOverride?.raised ?? 0 } : null;
    if (open) this.tablet ??= tacticalTablet();
    this.syncView();
    if (open && this.ctx) this.tabletFrame(this.ctx, 0);
  }

  private tabletFrame({ camera, look }: PlayCtx, dt: number) {
    const pad = this.tablet!, pose = this.tabletOverride!;
    pose.raised = Math.min(1, pose.raised + dt * 5);
    const lift = (1 - pose.raised) ** 2 * comfortAmount();
    const k = handScale(camera.fov) * Math.min(1, camera.aspect * 1.15);
    camera.rotation.set(pose.lookPitchRad, look.yaw, 0, "YXZ");
    pad.scale.set(k, k, 1);
    pad.position.set(0, -(.077 + lift*.24)*k, -.57);
    pad.rotation.x = -.12 - .36*lift;
    camera.updateMatrixWorld();
  }

  /** Freeze the lab map's origin at launch. Steering remains in metres, even if the player walks away. */
  tabletMap(player: Point) {
    const ctx = this.ctx;
    if (!ctx) return;
    const { x, z } = ctx.eye, yaw = ctx.look.yaw;
    return (point: Point) => {
      const dx = point.x - player.x, dz = point.z - player.z;
      const wx = x + dx*Math.cos(yaw) + dz*Math.sin(yaw);
      const wz = z + dz*Math.cos(yaw) - dx*Math.sin(yaw);
      const y = ctx.world.heightAt(wx, wz);
      return { x: wx, y: Number.isFinite(y) ? y : ctx.eye.y - this.eyeLift, z: wz };
    };
  }

  /** World coordinates at the surface. Only BlockEdits owns terrain changes and their undo. */
  triggerLiveBlast(impact: Point, opts: LiveBlast) {
    const ctx = this.ctx;
    if (!ctx || !this.shown) return 0;
    const { world, eye } = ctx;
    const at = new THREE.Vector3().copy(impact);
    const cell: Cell = [Math.floor(at.x), Math.floor(at.y) - 1, Math.floor(at.z)];
    const radius = THREE.MathUtils.clamp(Math.round(opts.craterRadius), 1, 12);
    const depth = THREE.MathUtils.clamp(Math.round(opts.craterDepth), 1, 8);
    let removed = 0;
    if (opts.craterRadius > 0) {
      this.edits.index(ctx.worldRoot, at);
      removed = this.edits.dropCrater(world, cell, { radius, depth, layers: true, rim: true, debris: 0 });
    }
    const scale = THREE.MathUtils.clamp(opts.visualScale, .25, 3);
    const { rays } = computeCraterShrapnel(5*scale, 3*scale, cell[0] ^ cell[2]);
    this.edits.burst(cell, rays);
    const delta = new THREE.Vector3();
    const reach = opts.killRadius;
    for (const c of ctx.creatures()) {
      if (c.alive?.() === false) continue;
      c.root.getWorldPosition(delta).sub(at);
      const dist = delta.length();
      if (reach <= 0 || dist > reach * 1.45) continue;
      const lethal = dist <= reach;
      const force = (1 - dist / (reach*1.45)) * 5 / (Math.hypot(delta.x, delta.z) || 1);
      const damage = lethal ? 999 : Math.ceil((1.45 - dist/reach) * 40);
      c.hurt([delta.x*force, delta.z*force], lethal ? 1e6 : damage/40,
        { point: delta.clone().add(at), damage, zone: "body", burst: lethal });
    }
    const stage = this.stage();
    const strength = scale / (1 + eye.distanceTo(at) / Math.max(1, reach));
    const body = stage?.flyer?.player.body;
    if (body && eye.distanceTo(at) < reach) {
      delta.subVectors(eye, at).normalize().multiplyScalar(strength * 5);
      body.vel[0] += delta.x;
      body.vel[1] += strength * 3;
      body.vel[2] += delta.z;
    }
    const mesh = this.blast?.mesh ?? new LabBoxes("play_strike", 64);
    mesh.position.copy(at);
    this.edits.group.add(mesh);
    this.blast = { mesh, age: 0, scale, shake: 2.4*strength };
    stage?.wakeFights();
    return removed;
  }

  private blastFrame({ dt, camera }: PlayCtx) {
    const b = this.blast;
    if (!b) return;
    const { mesh, scale } = b, t = b.age += dt;
    if (t >= 2) { mesh.dispose(); this.blast = undefined; return; }
    mesh.count = 0;
    // A low expanding ring, hot core, then a rising column of cooling blocks.
    const wave = Math.min(1, t * 1.8);
    for (let i = 0; i < 24 && wave < 1; i++) {
      const a = i*Math.PI/12, r = wave*9;
      mesh.box(Math.sin(a)*r, .25, Math.cos(a)*r, r*.26, .38*(1-wave), .22, 0xffda8d, a);
    }
    for (let i = 0; i < 32; i++) {
      const a = i*2.4, u = Math.max(0, t-i*.009), r = Math.min(1, u*4)*(1+i%5)*.64;
      const size = Math.min(1, u*8, (2-t)*1.4)*(1+i%4*.38);
      const color = u < .16 ? 0xfff4bc : u < .38 ? 0xffaa32 : u < .7 ? 0xda531c : i%2 ? 0x49443f : 0x6d625b;
      mesh.box(Math.sin(a)*r, u*(2+i%6), Math.cos(a)*r, size, size, size, color, a+t, u);
    }
    mesh.scale.setScalar(scale);
    mesh.flush();
    if (!this.overriding && t < .68) {
      const s = shakeView(t, b.shake * (1-t/.68)**2 * comfortAmount());
      camera.rotateX(s.rx);
      camera.rotateZ(s.rz);
    }
  }
  private recordActors(ctx: PlayCtx) {
    const { eye, look } = ctx;
    const player: Actor = { id: "player", x: eye.x, y: eye.y - this.eyeLift, z: eye.z, eyeHeight: this.eyeLift,
      yaw: look.yaw, pitch: this.tabletOverride?.lookPitchRad ?? look.pitch };
    const actors = [player];
    const p = new THREE.Vector3(), dir = new THREE.Vector3();
    for (const c of ctx.creatures()) {
      if (c.alive?.() === false || !c.root.visible) continue;
      c.root.getWorldPosition(p);
      if (p.distanceToSquared(eye) > 48*48) continue;
      // Sandbox creatures face local +Z, while Three cameras look down -Z.
      c.root.getWorldDirection(dir);
      actors.push({ id: c.id, name: c.name, x: p.x, y: p.y, z: p.z,
        yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) });
      if (actors.length >= 33) break;
    }
    // Empty maps still have a stationary practice shooter watching the real player.
    const gap = this.rival && Math.hypot(this.rival.x-player.x, this.rival.z-player.z);
    if (!this.rival || !gap || gap < 3 || gap > 16) {
      const x = eye.x - Math.sin(look.yaw)*7, z = eye.z - Math.cos(look.yaw)*7;
      const h = ctx.world.heightAt(x, z);
      this.rival = { ...player, eyeHeight: undefined, id: "practice-rival", name: "Rook", x, y: Number.isFinite(h) ? h : player.y, z };
    }
    const rival = this.rival;
    rival.yaw = Math.atan2(rival.x-player.x, rival.z-player.z);
    rival.pitch = Math.atan2(player.y-rival.y-.35, Math.hypot(player.x-rival.x, player.z-rival.z));
    actors.push(rival);
    this.actors = actors;
    this.liveKillCam.record(this.clock, actors);
  }

  /** Accept a real fatal event, or stage a shot in the lab with the current player and nearest actor. */
  triggerLiveKillCam(input: Death | Pick<Death, "zone"> = { zone: "Chest" }, settings: Partial<KillCamSettings> = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.shown || this.death) return false;
    /* where everyone is at the fatal moment, not at the last sample */
    this.recordActors(ctx);
    if ("killer" in input) this.death = input;
    else {
      const victim = this.actors[0]!;
      let shooter = this.rival!, nearest = Infinity;
      for (const a of this.actors) {
        if (a === victim || a === this.rival) continue;
        const distance = Math.hypot(a.x-victim.x, a.y-victim.y, a.z-victim.z);
        if (distance > 1 && distance < nearest) { nearest = distance; shooter = a; }
      }
      const dx = shooter.x-victim.x, dz = shooter.z-victim.z;
      const height = input.zone === "Head" ? 1.66 : input.zone === "Legs" ? .57 : 1.28;
      const killer = { ...shooter, yaw: Math.atan2(dx, dz),
        pitch: Math.atan2(victim.y+height-shooter.y-1.62, Math.hypot(dx, dz)) };
      const ground = ctx.world.heightAt(victim.x, victim.z);
      this.death = { time: this.clock, victim, killer, weapon: "M1911", zone: input.zone,
        groundY: Number.isFinite(ground) ? Math.min(ground, victim.y) : victim.y };
    }
    this.syncView();
    this.drawKillCam(ctx, this.liveKillCam.die(this.death, settings));
    return true;
  }

  skipLiveKillCam() {
    if (!this.death) return;
    this.liveKillView = this.liveKillCam.skip();
    this.death = undefined;
    this.bodies?.removeFromParent();
    if (this.hiddenKiller) this.hiddenKiller.visible = true;
    this.hiddenKiller = undefined;
    this.syncView();
  }

  private drawKillCam(ctx: PlayCtx, view: KillCamView) {
    this.liveKillView = view;
    if (view.phase === "live") { this.skipLiveKillCam(); return; }
    const death = this.death!;
    const mesh = this.bodies ??= new LabBoxes("play_killcam", 22);
    if (mesh.parent !== ctx.scene) ctx.scene.add(mesh);
    mesh.count = 0;
    if (view.phase === "death_3p" && death.killer.id === this.rival?.id) {
      drawBody(mesh, deathPose({ ...death, victim: death.killer, killer: death.victim, groundY: death.killer.y }, 0), 0xb34a39);
    }
    if (view.phase === "killcam" && !this.hiddenKiller) {
      // Keep the killer's own head out of the lens. Never rewind a simulation transform.
      const root = ctx.creatures().find(c => c.id === death.killer.id)?.root;
      if (root?.visible) { this.hiddenKiller = root; root.visible = false; }
    }
    const victim = view.phase === "killcam" && view.frame.actors.find(a => a.id === death.victim.id);
    drawBody(mesh, view.body ?? deathPose({ ...death, victim: victim || death.victim, groundY: undefined }, 0), 0x259aa6);
    mesh.flush();
    const { position, target } = view.camera;
    ctx.camera.position.copy(position);
    ctx.camera.lookAt(target.x, target.y, target.z);
    ctx.camera.updateMatrixWorld();
  }

  /** 🔫 GUN1911B: the 1911 when one is in your hand (its own hand pass, shots, effects). */
  readonly gun = new GunPlay();
  /** 🎭 SKINFIT: a gauntlet, a ring or any other thing, in its own hand pass. */
  readonly worn = new HeldPlay();
  /** 🎭 DOOMTEN: the Iron Monarch's powers, and his gauntlets over your fists. */
  readonly doom = new DoomHands();
  /** 🎭 DOOMBEAM (note 65): your shadow in first person. */
  readonly me = new ShadowMe();
  private steel: [THREE.Group, THREE.Group] | null = null;
  /** 🎭 DOOM_BEAM_LAB: the twin air-beam, the crackle on every lance, and the iron test wall. */
  readonly beamLab = new DoomBeamLab();
  /** 🎭 DOOM_BEAM_LAB: the mountain lift as a power in hand (made when first held). */
  private lift: MountainLiftLab | null = null;
  /** 🎭 DOOM_BEAM_LAB: the Doom ability in hand ("gauntlet", "air", "lift" …), or "" for anything else. */
  ability() { return this.holdsPower() ? this.hotbar.held.take ?? "gauntlet" : ""; }
  private doomOn = false;
  /** ⚡ SPECIAL_WEAPONS_FX: the ray gun's plasma rings and the Wunderwaffe's chain lightning, on top of the gun's round. */
  readonly special = new SpecialWeaponsFx();

  /** How far your eye is over your feet now (1.62 standing, lower crouched or swimming): the Flyer sets it each step. */
  eyeLift = 1.62;

  constructor() {
    this.gun.wounds.bodyWorld = () => {
      const ctx = this.ctx;
      return ctx ? this.worldFor(ctx.world, () => ctx.eye.y - this.eyeLift) : undefined;
    };
    this.hand.name = "play_hand";
    this.armInner = this.arm.group.children[0]!;
    /* armRest = T(0.64, −0.6, −0.72) · RotY(45°) · tail: keep the tail, the swing moves the head. */
    this.armTail = new THREE.Matrix4().makeRotationY(D(45)).invert().multiply(new THREE.Matrix4().makeTranslation(-0.64000005, 0.6, 0.71999997)).multiply(armRest());
    this.hand.add(this.arm.group, this.other.group);
    this.other.group.visible = false;
    /* The fist: the arm's hand end (−1, 9..10 px along the arm). */
    this.fistItem.position.set(-1 / 16, 10.5 / 16, 0);
    this.fistItem.name = "play_fist_item";
    this.armInner.add(this.fistItem);
    this.lantern.name = "play_lantern";
    this.hand.add(this.lantern);
    this.setItem(this.hotbar.held);
  }

  attach(camera: THREE.Camera, scene: THREE.Scene) {
    if (this.overriding) this.hand.removeFromParent();
    else if (this.hand.parent !== camera) camera.add(this.hand);
    if (this.tablet) {
      this.tablet.visible = !!this.tabletOverride && !this.death && this.shown;
      if (this.tablet.visible && this.tablet.parent !== camera) camera.add(this.tablet);
    }
    if (this.edits.group.parent !== scene) scene.add(this.edits.group);
    // Wounds belong to the world, even when the gun's effects are hidden.
    if (this.gun.wounds.group.parent !== scene) scene.add(this.gun.wounds.group);
  }
  private showHands() {
    const on = this.shown && !this.overriding;
    this.hand.visible = on;
    this.me.root.visible = on;
    this.gun.show(on && this.holdsGun(), !on);
    this.worn.shown = on && this.holdsWorn();
    this.doom.shown = on && this.holdsPower();
  }
  show(on: boolean) {
    if (!on && this.shown) {
      this.setTabletState(false);
      this.skipLiveKillCam();
      this.liveKillCam.recorder.clear();
      this.recordAt = 0;
      this.rival = undefined;
      this.gun.wounds.releaseBody();
      this.ctx = null;
    }
    this.shown = on;
    this.gun.wounds.group.visible = on;
    this.showHands();
    this.edits.group.visible = on;
    if (!on) { this.gun.clearCuts(); this.doom.use(false); this.attacking = false; this.edits.stopDig(); this.edits.show(null); }
  }
  /** 🔫 GUN1911B: a gun is in your hand. */
  holdsGun() { return this.hotbar.held.kind === "gun"; }
  /** 🎭 SKINFIT: something worn or wielded that is no gun, lantern or block. */
  holdsWorn() { const k = this.hotbar.held.kind; return this.hotbar.held.id !== "lab-ring" && (k === "glove" || k === "ring" || k === "thing"); }
  /** 🎭 DOOMTEN: a power is in your hands. */
  holdsPower() { return this.hotbar.held.kind === "power"; }
  /** 🎭 SKINFIT: what the body in third person holds and does (null: bare hands, a block or a lantern). */
  mirror(): Mirror | null { return this.holdsGun() ? this.gun.mirror() : this.holdsWorn() ? this.worn.mirror() : null; }

  /** Puts the item in your hand: a lantern lower left (loaded once), a block in the fist. */
  setItem(item: HeldItem) {
    this.clearFist();
    this.special.arm(item.kind === "gun" ? `${item.id} ${item.label} ${item.url ?? ""}` : null);
    /* 🔨 ANVIL: bare hands: both fists up, they punch. */
    const bare = item.kind === "hand", power = item.kind === "power";
    this.motion.fists = bare;
    this.other.group.visible = bare || power;
    if (power && !this.steel) { this.steel = [gauntlet(), gauntlet()]; this.armInner.add(this.steel[0]); this.other.group.children[0]!.add(this.steel[1]); }
    if (this.steel) for (const s of this.steel) s.visible = power;
    this.other.group.position.set(0, 0, 0); this.other.group.rotation.set(0, 0, 0); this.other.group.scale.set(-1, 1, 1);
    /* 🎭 DOOM_BEAM_LAB: the air-beam and the lift are this lab's; the four beams and bursts stay DoomHands' */
    const own = power && (item.take === "air" || item.take === "lift");
    if (power && !own) { this.doom.take((item.take ?? "gauntlet") as Power); this.doom.shown = this.hand.visible; } else this.doom.hide();
    if (!power || item.take !== "air") this.beamLab.use(false);
    if (power && item.take === "lift") { this.lift ??= new MountainLiftLab(this); this.lift.start(); } else if (this.lift) { this.lift.engine.leftUp(); this.lift.stop(); }
    this.arm.group.position.set(0, 0, 0); this.arm.group.rotation.set(0, 0, 0);
    if (item.id === "lab-ring") {
      this.worn.shown = false;
      this.arm.group.visible = true;
      this.gun.show(false);
      this.lantern.visible = false;
      this.band.renderOrder = 1001;
      faceRingOutward(this.band.quaternion, new THREE.Quaternion().setFromRotationMatrix(armRest()));
      this.fistItem.add(this.band);
      return;
    }
    const worn = item.kind === "glove" || item.kind === "ring" || item.kind === "thing";
    this.worn.shown = worn && this.hand.visible;
    if (bare || power) { this.attacking = false; this.edits.stopDig(); this.arm.group.visible = true; this.gun.show(false); this.lantern.visible = false; return; }
    if (worn) { this.arm.group.visible = false; this.gun.show(false); this.lantern.visible = false; this.attacking = false; this.edits.stopDig(); this.worn.take(item.url ?? "", item.label); return; }
    /* 🔫 GUN1911B: a gun is drawn in its own pass with its own arm; this hand's arm and lantern step aside. */
    const gun = item.kind === "gun";
    this.arm.group.visible = !gun;
    this.gun.show(gun && this.hand.visible);
    if (gun) {
      this.lantern.visible = false;
      this.attacking = false;
      this.edits.stopDig();
      this.gun.setTake(item.take ?? "D", item.url ?? `/models/gun1911b_${item.take ?? "D"}.glb`);
      return;
    }
    if (item.kind === "block") {
      const mats = [0, 1, 2, 3, 4, 5].map((f) => new THREE.MeshLambertMaterial({ color: f === 2 && item.top ? item.top : item.colour, depthTest: false, depthWrite: false, fog: false, transparent: item.id === "glass", opacity: item.id === "glass" ? 0.55 : 1 }));
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mats);
      b.rotation.set(D(10), D(45), 0);
      b.renderOrder = 1000;
      b.frustumCulled = false;
      this.fistItem.add(b);
      this.lantern.visible = false;
      return;
    }
    this.lantern.visible = true;
    if (item.url && item.url !== this.lanternUrl) {
      this.lanternUrl = item.url;
      const url = item.url;
      void import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => {
        if (this.lanternUrl !== url) return;
        this.lantern.clear();
        const root = g.scene;
        const bb = new THREE.Box3().setFromObject(root), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
        const k = LANTERN_H / Math.max(1e-6, size.y);
        root.scale.setScalar(k);
        /* Handle (the top) at the pivot. */
        root.position.set(-c.x * k, -bb.max.y * k, -c.z * k);
        root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.frustumCulled = false; m.renderOrder = 998; } });
        /* 🔨 ANVILFORGE: its port looks at you, as in the game (it hung with its back to you) */
        const turn = new THREE.Group(), port = root.getObjectByName("port");
        root.updateMatrixWorld(true);
        turn.rotation.y = faceTurn(url, port ? port.getWorldPosition(new THREE.Vector3()).z : null);
        turn.add(root); this.lantern.add(turn);
      }).catch(() => { /* the model is missing: the hand shows alone */ });
    }
  }

  /** 🔨 ANVIL: H: the item away (bare fists), or back in your hand. */
  stow() { this.hotbar.stowed = !this.hotbar.stowed; this.attack(false); this.setItem(this.hotbar.held); }

  syncShelf(items: HeldItem[]) {
    const before = this.hotbar.held;
    this.hotbar.syncShelf(items);
    if (before !== this.hotbar.held) {
      this.attack(false);
      this.setItem(this.hotbar.held);
    }
  }

  crater(options: import("./craterSim").Crater) {
    if (!this.ctx) return 0;
    const { world, camera, eye } = this.ctx;
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const x = Math.floor(eye.x + dir.x * (options.radius + 4));
    const z = Math.floor(eye.z + dir.z * (options.radius + 4));
    const y = Math.floor(world.heightAt(x+.5,z+.5)) - 1;
    const centre: Cell = this.aim?.at ?? [x,y,z];
    let removed = this.edits.dropCrater(world, centre, options);
    if (!removed) return 0;
    const [cx, cy, cz] = centre;
    const seed = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791);
    const { rays, chips } = computeCraterShrapnel(options.radius, options.depth, seed);
    this.edits.burst(centre, rays);
    // A unit crater removes only its centre and participates in Reset Terrain.
    for (const chip of chips) {
      removed += this.edits.dropCrater(world, [cx + chip.x, cy, cz + chip.z],
        { radius: 1, depth: 1, rim: false, layers: false, debris: 0 });
    }
    return removed;
  }

  equip(item: HeldItem) {
    this.attack(false);
    this.hotbar.equip(item);
    this.setItem(this.hotbar.held);
  }

  /** A whole new bar with `selected` in hand: only that one item is built. */
  loadout(items: readonly HeldItem[], selected = 0) {
    this.attack(false);
    this.ctx = null; // A killcam ending here must not restore the previous world's camera.
    this.skipLiveKillCam();
    this.liveKillCam.recorder.clear();
    this.recordAt = 0;
    this.nightQueue = [];
    this.actors = [];
    this.rival = undefined;
    this.gun.resetWorld();
    this.hits.length = 0;
    this.blast?.mesh.dispose();
    this.blast = undefined;
    this.last.set(NaN, 0, 0);
    this.gun.as = null;
    this.hotbar.load(items, selected);
    this.setItem(this.hotbar.held);
  }

  slot(i: number) {
    const before = this.hotbar.held;
    const result = this.hotbar.press(i);
    if (before !== this.hotbar.held) {
      this.attack(false);
      this.setItem(this.hotbar.held);
    }
    return result;
  }

  /** Left button down / up. Down swings at once (and hits a creature in reach); held, it digs the block looked at. */
  attack(down: boolean, ctx: Pick<PlayCtx, "camera" | "creatures"> | null = this.ctx) {
    if ((this.frozen || this.overriding) && down) return;
    if (this.hotbar.held.id === "lab-ring") { if (down) this.castRing(); return; }
    if (this.holdsGun()) { this.gun.pull(down, this.gunCtx()); return; }
    if (this.holdsPower()) { const a = this.ability(); if (a === "air") this.beamLab.use(down); else if (a === "lift") { if (this.lift) { if (down) this.lift.engine.leftDown(); else this.lift.engine.leftUp(); } } else this.doom.use(down); return; }
    if (this.holdsWorn()) { this.worn.use(down); if (down && ctx) this.hitCreature(ctx); return; }
    this.attacking = down;
    if (!down) { this.edits.stopDig(); return; }
    this.motion.swing();
    if (ctx) this.hitCreature(ctx);
  }
  private aimMenu?: ReturnType<typeof consumeAimMenu>;
  /** Right button: places the held block. False when the hand holds nothing placeable (the cursor menu then opens). */
  use(body: { x: number; feet: number; z: number }): boolean {
    if (this.frozen || this.overriding) return true;
    if (this.holdsGun()) {
      this.aimMenu?.clear();
      if (typeof document !== "undefined") this.aimMenu = consumeAimMenu(document.documentElement);
      this.gun.aimDown(true);
      return true;
    }
    if (this.holdsWorn()) { this.worn.raise(true); return true; }
    /* 🎭 DOOM_BEAM_LAB: right-click with the lift grips, implodes, throws (as its lab) */
    if (this.ability() === "lift") { this.lift?.engine.rightDown(); return true; }
    if (!this.hotbar.placeable()) return false;
    if (this.edits.place(this.aim, this.hotbar.held, body)) this.motion.swing();
    return true;
  }

  /** 🔫 GUN1911B: the right button let go (stops aiming down the sights). */
  useUp() {
    this.aimMenu?.release();
    if (this.holdsGun()) this.gun?.aimDown?.(false); else if (this.holdsWorn()) this.worn?.raise?.(false);
  }
  /** 🔫 GUN1911B: R reloads, T inspects while a gun is in hand. True when the key was the gun's. */
  key(code: string): boolean {
    if (this.frozen || this.overriding) return this.holdsGun() || this.holdsWorn() || this.holdsPower();
    if (this.holdsPower()) { if (code === "KeyV") { this.doom.nextFeel(); return true; } if (code !== "KeyR" && code !== "KeyT") return false; this.hotbar.nextPower(); this.setItem(this.hotbar.held); return true; }
    if (this.holdsWorn()) return this.worn.key(code);
    if (!this.holdsGun()) return false;
    if (code === "KeyU" && this.onTogglePartRate) { this.onTogglePartRate(); return true; }
    if (code === "KeyR") { this.gun.reload(); return true; }
    if (code === "KeyT") { this.gun.inspect(); return true; }
    /* 💥 BLAST96 (J: "same with explosions for everything"): G throws a charge where you look */
    if (code === "KeyG") { if (!this.lookOver) this.gun.throwBlast(this.gunCtx()); return true; }
    return false;
  }
  /** 🔫 GUN1911B: after the world is drawn: the gun's hand pass. */
  overlay(renderer: THREE.WebGLRenderer) { const c = this.ctx?.camera; if (!c) return; if (this.gun.goingAway && this.hand.visible) this.gun.overlay(renderer, c); if (this.holdsGun() && (this.hand.visible || this.gun.outside)) this.gun.overlay(renderer, c); else if (this.holdsWorn() && this.hand.visible) this.worn.overlay(renderer, c.aspect); }
  /** 🔫 GUNHAND: the file and the model in your hand now, whose settings the panel moves. */
  itemNow(): { url: string; name: string; root: THREE.Object3D | null } {
    const h = this.hotbar.held;
    return { url: this.holdsGun() ? this.gun.file() : h.url ?? h.id, name: h.label, root: this.holdsGun() ? this.gun.passNow().roots.find((r) => r.kind === "gun")?.root ?? null : this.holdsWorn() ? this.worn.hands.item?.root ?? null : this.lantern.visible ? this.lantern : null };
  }
  /** 🔫 GUNHAND: what is held, before your eyes to turn over (its arms out of the way), or back in the hand. */
  lookOver: Over | null = null;
  /** 🔫 GUNHAND: the pass your hands are drawn in, its camera, and what is in it by name (Select aims there first). */
  passNow(world: THREE.PerspectiveCamera): HandPassNow | null {
    if (!this.hand.visible) return null;
    if (this.holdsGun()) return this.gun.outside ? null : this.gun.passNow();
    if (this.holdsWorn()) return this.worn.passNow();
    const arms: HandRoot[] = [{ root: this.arm.group, name: "right arm", kind: "arm" }, { root: this.other.group, name: "left arm", kind: "arm" }];
    return { scene: this.hand, cam: world, roots: this.lantern.visible ? [...arms, { root: this.lantern, name: "lantern", kind: "item" }] : arms };
  }
  /** 🔫 GUN1911B: the world view narrows while you aim down the sights. */
  zoom() { return !this.overriding && this.holdsGun() ? this.gun.zoom() : 1; }
  private gunCtx(ctx: PlayCtx | null = this.ctx) {
    if (!ctx) return null;
    const p = this.pose;
    return {
      dt: ctx.dt, camera: ctx.camera, scene: ctx.scene, worldRoot: ctx.worldRoot, extraRoots: [this.edits.group],
      heightAt: (x: number, z: number) => ctx.world.heightAt(x, z), creatures: ctx.creatures,
      sway: (p ? [p.sway[0], p.sway[1]] : [0, 0]) as [number, number], bob: p ? { x: p.bob.x, y: p.bob.y } : { x: 0, y: 0 },
      moving: !!ctx.slide?.active || this.motion.bob > .02, flying: ctx.flying, slide: ctx.slide, wallJump: ctx.wallJump,
      /* 💥 BLAST96: rounds and blasts break the blocks they reach */
      world: ctx.world, blocks: this.edits,
    };
  }

  private hitCreature(ctx: Pick<PlayCtx, "camera" | "creatures">): boolean {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0, 0), ctx.camera);
    ray.far = this.aim ? Math.min(3.5, this.aim.dist) : 3.5;
    let best: { c: Creature; d: number } | null = null;
    /* As the game: the ray against the creature's box (grown a little), so a thin leg or a skinned body still counts. */
    const box = new THREE.Box3(), at = new THREE.Vector3();
    for (const c of ctx.creatures()) {
      c.root.updateMatrixWorld(true);
      box.setFromObject(c.root).expandByScalar(0.1);
      if (box.isEmpty()) continue;
      const h = ray.ray.intersectBox(box, at);
      const d = h ? (box.containsPoint(ray.ray.origin) ? 0 : h.distanceTo(ray.ray.origin)) : Infinity;
      if (d <= ray.far && (!best || d < best.d)) best = { c, d };
    }
    if (!best) return false;
    const d = new THREE.Vector3();
    ctx.camera.getWorldDirection(d);
    const n = Math.hypot(d.x, d.z) || 1;
    best.c.hurt([d.x / n, d.z / n]);
    this.hits.push({ id: best.c.id, at: performance.now() });
    if (this.hits.length > 20) this.hits.shift();
    return true;
  }

  /** The World you walk on, with the holes dug and blocks placed. */
  worldFor(base: World, feet: () => number): World { return this.edits.world(base, feet); }

  /** One drawn frame. Returns true while something moves (the stage keeps drawing). */
  frame(ctx: PlayCtx): boolean {
    const { dt, camera } = ctx;
    this.night.eyeLift = this.eyeLift;
    if (this.nightQueue.length) { this.night.spawn(ctx, this.nightQueue); this.nightQueue = []; }
    this.night.step(ctx, this.special.stunned);
    if (this.night.targets.length) {
      const creatures = ctx.creatures;
      ctx = { ...ctx, creatures: () => this.mergeCreatures(creatures()) };
    } else this.combinedCreatures.length = 0;
    this.slideBlend = ctx.slide?.blend ?? 0;
    this.hopBody.step(dt, ctx.slide, ctx.onGround || !!ctx.flying);
    // Flycam already applies the game's baseline dip. Adjust only the difference,
    // in world Y, before aiming and rendering the hands.
    if (ctx.slide && this.slideBlend) {
      camera.position.y -= (ctx.slide.cfg.cameraDrop - slideDefaults.cameraDrop) * this.slideBlend * comfortAmount();
    }
    this.ctx = ctx;
    if (this.hotbar.held.id === "lab-ring") this.ringFrame(); else this.construct.visible = false;
    this.attach(camera, ctx.scene);
    const moved = Number.isNaN(this.last.x) ? { dx: 0, dz: 0 } : { dx: ctx.eye.x - this.last.x, dz: ctx.eye.z - this.last.z };
    this.last.copy(ctx.eye);
    /* Aim and dig. */
    this.edits.index(ctx.worldRoot, ctx.eye);
    this.clock += dt;
    /* the quarter second after a death is kept frame by frame; before one, only as often as the recorder samples */
    if (this.death ? this.clock <= this.death.time + .29 : this.clock + 1e-6 >= this.recordAt) {
      this.recordAt = Math.max(this.recordAt + 1/25, this.clock);
      this.recordActors(ctx);
    }
    this.blastFrame(ctx);
    // Gun.frame already steps wounds when the gun is active.
    const woundsBusy = (this.overriding || !this.holdsGun()) &&
      this.gun.wounds.step(dt, (x, z) => ctx.world.heightAt(x, z));
    if (this.overriding) {
      this.edits.step(dt, ctx.eye, ctx.world);
      if (this.death) this.drawKillCam(ctx, this.liveKillCam.step(dt));
      else this.tabletFrame(ctx, dt);
      return true;
    }
    const dir = camera.getWorldDirection(this.lookDir);
    this.aim = this.edits.target(ctx.world, ctx.eye, dir);
    const gun = this.holdsGun(), power = this.holdsPower();
    this.edits.show(gun || power ? null : this.aim);
    if (this.attacking && !gun) {
      if (!this.motion.swinging()) { this.motion.swing(); this.hitCreature(ctx); }
      this.edits.dig(ctx.world, this.aim, dt);
    }
    const busyBlocks = this.edits.step(dt, ctx.eye, ctx.world);
    /* The hand. */
    const p = (this.pose = this.motion.step(dt, ctx.look, moved, ctx.onGround, ctx.slide));
    /* 🎭 DOOMBEAM: your shadow on the ground in first person (third person has your real body) */
    if (this.me.root.parent !== ctx.scene) ctx.scene.add(this.me.root);
    this.me.set(this.feetAt.set(ctx.eye.x, ctx.eye.y - this.eyeLift, ctx.eye.z), ctx.look.yaw, this.motion.walk, dt > 0 ? Math.hypot(moved.dx, moved.dz) / dt / 4.3 : 0, this.hand.visible);
    const k = handScale(camera.fov);
    this.hand.scale.set(k, k, 1);
    this.arm.group.scale.set(1, 1, 1);
    /* 🔨 ANVIL: the fist thrown goes out toward the middle of the view; the other holds its guard. */
    if (this.motion.fists) {
      const throwOut = (g: THREE.Group, side: 1 | -1, out: number) => { g.scale.set(side, 1, 1); g.position.set(side * -0.34 * out, 0.2 * out, -0.5 * out); g.rotation.set(0.16 * out, 0, side * 0.1 * out); };
      throwOut(this.arm.group, 1, p.punch.left ? 0 : p.punch.out);
      throwOut(this.other.group, -1, p.punch.left ? p.punch.out : 0);
    }
    /* 🎭 DOOMTEN: the hand that casts goes up and out; for the twin beam and the sphere both do; for the burst they open wide. */
    if (power) {
      const a = this.ability(), mine = a === "air" || a === "lift", { let: go } = this.doom, k = mine ? Math.max(0.55, this.beamLab.air.k) : this.doom.k, kind = mine ? "twin" : this.doom.power, push = go * go, buzz = Math.sin(performance.now() * 0.071) * 0.006 * k;
      const [up, out, inward] = kind === "sphere" ? [0.42 - push * 0.2, 0.14 + push * 0.5, 0.1] : kind === "nova" ? [0.26, 0.1 - push * 0.2, -0.1 - push * 0.35] : [0.3, 0.42, kind === "twin" ? 0.16 : 0.2];
      const raise = (g: THREE.Group, side: 1 | -1, e: number) => { g.scale.set(side, 1, 1); g.position.set(side * -inward * e, up * e + buzz, -out * e); g.rotation.set(0.12 * e, 0, side * 0.12 * e); };
      raise(this.arm.group, 1, k); raise(this.other.group, -1, kind === "gauntlet" ? 0 : k);
    }
    const wj = !gun && ctx.wallJump?.active ? ctx.wallJump : null;
    /* 🛷 the jump out of a slide, for all that is no gun (a gun has its own); a wall jump has the hands to itself */
    const hop = hopHands(gun || wj ? null : ctx.slide);
    this.hand.position.set(
      p.bob.x + (wj ? wj.orbitX * 0.7 : 0),
      p.bob.y + (wj ? wj.orbitY * 0.85 : 0) + hop.y,
      wj ? wj.orbitZ : 0,
    );
    this.hand.rotation.set(
      -p.sway[0] + p.bob.rx + p.aim[1] + (wj ? D(wj.gunPitchDeg * 0.55) : 0) + D(hop.pitch),
      -p.sway[1] + p.aim[0] + (wj ? D(wj.gunYawDeg * 0.55) : 0),
      p.bob.rz + (wj ? D(wj.gunRollDeg * 0.65) : 0) + D(hop.roll),
      "ZXY",
    );
    this.armInner.matrix.makeTranslation(0.64000005 + p.arm.x, -0.6 + p.arm.y, -0.71999997 + p.arm.z)
      .multiply(this.armTurn.makeRotationY(D(45) + p.arm.ry))
      .multiply(this.armTurn.makeRotationZ(p.arm.rz))
      .multiply(this.armTail);
    this.armInner.matrixWorldNeedsUpdate = true;
    /* The lantern hangs from its handle and swings. */
    this.lantern.position.copy(LANTERN_AT);
    this.lantern.rotation.set(p.lantern[0], 0, p.lantern[1]);
    /* The view bobs too (the game's bobView moves the whole view): taken off again before the next step. */
    this.bobOn = p.bob;
    /* 🏃 ONESTEP (J, 6 Dec: "the sprinting stomping feels more real in the play area"): Play's bob, at full strength and
       tipping down (it was 0.6 of it, tipping up), and Play's landing shake. */
    const vb = bobView(this.motion.walk, this.motion.bob);
    camera.translateX(vb.x); camera.translateY(vb.y);
    camera.rotateZ(vb.rz); camera.rotateX(vb.rx);
    if (ctx.shake && ctx.shake.deg > 0) { const s = shakeView(ctx.shake.t, ctx.shake.deg); camera.rotateX(s.rx); camera.rotateZ(s.rz); }
    /* 🔫 GUN1911B: the gun's clips, kick on the view and its effects in the world. Brought up for a look, it shows in third person too. */
    this.gun.show(gun && (this.hand.visible || !!this.lookOver), !this.hand.visible);
    this.gun.over = this.worn.over = this.lookOver;
    if (this.frozen || this.lookOver) this.gun.cancelFire();
    const gunBusy = gun ? this.gun.frame(this.gunCtx(ctx)!) : this.holdsWorn() ? this.worn.frame({ dt, sway: hop.pitch ? [p.sway[0] - D(hop.pitch), p.sway[1]] : p.sway, bob: hop.y || hop.roll ? { ...p.bob, y: p.bob.y + hop.y, rz: p.bob.rz + D(hop.roll) } : p.bob }) : false;
    /* a gun just put away is still going down; the blocks it cut are looked after whatever is held */
    const lowering = !gun && this.gun.stepAway(dt);
    if (!gun) this.gun.tidyCuts(this.edits);
    /* ⚡ SPECIAL_WEAPONS_FX: each new shot of a special gun adds its bolt, splash or chain and its sound */
    const specialBusy = this.special.frame({ dt, camera, scene: ctx.scene, roots: [ctx.worldRoot, this.edits.group], creatures: ctx.creatures, shots: gun && this.special.special ? this.gun.state.shots : 0, firstPerson: this.hand.visible });
    /* 🎭 DOOMTEN: the light leaves your palms, after the view is where it will be. */
    let doomBusy = false;
    if (power || this.doomOn) {
      const s = this.doom.shake, now = performance.now(); if (s > 0.01) { camera.rotateX(Math.sin(now * 0.053) * s * 0.006); camera.rotateZ(Math.sin(now * 0.041) * s * 0.006); }
      camera.updateMatrixWorld(); this.hand.updateMatrixWorld(true);
      const palm = (o: THREE.Object3D) => new THREE.Vector3(-1 / 16, 10.8 / 16, 0).applyMatrix4(o.matrixWorld);
      const palms: [THREE.Vector3, THREE.Vector3] = [palm(this.armInner), palm(this.other.group.children[0]!)];
      doomBusy = this.doomOn = this.doom.frame({ dt, camera, scene: ctx.scene, world: ctx.world, worldRoot: ctx.worldRoot, creatures: ctx.creatures, palms, blocks: this.edits });
      /* 🎭 DOOM_BEAM_LAB: the air-beam, and the crackle that forms and falls into every lance */
      const a = this.ability(), d = this.doom, look = camera.getWorldDirection(new THREE.Vector3()), eyeW = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const lance = a === "gauntlet" && d.firing ? { from: palms[0], to: eyeW.clone().addScaledVector(look, Math.max(1.6, d.info().reach)), k: d.k } : null;
      if (this.beamLab.frame({ dt, camera, scene: ctx.scene, eye: ctx.eye, world: ctx.world, worldRoot: ctx.worldRoot, blocks: this.edits, creatures: ctx.creatures, palms, hit: (from, dir, reach) => this.gun.lineHit(ctx.world, this.edits, from, dir, reach), third: !this.hand.visible, mode: a === "air" ? "air" : a === "gauntlet" ? "lance" : null, lance })) doomBusy = true;
    }
    camera.updateMatrixWorld();
    const settling = Math.abs(p.sway[0]) + Math.abs(p.sway[1]) > 1e-4 || Math.abs(p.lantern[0]) + Math.abs(p.lantern[1]) > 1e-3 || p.swing > 0 || this.motion.bob > 1e-3;
    return lowering || !!this.blast || this.hotbar.held.id === "lab-ring" || this.night.targets.length > 0 || settling || busyBlocks || this.attacking || gunBusy || woundsBusy || doomBusy || specialBusy;
  }

  /** Where the lantern is on screen (−1..1 across and up): its box's corners projected. Null when not shown. */
  lanternOnScreen(): { x: [number, number]; y: [number, number] } | null {
    const cam = this.ctx?.camera;
    if (!cam || !this.lantern.visible || !this.lantern.children.length || !this.hand.visible) return null;
    cam.updateMatrixWorld(); this.hand.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.lantern);
    const xs: number[] = [], ys: number[] = [], v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam); xs.push(v.x); ys.push(v.y); }
    const r = (n: number) => Math.round(n * 1000) / 1000;
    return { x: [r(Math.min(...xs)), r(Math.max(...xs))], y: [r(Math.min(...ys)), r(Math.max(...ys))] };
  }

  /** What the hotbar shows, read every drawn frame: `state()` measures every creature, and is for tests. */
  barState() {
    const b = this.edits.breaking, g = this.holdsGun() ? this.gun.state : null;
    return {
      item: this.hotbar.held, slots: this.hotbar.slots, selected: this.hotbar.selected,
      breaking: b ? { t: Math.round(b.t * 1000) / 1000, total: b.total } : null,
      ammo: !g ? null : g.refilling ? "Refilling ammo..." : `${g.loaded} / ${g.reserve}`,
    };
  }
  /** Tests: what the hand and blocks are doing. */
  state() {
    const r = (v: number) => Math.round(v * 1000) / 1000;
    const p = this.pose;
    return {
      item: this.hotbar.held.id, itemKind: this.hotbar.held.kind, selected: this.hotbar.selected, placeable: this.hotbar.placeable(),
      swing: p ? r(p.swing) : 0, swings: this.motion.swings, punches: this.motion.punches, punch: p ? r(p.punch.out) : 0, fists: this.motion.fists, sway: p ? p.sway.map(r) : [0, 0], bob: p ? r(this.motion.bob) : 0, walk: r(this.motion.walk),
      lantern: p ? p.lantern.map(r) : [0, 0], lanternLoaded: this.lantern.children.length > 0, lanternShown: this.lantern.visible, lanternAt: this.lanternOnScreen(),
      aim: this.aim ? { at: this.aim.at, face: this.aim.face, kind: this.aim.kind, dist: r(this.aim.dist) } : null,
      breaking: this.edits.breaking ? { t: r(this.edits.breaking.t), total: this.edits.breaking.total } : null,
      ...this.edits.stats, own: this.edits.own.size, hits: this.hits.length, frozen: this.frozen, over: !!this.lookOver,
      gun: this.holdsGun() ? this.gun.info() : null, worn: this.holdsWorn() ? this.worn.info() : null, doom: this.holdsPower() ? this.doom.info() : null, ability: this.ability(), beamLab: this.beamLab.info(), lift: this.ability() === "lift" && this.lift ? { state: this.lift.engine.state } : null, shadow: this.me.root.visible, special: this.special.info(),
    };
  }

  dispose() {
    this.aimMenu?.clear();
    this.show(false);
    this.tablet?.dispose();
    this.blast?.mesh.dispose();
    this.bodies?.dispose();
    this.clearFist();
    for (const mesh of [this.band,this.construct]) { mesh.removeFromParent(); mesh.material.dispose(); }
    this.band.geometry.dispose();
    for (const shape of Object.values(this.shapes)) shape.dispose();
    this.night.dispose(); this.me.dispose(); this.hand.removeFromParent(); this.arm.dispose(); this.other.dispose(); this.edits.dispose(); this.gun.dispose(); this.worn.dispose(); this.doom.dispose(); this.beamLab.dispose(); this.lift?.dispose(); this.special.dispose(); }
}
