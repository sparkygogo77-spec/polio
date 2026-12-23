/** World metres, seconds and radians. Actor positions are at the feet.
 * Aim matches a Three camera with rotation (pitch, yaw, 0, "YXZ"). */
export type Point = { x: number; y: number; z: number };
export type Actor = Point & {
  id: string; yaw: number; pitch: number; eyeHeight?: number; name?: string; weapon?: string;
};
export type Shot = {
  time: number; actor: string; weapon: string; kind: "fire" | "hit";
  target?: string; zone?: string; fatal?: boolean;
};
export type Frame = { time: number; actors: readonly Actor[] };
export type Death = {
  time: number; victim: Actor; killer: Actor; weapon: string; zone: string; groundY?: number;
};
export type KillCamPhase = "live" | "death_3p" | "killcam";
export const killCamFields = {
  settle: { label: "Death 3P", min: 1.8, max: 2.4, step: .1, initial: 2.1, unit: "s" },
  replay: { label: "Replay", min: 2, max: 6, step: .25, initial: 4, unit: "s" },
  slowMo: { label: "Fatal slowdown", min: 0, max: 75, step: 5, initial: 40, unit: "%" },
  impulse: { label: "Impulse", min: .25, max: 2, step: .05, initial: 1, unit: "×" },
  damping: { label: "Damping", min: .5, max: 2, step: .05, initial: 1, unit: "×" },
} as const;
export type KillCamSettings = Record<keyof typeof killCamFields, number>;
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const finite = (v: number, fallback = 0) => Number.isFinite(v) ? v : fallback;
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
export function killCamSettings(input: Partial<KillCamSettings> = {}): KillCamSettings {
  const out = {} as KillCamSettings;
  for (const key of Object.keys(killCamFields) as (keyof KillCamSettings)[]) {
    const { min, max, initial } = killCamFields[key];
    out[key] = clamp(finite(input[key] ?? initial, initial), min, max);
  }
  return out;
}

function interpolate(a: Frame, b: Frame, time: number): Frame {
  if (time >= b.time) return { time, actors: b.actors };
  if (time <= a.time) return { time, actors: a.actors };
  const f = (time - a.time) / (b.time - a.time);
  const next = new Map(b.actors.map(actor => [actor.id, actor]));
  return { time, actors: a.actors.map(p => {
    const q = next.get(p.id);
    if (!q) return p;
    return { ...p, x: mix(p.x, q.x, f), y: mix(p.y, q.y, f), z: mix(p.z, q.z, f),
      yaw: p.yaw + angle(q.yaw - p.yaw) * f, pitch: mix(p.pitch, q.pitch, f),
      eyeHeight: mix(p.eyeHeight ?? 1.62, q.eyeHeight ?? 1.62, f) };
  }) };
}

const hz = 25, tail = .25;
// Keep an extra interval for interpolation at the left edge of a six-second cut.
const capacity = Math.ceil((killCamFields.replay.max + .5) * hz) + 1;
export class KillCamRecorder {
  private ring: Frame[] = [];
  private cursor = 0;
  private previous?: Frame;
  private next = 0;
  private events: Shot[] = [];

  /** Sample render ticks onto a fixed clock. Events retain sub-frame timing. */
  record(time: number, actors: readonly Actor[], shots: readonly Shot[] = []) {
    if (!Number.isFinite(time)) return;
    if (this.previous && time < this.previous.time) this.clear();
    const frame = { time, actors: actors.map(a => ({ ...a })) };
    if (!this.previous) this.next = time;
    if (time - this.next > capacity / hz) this.next = time - (capacity - 1) / hz;
    while (this.next <= time + 1e-9) {
      this.ring[this.cursor] = interpolate(this.previous ?? frame, frame, this.next);
      this.cursor = (this.cursor + 1) % capacity;
      this.next += 1 / hz;
    }
    this.previous = frame;
    for (const shot of shots) this.events.push({ ...shot });
    if (shots.length || this.events[0] && this.events[0].time < time - capacity / hz)
      this.events = this.events.filter(e => e.time >= time - capacity / hz).slice(-2048);
  }

