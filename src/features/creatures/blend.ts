/**
 * 🌫 SANDREAL (J, 10 Dec 2026, Godzilla in the sandbox: "animations swap abruptly"; "behavior in sandbox is currently
 * unnatural as hell"): one clip blending into the next, with no step in any part's pose.
 *
 * three's `fadeIn` always starts a clip at weight 0 and `fadeOut` always starts at 1. So a clip that was still fading
 * out when it was picked again dropped to nothing on one frame, a clip still fading in when the next one came jumped
 * to full weight on one frame, and a `reset()` after a fade (the pane's "play this") threw the fade away. Here every
 * clip goes from the weight it HAS now to where it is going, over a time that fits the body (`blendTime`).
 */
import type * as THREE from "three";
import { loops } from "./clipSeams";

type Fading = THREE.AnimationAction & { _scheduleFading(duration: number, from: number, to: number): THREE.AnimationAction };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The weight a clip is drawn with now (0 when it is not playing). */
export function weightNow(a: THREE.AnimationAction): number {
  return a.isRunning() || (a.paused && a.enabled) ? clamp01(a.getEffectiveWeight()) : 0;
}

/** Takes a clip from the weight it has now to `to` (0 or 1) over `seconds`; at 0 three stops drawing it. */
export function fadeTo(a: THREE.AnimationAction, to: 0 | 1, seconds: number, from = weightNow(a)) {
  a.weight = 1;
  if (seconds <= 0 || Math.abs(from - to) < 1e-3) { a.stopFading(); a.setEffectiveWeight(to); if (to === 0) a.enabled = false; return; }
  a.enabled = true;
  (a as Fading)._scheduleFading(seconds * Math.abs(to - from), from, to);
}

/**
 * `next` comes in over `seconds` and everything in `others` that still plays goes out over the same time, each from the
 * weight it has. `restart`: next starts from its first frame (a clip played once; a clip pressed again); otherwise a
 * clip that is still on screen carries on from the frame it is on. Returns `next`.
 */
export function blendInto(next: THREE.AnimationAction, others: Iterable<THREE.AnimationAction | null | undefined>, seconds: number, restart: boolean): THREE.AnimationAction {
  let any = false;
  for (const o of others) {
    if (!o || o === next) continue;
    const w = weightNow(o);
    if (w <= 0) continue;
    any = true;
    fadeTo(o, 0, seconds, w);
  }
  const had = weightNow(next);
  if (restart || had <= 0) { next.reset(); next.setEffectiveTimeScale(1); }
  next.enabled = true; next.paused = false;
  /* Nothing else on screen: it is simply there (the first clip of a life). */
  fadeTo(next, 1, any || had > 0 ? seconds : 0, restart && had > 0.99 ? 1 : had);
  return next.play();
}

/**
 * 🌫 SANDREAL (J, 10 Dec: "animations swap abruptly"): a clip played round and round whose last frame is not its first
 * jumps once a loop (in Node, Godzilla's tail tip moved 2.2 blocks on the one frame where its idle starts over, against
 * 0.15 on every other frame; the atomic breath held on a loop, 3.3). This is the same clip with the end of every such
 * part eased back onto its first frame over `seconds` (never more than a quarter of the clip), so the loop has no seam.
 * Parts that already end where they start are left exactly as they are; a clip with none comes back as it is.
 */
export function mendLoop<C extends { name: string; duration: number; tracks: THREE.KeyframeTrack[] }>(clip: C, seconds: number, make: (name: string, duration: number, tracks: THREE.KeyframeTrack[]) => C): C {
  const d = clip.duration, b = Math.min(seconds, d / 4);
  if (!(d > 0) || b < 1e-3) return clip;
  let changed = false;
  const tracks = clip.tracks.map((t) => {
    const size = t.getValueSize(), n = t.times.length;
    if (n < 2 || t.values.length !== n * size || !(t.values instanceof Float32Array)) return t;
    const quat = /\.quaternion$/.test(t.name) && size === 4;
    const v0 = Array.from(t.values.subarray(0, size)), last = (n - 1) * size;
    let dot = 0; if (quat) for (let k = 0; k < 4; k++) dot += v0[k]! * t.values[last + k]!;
    const sign = quat && dot < 0 ? -1 : 1;
    let diff = 0; for (let k = 0; k < size; k++) diff = Math.max(diff, Math.abs(t.values[last + k]! * sign - v0[k]!));
    if (diff < 1e-3) return t;
    /* a part whose keys stop before the clip's end gets one more key at the end, on its first frame */
    const more = t.times[n - 1]! < d - 1e-3;
    const times = new Float32Array(n + (more ? 1 : 0)), values = new Float32Array((n + (more ? 1 : 0)) * size);
    times.set(t.times); values.set(t.values);
    if (more) { times[n] = d; for (let k = 0; k < size; k++) values[n * size + k] = t.values[last + k]!; }
    for (let i = 0; i < times.length; i++) {
      const at = times[i]!;
      if (at <= d - b) continue;
      const x = Math.min(1, (at - (d - b)) / b), u = x * x * (3 - 2 * x), o = i * size;
      let far = 0; if (quat) for (let k = 0; k < 4; k++) far += v0[k]! * values[o + k]!;
      const s = quat && far < 0 ? -1 : 1;
      let len = 0;
      for (let k = 0; k < size; k++) { values[o + k] = values[o + k]! * s * (1 - u) + v0[k]! * u; len += values[o + k]! * values[o + k]!; }
      if (quat && len > 1e-12) { const l = Math.sqrt(len); for (let k = 0; k < 4; k++) values[o + k] = values[o + k]! / l; }
    }
    const nt = t.clone();
    nt.times = times; nt.values = values;
    changed = true;
    return nt;
  });
  return changed ? make(clip.name, d, tracks) : clip;
}

