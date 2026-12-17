/**
 * 🔫 GUN1911B (J, 11 Dec 2026: "id want a nice silver or standard clean looking metal looking 1911 that has 1st person
 * full effects while shooting"): the 1911 in your hand in sandbox Play.
 *
 * - Drawn in its own first-person pass after the world (depth cleared, a fixed 70° hand view, its own studio light and
 *   reflections so the silver reads as metal), with your blocky arm holding the grip. A wall in front never cuts it.
 * - Left click: one shot per pull (a 1911 is semi-automatic). The take's own clips play: the trigger, the hammer snapping,
 *   the slide cycling back and the case thrown out, the slide locking back on the last round. Right click held: aim down
 *   the sights (the view closes in, the kick shrinks). R: reload (with a round chambered, or the empty reload that drops
 *   the slide). T: look the gun over. Pulling on an empty gun clicks.
 * - Each shot: the take's shot sound, a muzzle flash in the hand and a flash of light on the world around you, a puff of
 *   smoke, the spent case flying out to the right and tinkling on the ground, the view kicking up and settling, a
 *   tracer, and where the bullet lands: sparks, dust and a bullet hole on a block, or a hit on a creature (marker and
 *   damage by distance from the card's falloff).
 * - On screen: a crosshair that opens with spread, the rounds (chamber + magazine / reserve), hit markers.
 * The numbers live in gunRules.ts (import-free, tested as it is).
 */
import * as THREE from "three";
import { lightHand } from "@/features/models/light/hand";
import { SkinArm } from "@/features/skins/body";
import { gunFit, type GunFit } from "../models/held/fit";
import { InspectHold, gunArms, placeGun } from "../models/held/hands";
import { setGunInHand } from "./inHand.ts";
import { Follow, measure } from "../models/held/item";
import type { Mirror } from "./held.ts";
import { LookOver, type Over } from "./lookOver.ts";
import { Wounds } from "./wounds.ts";
import { roundOf } from "./woundRules.ts";
import type { HandPassNow } from "../models/select/held";
import { HandLamp, wearSet, type Worn } from "./gunSet.ts";
import { hear, loadThing, shoot } from "@/features/soundear/ear";
import { GUN_CUES, isGun, thingOf } from "@/features/soundear/earRules";
import { useTune } from "../models/anvil/tune";
import { postFeel } from "@/features/playtest/feel/bus";
import { GUN_1911, GunState, Recoil, damageAt, spreadDeg, type GunAct } from "./gunRules.ts";

const D = THREE.MathUtils.degToRad;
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
export type GunHit = { point: THREE.Vector3; damage: number; zone?: string; burst?: boolean };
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
  flying?: boolean;
};

type Fx = { obj: THREE.Object3D; t: number; life: number; vel?: THREE.Vector3; spin?: THREE.Vector3; grow?: number; fade?: boolean; bounced?: number; kind: string };

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, nearest = false) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; }
  return t;
}

/** The muzzle flash: a blocky star, white-hot in the middle (pixel art, as the models are). */
function flashTexture() {
  return canvasTex(16, (g, s) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = x - 7.5, dy = y - 7.5, r = Math.hypot(dx, dy), arm = Math.min(Math.abs(dx), Math.abs(dy));
      const v = Math.max(0, 1 - r / 3.2) + (arm < 1.1 ? Math.max(0, 1 - r / 8) : 0) + (Math.abs(Math.abs(dx) - Math.abs(dy)) < 1 ? Math.max(0, 0.6 - r / 9) : 0);
      if (v <= 0.05) continue;
      const k = Math.min(1, v);
      g.fillStyle = `rgba(255,${Math.round(150 + 105 * k)},${Math.round(60 + 170 * k * k)},${k})`;
      g.fillRect(x, y, 1, 1);
    }
  }, true);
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
function holeTexture() {
  return canvasTex(8, (g) => {
    g.fillStyle = "rgba(40,36,32,.55)"; g.fillRect(1, 1, 6, 6);
    g.fillStyle = "rgba(10,9,8,.95)"; g.fillRect(2, 2, 4, 4);
    g.fillStyle = "rgba(0,0,0,1)"; g.fillRect(3, 3, 2, 2);
  }, true);
}

