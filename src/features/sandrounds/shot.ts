/**
 * 🧱 SANDROUNDS: one shot of a model, played with any option's numbers (J: "muzzle flash, slider going back on the shot,
 * bullet coming out, hammer, the kickback intensity, the sound radius and volume and type even, all of this should be
 * immediately shown to me to update the latest model to one of hte iterations if i want").
 *
 * The model's own fire clip plays; each part's movement is then stretched from its rest to the number asked for (the slide
 * twice as far, the hammer half the turn). The anvil and the person in the sandbox use the same one.
 */
import * as THREE from "three";
import { feelOfClip, heard, PLAIN, partName, ratio, type Feel } from "./rules";
import { ClipEar } from "@/features/soundear/ear";
import { isGun, thingOf } from "@/features/soundear/earRules";

type Pull = { node: THREE.Object3D; what: "p" | "q" | "s"; k: () => number; rest: number[]; raw: number[]; wrote: number[] | null };
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), AX = new THREE.Vector3();

/** The recordings, through one AudioContext made on the first shot. */
let ctx: AudioContext | null = null;
const bufs = new Map<string, Promise<AudioBuffer | null>>();
/** What was played (tests read it). */
export const played: { name: string; gain: number }[] = [];
/** One recording, fetched and decoded. A server that never answers is given up on; anything thrown is a failed load. */
async function loadSound(c: AudioContext, url: string): Promise<AudioBuffer> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5_000);
  let raw: ArrayBuffer;
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw new Error(String(r.status));
    raw = await r.arrayBuffer();
  } finally { clearTimeout(t); }
  const buf = await c.decodeAudioData(raw);
  if (!buf) throw new Error("no sound in it");
  return buf;
}
export function playSound(set: string, name: string, gain: number) {
  played.push({ name: `${set}/${name}`, gain: Math.round(gain * 1000) / 1000 });
  if (played.length > 40) played.shift();
  if (gain <= 0.001 || typeof window === "undefined" || !window.AudioContext) return;
  try { ctx ??= new AudioContext(); } catch { return; }
  const c = ctx, url = `/sounds/gun1911b/${set}/${name}.wav`;
  if (c.state === "suspended") void c.resume();
  let b = bufs.get(url);
  /* a failed load is forgotten, so the next shot asks again */
  if (!b) { b = loadSound(c, url).catch(() => { bufs.delete(url); return null; }); bufs.set(url, b); }
  void b.then((buf) => { if (!buf) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = Math.min(1.2, gain); s.connect(g).connect(c.destination); s.start(); });
}

export class Shot {
  readonly mixer: THREE.AnimationMixer;
  readonly clips: THREE.AnimationClip[];
  /** What its own clip does, measured. */
  readonly measured: Partial<Feel>;
  own: Feel = { ...PLAIN };
  want: Feel = { ...PLAIN };
  private acts = new Map<string, THREE.AnimationAction>();
  private pulls: Pull[] = [];
  private parts = new Map<string, THREE.Object3D>();
  now = "";
  shots = 0;
  private left = 0;
  /** Sounds still to come (the spent case landing), dropped when it goes. */
  private timers = new Set<number>();
  private disposed = false;
  /** 🔊 SOUNDEAR: its sounds, at the marks of the clip it plays (null: a thing that makes none, or a copy that keeps quiet). */
  ear: ClipEar | null = null;
  /** Gives it its voice: a creature's or a gun's, by its name. */
  /** Where it is, when it is a thing in the world and not on a round's stand. */
  where: (() => THREE.Vector3 | null) | null = null;
  speak(name: string) { const t = thingOf(name); this.ear = t ? new ClipEar(t.id, "round") : null; return this.ear; }

  constructor(readonly root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    for (const c of clips) this.acts.set(c.name, this.mixer.clipAction(c));
    const fire = this.fireClip();
    this.measured = fire ? feelOfClip(fire.tracks) : {};
    root.traverse((o) => { const n = partName(o.name); if (/^[gh]_/i.test(o.name) && !this.parts.has(n)) this.parts.set(n, o); });
    this.rest();
    const add = (part: string, what: Pull["what"], k: () => number) => { const node = this.parts.get(part); if (node) this.pulls.push({ node, what, k, rest: this.read(node, what), raw: [], wrote: null }); };
    if (fire) {
      add("slide", "p", () => ratio(this.want.slide, this.own.slide));
      add("hammer", "q", () => ratio(this.want.hammer, this.own.hammer));
      add("root", "q", () => ratio(this.want.kick, this.own.kick));
      add("root", "p", () => ratio(this.want.back, this.own.back));
      add("casing", "p", () => ratio(this.want.shell, this.own.shell));
      add("flash", "s", () => ratio(this.want.flash, this.own.flash));
      add("bullet", "s", () => (this.want.bullet ? 1 : 0));
    }
  }
  fireClip() { return this.clips.find((c) => /(^|_)fire$/i.test(c.name)) ?? null; }
  part(name: string) { return this.parts.get(name) ?? null; }
  private read(o: THREE.Object3D, w: Pull["what"]) { return w === "p" ? o.position.toArray() : w === "q" ? (o.quaternion.toArray() as number[]) : o.scale.toArray(); }
  private write(o: THREE.Object3D, w: Pull["what"], v: number[]) { if (w === "p") o.position.fromArray(v); else if (w === "q") o.quaternion.fromArray(v).normalize(); else o.scale.fromArray(v); }

