/**
 * ⚡ SPECIAL_WEAPONS_FX (J, 20 Dec 2026: "start giving me the proper bullet effects and sound effects for the special
 * weapons now"): what the special weapons' shots look like, do and sound like in the sandbox.
 *   - Ray gun / Porter's X2 (J's 9/10 neon_gun_raygun_pap_v1): a bolt of stacked crimson/violet plasma rings that grow as
 *     they fly, a splash that hurts every mob in its radius (less at the edge), and a glowing scorch mark that fades.
 *     The plain ray gun is the same in green.
 *   - Wunderwaffe DG-2 (J's 10/10 neon_gun_wunderwaffe_v1): a jagged cyan/white bolt to the mob you hit, then arcs that
 *     jump on to up to 5 more mobs within 6.5 blocks, each weaker than the last, never the same mob twice. Struck mobs
 *     are stunned (they crackle) for a moment.
 * The gun itself (gun.ts) still fires the round, plays its own shot and hurts the mob it hits; this rides on top: it
 * sees the gun's shot count go up and adds the special effect, the splash or chain damage and the special sound.
 *
 * The rules (detection, ring growth, splash hits, the chain, the bolt's zigzag) are plain functions on [x, y, z] arrays,
 * so tests/special-weapons-fx.mjs checks them in Node. `SpecialWeaponsFx` draws them with three.js: blocky boxes only.
 */
import * as THREE from "three";
import { chainBuzz, plasmaSplash, playSound, raygunPew, wunderCrack } from "./specialWeaponsAudio.ts";

export type V3 = [number, number, number];
export type SpecialKind = "raygun" | "wunderwaffe";
export type Special = { kind: SpecialKind; upgraded: boolean };

/* ───────────────────────── which weapon ───────────────────────── */

/** Finds the special weapon from a model's id, name or file ("neon_gun_raygun_pap_v1", "Porter's X2", "wunderwaffe_v1.glb").
 *  Null for every other gun. Pack-a-Punched (pap, Porter's, X2) ray guns are upgraded. */
export function detectSpecialWeapon(text: string | null | undefined): Special | null {
  const s = (text ?? "").toLowerCase();
  if (/wunder[ _-]?waffe|\bdg[ _-]?2\b/.test(s)) return { kind: "wunderwaffe", upgraded: /pap|pack[ _-]?a[ _-]?punch|dg[ _-]?3/.test(s) };
  if (/porter|ray[ _-]?gun/.test(s)) return { kind: "raygun", upgraded: /pap|porter|\bx2\b|mark[ _-]?ii|pack[ _-]?a[ _-]?punch/.test(s) };
  return null;
}

/* ───────────────────────── ray gun rules ───────────────────────── */

export type RaygunSettings = {
  /** rings in the bolt, one behind the other */
  ringCount: number;
  /** blocks per second the bolt travels */
  speed: number;
  /** blocks between rings */
  spacing: number;
  /** each ring's radius as it leaves, and how much it grows per second of flight */
  ringRadius: number;
  ringGrowth: number;
  /** the splash: radius (blocks), damage at the middle, share kept at the edge */
  splashRadius: number;
  splashDamage: number;
  edgeShare: number;
  /** seconds the scorch mark glows */
  scorch: number;
  /** blocks the bolt can go before it fizzles */
  reach: number;
};
export const RAYGUN: RaygunSettings = { ringCount: 3, speed: 58, spacing: 0.55, ringRadius: 0.12, ringGrowth: 0.55, splashRadius: 3, splashDamage: 70, edgeShare: 0.3, scorch: 6, reach: 90 };
/** Porter's X2 crimson/violet; the plain ray gun green. */
export const PLASMA = { upgraded: { core: 0xff2a55, rim: 0xa23bff, scorch: 0xff1f4a }, plain: { core: 0x6dff4a, rim: 0x1fd65a, scorch: 0x4cff2a } };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const along = (o: V3, d: V3, t: number): V3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The bolt at time t after the shot: where its head is, each ring (where, how big, how bright) and whether it has
 *  reached the impact (dist blocks away). Rings trail the head by `spacing` and grow the longer they fly. */