  /** Seal a cut independently of the next overwrite. Always include the exact fatal pose. */
  cut(death: Death, seconds = 4) {
    const end = death.time + tail;
    const start = end - killCamSettings({ replay: seconds }).replay;
    const ordered = this.ring.slice(this.cursor).concat(this.ring.slice(0, this.cursor));
    if (this.previous && this.previous.time > (ordered.at(-1)?.time ?? -Infinity)) ordered.push(this.previous);
    const before = ordered.filter(f => f.time < death.time - 1e-8);
    const after = ordered.filter(f => f.time > death.time + 1e-8);
    const at = before.at(-1) ?? after[0];
    const actors = new Map(at?.actors.map(a => [a.id, a]));
    for (const actor of [death.victim, death.killer]) actors.set(actor.id, { ...actor });
    const fatal = { time: death.time, actors: [...actors.values()] };
    const frames = [...before, fatal, ...after];
    // A late spawn can shorten the cut. Never synthesize seconds of missing POV.
    const first = frames.findIndex(f => f.actors.some(a => a.id === death.killer.id));
    const from = Math.max(start, frames[first]!.time);
    const between = frames.filter(f => f.time > from + 1e-8 && f.time < end - 1e-8);
    const samples = [sample(frames, from), ...between, sample(frames, end)];
    const events = this.events.filter(e => e.time >= from && e.time <= end);
    const lastHit = events.findIndex(e => e.kind === "hit" && e.actor === death.killer.id &&
      e.target === death.victim.id && Math.abs(e.time - death.time) < 1e-6);
    const hit: Shot = { time: death.time, kind: "hit", actor: death.killer.id,
      weapon: death.weapon, target: death.victim.id, zone: death.zone, fatal: true };
    if (lastHit < 0) events.push(hit);
    else events[lastHit] = hit;
    return { frames: samples, events: events.sort((a, b) => a.time - b.time), fatalTime: death.time, from, end };
  }
  clear() {
    this.ring = [];
    this.events = [];
    this.cursor = 0;
    this.previous = undefined;
  }
}

function sample(frames: Frame[], t: number) {
  let l = 0, r = frames.length - 1;
  while (r - l > 1) {
    const mid = (l + r) >> 1;
    if (frames[mid]!.time <= t) l = mid;
    else r = mid;
  }
  return interpolate(frames[l]!, frames[r]!, t);
}

function bearing({ victim: v, killer: k }: Death) {
  const dx = v.x - k.x, dz = v.z - k.z;
  return Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : v.yaw;
}

/** A constrained articulated fall, sampled at absolute time so replay, slow frames
 * and the live body agree. Only flexion is available at the two hinges. */
