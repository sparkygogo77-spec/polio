import type { Caliber } from "../play/momentumKnockback";
import type { HeatSource, Extinguisher } from "../play/villagerBurn";
import { burnZoneOf, standingVillager, hitZoneOf, type StandingVillager } from "./ragdoll";
import { Ragdoll } from "./villagerFall";
/**
 * 🌳 BIOMES (J, 2 Dec: "i atleast need some trees and natural landscape and mobs generated, a creeper too to display
 * unique behavior relations"): simple block stand-ins of vanilla mobs living in a place: cows graze, a creeper walks at
 * the person and hisses (swells and flashes) when close, villagers run from creepers and big creatures. Far ones are not
 * drawn (J 19:54: "dont force far away mobs to render"). J's own creatures (mammoth, orangutan, crab…) come from his
 * models; the place lists which live there.
 */
import * as THREE from "three";
import { ImpactPose } from "./impactPose";

/* 🌫 SANDREAL2: cows are the game's real mobs now (`prey.ts`: spawned in packs, hunted, killed), not stand-ins. */
export const STANDIN_KINDS = ["creeper", "villager"] as const;
export type StandinKind = (typeof STANDIN_KINDS)[number];
/** 🌍 SANDWORLD: `hp` the game's 20, `down` seconds since it fell (null: up), `fall` the axis it falls about. */
export type Standin = { kind: StandinKind; root: THREE.Group; x: number; z: number; heading: number; goal: [number, number] | null; doing: string; hiss: number; wait: number; hp: number; down: number | null; fall: THREE.Vector3; doll?: Ragdoll; near: boolean; casters: THREE.Object3D[]; villager?: StandingVillager; reaction?: {motor: ImpactPose; head: THREE.Group; torso: THREE.Group; legs: THREE.Group[]} };

const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
function box(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z); b.castShadow = true;
  g.add(b);
}
function body(kind: StandinKind): THREE.Group {
  const g = new THREE.Group();
  g.name = `standin_${kind}`;
  if (kind === "creeper") {
    const skin = mat("#4fa83a"), dark = mat("#1b2a14");
    box(g, 0.5, 0.75, 0.3, 0, 0.75 + 0.375, 0, skin); box(g, 0.5, 0.5, 0.5, 0, 1.5 + 0.25, 0, skin);
    box(g, 0.12, 0.12, 0.02, -0.12, 1.82, 0.26, dark); box(g, 0.12, 0.12, 0.02, 0.12, 1.82, 0.26, dark); box(g, 0.16, 0.2, 0.02, 0, 1.64, 0.26, dark);
    for (const [x, z] of [[-0.13, 0.25], [0.13, 0.25], [-0.13, -0.25], [0.13, -0.25]]) box(g, 0.25, 0.4, 0.25, x!, 0.2 + 0.18, z!, skin);
  } else {
    const robe = mat("#6a4a2e"), face = mat("#c8a07a"), nose = mat("#a8805a");
    const torso = new THREE.Group(), head = new THREE.Group();
    torso.name = "torso"; torso.position.y = 0.55; g.add(torso);
    head.name = "head"; head.position.y = 0.68; torso.add(head);
    box(torso,0.5,0.65,0.35,0,0.325,0,robe);
    box(head,0.5,0.55,0.5,0,0.27,0,face); box(head,0.12,0.25,0.12,0,0.17,0.3,nose);
    for (const side of [-1,1]) {
      const arm = new THREE.Group();
      arm.name = side < 0 ? "arm_left" : "arm_right";
      arm.position.set(side * .25, .55, .2);
      box(arm, .3, .25, .3, -side * .1, -.1, 0, robe);
      torso.add(arm);
      const leg = new THREE.Group(); leg.name = side < 0 ? "left leg" : "right leg";
      leg.position.set(side*0.125,0.55,0); box(leg,0.245,0.55,0.34,0,-0.275,0,robe); g.add(leg);
    }
  }
  return g;
}