export function ringsAt(from: V3, dir: V3, dist: number, t: number, s: RaygunSettings = RAYGUN) {
  const d = unit(dir), head = Math.min(dist, s.speed * Math.max(0, t));
  const rings = [] as { at: V3; radius: number; glow: number; back: number }[];
  for (let i = 0; i < s.ringCount; i++) {
    const back = i * s.spacing, travelled = head - back;
    if (travelled < 0) continue;
    const age = travelled / s.speed;
    rings.push({ at: along(from, d, travelled), radius: s.ringRadius * (1 + i * 0.35) + s.ringGrowth * age, glow: 1 - i / (s.ringCount + 1), back });
  }
  return { head: along(from, d, head), rings, arrived: s.speed * t >= dist };
}

/** The splash ring on the ground at time t after impact (0..1 of its 0.28 s): it grows out to the splash radius. */
export function splashRingAt(t: number, s: RaygunSettings = RAYGUN) {
  const k = Math.max(0, Math.min(1, t / 0.28));
  return { radius: s.splashRadius * (1 - (1 - k) * (1 - k)), glow: 1 - k };
}

/** 🔫 C117: the plasma that vents at the muzzle as the bolt leaves (t seconds): two blocky rings that open and thin out, the second
 *  a beat behind, so the gun itself is seen to fire. Null once it is over. */
export function muzzleVentAt(t: number, upgraded = false) {
  if (!(t >= 0 && t < 0.2)) return null;
  return [0, 0.035].map((late, i) => {
    const k = Math.max(0, Math.min(1, (t - late) / 0.165));
    return { radius: 0.03 + (upgraded ? 0.17 : 0.13) * (1 - (1 - k) * (1 - k)) * (1 - i * 0.35), ahead: 0.05 + 0.22 * k + i * 0.06, glow: t < late ? 0 : (1 - k) * (1 - k) };
  });
}

export type Mob = { id: string; at: V3; /** half its size: distance is to its skin, not its middle */ size?: number; alive?: boolean };
/** Every mob the splash reaches, nearest first: full damage at the middle, `edgeShare` of it at the edge, nothing past.
 *  `skip` is the mob the round already hit (the gun hurt it). */
export function splashHits(center: V3, mobs: Mob[], s: RaygunSettings = RAYGUN, skip?: string | null) {
  const out = [] as { id: string; dist: number; damage: number }[];
  for (const m of mobs) {
    if (m.alive === false || m.id === skip) continue;
    const dist = Math.max(0, len(sub(m.at, center)) - (m.size ?? 0));
    if (dist > s.splashRadius) continue;
    const share = 1 - (1 - s.edgeShare) * (dist / s.splashRadius);
    out.push({ id: m.id, dist: Math.round(dist * 100) / 100, damage: Math.round(s.splashDamage * share) });
  }
  return out.sort((a, b) => a.dist - b.dist);
}

/* ───────────────────────── wunderwaffe rules ───────────────────────── */

export type WunderSettings = {
  /** mobs it jumps on to after the first */
  maxChain: number;
  /** blocks an arc can jump */
  range: number;
  /** each arc keeps this share of the last one's strength */
  decay: number;
  /** damage at full strength, seconds of stun at full strength */
  damage: number;
  stun: number;
  /** the bolt's zigzag: points per bolt and how far they stray (a share of its length) */
  segments: number;
  jag: number;
};
export const WUNDER: WunderSettings = { maxChain: 5, range: 6.5, decay: 0.78, damage: 160, stun: 2.2, segments: 9, jag: 0.16 };
export const ARC = { core: 0xffffff, glow: 0x39e8ff, stun: 0x7ff6ff };

export type Hop = { id: string; from: V3; to: V3; hop: number; intensity: number; damage: number; stun: number };
/** The chain: the first hop strikes the mob the round hit (from the muzzle), then each arc jumps from the last mob to the
 *  nearest one not yet struck within `range`, up to `maxChain` more. Strength falls by `decay` per hop. */
