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
    if (mesh && !any) out.push(top);
  }
  return out;
}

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
export type GuestState = { status: Status; id: string; name: string; state: string; doing: string; at: number[]; heading: number; travelled: number; radius: number; size: number; clips: { name: string; duration: number; running: boolean }[]; moves: string[]; rests: string[]; acts: string[] };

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
  state: "rest" | "move" | "act" | "dead" = "rest";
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

  private constructor(readonly id: string, public name: string, readonly url: string, root: THREE.Object3D, clips: THREE.AnimationClip[], readonly floor: boolean, readonly y: number, seed: number) {
    this.root = root;
    clips = mergeParts(clips);
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.r = rng(seed);
    /* A creature is drawn as a shell (J, 1 Dec: no inner box faces when the camera comes near). */
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; } });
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
      return { name: c.name, duration: c.duration, travel: v && n > 1 ? [v[(n - 1) * 3]! - v[0]!, v[(n - 1) * 3 + 1]! - v[1]!, v[(n - 1) * 3 + 2]! - v[2]!] : [0, 0, 0] };
    });
    this.sort = sortClips(facts);
    this.forward = this.sort.forward ?? 0;
    this.heading = this.forward;
    this.body = body;
    this.props = propsOf(root, body);
    for (const p of setPieces(root, body, clips)) p.visible = false;
    this.own = { r: bodyRadius(body, this.props) };
    for (const p of this.props) p.visible = false;
  }

  /** Reads the file and makes the guest (not yet in a scene). */
  static async load(id: string, name: string, url: string, opts: { floor: boolean; y: number }): Promise<Guest> {
    const gltf = await new GLTFLoader().loadAsync(url);
    const seed = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
    const g = new Guest(id, name, url, gltf.scene, gltf.animations ?? [], opts.floor, opts.y, seed);
    g.restNow(1 + g.r() * 2);
    g.mixer.update(0);
    g.lift = -footGap(g.root, g.body, g.props);
    return g;
  }

  /** Its radius on the ground (half its longer side), at its size now. */
  get radius() { return this.own.r * this.size; }

  setSize(f: number) { this.size = Math.max(0.05, f); this.root.scale.setScalar(this.size); }

  /** Stands it at a spot (the ground found there when it walks on the floor). */
  place(x: number, z: number, ground: (x: number, z: number) => number | null) {
    this.base.set(x, this.floor ? ground(x, z) ?? this.y : this.y, z);
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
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
        for (let i = 3; i < v.length; i += 3) { v[i] = v[0]!; v[i + 2] = v[2]!; }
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

  /** Walks to a spot over the ground with its slowest move (J, 0g: "click on the floor and it will travel to it"). */
  walkTo(x: number, z: number, move?: string) {
    if (this.status.dead) return false;
    const m = move ?? moveFor(this.sort.moves, this.sort.speed, fastMove(this.status.mood));
    if (!m) { this.target = null; return false; }
    this.state = "move"; this.speed = (this.sort.speed[m] ?? 1) * speedBy(this.status.mood); this.target = [x, z];
    this.setBase(m);
    return true;
  }

  /** A clip pressed in its pane: a move sets off somewhere, a rest rests, anything else plays once and it carries on. */
  setMood(m: Mood) { this.status.mood = m; if (this.state === "rest") this.restLeft = Math.min(this.restLeft, restBy(m, 3)); this.actLeft = Math.min(this.actLeft, actBy(m, 4)); }

  /** A hit (J: "instant damage … like in game"): its hurt clip once; at no health its death clip, then it lies still. */
  hurt(by = 4): boolean {
    if (this.status.dead) return false;
    const killed = hit(this.status, by);
    if (killed) { this.die(); return true; }
    const h = this.clips.find((c) => /hurt|hit|flinch/i.test(c.name));
    if (h) { this.state = "act"; this.target = null; this.setBase(h.name, true); }
    return false;
  }

  private die() {
    this.state = "dead"; this.target = null;
    const d = deathClip(this.clips.map((c) => c.name));
    if (d) this.setBase(d, true); else { this.mixer.stopAllAction(); this.action = null; this.baseName = ""; }
  }

  revive() { revive(this.status); this.restNow(2); }

  play(name: string) {
    const c = this.clips.find((x) => x.name === name);
    if (!c || this.status.dead) return;
    if (this.sort.moves.includes(name)) { const [x, z] = wanderTo(this.r, this.base.toArray(), this.base.toArray(), { min: [-1e4, -1e4, -1e4], max: [1e4, 1e4, 1e4] }, 1, Math.max(8, this.radius * 5)); this.walkTo(x, z, name); return; }
    const kind = kindOf({ name, duration: c.duration, travel: [0, 0, 0] });
    if (this.sort.rests.includes(name) && kind !== "act") { this.restNow(8, name); return; }
    this.state = "act"; this.target = null;
    this.setBase(name, true);
  }

  /** Each frame: walk, turn, rest, act; stands on the ground; the clip plays. */
  step(dt: number, ground: (x: number, z: number) => number | null) {
    const pace = this.pace, t = dt * pace;
    if (this.state === "dead") { this.root.position.copy(this.base); if (this.floor) this.root.position.y += this.lift * this.size; this.mixer.timeScale = pace; this.mixer.update(dt); this.keepFeetUp(dt, ground); return; }
    if (this.state === "move" && this.target) {
      const p = this.base, dx = this.target[0] - p.x, dz = this.target[1] - p.z, far = Math.hypot(dx, dz);
      if (far < Math.max(0.6, this.radius * 0.5)) this.restNow();
      else {
        const turn = turnTo(this.heading, Math.atan2(dx, dz)), most = (1.3 * t) / Math.sqrt(this.size);
        this.heading += Math.max(-most, Math.min(most, turn));
        const go = Math.max(0.3, this.speed) * this.size * t * (Math.abs(turn) > 1.2 ? 0.35 : 1);
        p.x += Math.sin(this.heading) * go; p.z += Math.cos(this.heading) * go;
        this.travelled += go;
      }
    } else if (this.state === "act") {
      if (!this.action || !this.action.isRunning()) this.restNow();
    } else if (this.auto) {
      this.restLeft -= t;
      if (this.restLeft <= 0) {
        const [x, z] = wanderTo(this.r, this.base.toArray(), this.base.toArray(), { min: [-1e4, -1e4, -1e4], max: [1e4, 1e4, 1e4] }, 1, Math.max(6, this.radius * 4));
        if (!this.walkTo(x, z)) this.restLeft = restFor(this.r);
      }
    }
    if (this.auto && this.state !== "act") {
      this.actLeft -= t;
      if (this.actLeft <= 0) { this.actLeft = actBy(this.status.mood, actAfter(this.r)); const a = pick(this.r, this.sort.acts); if (a && this.state === "rest") this.play(a); }
    }
    if (this.floor) { const g = ground(this.base.x, this.base.z); if (g !== null) this.base.y += (g - this.base.y) * Math.min(1, t * 6 + 0.05); }
    this.root.position.copy(this.base);
    if (this.floor) this.root.position.y += this.lift * this.size;
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading - this.forward);
    this.mixer.timeScale = pace;
    this.mixer.update(dt);
    this.keepFeetUp(dt, ground);
    if (this.props.length) {
      const on = (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning()).map((a) => a.getClip());
      for (const o of this.props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = on.some((c) => c.tracks.some((t) => t.name.startsWith(`${n}.`))); }
    }
  }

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
    };
  }

  dispose() {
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