export function deathPose(death: Death, elapsed: number, tuning: Partial<KillCamSettings> = {}) {
  const { settle, damping, impulse } = killCamSettings(tuning);
  const v = death.victim, ground = death.groundY ?? v.y;
  const head = /head|skull|jaw/i.test(death.zone);
  const leg = /leg|knee|foot|thigh|shin|calf/i.test(death.zone);
  const duration = settle - .18;
  const t = clamp(finite(elapsed), 0, duration);
  const shot = bearing(death);
  const prone = Math.cos(shot - v.yaw) < 0;
  const face = prone ? -1 : 1;
  // Roll toward the nearer side instead of spinning through a half turn on rear hits.
  const turn = angle(shot + (prone ? Math.PI : 0) - v.yaw);
  const yaw = v.yaw + turn * smooth(t / .68);
  const delay = leg ? .14 : 0;
  const contact = delay + (head ? .54 : .78) / Math.sqrt(.68 + .32 * impulse);
  const fall = clamp((t - delay) / (contact - delay));
  const since = Math.max(0, t - contact);
  const decay = Math.exp(-6 * damping * since) * (1 - smooth(since / (duration - contact)));
  const bounce = Math.abs(Math.sin(15 * since)) * decay * (head ? .025 : .07) * impulse;
  const tilt = Math.PI / 2 * (.32 * fall + .68 * fall * fall) - bounce;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const buckle = smooth(t / (leg ? .22 : .42)) * (1 - smooth((t - .26) / .58));
  const knee = clamp((leg ? 1.95 : head ? .95 : .54) * buckle +
    .22 * Math.abs(Math.sin(12 * since)) * decay, 0, 2.32) * (prone ? c : 1);
  const twist = clamp((.14 + .18 * Math.sin(turn)) * Math.sin(5 * t) * decay * c, -.42, .42);
  const reach = .8 * Math.cos(knee / 2);
  const floorDrop = Math.max(0, v.y - ground);
  const air = Math.max(0, floorDrop - Math.max(4.905, floorDrop / (duration * duration)) * t * t);
  const push = (head ? .06 : .29) * impulse *
    (1 - Math.exp(-4 * damping * t) * (1 - smooth(t / duration))) / damping;
  const travel = reach * s + push;
  const hip = {
    x: v.x + Math.sin(shot) * travel, z: v.z + Math.cos(shot) * travel,
    y: ground + .14 + air + reach * c,
  };
  // Orthonormal basis tied to the torso. Lengths are invariant under the fall.
  function at(p: Point, right: number, up: number, forward: number): Point {
    const flat = forward * c - up * s * face;
    return { x: p.x + right * Math.cos(yaw) - flat * Math.sin(yaw),
      y: p.y + up * c + forward * s * face,
      z: p.z - right * Math.sin(yaw) - flat * Math.cos(yaw) };
  }
  const chest = at(hip, 0, .52, 0);
  const skull = at(hip, 0, .72, 0);
  function limb(side: number) {
    const thigh = at(hip, side * .105, 0, 0);
    const kneecap = at(thigh, 0, -reach / 2, .4 * Math.sin(knee / 2));
    const ankle = at(thigh, 0, -reach, 0);
    const shoulder = at(chest, side * .245 * Math.cos(twist), 0, side * .245 * Math.sin(twist));
    const spread = .28 + (.45 + side * .12) * smooth(t / .8) + bounce;
    const elbow = clamp(.16 * c + (.65 + side * .15) * Math.sin(Math.PI * fall) +
      .42 * Math.abs(Math.sin(10 * since)) * decay, 0, 2.4) * (prone ? c : 1);
    const joint = at(shoulder, side * .29 * Math.sin(spread), -.29 * Math.cos(spread), 0);
    const hand = at(joint, side * .26 * Math.sin(spread) * Math.cos(elbow),
      -.26 * Math.cos(spread) * Math.cos(elbow), .26 * Math.sin(elbow));
    return { thigh, kneecap, ankle, shoulder, joint, hand, elbow };
  }
  return { state: t >= duration ? "settled" : "settling", hip, chest, skull, left: limb(-1), right: limb(1),
    knee, twist, yaw, tilt: face * tilt, ground };
}
export type DeathPose = ReturnType<typeof deathPose>;

export type KillCamera = { position: Point; target: Point };
function thirdPerson(death: Death, body: DeathPose, focus: Point, dt: number): KillCamera {
  const yaw = bearing(death), x = -Math.sin(yaw), z = -Math.cos(yaw);
  const follow = 1 - Math.exp(-10 * dt);
  for (const axis of ["x", "y", "z"] as const)
    focus[axis] = mix(focus[axis], mix(body.hip[axis], body.chest[axis], .32), follow);
  // Lead slightly along the incoming sight line. A small shoulder offset keeps
  // the killer visible above the body even when both actors line up.
  return {
    position: { x: focus.x - x * 3.05 - z * .48, y: focus.y + 1.65, z: focus.z - z * 3.05 + x * .48 },
    target: { x: focus.x + x * .52, y: focus.y + .14, z: focus.z + z * .52 },
  };
}
function firstPerson(a: Actor): KillCamera {
  const position = { x: a.x, y: a.y + (a.eyeHeight ?? 1.62), z: a.z };
  return { position, target: { x: a.x - Math.sin(a.yaw) * Math.cos(a.pitch),
    y: position.y + Math.sin(a.pitch), z: a.z - Math.cos(a.yaw) * Math.cos(a.pitch) } };
}