export function chainLightning(muzzle: V3, primary: string | null, mobs: Mob[], s: WunderSettings = WUNDER): Hop[] {
  const live = mobs.filter((m) => m.alive !== false), first = live.find((m) => m.id === primary);
  if (!first) return [];
  const hops: Hop[] = [], seen = new Set<string>([first.id]);
  const push = (m: Mob, from: V3, hop: number) => { const k = Math.pow(s.decay, hop); hops.push({ id: m.id, from, to: m.at, hop, intensity: k, damage: Math.round(s.damage * k), stun: Math.round(s.stun * k * 100) / 100 }); };
  push(first, muzzle, 0);
  let at = first;
  for (let hop = 1; hop <= s.maxChain; hop++) {
    let best: Mob | null = null, bestD = Infinity;
    for (const m of live) {
      if (seen.has(m.id)) continue;
      const d = len(sub(m.at, at.at));
      if (d <= s.range && d < bestD) { best = m; bestD = d; }
    }
    if (!best) break;
    seen.add(best.id); push(best, at.at, hop); at = best;
  }
  return hops;
}

/** A seeded random (the same bolt shape for the same seed). */
export function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The bolt's zigzag from → to: its ends exact, the middle points thrown sideways most in the middle. */
export function boltPath(from: V3, to: V3, seed: number, segments = WUNDER.segments, jag = WUNDER.jag): V3[] {
  const r = seeded(seed), d = sub(to, from), L = len(d), u = unit(d);
  /* two sideways directions square to the bolt */
  const ref: V3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const a = unit([u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]]);
  const b: V3 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const pts: V3[] = [from];
  for (let i = 1; i < segments; i++) {
    const t = i / segments, env = Math.sin(Math.PI * t) * jag * L, p = along(from, d, t), x = (r() * 2 - 1) * env, y = (r() * 2 - 1) * env;
    pts.push([p[0] + a[0] * x + b[0] * y, p[1] + a[1] * x + b[1] * y, p[2] + a[2] * x + b[2] * y]);
  }
  pts.push(to);
  return pts;
}

/* ───────────────────────── in the sandbox ───────────────────────── */

type Being = { id: string; root: THREE.Object3D; alive?: () => boolean; hurt: (dir: [number, number], by?: number, hit?: { point: THREE.Vector3; damage: number; zone?: string; burst?: boolean }) => void };
export type SpecialCtx = {
  dt: number;
  camera: THREE.Camera;
  scene: THREE.Scene;
  /** what a bolt can hit besides mobs (the world's chunks, placed blocks) */
  roots: (THREE.Object3D | null)[];
  creatures: () => Being[];
  /** the gun's shot count now: each rise is a shot */
  shots: number;
  /** false in third person / with the hand hidden (the bolt then leaves from the eye) */
  firstPerson?: boolean;
};

type Bolt = { t: number; from: V3; dir: V3; dist: number; hitId: string | null; done: boolean; colours: typeof PLASMA.upgraded };
type Arc = { t: number; life: number; hops: Hop[]; seed: number };
type Scorch = { at: V3; t: number; colour: number };
const box = new THREE.BoxGeometry(1, 1, 1);
const FORWARD = new THREE.Vector3(0, 0, 1), LEVEL = new THREE.Quaternion();
const glowMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });

/** Draws and runs the special weapons' shots. One per play hand; `arm()` on every equip, `frame()` every drawn frame. */
export class SpecialWeaponsFx {
  readonly group = new THREE.Group();
  special: Special | null = null;
  ray: RaygunSettings = { ...RAYGUN };
  wunder: WunderSettings = { ...WUNDER };
  private lastShots = -1;
  private bolts: Bolt[] = [];
  private arcs: Arc[] = [];
  private scorches: Scorch[] = [];
  private splashes: { at: V3; t: number; colours: typeof PLASMA.upgraded }[] = [];
  private vents: { t: number; from: V3; dir: V3; upgraded: boolean; core: number; rim: number }[] = [];
  /** mob id → seconds of stun left */
  readonly stunned = new Map<string, number>();
  private plasma = new THREE.InstancedMesh(box, glowMat(), 640);
  private arcGlow = new THREE.InstancedMesh(box, glowMat(), 900);
  private arcCore = new THREE.InstancedMesh(box, glowMat(), 900);
  private scorchMesh = new THREE.InstancedMesh(box, glowMat(), 32);
  private light = new THREE.PointLight(0xffffff, 0, 14, 2);
  private stats = { shots: 0, splashHits: 0, chainHops: 0, sounds: 0 };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private c = new THREE.Color();
  /* Working values, overwritten by every call that uses them: never keep one, and copy what outlives the call. */
  private at = new THREE.Vector3();
  private to = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private size = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private bounds = new THREE.Box3();
  private part = new THREE.Box3();
  private aim = new THREE.Ray();
  private caster = new THREE.Raycaster();