/** A small world of stand-ins: `ground`/`water` from the place; step them each frame with who is near. */
/** 🦖 C129FIGHT (J: "him walking around with these bullet holes is crazy"): the shot stay down this long (s) before a fresh one stands there. */
export const STAY_DEAD = 60;
export class Standins {
  readonly group = new THREE.Group();
  readonly list: Standin[] = [];
  private seed = 1;
  constructor(spots: { kind: string; x: number; z: number }[], private ground: (x: number, z: number) => number, private wet: (x: number, z: number) => boolean, private inside: (x: number, z: number) => boolean, private waterLevel?: (x: number,z: number) => number | null) {
    this.group.name = "standins";
    for (const s of spots) {
      if (!(STANDIN_KINDS as readonly string[]).includes(s.kind) || wet(s.x, s.z)) continue;
      const root = body(s.kind as StandinKind);
      root.position.set(s.x, ground(s.x, s.z), s.z);
      this.group.add(root);
      const reaction = s.kind === "villager" ? { motor:new ImpactPose(), head:root.getObjectByName("head") as THREE.Group,
        torso:root.getObjectByName("torso") as THREE.Group, legs:root.children.filter(x=>x.name.endsWith(" leg")) as THREE.Group[] } : undefined;
      const casters: THREE.Object3D[] = [];
      root.traverse(o => { if (o.castShadow) casters.push(o); });
      this.list.push({ villager: reaction ? standingVillager(root) : undefined, reaction, casters, near:true, kind: s.kind as StandinKind, root, x: s.x, z: s.z, heading: 0, goal: null, doing: "standing", hiss: 0, wait: 1, hp: 20, down: null, fall: new THREE.Vector3(1, 0, 0) });
    }
  }
  villagerFire(m: Standin, part: string, source: HeatSource = "direct_flame") {
    if (!m.villager || m.down !== null) return false;
    const zone = burnZoneOf(part);
    if (source === "direct_flame") m.villager.touchFlame(zone);
    else m.villager.contact(zone, source);
    return true;
  }
  villagerDouse(m: Standin, how: Extinguisher = "water") {
    return m.villager?.extinguish(how) ?? true;
  }
  /** 🌍 SANDWORLD (J, note 63: "kill him and all that"): a hit from your gun or a power; it falls at 0 and gets up 8 s later. */
  hurt(m: Standin, dir: [number, number], by = 1, damage?: number, zone?: string, caliber: Caliber = "9mm", point?: THREE.Vector3) {
    if (m.down !== null) return;
    m.villager?.hit(caliber, hitZoneOf(zone ?? "chest"), { x: dir[0], z: dir[1] }, point);
    m.reaction?.motor.strike(zone, damage ? damage/36 : by*0.7, dir, m.heading);
    m.hp -= by >= 1e5 ? 1e9 : damage ? damage / 6 : by * 4;
    m.x += dir[0] * 0.25; m.z += dir[1] * 0.25;
    if (m.kind === "villager") { const a = Math.atan2(dir[0], dir[1]); m.goal = [m.x + Math.sin(a) * 8, m.z + Math.cos(a) * 8]; m.wait = 3; }
    if (m.hp <= 0) this.drop(m, dir, zone, damage ? damage/36 : by);
  }
  private drop(m: Standin, dir: [number, number], zone: string | undefined, force: number) {
    m.down = 0;
    if (m.reaction && m.villager) {
      m.root.rotation.set(0,m.heading,0);
      for (const n of [m.reaction.head,m.reaction.torso,...m.reaction.legs, ...m.villager.joints.arms]) n.rotation.set(0,0,0);
      m.doll = new Ragdoll(m.root,dir,zone,force);
    }
    m.fall.set(dir[1], 0, -dir[0]).normalize(); if (m.fall.lengthSq() < 0.5) m.fall.set(1, 0, 0); m.doing = "dead"; m.hiss = 0;
  }
  private r() { this.seed = (Math.imul(this.seed, 1103515245) + 12345) | 0; return ((this.seed >>> 8) & 0xffff) / 65536; }
  /** One step: `person` is the player stand-in; `big` are J's creatures (villagers run from them); `eye` the camera's spot. */
  step(dt: number, person: { x: number; z: number }, big: { x: number; z: number }[], eye: { x: number; z: number }) {
    const creepers = this.list.filter((m) => m.kind === "creeper");
    for (const m of this.list) {
      const distance = Math.hypot(m.x - eye.x, m.z - eye.z), far = distance > 72;
      // Keep the actor visible. Drop only its shadow pass beyond the near field.
      const near = distance < (m.near ? 33 : 29);
      if (near !== m.near) {
        m.near = near;
        for (const part of m.casters) part.castShadow = near;
      }
      m.root.visible = !far;
      if (far && m.down === null && !m.villager) continue;
      m.reaction?.motor.step(dt);
      if (m.reaction && !m.doll) {
        const {motor,head,torso,legs} = m.reaction;
        head.rotation.set(0, 0, motor.neck); torso.rotation.z = motor.bend;
        legs[0]!.rotation.x = motor.stagger; legs[1]!.rotation.x = -0.55 * motor.stagger;
      }
      // Advance even off camera while alive (dead corpses stay down without ticking burn AI or pose offsets).
      let status: ReturnType<NonNullable<Standin["villager"]>["step"]> | undefined;
      if (m.down === null) {
        if (m.villager?.burn && (this.waterLevel?.(m.x, m.z) ?? -Infinity) > this.ground(m.x, m.z) + .1) m.villager.extinguish("water");
        const before = m.villager?.burn?.hp ?? 20;
        status = m.villager?.step(dt, this.ground);
        if (status) {
          m.hp -= before - status.hp;
          if (m.hp <= 0) this.drop(m, [Math.sin(m.heading), Math.cos(m.heading)], status.origin ?? undefined, .4);
          else if (far) continue;
        }
      }
      if (m.down !== null) {
        m.down += dt;
        const k = Math.min(1, m.down / 0.5), up = m.down > STAY_DEAD ? Math.min(1, (m.down - STAY_DEAD) / 0.8) : 0;
        m.root.position.set(m.x, this.ground(m.x, m.z), m.z); if (!m.doll) m.root.rotation.set(0, m.heading, 0); m.root.scale.setScalar(1);
        if (m.doll) {
          m.doll.pose(dt, m.root.position.y, up, this.ground, this.waterLevel);
          m.x = m.root.position.x; m.z = m.root.position.z;
        }
        else m.root.rotateOnWorldAxis(m.fall, (1 - (1 - k) * (1 - k)) * (Math.PI / 2) * 0.97 * (1 - up));
        if (up >= 1 && m.villager) {
          m.villager.dispose();
          m.villager = standingVillager(m.root);
        }
        if (up >= 1) { m.doll = undefined; m.down = null; m.hp = 20; m.doing = "standing"; m.root.rotation.set(0, m.heading, 0); }
        continue;
      }
      let speed = 0;
      if (m.kind === "creeper") {
        const d = Math.hypot(person.x - m.x, person.z - m.z);
        if (d < 16) {
          m.goal = d > 1.6 ? [person.x, person.z] : null; speed = d > 1.6 ? 1.6 : 0;
          if (d < 3) { m.hiss = Math.min(1.5, m.hiss + dt); m.doing = m.hiss >= 1.5 ? "hissing: about to blow" : "hissing at the player"; }
          else { m.hiss = Math.max(0, m.hiss - dt); m.doing = "stalking the player"; }
        } else m.hiss = Math.max(0, m.hiss - dt);
      }
      if (m.kind === "villager") {
        const threat = [...creepers, ...big.map((b) => ({ x: b.x, z: b.z }))].map((t) => ({ t, d: Math.hypot(t.x - m.x, t.z - m.z) })).filter((o) => o.d < 9).sort((a, b) => a.d - b.d)[0];
        if (threat) { const a = Math.atan2(m.x - threat.t.x, m.z - threat.t.z); m.goal = [m.x + Math.sin(a) * 6, m.z + Math.cos(a) * 6]; speed = 3.2; m.doing = "running away"; }
      }
      if (status?.armFlail) {
        m.goal ??= [m.x + Math.sin(m.heading) * 6, m.z + Math.cos(m.heading) * 6];
        speed = Math.max(speed, 1.1) * status.speedMul;
        m.doing = "running from fire";
      }
      if (!speed) {
        m.wait -= dt;
        if (m.wait <= 0) { m.wait = 2 + this.r() * 5; m.goal = this.r() < 0.6 ? [m.x + (this.r() - 0.5) * 12, m.z + (this.r() - 0.5) * 12] : null; }
        if (m.goal) { speed = 1.1; m.doing = "wandering"; } else if (m.kind !== "creeper" || m.hiss === 0) m.doing = "standing";
      }
      if (m.goal && speed) {
        const dx = m.goal[0] - m.x, dz = m.goal[1] - m.z, d = Math.hypot(dx, dz);
        if (d < 0.3) m.goal = null;
        else {
          const nx = m.x + (dx / d) * Math.min(d, speed * dt), nz = m.z + (dz / d) * Math.min(d, speed * dt);
          const step = this.ground(nx, nz) - this.ground(m.x, m.z);
          if (this.inside(nx, nz) && !this.wet(nx, nz) && step <= 1.01) { m.x = nx; m.z = nz; } else m.goal = null;
          m.heading = Math.atan2(dx, dz);
        }
      }
      m.root.position.set(m.x, this.ground(m.x, m.z), m.z);
      m.root.rotation.y = m.heading;
      const s = 1 + (m.kind === "creeper" ? m.hiss * 0.12 : 0);
      m.root.scale.set(s, 1 + (s - 1) * 0.5, s);
      if (m.kind === "creeper") { const flash = m.hiss > 0 && Math.floor(m.hiss * 6) % 2 === 0; m.root.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mm && mm.emissive) mm.emissive.setScalar(flash ? 0.6 : 0); }); }
    }
  }
  state() { return this.list.map((m) => ({ kind: m.kind, x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10, doing: m.doing, shown: m.root.visible, hp: Math.round(m.hp * 10) / 10, down: m.down !== null })); }
  dispose() { for (const m of this.list) m.villager?.dispose(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.group.removeFromParent(); }
}