type Cut = ReturnType<KillCamRecorder["cut"]>;
type Hud = { killer: string; weapon: string; zone: string; distance: number };
export type KillCamView =
  | { phase: "live" }
  | { phase: "death_3p"; camera: KillCamera; body: DeathPose; hud: Hud; progress: number }
  | { phase: "killcam"; camera: KillCamera; body?: DeathPose; hud: Hud; progress: number;
      frame: Frame; events: Shot[]; speed: number; fatalTime: number };

/** Feed record() on the world clock, including the first quarter second after
 * death. Use die()'s return value immediately, then step() in real seconds.
 * Render frame.actors on replay proxies only. Skip/finish releases the camera. */
export class KillCam {
  readonly recorder = new KillCamRecorder();
  private active?: { death: Death; settings: KillCamSettings; hud: Hud; elapsed: number;
    focus: Point; cut?: Cut; lastTime: number };
  get phase(): KillCamPhase {
    return !this.active ? "live" : this.active.cut ? "killcam" : "death_3p";
  }
  record(time: number, actors: readonly Actor[], events: readonly Shot[] = []) {
    if (!this.active || (!this.active.cut && time <= this.active.death.time + tail + 1 / hz))
      this.recorder.record(time, actors, events);
  }
  die(input: Death, tuning: Partial<KillCamSettings> = {}): KillCamView {
    const death = { ...input, victim: { ...input.victim }, killer: { ...input.killer } };
    const { victim: v, killer: k, weapon, zone } = death;
    const hud = { killer: k.name ?? k.id, weapon, zone, distance: Math.hypot(v.x-k.x, v.y-k.y, v.z-k.z) };
    this.active = { death, settings: killCamSettings(tuning), hud, elapsed: 0,
      focus: { x: v.x, y: v.y + 1.1064, z: v.z }, lastTime: -Infinity };
    return this.step(0);
  }
  skip(): KillCamView {
    this.active = undefined;
    this.recorder.clear();
    return { phase: "live" };
  }
  step(dt: number): KillCamView {
    const a = this.active;
    if (!a) return { phase: "live" };
    const { death, hud, settings } = a;
    const delta = Math.max(0, finite(dt));
    a.elapsed += delta;
    const wall = a.elapsed - settings.settle;
    if (wall < -1e-9) {
      const body = deathPose(death, a.elapsed, settings);
      return { phase: "death_3p", body, hud, progress: a.elapsed / settings.settle,
        camera: thirdPerson(death, body, a.focus, delta) };
    }
    const cut = a.cut ??= this.recorder.cut(death, settings.replay);
    // Integral of a cosine speed dip. No frame-rate-dependent drift or skipped
    // time at the two edges of slow motion, even on a single long render tick.
    const dip = settings.slowMo / 100, half = .22;
    const start = Math.max(0, death.time - cut.from - half * (1 - dip / 2));
    const u = clamp((wall - start) / (2 * half));
    const time = cut.from + Math.max(0, wall) - dip * half * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
    if (time > cut.end + 1e-9) return this.skip();
    const frame = sample(cut.frames, time);
    const killer = frame.actors.find(p => p.id === death.killer.id) ?? death.killer;
    const events = cut.events.filter(e => e.time > a.lastTime && e.time <= time + 1e-9);
    a.lastTime = time + 1e-9;
    return { phase: "killcam", camera: firstPerson(killer), hud, frame, events,
      body: time >= death.time ? deathPose(death, time - death.time, settings) : undefined,
      progress: clamp((time - cut.from) / (cut.end - cut.from)), fatalTime: death.time,
      speed: 1 - dip * Math.sin(Math.PI * u) ** 2 };
  }
}