  constructor() {
    this.group.name = "special_weapons_fx";
    for (const im of [this.plasma, this.arcGlow, this.arcCore, this.scorchMesh]) { im.frustumCulled = false; im.count = 0; im.renderOrder = 5; this.group.add(im); }
    this.scorchMesh.renderOrder = 4;
    this.group.add(this.light);
  }

  /** The gun in hand: picks the special effect from its id, name and file (null for an ordinary gun). */
  arm(text: string | null) {
    const s = text ? detectSpecialWeapon(text) : null;
    if (s?.kind !== this.special?.kind || s?.upgraded !== this.special?.upgraded) this.lastShots = -1;
    this.special = s;
  }

  /** Every drawn frame. True while anything of it is still moving (the stage keeps drawing). */
  frame(ctx: SpecialCtx): boolean {
    if (this.group.parent !== ctx.scene) ctx.scene.add(this.group);
    if (this.special) {
      if (this.lastShots < 0 || ctx.shots < this.lastShots) this.lastShots = ctx.shots;
      const fresh = Math.min(3, ctx.shots - this.lastShots);
      this.lastShots = ctx.shots;
      for (let i = 0; i < fresh; i++) this.fire(ctx);
    }
    return this.step(ctx);
  }

  /** One shot of the special weapon in hand, from the camera along the crosshair. */
  fire(ctx: SpecialCtx) {
    const sp = this.special; if (!sp) return;
    this.stats.shots++;
    const cam = ctx.camera; cam.updateMatrixWorld();
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), look = cam.getWorldDirection(new THREE.Vector3());
    /* the muzzle: a little right of and below the eye in first person */
    const muzzle = ctx.firstPerson === false ? eye.clone().addScaledVector(look, 0.6) : new THREE.Vector3(0.22, -0.16, -0.7).applyMatrix4(cam.matrixWorld);
    const reach = sp.kind === "raygun" ? this.ray.reach : 60;
    const hit = this.cast(eye, look, reach, ctx);
    const dist = hit.point.distanceTo(muzzle);
    const from: V3 = [muzzle.x, muzzle.y, muzzle.z], dir: V3 = unit([hit.point.x - muzzle.x, hit.point.y - muzzle.y, hit.point.z - muzzle.z]);
    const tint = sp.kind === "wunderwaffe" ? { core: ARC.core, rim: ARC.glow } : sp.upgraded ? PLASMA.upgraded : PLASMA.plain;
    this.vents.push({ t: 0, from, dir, upgraded: sp.upgraded, core: tint.core, rim: tint.rim });
    if (this.vents.length > 4) this.vents.shift();
    if (sp.kind === "raygun") {
      this.bolts.push({ t: 0, from, dir, dist, hitId: hit.id, done: false, colours: sp.upgraded ? PLASMA.upgraded : PLASMA.plain });
      if (this.bolts.length > 8) this.bolts.shift();
      this.sound(raygunPew(sp.upgraded));
      this.flash(muzzle, sp.upgraded ? PLASMA.upgraded.core : PLASMA.plain.core, 2.2);
      return;
    }
    /* wunderwaffe: the chain strikes at once */
    const beings = ctx.creatures();
    const mobs = beings.map((b) => this.mob(b));
    let hops: Hop[] = chainLightning(from, hit.id, mobs, this.wunder);
    if (!hops.length) hops = [{ id: "", from, to: [hit.point.x, hit.point.y, hit.point.z], hop: 0, intensity: 1, damage: 0, stun: 0 }];
    this.arcs.push({ t: 0, life: 0.38 + hops.length * 0.05, hops, seed: (Math.random() * 1e9) | 0 });
    if (this.arcs.length > 6) this.arcs.shift();
    for (const h of hops) {
      if (!h.id) continue;
      this.stunned.set(h.id, Math.max(this.stunned.get(h.id) ?? 0, h.stun));
      /* the round already hurt the first mob; the arc finishes it, and every arc after hurts its own */
      const b = beings.find((x) => x.id === h.id); if (!b) continue;
      const dx = h.to[0] - h.from[0], dz = h.to[2] - h.from[2], n = Math.hypot(dx, dz) || 1;
      b.hurt([dx / n, dz / n], 1, { point: new THREE.Vector3(...h.to), damage: h.damage, zone: "body" });
      this.stats.chainHops++;
    }
    this.sound(wunderCrack());
    if (hops.length > 1) this.sound(chainBuzz(hops.slice(1)));
    this.flash(muzzle, ARC.glow, 3.2);
  }

  /** The box round a body, its matrices brought up to date once (Box3.setFromObject would work each of them out again). */
  private boxOf(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    this.bounds.makeEmpty();
    root.traverseVisible(this.addPart);
    return this.bounds;
  }
  private addPart = (o: THREE.Object3D) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.geometry || /dragline|prey|boulder|web_|^wound/.test(o.name) || /^wound/.test(o.parent?.name ?? "")) return;
    /* a skinned or instanced mesh has a box of its own; any other uses its shape's */
    const own = m.boundingBox !== undefined ? m : m.geometry;
    if (own.boundingBox === null) own.computeBoundingBox();
    this.bounds.union(this.part.copy(own.boundingBox!).applyMatrix4(m.matrixWorld));
  };

  private mob(b: Being): Mob {
    const bb = this.boxOf(b.root), c = bb.getCenter(this.at), s = bb.getSize(this.size);
    return { id: b.id, at: [c.x, c.y, c.z], size: bb.isEmpty() ? 0 : Math.min(s.x, s.z) / 2, alive: b.alive ? b.alive() : true };
  }

  /** What the crosshair ray meets first: a mob (its box) or the world. */
  private cast(eye: THREE.Vector3, look: THREE.Vector3, reach: number, ctx: SpecialCtx): { point: THREE.Vector3; id: string | null } {
    const ray = this.aim.set(eye, look), at = this.at;
    let best = { d: reach, id: null as string | null };
    for (const c of ctx.creatures()) {
      if (c.alive && !c.alive()) continue;
      const bb = this.boxOf(c.root).expandByScalar(0.1);
      if (bb.isEmpty() || !ray.intersectBox(bb, at)) continue;
      const d = at.distanceTo(eye);
      if (d < best.d) best = { d, id: c.id };
    }
    const roots = ctx.roots.filter((r): r is THREE.Object3D => !!r);
    if (roots.length) {
      const rc = this.caster; rc.set(eye, look); rc.near = 0.05; rc.far = best.d;
      const w = rc.intersectObjects(roots, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
      if (w && w.distance < best.d) best = { d: w.distance, id: null };
    }
    return { point: eye.clone().addScaledVector(look, best.d), id: best.id };
  }

  private sound(d: ReturnType<typeof raygunPew>) { this.stats.sounds++; playSound(d); }
  private flash(at: THREE.Vector3, colour: number, power: number) { this.light.position.copy(at); this.light.color.set(colour); this.light.intensity = Math.max(this.light.intensity, power); }

  /** The splash: hurts every mob near the impact but the one the round hit, and leaves a scorch mark. */
  private impact(b: Bolt, ctx: SpecialCtx) {
    const at = along(b.from, b.dir, b.dist), beings = ctx.creatures();
    const mobs = beings.map((x) => this.mob(x)), hits = splashHits(at, mobs, this.ray, b.hitId);
    for (const h of hits) {
      const i = mobs.findIndex((x) => x.id === h.id), being = beings[i], m = mobs[i]; if (!being || !m) continue;
      const dx = m.at[0] - at[0], dz = m.at[2] - at[2], n = Math.hypot(dx, dz) || 1;
      being.hurt([dx / n, dz / n], 1, { point: new THREE.Vector3(...m.at), damage: h.damage, zone: "body" });
      this.stats.splashHits++;
    }
    this.splashes.push({ at, t: 0, colours: b.colours });
    this.scorches.push({ at, t: 0, colour: b.colours.scorch });
    if (this.scorches.length > 24) this.scorches.shift();
    this.sound(plasmaSplash(1));
    this.flash(this.at.set(...at), b.colours.core, 4);
  }

  private put(im: THREE.InstancedMesh, i: number, p: THREE.Vector3, q: THREE.Quaternion, s: THREE.Vector3, colour: number, k: number) {
    if (i >= im.instanceMatrix.count) return i;
    im.setMatrixAt(i, this.m.compose(p, q, s));
    im.setColorAt(i, this.c.set(colour).multiplyScalar(Math.max(0, k)));
    return i + 1;
  }
  /** A blocky ring: `n` boxes laid round a circle square to `dir`. */
  private ring(im: THREE.InstancedMesh, i: number, at: V3, dir: V3, radius: number, colour: number, k: number, n = 10, thick = 0.05) {
    const q = this.turn.setFromUnitVectors(FORWARD, this.dir.set(...dir)), size = this.size.set(2 * Math.PI * radius / n * 1.05, thick, thick);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, p = this.at.set(Math.cos(a) * radius, Math.sin(a) * radius, 0).applyQuaternion(q);
      p.x += at[0]; p.y += at[1]; p.z += at[2];
      i = this.put(im, i, p, this.q.setFromAxisAngle(FORWARD, a + Math.PI / 2).premultiply(q), size, colour, k);
    }
    return i;
  }
  /** A bolt between points: boxes stretched along each segment. */
  private zig(im: THREE.InstancedMesh, i: number, pts: V3[], width: number, colour: number, k: number) {
    for (let j = 0; j + 1 < pts.length; j++) {
      const a = this.at.set(...pts[j]!), b = this.to.set(...pts[j + 1]!), d = this.dir.subVectors(b, a), L = d.length();
      if (L < 1e-4) continue;
      i = this.put(im, i, a.add(b).multiplyScalar(0.5), this.q.setFromUnitVectors(FORWARD, d.divideScalar(L)), this.size.set(width, width, L + width), colour, k);
    }
    return i;
  }

  private step(ctx: SpecialCtx): boolean {
    const dt = Math.min(0.1, ctx.dt);
    let p = 0, g = 0, c = 0, s = 0;
    /* the ray gun's bolts */
    for (const b of this.bolts) {
      b.t += dt;
      const r = ringsAt(b.from, b.dir, b.dist, b.t, this.ray);
      if (!b.done) {
        for (const ring of r.rings) { p = this.ring(this.plasma, p, ring.at, b.dir, ring.radius, b.colours.rim, ring.glow); p = this.ring(this.plasma, p, ring.at, b.dir, ring.radius * 0.55, b.colours.core, ring.glow * 0.9, 6, 0.04); }
        p = this.put(this.plasma, p, this.at.set(...r.head), LEVEL, this.size.set(0.09, 0.09, 0.09), 0xffffff, 1);
        if (r.arrived) { b.done = true; b.t = 0; this.impact(b, ctx); }
      }
    }
    this.bolts = this.bolts.filter((b) => !b.done);
    for (const v of this.vents) {
      const rings = muzzleVentAt(v.t, v.upgraded);
      for (const [i, r] of (rings ?? []).entries()) if (r.glow > 0) p = this.ring(this.plasma, p, along(v.from, v.dir, r.ahead), v.dir, r.radius, i ? v.core : v.rim, r.glow, 8, 0.022);
      v.t += dt;
    }
    this.vents = this.vents.filter((v) => muzzleVentAt(v.t));
    for (const sp of this.splashes) {
      sp.t += dt;
      const k = splashRingAt(sp.t, this.ray);
      p = this.ring(this.plasma, p, [sp.at[0], sp.at[1] + 0.06, sp.at[2]], [0, 1, 0], k.radius, sp.colours.rim, k.glow, 16, 0.12);
      p = this.ring(this.plasma, p, [sp.at[0], sp.at[1] + 0.5 * k.glow, sp.at[2]], [0, 1, 0], k.radius * 0.45, sp.colours.core, k.glow, 10, 0.1);
    }
    this.splashes = this.splashes.filter((sp) => sp.t < 0.3);
    /* the scorch marks fade */
    for (const sc of this.scorches) {
      sc.t += dt;
      const k = 1 - sc.t / this.ray.scorch, flick = 0.8 + 0.2 * Math.sin(sc.t * 17 + sc.at[0]);
      s = this.put(this.scorchMesh, s, this.at.set(sc.at[0], sc.at[1] + 0.03, sc.at[2]), LEVEL, this.size.set(1.4, 0.02, 1.4), sc.colour, k * 0.55 * flick);
    }
    this.scorches = this.scorches.filter((sc) => sc.t < this.ray.scorch);
    /* the wunderwaffe's arcs: the zigzag reshapes every 45 ms (flicker), each hop lights in turn, all fade */
    for (const a of this.arcs) {
      a.t += dt;
      const fade = 1 - a.t / a.life, frame = Math.floor(a.t / 0.045);
      for (const h of a.hops) {
        if (a.t < h.hop * 0.035) continue;
        const k = fade * h.intensity, pts = boltPath(h.from, h.to, a.seed + h.hop * 131 + frame * 7);
        g = this.zig(this.arcGlow, g, pts, 0.14 * (0.5 + h.intensity * 0.5), ARC.glow, k * 0.8);
        c = this.zig(this.arcCore, c, pts, 0.045, ARC.core, k);
        /* a forked side branch off the middle */
        const mid = pts[Math.floor(pts.length / 2)]!, r = seeded(a.seed + frame + h.hop);
        const tip: V3 = [mid[0] + (r() - 0.5) * 1.4, mid[1] + (r() - 0.5) * 1.2, mid[2] + (r() - 0.5) * 1.4];
        g = this.zig(this.arcGlow, g, boltPath(mid, tip, a.seed + frame, 4, 0.25), 0.07, ARC.glow, k * 0.5);
      }
    }
    this.arcs = this.arcs.filter((a) => a.t < a.life);
    /* stunned mobs crackle */
    const beings = this.stunned.size ? ctx.creatures() : [];
    for (const [id, left] of [...this.stunned]) {
      const t = left - dt;
      const b = beings.find((x) => x.id === id);
      if (t <= 0 || !b || (b.alive && !b.alive())) { this.stunned.delete(id); continue; }
      this.stunned.set(id, t);
      const m = this.mob(b), r = seeded((Math.floor(performance.now() / 60) ^ (id.length * 977)) >>> 0);
      for (let j = 0; j < 2; j++) {
        const a: V3 = [m.at[0] + (r() - 0.5) * 1.2, m.at[1] + (r() - 0.5) * 1.6, m.at[2] + (r() - 0.5) * 1.2], z: V3 = [a[0] + (r() - 0.5) * 0.8, a[1] + (r() - 0.5) * 0.8, a[2] + (r() - 0.5) * 0.8];
        c = this.zig(this.arcCore, c, boltPath(a, z, (r() * 1e6) | 0, 3, 0.3), 0.035, ARC.stun, Math.min(1, t));
      }
    }
    for (const [im, n] of [[this.plasma, p], [this.arcGlow, g], [this.arcCore, c], [this.scorchMesh, s]] as const) {
      im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    this.light.intensity *= Math.exp(-dt * 16);
    if (this.light.intensity < 0.02) this.light.intensity = 0;
    return this.vents.length + this.bolts.length + this.splashes.length + this.arcs.length + this.scorches.length + this.stunned.size > 0 || this.light.intensity > 0;
  }

  /** Tests and the bar. */
  info() {
    return {
      special: this.special, bolts: this.bolts.length, arcs: this.arcs.length, scorches: this.scorches.length, splashes: this.splashes.length,
      stunned: [...this.stunned.keys()], ...this.stats,
      lastChain: this.arcs[this.arcs.length - 1]?.hops.map((h) => ({ id: h.id, hop: h.hop, damage: h.damage })) ?? null,
    };
  }

  dispose() {
    this.group.removeFromParent();
    for (const im of [this.plasma, this.arcGlow, this.arcCore, this.scorchMesh]) { (im.material as THREE.Material).dispose(); im.dispose(); }
  }
}