/** A round goes through these: they stopped it a hand's width from the barrel, where he stood in tall grass. */
const THIN = /^gen_grass$|plant|flower|fern|reed|cane|bamboo|tall|water|vine|kelp/i;
const seenAt = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** 🔊 SOUNDEAR: the gun's sounds: its kind's own (`soundear/earRules.ts`), near or indoors by where you stand, quiet through a can. */
class GunAudio {
  played: string[] = [];
  kind = "gun_pistol";
  load(name: string) { this.kind = thingOf(name)?.id ?? "gun_pistol"; if (!isGun(this.kind)) this.kind = "gun_pistol"; loadThing(this.kind); }
  play(name: string, gain = 1, rate = 1, at: THREE.Vector3 | null = null) {
    this.played.push(name);
    if (this.played.length > 30) this.played.shift();
    /* a can brings the loudness to half or under: it has its own shot, so only what he moved from there is left to turn */
    if (name === "shot") { const can = gain <= 0.5; shoot(this.kind, { gain: can ? Math.min(1.6, gain / 0.4) : gain / 0.9, rate, silenced: can, from: "hand" }); return; }
    hear(`${this.kind}/${name}`, { gain, rate, at, from: "hand" });
  }
}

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
  private trigger = false;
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
  private leftAt = { left: new THREE.Vector3(-0.62, -1.05, -0.5) };
  /** 🎭 SKINFIT: where the hands go on this gun, and how its own clips carry those points. */
  fit: GunFit = FIT_1911;
  private follow: Follow | null = null;
  /** How far the gun has come up for a reload. */
  private load = 0;
  /** Seen from outside (F5): where a point of the gun in the body's hands is in the world. */
  outside: ((p: readonly [number, number, number]) => THREE.Vector3 | null) | null = null;
  private model: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private playing = "";
  private cache = new Map<string, Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] }>>();
  private flash: THREE.Group;
  private flashLight = new THREE.PointLight(0xffc070, 0, 3, 2);
  private envFor: THREE.WebGLRenderer | null = null;
  /* the world's side */
  private fx = new THREE.Group();
  private worldLight = new THREE.PointLight(0xffb560, 0, 14, 2);
  private live: Fx[] = [];
  private holes: THREE.Mesh[] = [];
  private tex = { spark: dotTexture("#ffd27a"), blood: dotTexture("#c0392b"), puff: puffTexture(), hole: holeTexture(), flash: flashTexture() };
  private caseGeo = new THREE.BoxGeometry(0.03, 0.03, 0.065);
  private caseMat = new THREE.MeshStandardMaterial({ color: 0xd1a54a, metalness: 0.85, roughness: 0.32 });
  private holeGeo = new THREE.PlaneGeometry(0.07, 0.07);
  private holeMat: THREE.MeshBasicMaterial;
  readonly audio = new GunAudio();
  private hud: HTMLDivElement | null = null;
  private hudHost: HTMLElement | null = null;
  private flashUntil = 0;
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
    /* the flash: two crossed planes and one facing you, at the muzzle, in the gun's own space (so it kicks with it) */
    this.flash = new THREE.Group();
    const fm = new THREE.MeshBasicMaterial({ map: this.tex.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const long = new THREE.PlaneGeometry(0.16, 0.07);
    const a = new THREE.Mesh(long, fm); a.position.x = 0.07;
    const b = new THREE.Mesh(long, fm); b.position.x = 0.07; b.rotation.x = Math.PI / 2;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), fm); c.rotation.y = Math.PI / 2;
    this.flash.add(a, b, c);
    this.flash.visible = false;
    this.flash.position.copy(v3(this.fit.muzzle));
    this.flash.add(this.flashLight);
    this.holder.add(this.flash);
    this.fx.name = "gun_world_fx";
    this.fx.add(this.worldLight, this.wounds.group);
    this.holeMat = new THREE.MeshBasicMaterial({ map: this.tex.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }

  /** Take take `t` in hand (A..F): its model and its sounds. Full rounds again. */
  setTake(t: string, url: string) {
    this.unwear ??= useTune.subscribe((a, b) => { if (a.all !== b.all) this.wear(); });
    if (t === this.take && url === this.url && this.model) { this.wear(); return; }
    this.take = t; this.url = url; setGunInHand(url);
    this.wear();
    this.state.refill();
    this.audio.load(`${t} ${url}`);
    this.state.when = Object.fromEntries(Object.entries(GUN_CUES[this.audio.kind]!).map(([c, q]) => [c, Object.fromEntries(q)]));
    let p = this.cache.get(url);
    if (!p) {
      p = import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => ({ scene: g.scene, clips: g.animations }));
      this.cache.set(url, p);
    }
    void p.then(({ scene, clips }) => {
      if (this.take !== t) return;
      if (this.model) this.holder.remove(this.model);
      this.mixer?.stopAllAction();
      this.model = scene;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
        for (const mt of mats) { mt.envMapIntensity = 1.15; mt.needsUpdate = true; }
      });
      this.holder.add(scene);
      this.mixer = new THREE.AnimationMixer(scene);
      this.actions.clear();
      for (const c of clips) this.actions.set(c.name, this.mixer.clipAction(c));
      /* its points are measured as it rests (the flash and the case put away) */
      const idle = this.actions.get("g_idle"); if (idle) { idle.reset().play(); this.mixer.update(0); }
      const { all, parts } = measure(scene), box = { min: all.min.toArray() as [number, number, number], max: all.max.toArray() as [number, number, number] };
      all.getCenter(this.mid); this.size = Math.max(...all.getSize(new THREE.Vector3()).toArray()); this.demo = null;
      this.fit = /gun1911b_[a-f]\.glb/i.test(url) ? FIT_1911 : gunFit(box, parts);
      this.follow = new Follow(scene, () => this.playing); this.looking.hold(scene);
      this.state.len = Object.fromEntries(clips.map((c) => [c.name, c.duration]));
      this.flash.position.copy(v3(this.fit.muzzle));
      this.playing = "";
      this.wear();
    }).catch(() => { /* the model is missing: the hand shows alone */ });
  }

  /** Left button. A press is a pull. */
  pull(down: boolean, ctx: GunCtx | null) {
    if (down && this.over) return;
    this.trigger = down; if (down) this.demo = null;
    if (!down || !ctx) return;
    const r = this.state.pull();
    if (r === "wait") return;
    if (r === "dry") { postFeel("gun_empty", 1); return; }   /* the dry clip plays its click; 🫨 FEELPACK: a dead nod */
    this.shoot(ctx, r === "last");
  }
  /** Right button held: aim down the sights. */
  aimDown(on: boolean) { if (on && !this.aimWant && !this.locked) postFeel("gun_ads", 1); this.aimWant = on; this.locked = false; }
  /** 🔨 ANVILFORGE: the sights stay up until the right button is pressed and let go. */
  lockAim() { this.locked = true; }
  private locked = false;
  /** Where the eye looks through: the iron sights, or the dot of a sight that is on. */
  private eyeAt = v3(FIT_1911.sight);
  /** 🔨 ANVILFORGE: the set from the anvil on this gun (again when he changes it). */
  wear() {
    this.worn = wearSet(this.model, this.url);
    const t = this.worn.tune, w = this.state.w, full = this.state.mag >= w.magazine;
    w.magazine = Math.round(t.rounds); w.reserve = w.magazine * 4; w.damage = t.damage; w.damage_min = Math.round(t.damage * 0.625); w.rpm_max = t.rate;
    if (full || this.state.mag > w.magazine) this.state.mag = w.magazine;
    this.lamp.set(this.fx, this.shown ? this.worn.light : null);
    this.eyeAt.copy(v3(this.fit.sight));
    const dot = this.worn.dot;
    /* 🔦 LABFIX: aimed, the point looked through is on the view's axis (no drop to take back out): the dot is in the middle */
    if (dot) this.eyeAt.y = dot.y;
    this.onChange?.();
  }
  reload() { const ok = this.state.reload(); if (ok) { this.aimWant = false; postFeel("gun_reload", 1); } return ok; }
  inspect() { return !this.aimWant && this.state.inspect(); }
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
  /** The world view's narrowing while aiming (a multiplier on the FOV). */
  zoom() { return 1 - (1 - 1 / this.worn.tune.zoom) * this.aim; }

  private shoot(ctx: GunCtx, last: boolean) {
    this.audio.play("shot", this.worn.tune.volume, 0.97 + Math.random() * 0.06);
    this.recoil.kick(this.aim, Math.random, this.worn.tune.kick);
    /* 🫨 FEELPACK: the shot in the view as well as the hand: a punch of width and a nod, smaller down the sights and
       smaller again in a quick string (J, ANVILFORGE: "firing constantly is shaking the camera way too much"). */
    postFeel("gun_fire", (1 - 0.5 * this.aim) / (1 + this.quick * 0.35), Math.random() < 0.5 ? -1 : 1);
    this.quick = Math.min(6, this.quick + 1);
    this.flashUntil = this.clock + 0.05;
    this.flashFrames = 2;
    this.flash.rotation.x = Math.random() * Math.PI;
    this.flash.scale.setScalar((2.6 / this.fit.scale) * (0.85 + Math.random() * 0.4) * Math.max(0.01, this.worn.tune.flash));
    /* where the muzzle and the port are in the world (the hand pass is its own view: go through the screen) */
    this.holder.updateMatrixWorld(true);
    const muzzle = this.outside?.(this.fit.muzzle) ?? this.toWorld(v3(this.fit.muzzle), ctx.camera, 0.9), port = this.outside?.(this.fit.port) ?? this.toWorld(v3(this.fit.port), ctx.camera, 0.55);
    this.worldLight.position.copy(muzzle);
    /* the bullet: from the eye along the look, strayed by the spread */
    const cam = ctx.camera;
    cam.updateMatrixWorld();
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const sp = D(spreadDeg(this.aim, ctx.moving, this.quick - 1));
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sp;
    const right = new THREE.Vector3(1, 0, 0).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    const hit = this.cast(eye, dir, ctx);
    const end = hit ? hit.point : eye.clone().addScaledVector(dir, 80);
    this.tracer(muzzle, end);
    this.smoke(muzzle, dir);
    this.casing(port, cam);
    if (hit?.creature) {
      const n = Math.hypot(dir.x, dir.z) || 1;
      const name = `${this.take} ${this.url}`, w = hit.mesh ? this.wounds.strike(hit.creature, hit.mesh, dir, roundOf(name, this.worn.tune.volume < 0.6)) : null;
      /* a head gone is the end of it; a round its hide stopped takes nothing */
      const dmg = Math.round(damageAt(hit.dist, this.state.w) * (w?.stopped ? 0 : w?.zone === "head" ? this.state.w.headshot_x : 1));
      if (!w?.stopped) hit.creature.hurt([dir.x / n, dir.z / n], w?.burst ? 1e6 : w?.zone === "head" ? 2 : 1, { point: hit.point.clone(), damage: dmg, zone: w?.zone, burst: !!w?.burst });
      this.hits.push({ id: hit.creature.id, dist: Math.round(hit.dist * 10) / 10, damage: dmg, at: performance.now() });
      if (this.hits.length > 20) this.hits.shift();
      this.hitUntil = this.clock + 0.15;
      this.popDamage(dmg);
    } else if (hit) {
      this.impacts++;
      this.burst(hit.point, hit.normal, this.tex.spark, 9, 4.5);
      this.dust(hit.point, hit.normal);
      this.hole(hit.point, hit.normal);
    }
    this.onChange?.();
  }

  /** A point on the model, through the hand view's screen and out into the world, `dist` blocks from the eye. */
  private toWorld(p: THREE.Vector3, cam: THREE.PerspectiveCamera, dist: number) {
    const v = this.holder.localToWorld(p.clone());
    v.project(this.handCam);
    const w = new THREE.Vector3(v.x, v.y, 0.5).unproject(cam);
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    return eye.clone().add(w.sub(eye).normalize().multiplyScalar(dist));
  }

  private cast(eye: THREE.Vector3, dir: THREE.Vector3, ctx: GunCtx): { point: THREE.Vector3; normal: THREE.Vector3; dist: number; creature?: GunTarget; mesh?: THREE.Intersection } | null {
    const ray = new THREE.Raycaster(eye, dir, 0.05, 150);
    let best: { point: THREE.Vector3; normal: THREE.Vector3; dist: number; creature?: GunTarget; mesh?: THREE.Intersection } | null = null;
    const roots = [ctx.worldRoot, ...ctx.extraRoots].filter((r): r is THREE.Object3D => !!r && r.visible);
    for (const root of roots) {
      const h = ray.intersectObject(root, true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible && !THIN.test(x.object.name));
      if (h && (!best || h.distance < best.dist)) {
        const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate();
        best = { point: h.point.clone(), normal: n, dist: h.distance }; this.struck = h.object.name;
      }
    }
    const box = new THREE.Box3(), at = new THREE.Vector3();
    for (const c of ctx.creatures()) {
      c.root.updateMatrixWorld(true);
      box.setFromObject(c.root);
      if (box.isEmpty()) continue;
      const h = ray.ray.intersectBox(box, at);
      if (!h) continue;
      if (h.distanceTo(eye) >= (best?.dist ?? 150)) continue;
      /* 🔫 GUNHAND: the body itself, not the box round it: a round between its legs goes by */
      c.root.traverse((o) => { const s = o as THREE.SkinnedMesh; if (s.isSkinnedMesh) { s.computeBoundingBox(); s.computeBoundingSphere(); } });
      const m = ray.intersectObject(c.root, true).find((x) => (x.object as THREE.Mesh).isMesh && seenAt(x.object) && !/^wound/.test(x.object.parent?.name ?? ""));
      if (m && m.distance < (best?.dist ?? 150)) best = { point: m.point.clone(), normal: dir.clone().negate(), dist: m.distance, creature: c, mesh: m };
    }
    return best;
  }

  private add(f: Fx) { this.fx.add(f.obj); this.live.push(f); if (this.live.length > 160) { const o = this.live.shift()!; o.obj.removeFromParent(); } }
  private sprite(map: THREE.Texture, additive: boolean, color = 0xffffff, opacity = 1) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true }));
  }
  private tracer(from: THREE.Vector3, to: THREE.Vector3) {
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.add({ obj: l, t: 0, life: 0.05, kind: "tracer", fade: true });
  }
  private smoke(at: THREE.Vector3, dir: THREE.Vector3) {
    for (let i = 0; i < 3; i++) {
      const s = this.sprite(this.tex.puff, false, 0xcfcfcf, 0.32);
      s.position.copy(at).addScaledVector(dir, 0.05 + i * 0.06);
      s.scale.setScalar(0.08 + i * 0.03);
      this.add({ obj: s, t: 0, life: 0.9 + i * 0.3, vel: dir.clone().multiplyScalar(0.6 - i * 0.15).add(new THREE.Vector3(0, 0.35, 0)), grow: 0.35, fade: true, kind: "smoke" });
    }
  }
  private casing(at: THREE.Vector3, cam: THREE.PerspectiveCamera) {
    const m = new THREE.Mesh(this.caseGeo, this.caseMat);
    m.position.copy(at);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(cam.matrixWorld), fwd = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
    const vel = right.multiplyScalar(2.2 + Math.random() * 0.8).add(new THREE.Vector3(0, 2.4 + Math.random() * 0.7, 0)).addScaledVector(fwd, -0.4 + Math.random() * 0.3);
    this.add({ obj: m, t: 0, life: 6, vel, spin: new THREE.Vector3(14 * Math.random(), 20, 9 * Math.random()), kind: "case", bounced: 0 });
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
  private dust(at: THREE.Vector3, normal: THREE.Vector3) {
    const s = this.sprite(this.tex.puff, false, 0xb9ab95, 0.55);
    s.position.copy(at).addScaledVector(normal, 0.06);
    s.scale.setScalar(0.12);
    this.add({ obj: s, t: 0, life: 0.7, vel: normal.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.15, 0)), grow: 0.6, fade: true, kind: "dust" });
  }
  private hole(at: THREE.Vector3, normal: THREE.Vector3) {
    const m = new THREE.Mesh(this.holeGeo, this.holeMat);
    m.position.copy(at).addScaledVector(normal, 0.004);
    m.lookAt(at.clone().add(normal));
    m.rotateZ(Math.random() * Math.PI);
    this.fx.add(m);
    this.holes.push(m);
    if (this.holes.length > 40) this.holes.shift()!.removeFromParent();
  }

  /** One drawn frame (after the eye is placed): clips, kick on the view, effects. True while something moves. */
  frame(ctx: GunCtx): boolean {
    const dt = Math.min(0.1, ctx.dt);
    this.last = ctx;
    this.clock += dt;
    if (this.fx.parent !== ctx.scene) ctx.scene.add(this.fx);
    this.quick = Math.max(0, this.quick - dt * 2.5);
    /* rounds, clip sounds */
    const pace = this.state.busy() ? this.worn.tune.reload : 1;
    for (const s of this.state.step(dt * pace)) this.audio.play(s);
    /* the clip on the model */
    if (this.demo && (this.state.act || (this.demo.left -= dt) <= 0)) this.demo = null;
    const want = this.state.act ? ACT_CLIP[this.state.act] : this.demo ? this.demo.clip : this.state.slideLocked ? "g_empty" : "g_idle";
    const started = this.demo ? -1 - this.demo.from : this.state.starts;
    if (want !== this.playing || ((this.state.act || this.demo) && started !== this.lastStart)) {
      this.lastStart = started;
      const next = this.actions.get(want);
      if (next) {
        for (const [, a] of this.actions) if (a !== next) a.stop();
        next.reset();
        const loop = want === "g_idle" || want === "g_empty";
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = true;
        next.play();
        this.playing = want;
      }
    }
    this.mixer?.update(dt * pace);
    /* 🎛 SANDGUN2: an inspect is the hand turning the gun, not the gun turning in a still fist */
    const turn = this.looking.step(dt * pace, this.playing, this.actions.get(this.playing)?.getClip().duration ?? 2.4);
    /* aim */
    const aimTo = (this.aimWant || this.locked) && !this.state.busy() ? 1 : 0;
    this.aim += (aimTo - this.aim) * (1 - Math.exp(-dt * 14 * this.worn.tune.aim));
    if (Math.abs(this.aim - aimTo) < 1e-3) this.aim = aimTo;
    /* the kick */
    const kicking = this.recoil.step(dt);
    const cam = ctx.camera;
    /* 🔨 ANVILFORGE (J: "the pistol firing constantly is shaking the camera way too much"): the hand takes the kick, the
       view only a hint of it, less again for shots close together */
    const jolt = (0.06 * this.worn.tune.kick) / (1 + this.quick * 0.35);
    cam.rotateX(D(this.recoil.pitch * jolt));
    cam.rotateY(D(this.recoil.yaw * jolt * 0.5));
    this.lamp.aim(cam);
    /* the gun in the hand view */
    const k = this.aim, e = k * k * (3 - 2 * k);
    const sway = 1 - 0.7 * e;
    this.view.position.set(ctx.bob.x * sway, ctx.bob.y * sway, 0);
    this.view.rotation.set(-ctx.sway[0] * sway, -ctx.sway[1] * sway, 0, "ZXY");
    this.load += ((this.state.busy() || /reload/.test(this.demo?.clip ?? "") ? 1 : 0) - this.load) * (1 - Math.exp(-dt * 8));
    placeGun(this.holder, this.fit, e, this.recoil, this.eyeAt, this.load, turn, ctx.flying ? "fly" : ctx.moving ? "walk" : "rest", dt);
    /* both hands on it, in your skin: the left one under a rifle, round a pistol's grip while you aim, on the magazine in a reload */
    if (this.follow) gunArms(this.right, this.left, this.holder, this.fit, this.follow, e, this.leftAt, 1 - Math.exp(-dt * 14), this.load, turn);
    const turning = this.looked.place(this.holder, this.mid, this.size, this.over, dt, [this.right, this.left]);
    const falling = this.wounds.step(dt, ctx.heightAt);
    /* flash */
    this.flash.visible = this.clock < this.flashUntil || this.flashFrames > 0;
    if (dt > 0) this.flashFrames = Math.max(0, this.flashFrames - 1);
    this.flashLight.intensity = this.flash.visible ? 2.5 : 0;
    this.worldLight.intensity = this.flash.visible || this.clock < this.flashUntil + 0.02 ? 5 : 0;
    /* effects in the world */
    const g = -9.8;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i]!;
      f.t += dt;
      if (f.t >= f.life) { f.obj.removeFromParent(); this.live.splice(i, 1); continue; }
      if (f.vel) {
        if (f.kind === "case" || f.kind === "spark") f.vel.y += g * dt;
        if (f.kind === "smoke" || f.kind === "dust") f.vel.multiplyScalar(Math.exp(-dt * 2.2));
        f.obj.position.addScaledVector(f.vel, dt);
      }
      if (f.spin) { f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.y += f.spin.y * dt; f.obj.rotation.z += f.spin.z * dt; }
      if (f.kind === "case" && f.vel) {
        const floor = ctx.heightAt(f.obj.position.x, f.obj.position.z) + 0.015;
        if (f.obj.position.y < floor && f.vel.y < 0) {
          f.obj.position.y = floor;
          f.vel.y = -f.vel.y * 0.35; f.vel.x *= 0.55; f.vel.z *= 0.55;
          if (f.spin) f.spin.multiplyScalar(0.5);
          if ((f.bounced ?? 0) < 2 && Math.abs(f.vel.y) > 0.25) {
            if (!f.bounced) this.audio.play("case_eject", 0.8, 1, f.obj.position.clone());
          }
          f.bounced = (f.bounced ?? 0) + 1;
          if (Math.abs(f.vel.y) < 0.1) { f.vel.y = 0; if (f.spin) f.spin.set(0, 0, 0); }
        }
      }
      if (f.grow) f.obj.scale.multiplyScalar(1 + f.grow * dt * 2);
      if (f.fade) {
        const mm = (f.obj as THREE.Sprite).material as THREE.Material & { opacity: number };
        if (mm) mm.opacity = Math.max(0, (mm.userData.o0 ??= mm.opacity) * (1 - f.t / f.life));
      }
    }
    this.drawHud();
    return kicking || turning || falling || !!this.demo || this.live.some((f) => f.kind !== "case" || (f.vel?.lengthSq() ?? 0) > 0) || this.flash.visible || !!this.state.act || Math.abs(this.aim - aimTo) > 0 || this.quick > 0 || this.trigger;
  }

  /** After the world: the hand pass (depth cleared), at 70°, with the studio light and reflections. */
  overlay(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    if (!this.shown) return;
    if (this.outside) { this.hudHost = renderer.domElement.parentElement; return; }
    if (this.envFor !== renderer) {
      this.envFor = renderer;
      void import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
        const pm = new THREE.PMREMGenerator(renderer);
        this.handScene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        pm.dispose();
        this.onChange?.();
      }).catch(() => {});
    }
    this.hudHost = renderer.domElement.parentElement;
    this.handCam.aspect = camera.aspect;
    this.handCam.fov = HAND_FOV * (1 - 0.12 * this.aim);
    this.handCam.updateProjectionMatrix();
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    lightHand(renderer, this.handScene, () => renderer.render(this.handScene, this.handCam));
    renderer.autoClear = auto;
  }

  show(on: boolean) {
    /* put away after it was out: the lock goes with it (it is set before the gun is in the hand) */
    if (this.shown && !on) this.locked = false;
    if (this.shown !== on) this.lamp.set(this.fx, on ? this.worn.light : null);
    this.shown = on;
    this.fx.visible = on;
    if (!on) { this.trigger = false; this.aimWant = false; this.aim = 0; }
    if (this.hud) this.hud.style.display = on ? "" : "none";
  }

  private popDamage(n: number) {
    if (!this.hud) return;
    const d = document.createElement("div");
    d.textContent = String(n);
    d.setAttribute("data-gun-damage", "");
    d.style.cssText = "position:absolute;left:calc(50% + 14px);top:calc(50% - 26px);font:700 15px Inter,system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 2px #000;transition:transform .6s ease-out,opacity .6s;pointer-events:none";
    this.hud.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = "translate(10px,-22px)"; d.style.opacity = "0"; });
    setTimeout(() => d.remove(), 700);
  }

  private drawHud() {
    const host = this.hudHost;
    if (!host || typeof document === "undefined") return;
    if (!this.hud || this.hud.parentElement !== host) {
      this.hud?.remove();
      const h = document.createElement("div");
      h.setAttribute("data-gun-hud", "");
      h.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:3;font-family:Inter,system-ui,sans-serif";
      h.innerHTML = `<div data-gun-cross style="position:absolute;left:50%;top:50%;width:0;height:0">${[0, 1, 2, 3].map((i) => `<i data-bar="${i}" style="position:absolute;background:#fff;box-shadow:0 0 1px #000;${i < 2 ? "width:2px;height:7px;left:-1px" : "width:7px;height:2px;top:-1px"}"></i>`).join("")}</div>`
        + `<div data-gun-hit style="position:absolute;left:50%;top:50%;width:0;height:0;display:none">${[45, 135, 225, 315].map((r) => `<i style="position:absolute;left:-1px;top:-11px;width:2px;height:6px;background:#fff;transform-origin:1px 11px;transform:rotate(${r}deg)"></i>`).join("")}</div>`;
      host.appendChild(h);
      this.hud = h;
    }
    const h = this.hud;
    h.style.display = this.shown ? "" : "none";
    const cross = h.querySelector<HTMLElement>("[data-gun-cross]");
    if (cross) {
      const gap = 5 + spreadDeg(this.aim, false, this.quick) * 9 + this.recoil.pitch * 0.12;
      cross.style.opacity = String(Math.max(0, 1 - this.aim * 1.6));
      const bars = cross.querySelectorAll<HTMLElement>("i");
      bars.forEach((b, i) => {
        if (i === 0) b.style.top = `${-gap - 7}px`;
        if (i === 1) b.style.top = `${gap}px`;
        if (i === 2) b.style.left = `${-gap - 7}px`;
        if (i === 3) b.style.left = `${gap}px`;
      });
    }
    const hit = h.querySelector<HTMLElement>("[data-gun-hit]");
    if (hit) hit.style.display = this.clock < this.hitUntil ? "" : "none";
    /* 🔫 GUNHAND: the rounds show once, over the hotbar (PlayBar), where nothing cuts them off */
  }

  /** 🔫 GUNHAND: what Select can point at. */
  passNow(): HandPassNow { return { scene: this.handScene, cam: this.handCam, roots: [...(this.model ? [{ root: this.model, name: "gun", kind: "gun" as const }] : []), { root: this.right.group, name: "right arm", kind: "arm" as const }, { root: this.left.group, name: "left arm", kind: "arm" as const }] }; }
  /** 🎭 SKINFIT: what the body in third person copies. */
  mirror(): Mirror { return { url: this.url, name: this.take, clip: this.playing, loop: this.playing === "g_idle" || this.playing === "g_empty", starts: this.state.starts, aim: this.state.busy() ? 0 : Math.max(this.aim, this.state.act === "fire" || this.state.act === "fire_last" ? 1 : 0), swing: 0 }; }
  /** Tests and the bar. */
  info() {
    const s = this.state;
    return {
      take: this.take, loaded: s.loaded, mag: s.mag, chambered: s.chambered, reserve: s.reserve, slideLocked: s.slideLocked, act: s.act, shots: s.shots,
      aim: Math.round(this.aim * 1000) / 1000, clip: this.playing, modelLoaded: !!this.model, clips: [...this.actions.keys()],
      set: this.worn.tune, lamp: this.lamp.on, locked: this.locked,
      kick: Math.round(this.recoil.pitch * 1000) / 1000, flash: this.flash.visible, light: this.worldLight.intensity,
      fit: this.fit, outside: !!this.outside,
      fx: this.live.length, cases: this.live.filter((f) => f.kind === "case").length, wounds: this.wounds.info(), over: Math.round(this.looked.k * 100) / 100, demo: this.demo?.clip ?? null, holes: this.holes.length, impacts: this.impacts, struck: this.struck,
      hits: this.hits.length, lastHit: this.hits[this.hits.length - 1] ?? null, sounds: this.audio.played.slice(-8),
      /* each creature's box middle (for tests that aim at one) */
      targets: (this.last?.creatures() ?? []).map((c) => { const b = new THREE.Box3().setFromObject(c.root), m = b.getCenter(new THREE.Vector3()); return { id: c.id, at: [m.x, m.y, m.z].map((v) => Math.round(v * 100) / 100) }; }),
    };
  }

  dispose() {
    this.unwear?.(); this.unwear = null; setGunInHand(null);
    for (const f of this.live) f.obj.removeFromParent();
    this.live = [];
    for (const h of this.holes) h.removeFromParent();
    this.holes = [];
    this.fx.removeFromParent();
    this.hud?.remove();
    this.hud = null;
    this.right.dispose(); this.left.dispose(); this.wounds.dispose();
  }
}

