/**
 * 🌊 SIMVIEW2 step 0: one more model living in the model view's world beside the first (a "guest" of its sandbox). It
 * lives by the same brain as the first (`life.ts`: moves played in place while it is walked along a wander route, rests,
 * an act now and then), stands on the generated ground, and is pushed apart from the others by the viewer each frame.
 * The viewer (`models/viewer.ts`) owns the list; the behaviour pane drives one through `play`, `walkTo`, `setSize`.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { actAfter, kindOf, pick, restFor, rng, sortClips, turnTo, wanderTo, type ClipFacts } from "./life";
import { actBy, deathClip, fastMove, freshStatus, hit, moveFor, restBy, revive, speedBy, type Mood, type Status } from "./status";
import { FALL_FROM, bodyParts, clipFor, fallDamage, inPart, type Scene } from "./scenes";
import { wearJSpider } from "./looks";
import { Mind, natureOf, type Choice, type Needs, type Sense } from "./mind";
import { fillClips, swimsHere, swimBob } from "./clipshare";
import { Breath } from "./breath";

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
 * J (2 Dec: "why is the spider still floating"): how far the creature's lowest foot sits above (or below) its origin,
 * as posed now: its body's visible meshes, props, set pieces and hanging lines left out. The world stands it on that foot.
 */
export function footGap(root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[]): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  body.traverseVisible((o) => {
    if (!(o as THREE.Mesh).isMesh || HANGS.test(o.name)) return;
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (skip.includes(p) || HANGS.test(p.name)) return;
    box.union(new THREE.Box3().setFromObject(o, false));
  });
  return box.isEmpty() ? 0 : box.min.y - root.position.y;
}

