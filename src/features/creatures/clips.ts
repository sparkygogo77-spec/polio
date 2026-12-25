/**
 * 🕷 SPIDERBOX: the spider wearing 🕷 SPIDER's own clips (creatures/spider/clips/spider_clips.glb: 19 in-place clips,
 * walk to brood burst) while the brain still decides and moves it. The clip library's root motion (spider_motion) is
 * dropped, as its card says ("ignore spider_motion's channels and move the creature yourself"); the brain's `doing`
 * picks the clip, the speed sets the clip's pace so the feet do not slide.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { buildOf, legScale, type Creature } from "./brain";
import { LegReach, pairLegs } from "./legReach";
import { loadBody } from "./light";
import { modelUrl } from "@/features/agents/coordpanel/files/data";
import { loopClip } from "./blend";

export const CLIPS_URL = modelUrl("lanterns", "creatures/spider/orb/spider_orb.glb");
/** Each clip's own ground speed (blocks/s at SPIDER's size), from spider_clips.json. */
const PACE: Record<string, number> = { spider_walk: 7.5, spider_run: 16.1, spider_dash: 19.5, spider_bound: 13.9, spider_ceiling_walk: 9.5 };
/** What the brain is doing → the clip that shows it. */
export function clipFor(c: Creature): { name: string; once?: boolean } {
  switch (c.doing) {
    case "walk": case "creep": case "climb": case "ceiling": case "backing off": return { name: "spider_walk" };
    case "run": return { name: "spider_run" };
    case "dash": return { name: "spider_dash" };
    case "bound": return { name: "spider_bound" };
    case "leap": case "pounce": return { name: "spider_pounce", once: true };
    case "drop": return { name: "spider_drop_from_ceiling", once: true };
    case "silk": case "climb line": return { name: "spider_dragline_strike" };
    case "strike": return { name: "spider_strike", once: true };
    case "hurt": return { name: "spider_hurt", once: true };
    case "dying": case "dead": return { name: c.burst ? "spider_brood_burst" : "spider_death", once: true };
    default: return { name: "spider_idle" };
  }
}

export type Library = { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; scale: number };
let shared: Promise<Library> | null = null;
export function loadLibrary(url = CLIPS_URL): Promise<Library> {
  return (shared ??= loadBody(new GLTFLoader(), url).then((g) => {
    const clips = new Map<string, THREE.AnimationClip>();
    for (const a of g.animations) {
      /* In place: the root's own travel is the brain's job. */
      const tracks = a.tracks.filter((t) => !t.name.startsWith("spider_motion."));
      clips.set(a.name, new THREE.AnimationClip(a.name, a.duration, tracks));
    }
    /* The spiderlings and the line are the sandbox's own. */
    g.scene.traverse((o) => { if (/spiderling|dragline/.test(o.name)) o.visible = false; });
    const size = new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3());
    /* Sized to the sandbox spider (about 8 blocks across the legs). */
    const scale = 8.5 / Math.max(1, Math.max(size.x, size.z));
    return { scene: g.scene, clips, scale };
  }).catch((e) => { shared = null; throw e; }));
}

/** One creature's copy of the clip spider. */
export class ClipBody {
  readonly holder = new THREE.Group();
  private inner: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private now = "";
  private action: THREE.AnimationAction | null = null;
  /** 🦵 LEGFIX: its drawn legs, bent onto the feet the step engine plants (brain leg i → drawn leg pair[i]). */
  private legs: LegReach | null = null;
  private pair: number[] = [];
  /** Its shortest leg's length at scale 1. */
  private unit = 0;
  private disposed = false;
  constructor(private lib: Library) {
    this.inner = lib.scene.clone(true);
    this.inner.traverse((o) => { if (/spiderling|dragline/.test(o.name)) o.visible = false; });
    /* The clip faces Blender +Y (glTF −Z); the sandbox's forward is +Z. */
    this.inner.rotation.y = Math.PI;
    this.inner.scale.setScalar(lib.scale);
    this.holder.add(this.inner);
    this.mixer = new THREE.AnimationMixer(this.inner);
  }
  update(c: Creature, dt: number) {
    if (this.disposed) return;
    /* one bad frame time, speed or size must not reach the mixer: its clock would stay broken for good */
    const stepDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const speed = Number.isFinite(c.speed) ? c.speed : 0;
    const scale = Number.isFinite(this.lib.scale) && this.lib.scale > 0 ? this.lib.scale : 1;
    const want = clipFor(c);
    if (want.name !== this.now) {
      const raw = this.lib.clips.get(want.name) ?? this.lib.clips.get("spider_idle");
      /* 🫨 FEELPACK: a loop plays with its seam eased (blend.ts loopClip) */
      const clip = raw && !want.once ? loopClip(raw, (n, d, t) => new THREE.AnimationClip(n, d, t)) : raw;
      if (clip) {
        const next = this.mixer.clipAction(clip);
        next.reset();
        next.setLoop(want.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        next.clampWhenFinished = !!want.once;
        next.play();
        if (this.action && this.action !== next) this.action.crossFadeTo(next, 0.15, false);
        this.action = next;
      }
      this.now = want.name;
    }
    const pace = PACE[this.now];
    if (this.action) this.action.timeScale = pace ? Math.max(0.3, Math.min(3, Math.abs(speed) / (pace * scale))) * Math.sign(speed || 1) : 1;
    this.legs?.undo();
    this.mixer.update(stepDt);
    this.reachFeet(c, stepDt);
  }
  /**
   * 🦵 LEGFIX (SPIDERSTEP's Not done: "its drawn feet are still the recording, so they do not match the planted feet"):
   * each drawn leg is bent from its own hip onto its foot in the step engine, planted or swinging; the clip still sets
   * how the knees bend. Dead or dying, or a leg torn off, it keeps the clip.
   */
  reachFeet(c: Creature, dt?: number) {
    this.holder.updateMatrixWorld(true);
    if (!this.legs) { this.legs = LegReach.of(this.inner); this.unit = this.legs.on ? this.legs.shortest() / this.inner.scale.x : 0; }
    const legs = this.legs;
    if (!legs.on || this.unit <= 0) return;
    /* sized so its shortest leg reaches as far as the engine ever puts a foot from its hip (and with the creature's size) */
    this.inner.scale.setScalar((4.6 * c.size * legScale(buildOf(c)) * 1.03) / this.unit);
    this.holder.updateMatrixWorld(true);
    if (c.state === "dead" || c.doing === "dying" || c.legs.length === 0) return;
    if (this.pair.length !== c.legs.length) this.pair = pairLegs(legs, c.legs, c.legs.map((l) => new THREE.Vector3(...l.foot)));
    const targets: (THREE.Vector3 | null)[] = legs.legs.map(() => null);
    c.legs.forEach((l, i) => { const j = this.pair[i]!; if (j >= 0 && !l.gone) targets[j] = new THREE.Vector3(...l.foot); });
    /* 🔬 PHYSAUDIT: with the frame time the knees ease (no front-leg flicks from the clip's jolts) */
    legs.reach(targets, dt);
  }
  /** Safe to call twice. The model's shapes and paints belong to the shared library, so they stay. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.legs?.undo();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.inner);
    this.action = null;
    this.now = "";
    this.holder.removeFromParent();
  }
}