  /** Its rest clip (a gun's hides the flash and the spent case). */
  rest() { const c = this.clips.find((x) => /idle|rest|_open$/i.test(x.name)); if (c) this.play(c.name, true); else { this.mixer.stopAllAction(); this.now = ""; } this.mixer.update(0); }
  play(name: string, loop = false): number {
    if (name === "stand" && !this.acts.has(name) && this.acts.has("idle")) name = "idle";
    const a = this.acts.get(name);
    if (!a) return 0;
    this.paused = false;
    for (const [n, x] of this.acts) if (n !== name) x.stop();
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = true; a.play();
    this.now = name;
    this.left = loop ? 0 : a.getClip().duration;
    for (const p of this.pulls) p.wrote = null;
    return a.getClip().duration;
  }
  /** One shot, heard from `d` blocks. False when the model has no fire clip. */
  fire(d = 1): boolean {
    const c = this.fireClip();
    if (!c) return false;
    this.shots++;
    this.play(c.name);
    /* 🔊 SOUNDEAR: its own shot plays off the clip's mark; another option's recording (the mix) still plays when he picked one */
    if (this.ear && isGun(this.ear.thing) && this.want.set === this.own.set) { played.push({ name: `${this.ear.thing}/shot`, gain: heard(this.want, d) }); return true; }
    playSound(this.want.set, "shot", heard(this.want, d));
    const t = window.setTimeout(() => {
      this.timers.delete(t);
      if (!this.disposed && this.want.shell > 0) playSound(this.want.set, "case_eject", 0.35 * Math.max(0, 1 - d / 12));
    }, 380);
    this.timers.add(t);
    return true;
  }
  /* 🎪 SANDSTAGE: the bar under the view: the clip playing, its length, where it is; held, dragged, let go */
  paused = false;
  clock(): { name: string; at: number; long: number; fps: number } | null {
    const a = this.acts.get(this.now); if (!a) return null;
    const long = a.getClip().duration, ts = a.getClip().tracks.reduce<ArrayLike<number>>((m, t) => (t.times.length > m.length ? t.times : m), []);
    const gap = ts.length > 2 ? (ts[ts.length - 1]! - ts[0]!) / (ts.length - 1) : 1 / 24;
    return { name: this.now, at: Math.min(long, a.time), long, fps: Math.max(12, Math.min(60, Math.round(1 / Math.max(gap, 1e-3)))) };
  }
  seek(t: number) {
    const a = this.acts.get(this.now); if (!a) return;
    const long = a.getClip().duration; this.paused = true; a.paused = false; a.enabled = true;
    a.time = Math.max(0, Math.min(long - 1e-4, t)); if (a.loop === THREE.LoopOnce) this.left = Math.max(0.01, long - a.time);
    this.mixer.update(0);
  }
  get busy() { return this.left > 0; }
  /** A frame. The mixer writes a part only when its value changes: what this wrote is told from what the mixer wrote. */
  step(dt: number) {
    if (this.paused) dt = 0;
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) this.rest(); }
    this.mixer.update(dt);
    if (this.ear && this.now && dt > 0) { const a = this.acts.get(this.now), own = !isGun(this.ear.thing) || this.want.set === this.own.set; if (a) this.ear.step(this.now, a.time, a.getClip().duration, { at: this.where?.(), all: !/idle|rest/i.test(this.now) || this.left > 0, silent: !own, silenced: this.want.gain > 0 && this.want.gain <= 0.5 }); }
    const firing = /fire/i.test(this.now);
    for (const p of this.pulls) {
      const now = this.read(p.node, p.what);
      if (!p.wrote || now.some((v, i) => Math.abs(v - p.wrote![i]!) > 1e-7)) p.raw = now;
      const k = firing ? p.k() : 1;
      let out = p.raw;
      if (Math.abs(k - 1) > 1e-3) {
        if (p.what === "q") {
          Q0.fromArray(p.rest).invert().multiply(Q1.fromArray(p.raw)); if (Q0.w < 0) Q0.set(-Q0.x, -Q0.y, -Q0.z, -Q0.w);
          const a = 2 * Math.acos(Math.min(1, Q0.w)), s = Math.sqrt(Math.max(0, 1 - Q0.w * Q0.w));
          if (s > 1e-5) { AX.set(Q0.x / s, Q0.y / s, Q0.z / s); Q1.setFromAxisAngle(AX, a * k).premultiply(Q0.fromArray(p.rest)); out = Q1.toArray() as number[]; }
        } else if (p.what === "p") out = p.raw.map((v, i) => p.rest[i]! + (v - p.rest[i]!) * k);
        else out = p.raw.map((v) => Math.max(1e-5, v * k));
      }
      this.write(p.node, p.what, out);
      p.wrote = this.read(p.node, p.what);
    }
  }
  dispose() {
    this.disposed = true;
    for (const t of this.timers) window.clearTimeout(t);
    this.timers.clear();
    this.ear?.hush(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root);
  }
}