/** A file's props (`<prefix>_prey|chunk|crab|splash|fish`): shown only while a clip moves them, as the first model's are. */
export function propsOf(root: THREE.Object3D, body: THREE.Object3D): THREE.Object3D[] {
  const prefix = body.name.split("_")[0] ?? "";
  if (!prefix) return [];
  const re = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish|boat|rowboat|shark)`, "i");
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

/** How wide a model stands (half its longer side on the ground), from its body's own meshes: props and set pieces left out. */
export function bodyRadius(root: THREE.Object3D, props: readonly THREE.Object3D[]): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (props.includes(p)) return;
    box.union(new THREE.Box3().setFromObject(o, false));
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
  constructor(body: THREE.Object3D) {
    let head: THREE.Object3D | null = null;
    body.traverse((o) => { if (!head && /(^|_)(head|skull)(_|$)|_head\d*$/i.test(o.name) && !/headlight|header/i.test(o.name)) head = o; });
    this.head = head;
  }
  /** Before the clip plays: the head as it was before the turn was added. */
  restore() { if (this.head && this.had) { this.head.quaternion.copy(this.pre); this.had = false; } }
  /** After the clip played: turn the head toward `at` from a body facing `heading` (world yaw). */
  apply(heading: number, at: THREE.Vector3 | null, dt: number) {
    const h = this.head;
    if (!h) return;
    let want = 0;
    if (at) {
      const p = h.getWorldPosition(new THREE.Vector3());
      want = Math.max(-1.22, Math.min(1.22, turnTo(heading, Math.atan2(at.x - p.x, at.z - p.z))));
    }
    this.yaw += (want - this.yaw) * Math.min(1, dt * 5);
    if (Math.abs(this.yaw) < 1e-3) return;
    this.pre.copy(h.quaternion); this.had = true;
    const parent = h.parent;
    const pw = parent ? parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    const world = pw.clone().multiply(h.quaternion);
    const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).multiply(world);
    h.quaternion.copy(pw.invert().multiply(turned));
  }
}

/** Another creature of the sandbox, as a guest sees it (to fight, chase or flee). */
export type Foe = { id: string; at: () => THREE.Vector3 | null; radius: () => number; hurt: (by: number) => boolean; dead: () => boolean };
/** The others round it, as its mind sees them (the viewer hands them each frame). */
export type Other = { id: string; name: string; at: THREE.Vector3; radius: number; dead: boolean; hunter: number };
/** The water of the world it lives in (the viewer's generated world). */
export type Wet = { water: (x: number, z: number) => number | null; nearest: (x: number, z: number, deep?: number) => [number, number] | null };

export type GuestState = { status: Status; id: string; name: string; state: string; doing: string; at: number[]; heading: number; travelled: number; radius: number; size: number; clips: { name: string; duration: number; running: boolean }[]; moves: string[]; rests: string[]; acts: string[]; water: boolean; inWater: boolean; scene: string; foe: string | null; parts: string[]; why: string; pieces: number; headYaw: number | null; y: number; feet: number | null; needs: Needs; action: string | null; thinks: string; log: { t: number; action: string; why: string }[] };

const SWIM = /swim|paddle|glide|cruise|jet|propel|drift/i;

export class Guest {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly clips: THREE.AnimationClip[];
  readonly base = new THREE.Vector3();
  private sort: Sort;
  private motion: string;
  private forward: number;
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
  private baseName = "";
  private inPlace = new Map<string, THREE.AnimationClip>();
  travelled = 0;
  /** Its own pace (the pane's slider): 0 holds it on its frame. */
  pace = 1;
  /** Off: it stands still and only does what the pane asks. */
  auto = true;
  /** 🌊 SIMVIEW3: it lives in water (a shark, a fish, a crab of the sea floor): placed in water and kept there. */
  readonly water: boolean;
  /** The world's water (set by the viewer). */
  wet: Wet | null = null;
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
  private reds: { mesh: THREE.Mesh; was: THREE.Material | THREE.Material[] }[] = [];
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
  private lookSpot: THREE.Vector3 | null = null;
  private threatSeen = false;

  private constructor(readonly id: string, public name: string, readonly url: string, root: THREE.Object3D, clips: THREE.AnimationClip[], readonly floor: boolean, readonly y: number, seed: number, water = false) {
    this.root = root;
    this.water = water;
    this.breath = new Breath(id);
    clips = mergeParts(clips);
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.r = rng(seed);
    /* A creature is drawn as a shell (J, 1 Dec: no inner box faces when the camera comes near). */
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; } });
    /* J (03:25: "what happened to my spider recolor?"): every spider wears his colours. */
    wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
    let look: THREE.Object3D | null = null;
    root.traverse((o) => { if (!look && /_(root|body)$/i.test(o.name)) look = o; });
    const body: THREE.Object3D = look ?? root.children[0] ?? root;
    const prefix = (body.name.split("_")[0] ?? "").toLowerCase();
    let motion: THREE.Object3D | null = null;
    if (prefix) root.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
    if (!motion) { let o: THREE.Object3D = body; while (o.parent && o.parent !== root) o = o.parent; motion = o; }
    this.motion = THREE.PropertyBinding.sanitizeNodeName((motion as THREE.Object3D).name);
    const facts: ClipFacts[] = clips.map((c) => {
      const v = c.tracks.find((t) => t.name === `${this.motion}.position`)?.values;
      const n = v ? v.length / 3 : 0;
      /* A clip whose travel climbs (a sleep that goes up the wall into its hammock) is never one it does by itself. */
      if (v && n > 1) { let lo = Infinity, hi = -Infinity; for (let i = 1; i < v.length; i += 3) { lo = Math.min(lo, v[i]!); hi = Math.max(hi, v[i]!); } if (hi - lo > 1.5) this.climbs.add(c.name); }
      return { name: c.name, duration: c.duration, travel: v && n > 1 ? [v[(n - 1) * 3]! - v[0]!, v[(n - 1) * 3 + 1]! - v[1]!, v[(n - 1) * 3 + 2]! - v[2]!] : [0, 0, 0] };
    });
    this.sort = sortClips(facts);
    const keep = (list: string[]) => { const k = list.filter((n) => !this.climbs.has(n)); return k.length ? k : list; };
    this.sort.rests = keep(this.sort.rests); this.sort.acts = this.sort.acts.filter((n) => !this.climbs.has(n));
    this.forward = this.sort.forward ?? 0;
    this.heading = this.forward;
    this.body = body;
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
    const gltf = await new GLTFLoader().loadAsync(url);
    const seed = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
    /* 🕷 MOBSET: the species' whole movement set (borrowed from a same-rig sibling, else made). */
    const clips = await fillClips(url, gltf.scene, mergeParts(gltf.animations ?? [])).catch(() => gltf.animations ?? []);
    const g = new Guest(id, name, url, gltf.scene, clips, opts.floor, opts.y, seed, !!opts.water);
    g.restNow(1 + g.r() * 2);
    g.mixer.update(0);
    g.lift = -footGap(g.root, g.body, g.props);
    return g;
  }

  /** Its radius on the ground (half its longer side), at its size now. */
  get radius() { return this.own.r * this.size; }

  setSize(f: number) { this.size = Math.max(0.05, f); this.root.scale.setScalar(this.size); }

  /** Swims (off the ground, in mid water) rather than walking the bed. */
  private get swims() { return (this.water && !this.floor) || swimsHere(this.sort.moves, !!this.groundFn && this.inWater(this.groundFn)); }
  /** The water's depth where it is (0 on dry land). */
  private depthAt(x: number, z: number, ground: (x: number, z: number) => number | null): number {
    const top = this.wet?.water(x, z) ?? null, g = ground(x, z);
    return top === null || g === null ? 0 : top - g;
  }
  inWater(ground: (x: number, z: number) => number | null) { return this.depthAt(this.base.x, this.base.z, ground) > Math.max(1, Math.min(3, this.radius * 0.4)); }
  /** How deep the water must be for it to swim there (a megalodon wants more than a fish). */
  private get deepNeed() { return Math.max(2, Math.min(4, this.radius * 0.5)); }
  /** A walker with no swim stays out of water deeper than its knees. */
  private get keepsDry() { return !this.water && !this.sort.moves.some((n) => SWIM.test(n)); }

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
    return Math.max(g + half + 0.3, Math.min(top - half - 0.3, g + (top - g) * 0.45));
  }
  /** Its lowest foot's height above the ground under it now (tests: 0 = standing on it). */
  feet(ground: (x: number, z: number) => number | null): number | null {
    if (!this.floor) return null;
    const g = ground(this.base.x, this.base.z);
    return g === null ? null : Math.round((this.root.position.y + footGap(this.root, this.body, this.props) - g) * 100) / 100;
  }

  private inPlaceOf(name: string): THREE.AnimationClip | null {
    const c = this.clips.find((x) => x.name === name);
    if (!c) return null;
    if (!this.inPlace.has(name)) {
      const k = c.clone();
      k.tracks = k.tracks.filter((t) => t.name !== `${this.motion}.quaternion`).map((t) => {
        if (t.name !== `${this.motion}.position`) return t;
        const v = t.values.slice();
        /* In place: no travel and (🌊 SIMVIEW3) no climb either, so a sleep clip never lifts it into the air. */
        for (let i = 3; i < v.length; i += 3) { v[i] = v[0]!; v[i + 2] = v[2]!; if (this.climbs.has(name)) v[i + 1] = v[1]!; }
        const nt = t.clone(); nt.values = v; return nt;
      });
      this.inPlace.set(name, k);
    }
    return this.inPlace.get(name)!;
  }

  private setBase(name: string, once = false) {
    const clip = this.inPlaceOf(name);
    if (!clip) return;
    const next = this.mixer.clipAction(clip);
    next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity).setEffectiveWeight(1);
    next.clampWhenFinished = once;
    if (this.action !== next) { next.fadeIn(this.action ? 0.4 : 0).play(); this.action?.fadeOut(0.4); } else next.play();
    this.action = next;
    this.baseName = name;
  }

  private restNow(seconds?: number, name?: string) {
    const r = name ?? pick(this.r, this.sort.rests);
    this.state = "rest"; this.target = null;
    this.restLeft = seconds ?? restBy(this.status.mood, restFor(this.r));
    if (r) this.setBase(r);
  }

  /** Its moves that fit where it is: swims in water, walks on land (J: "a swimming clip never plays on land"). */
  private movesHere(ground: ((x: number, z: number) => number | null) | null): string[] {
    const all = this.sort.moves, swim = all.filter((n) => SWIM.test(n)), walk = all.filter((n) => !SWIM.test(n));
    if (this.swims) return swim.length ? swim : all;
    const wet = ground ? this.inWater(ground) : false;
    return wet ? (swim.length ? swim : walk) : walk;
  }
  private groundFn: ((x: number, z: number) => number | null) | null = null;

  /** Walks to a spot over the ground with its slowest move (J, 0g: "click on the floor and it will travel to it"). */
  walkTo(x: number, z: number, move?: string) {
    if (this.status.dead || this.state === "fall") return false;
    /* A creature of the water goes to the water nearest the spot: never onto land. */
    if (this.water && this.wet && this.wet.water(x, z) === null) { const w = this.wet.nearest(x, z, this.deepNeed); if (!w) return false; [x, z] = w; }
    const fast = fastMove(this.status.mood) || !!this.task;
    const m = move ?? moveFor(this.movesHere(this.groundFn), this.sort.speed, fast);
    if (!m) { this.target = null; return false; }
    this.state = "move"; this.speed = (this.sort.speed[m] ?? 1) * speedBy(this.status.mood) * (this.task ? 1.25 : 1); this.target = [x, z];
    if (this.baseName !== m || this.action?.loop !== THREE.LoopRepeat) this.setBase(m);
    return true;
  }

  setMood(m: Mood) { this.status.mood = m; if (this.state === "rest") this.restLeft = Math.min(this.restLeft, restBy(m, 3)); this.actLeft = Math.min(this.actLeft, actBy(m, 4)); }

  /**
   * A hit (J: "instant damage … like in game"): its hurt clip once; at no health its death clip, then it lies still.
   * 🌊 SIMVIEW3: on one part of its body (J: "getting hurt in specific area"): that part alone flashes red.
   */
  hurt(by = 4, part?: string): boolean {
    if (this.status.dead) return false;
    this.flash(part);
    this.mind?.feel("hit");
    const killed = hit(this.status, by);
    if (killed) { this.die(); return true; }
    const h = clipFor("hurt", this.clips.map((c) => c.name));
    if (h && !this.task) { this.state = "act"; this.target = null; this.setBase(h, true); }
    return false;
  }
  private flash(part?: string) {
    this.unflash();
    const red = new THREE.MeshStandardMaterial({ color: "#ff2a2a", emissive: "#a00000", roughness: 0.6 });
    this.root.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (part) { let on = false; for (let p: THREE.Object3D | null = m; p && p !== this.root; p = p.parent) if (inPart(p.name, part)) { on = true; break; } if (!on) return; }
      this.reds.push({ mesh: m, was: m.material });
      m.material = red;
    });
    this.redLeft = 0.45;
  }
  private unflash() { for (const r of this.reds) r.mesh.material = r.was; this.reds = []; }

  private die() {
    this.state = "dead"; this.target = null; this.task = null; this.foe = null;
    const d = deathClip(this.clips.map((c) => c.name));
    if (d) this.setBase(d, true); else { this.mixer.stopAllAction(); this.action = null; this.baseName = ""; this.topple = 0.0001; }
  }

  revive() { revive(this.status); this.topple = 0; this.scene = ""; this.task = null; this.foe = null; this.mind.held = false; this.mind.left = 0; this.restNow(2); }

  /** The pane's parts of its body a hit can land on. */
  parts(): string[] { return bodyParts(this.nodes); }

  /**
   * 🌊 SIMVIEW3: a scenario button of its pane (`scenes.ts`). Fight, chase and flee need the creature to go for (the
   * viewer hands the nearest); the others it acts out where it is, then it carries on by itself.
   */
  doScene(s: Scene, opts: { part?: string; foe?: Foe | null } = {}) {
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
    if (this.status.dead || foe.id === this.id) return;
    this.mind.held = !byMind;
    this.foe = foe; this.task = { kind, left: kind === "fight" ? 60 : kind === "chase" ? 14 : 9 }; this.scene = kind; this.strikeLeft = 0;
    this.why = kind === "fight" ? `attacking ${foe.id}` : kind === "chase" ? `chasing ${foe.id}` : `fleeing ${foe.id}`;
    if (!this.sort.moves.length) this.why += " (it has no walking clip: it strikes only what comes into reach)";
  }

  /** A clip pressed in its pane: a move sets off somewhere, a rest rests, anything else plays once and it carries on. */
  play(name: string) {
    const c = this.clips.find((x) => x.name === name);
    if (!c || this.status.dead) return;
    /* A clip you press overrides its mind for that one thing (it picks again when it is done). */
    this.mind.held = true; this.why = "you pressed " + name;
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
  private wanderSpot(): [number, number] {
    const reach = Math.max(6, this.radius * 4);
    for (let k = 0; k < 8; k++) {
      const s = wanderTo(this.r, this.base.toArray(), this.base.toArray(), { min: [-1e4, -1e4, -1e4], max: [1e4, 1e4, 1e4] }, 1, reach);
      if (!this.wet || !this.groundFn) return s;
      const d = this.depthAt(s[0], s[1], this.groundFn);
      if (this.water ? d >= this.deepNeed : !this.keepsDry || d < 0.5) return s;
    }
    return this.water ? this.wet?.nearest(this.base.x, this.base.z, this.deepNeed) ?? [this.base.x, this.base.z] : [this.base.x, this.base.z];
  }

  /** What it notices round it now: smaller ones to hunt, bigger hunters near, its own kind. */
  private sense(): Sense {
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
        const [x, z] = this.wanderSpot();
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
        const o = c.action === "hunt" ? nearestBy((x) => x.radius < this.radius * 1.3) : nearestBy((x) => x.hunter > 0.5 && x.radius > this.radius * 1.2);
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
    const dx = at.x - this.base.x, dz = at.z - this.base.z, far = Math.hypot(dx, dz), reach = this.radius + foe.radius() + 0.8;
    if (task.kind === "flee") { const k = 12 / Math.max(0.1, far); this.walkTo(this.base.x - dx * k, this.base.z - dz * k); return; }
    if (task.kind === "chase" || far > reach) { if (far > reach * 0.8) { this.walkTo(at.x, at.z); return; } }
    if (task.kind !== "fight") return;
    /* In reach: face it, strike; each strike lands as a hit. */
    this.target = null;
    this.heading += Math.max(-0.2, Math.min(0.2, turnTo(this.heading, Math.atan2(dx, dz))));
    this.strikeLeft -= t;
    if (this.strikeLeft <= 0) {
      const s = clipFor("strike", this.clips.map((c) => c.name));
      if (s) { this.state = "act"; this.setBase(s, true); } else this.state = "rest";
      this.strikeLeft = Math.max(0.9, s ? (this.clips.find((c) => c.name === s)?.duration ?? 1) * 0.8 : 1.2);
      if (foe.hurt(4)) { this.why = `killed ${foe.id}`; this.mind.feel("kill"); }
    }
  }

  /** Each frame: walk, turn, rest, act; stands on the ground (or swims in mid water); the clip plays. */
  step(dt: number, ground: (x: number, z: number) => number | null) {
    this.groundFn = ground;
    const pace = this.pace, t = dt * pace;
    this.headLook.restore();
    if (this.redLeft > 0 && (this.redLeft -= dt) <= 0) this.unflash();
    if (this.state === "dead") {
      this.root.position.copy(this.base); if (this.floor) this.root.position.y += this.lift * this.size;
      if (this.topple > 0) { this.topple = Math.min(1, this.topple + dt * 1.6); this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading - this.forward).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (Math.PI / 2) * this.topple * this.topple)); }
      this.mixer.timeScale = pace; this.mixer.update(dt); this.keepFeetUp(dt, ground); return;
    }
    if (this.state === "fall") {
      this.vy -= 32 * t; this.base.y += this.vy * t;
      const g = ground(this.base.x, this.base.z) ?? 0;
      if (this.base.y <= g) {
        this.base.y = g; const dmg = fallDamage(this.fallFrom - g);
        this.state = "rest"; this.why = `fell ${Math.round(this.fallFrom - g)} blocks: ${dmg} damage`;
        if (dmg > 0 && this.hurt(dmg)) this.why += ", it died";
        else if (this.state === "rest") this.restNow(3);
      }
    } else if (this.task && this.foe && this.state !== "act") this.stepTask(t);
    else if (this.task && this.foe && this.state === "act" && (!this.action || !this.action.isRunning())) this.stepTask(t);
    if (this.state === "move" && this.target) {
      const p = this.base, dx = this.target[0] - p.x, dz = this.target[1] - p.z, far = Math.hypot(dx, dz);
      if (far < Math.max(0.6, this.radius * 0.5)) {
        if (this.then) { const n = this.then; this.then = null; this.play(n); } else if (!this.task) { this.arrived = true; this.mind.held = false; this.restNow(30); }
      } else {
        const turn = turnTo(this.heading, Math.atan2(dx, dz)), most = (1.3 * t) / Math.sqrt(this.size);
        this.heading += Math.max(-most, Math.min(most, turn));
        const go = Math.max(0.3, this.speed) * this.size * t * (Math.abs(turn) > 1.2 ? 0.35 : 1);
        const nx = p.x + Math.sin(this.heading) * go, nz = p.z + Math.cos(this.heading) * go;
        /* A creature of the water never swims onto land: it turns back and picks somewhere else. */
        if (this.wet && (this.water ? this.depthAt(nx, nz, ground) < this.deepNeed * 0.75 : this.keepsDry && this.depthAt(nx, nz, ground) > 0.5)) { if (!this.task) { const [x, z] = this.wanderSpot(); this.target = [x, z]; } }
        else { p.x = nx; p.z = nz; this.travelled += go; }
        /* A walker that reaches the water swaps to its swim (and back on land). */
        if (!this.then && this.baseName && !this.movesHere(ground).includes(this.baseName)) { const m = moveFor(this.movesHere(ground), this.sort.speed, fastMove(this.status.mood) || !!this.task); if (m) this.setBase(m); }
      }
    } else if (this.state === "act") {
      if (!this.action || !this.action.isRunning()) { if (this.task) this.state = "rest"; else { this.arrived = true; this.mind.held = false; if (this.scene !== "sleep") this.scene = ""; this.restNow(30); } }
    } else if (this.state === "rest" && !this.auto) {
      this.restLeft -= t;
    }
    /* Its mind: needs drift; when what it does is over it picks again (a weighted random draw), and says why. */
    if (this.auto && this.state !== "fall" && !this.task) {
      if (this.mind.held && this.state === "rest" && (this.restLeft -= t) <= 0) { this.mind.held = false; this.scene = ""; this.mind.left = 0; }
      const c = this.mind.tick(t, this.sense(), this.arrived);
      this.arrived = false;
      if (c) this.enact(c);
    }
    if (this.state !== "fall") {
      if (this.swims) {
        /* 🕷 MOBSET (J: "this one should be swimming"): a walker in water treads water with its swim, rising and sinking. */
        const sw = !this.water && this.state === "rest" && !SWIM.test(this.baseName) ? this.sort.moves.find((n) => SWIM.test(n)) : undefined;
        if (sw) this.setBase(sw);
        /* Low on air (or not yet full after coming up), a land swimmer rises to the surface to breathe. */
        const top = this.wet?.water(this.base.x, this.base.z) ?? null;
        if (!this.water && top !== null) this.breath.surfacing = this.breath.air < 6 || (this.breath.surfacing && this.breath.air < 14);
        const y = !this.water && top !== null && this.breath.surfacing ? top - this.radius * 0.15 : this.swimY(this.base.x, this.base.z, ground); if (y !== null) this.base.y += (y + (this.water ? 0 : swimBob(this.mixer.time, this.radius)) - this.base.y) * Math.min(1, t * 2 + 0.02);
      }
      else if (this.floor) { const g = ground(this.base.x, this.base.z); if (g !== null) this.base.y += (g - this.base.y) * Math.min(1, t * 6 + 0.05); }
    }
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading - this.forward);
    this.mixer.timeScale = pace;
    this.mixer.update(dt);
    if (this.state !== "fall") this.keepFeetUp(dt, ground);
    this.root.updateMatrixWorld(true);
    /* 🕷 MOBSET: a land creature under water holds its breath, bubbles rising, then drowns (`breath.ts`). */
    if (!this.water && this.wet) { const head = this.body.getWorldPosition(new THREE.Vector3()); head.y += this.radius * 0.4; const top = this.wet.water(head.x, head.z); const d = this.breath.step(dt, top !== null && head.y < top, head, top, this.root.parent, this.size); if (d) this.hurt(d); }
    const foeAt = this.foe?.at() ?? null;
    this.headLook.apply(this.heading, foeAt ? foeAt.clone().setY(foeAt.y + this.foe!.radius() * 0.5) : this.lookAt?.() ?? this.lookSpot, dt);
    if (this.props.length) {
      const on = (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning()).map((a) => a.getClip());
      for (const o of this.props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = on.some((c) => c.tracks.some((t) => t.name.startsWith(`${n}.`))); }
    }
  }

  /** How many parts of a take's stage (cave, hammock, web) still show (tests: 0). */
  piecesShown(): number { let n = 0; this.root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && STAGE_PIECE.test(o.name)) n++; }); return n; }
  /** What it is thinking, in a line (its pane and the label over it). */
  thinks(): string {
    if (this.status.dead) return "dead";
    if (this.state === "fall") return "falling";
    if (this.scene && this.mind.held) return this.why || this.scene;
    return this.why || "waking up";
  }

  /** Where its head looks now (tests): the turn added to the clip's own, radians. */
  headYaw(): number | null { return this.headLook.head ? Math.round(this.headLook.yaw * 100) / 100 : null; }

  /**
   * The pose now may reach lower than the rest pose (a crouch, a leg stretched down): the body is raised so its lowest
   * foot stays on the ground under it; a pose that lifts it (a leap) is left in the air.
   */
  private keepFeetUp(dt: number, ground: (x: number, z: number) => number | null) {
    if (!this.floor) return;
    this.dipLeft -= dt;
    if (this.dipLeft <= 0) {
      this.dipLeft = 0.2;
      const g = ground(this.base.x, this.base.z);
      if (g !== null) {
        const low = this.root.position.y + footGap(this.root, this.body, this.props);
        this.dip = Math.max(0, (g - low) / this.size);
      }
    }
    this.root.position.y += this.dip * this.size;
  }

  stateNow(): GuestState {
    const running = new Set((this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning()).map((a) => a.getClip().name));
    return {
      status: { ...this.status }, id: this.id, name: this.name, state: this.state, doing: this.baseName, at: this.base.toArray().map((x) => Math.round(x * 100) / 100), heading: Math.round(this.heading * 100) / 100,
      travelled: Math.round(this.travelled * 100) / 100, radius: Math.round(this.radius * 100) / 100, size: this.size,
      clips: this.clips.map((c) => ({ name: c.name, duration: c.duration, running: running.has(c.name) })), moves: this.sort.moves, rests: this.sort.rests, acts: this.sort.acts,
      water: this.water, inWater: this.groundFn ? this.inWater(this.groundFn) : false, scene: this.scene, foe: this.foe?.id ?? null, parts: this.parts(), why: this.why, pieces: this.piecesShown(), headYaw: this.headYaw(), y: Math.round(this.root.position.y * 100) / 100, feet: this.groundFn ? this.feet(this.groundFn) : null, needs: this.mind.now(), action: this.task ? this.task.kind : this.mind.action, thinks: this.thinks(), log: this.mind.log.slice(-40),
    };
  }

  dispose() {
    this.breath.dispose(this.id);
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