/**
 * 🫨 FEELPACK (the Gemini pack's ask, J's never-jolt rule: "animations swap abruptly"): the one clip to play round and
 * round on ANY creature rig, not only the guests: a clip that loops by its name (clipSeams.ts `loops`: idle, walk, run,
 * swim, fly …) comes back with its seam eased (`mendLoop`), made once per clip and kept, so every place that plays it
 * shares the same mended clip; a clip that plays once (an attack, a death) comes back as it is.
 */
const seamless = new WeakMap<object, object>();
export function loopClip<C extends { name: string; duration: number; tracks: THREE.KeyframeTrack[] }>(clip: C, make: (name: string, duration: number, tracks: THREE.KeyframeTrack[]) => C, seconds = 0.25): C {
  if (!loops(clip.name)) return clip;
  let k = seamless.get(clip) as C | undefined;
  if (!k) { k = mendLoop(clip, seconds, make); seamless.set(clip, k); seamless.set(k, k); }
  return k;
}

/**
 * 🎬 C131MOVES (J: "transitions should be smoother"): one clip straight into another with no step, for a rig whose clips are
 * played one at a time (a gun in the hand). On a change every part keeps the pose it is seen in; what is left between that and
 * the new clip's own pose is eased away over `seconds`. A part already where the new clip starts is never slowed, so a shot's
 * slide is as quick as before. A change in the middle of another change starts from what is on screen, not from either clip.
 *
 * Each frame: `undo()`, change clip (`from()` first), `mixer.update()`, `ease(dt)`.
 */
export class PoseCarry {
  private parts: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; dp: THREE.Vector3; dq: THREE.Quaternion; seenP: THREE.Vector3; seenQ: THREE.Quaternion }[] = [];
  private t = 1; private long = 0; private fresh = false;
  constructor(objects: Iterable<THREE.Object3D>) {
    for (const o of new Set(objects)) this.parts.push({ o, p: o.position.clone(), q: o.quaternion.clone(), dp: o.position.clone().set(0, 0, 0), dq: o.quaternion.clone().identity(), seenP: o.position.clone(), seenQ: o.quaternion.clone() });
  }
  get busy() { return this.fresh || this.t < this.long; }
  /** The clip's own pose again (the mixer only writes what changed, so it must find what it left). */
  undo() { for (const a of this.parts) { a.o.position.copy(a.p); a.o.quaternion.copy(a.q); } }
  /** The clip is about to change: ease from what was last seen. */
  from(seconds: number) { this.fresh = seconds > 0; this.t = 0; this.long = Math.max(0, seconds); }
  ease(dt: number) {
    const start = this.fresh;
    if (!start) this.t += dt;
    const x = this.long > 0 ? Math.min(1, this.t / this.long) : 1, w = start ? 1 : 1 - x * x * x * (x * (x * 6 - 15) + 10);
    for (const a of this.parts) {
      const { o } = a;
      a.p.copy(o.position); a.q.copy(o.quaternion);
      if (start) { a.dp.copy(a.seenP).sub(o.position); a.dq.copy(o.quaternion).invert().premultiply(a.seenQ); if (a.dq.w < 0) a.dq.set(-a.dq.x, -a.dq.y, -a.dq.z, -a.dq.w); }
      if (w > 0) { o.position.addScaledVector(a.dp, w); o.quaternion.premultiply(a.seenQ.identity().slerp(a.dq, w)); }
      a.seenP.copy(o.position); a.seenQ.copy(o.quaternion);
    }
    this.fresh = false;
  }
  /** Something after this moved a part (a hand steadying the gun): that is what is on screen. */
  saw(o: THREE.Object3D) { const a = this.parts.find((x) => x.o === o); if (a) { a.seenP.copy(o.position); a.seenQ.copy(o.quaternion); } }
}
