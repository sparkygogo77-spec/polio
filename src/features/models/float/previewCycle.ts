/**
 * 🔁 PREVIEWCYCLE (J, 20 Dec 2026: "give me the chance to create a cycle gun previews go through, i want pauses in between
 * the floating attachments to the reload animation floating to it falling on the ground and the animation of it being
 * picked back up as if someone was holding it in 3rd person to coming back to the middle of the frame").
 *
 * No DOM here (Node tests read this file): the steps J orders and times, the play / pause / step clock, where the gun is
 * at each moment, and `CycleDriver`, which lays that over the anvil's own frame step (`stage/anvil.ts`, left as it is).
 */
import { Euler, Quaternion, Vector3 } from "three";

export const STEP_KINDS = ["float_attachments", "pause", "reload_floating", "drop_to_ground", "pickup_3p", "return_center"] as const;
export type StepKind = (typeof STEP_KINDS)[number];
export const STEP_LABELS: Record<StepKind, string> = {
  float_attachments: "Float attachments",
  pause: "Pause",
  reload_floating: "Reload, floating",
  drop_to_ground: "Drop to ground",
  pickup_3p: "Picked up (3rd person)",
  return_center: "Back to middle",
};
export type CycleStep = { kind: StepKind; seconds: number };
export type CycleConfig = { steps: CycleStep[]; spin: boolean; loop: boolean };

export const CYCLE_KEY = "polio:preview-cycle.v1";
export const MAX_SECONDS = 15, MAX_STEPS = 30;
/** The shortest each step can be and still show its movement (the attachments take 0.78 s out and 0.78 s back). */
export const MIN_SECONDS: Record<StepKind, number> = { float_attachments: 1.6, pause: 0.2, reload_floating: 0.6, drop_to_ground: 0.8, pickup_3p: 1.1, return_center: 0.9 };
const DEFAULT_SECONDS: Record<StepKind, number> = { float_attachments: 5, pause: 1, reload_floating: 2, drop_to_ground: 1.2, pickup_3p: 1.8, return_center: 1.2 };
/** J's order, a pause after every showing. */
const DEFAULT_ORDER: StepKind[] = ["float_attachments", "pause", "reload_floating", "pause", "drop_to_ground", "pause", "pickup_3p", "pause", "return_center", "pause"];

export const defaultCycle = (): CycleConfig => ({ steps: DEFAULT_ORDER.map((kind) => ({ kind, seconds: DEFAULT_SECONDS[kind] })), spin: true, loop: true });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const clampSeconds = (kind: StepKind, v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(clamp(v, MIN_SECONDS[kind], MAX_SECONDS) * 10) / 10 : DEFAULT_SECONDS[kind];

/** Whatever was stored, a cycle that runs. */
export function normalizeCycle(raw: unknown): CycleConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as { steps?: unknown; spin?: unknown; loop?: unknown };
  const steps = (Array.isArray(r.steps) ? r.steps : [])
    .filter((s): s is CycleStep => !!s && (STEP_KINDS as readonly string[]).includes((s as CycleStep).kind))
    .slice(0, MAX_STEPS)
    .map((s) => ({ kind: s.kind, seconds: clampSeconds(s.kind, s.seconds) }));
  return { steps: steps.length ? steps : defaultCycle().steps, spin: r.spin !== false, loop: r.loop !== false };
}

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void };
export function loadCycle(store: Store): CycleConfig {
  try { return normalizeCycle(JSON.parse(store.getItem(CYCLE_KEY) ?? "null")); } catch { return defaultCycle(); }
}
export function saveCycle(store: Store, config: CycleConfig): void {
  try { store.setItem(CYCLE_KEY, JSON.stringify(config)); } catch { /* private mode: kept for this visit */ }
}

export const setSeconds = (c: CycleConfig, i: number, seconds: number): CycleConfig =>
  ({ ...c, steps: c.steps.map((s, n) => (n === i ? { ...s, seconds: clampSeconds(s.kind, seconds) } : s)) });
export function moveStep(c: CycleConfig, i: number, by: -1 | 1): CycleConfig {
  const j = i + by;
  if (!c.steps[i] || !c.steps[j]) return c;
  const steps = [...c.steps];
  [steps[i], steps[j]] = [steps[j]!, steps[i]!];
  return { ...c, steps };
}
/** The last step stays: a cycle is never empty. */
export const removeStep = (c: CycleConfig, i: number): CycleConfig =>
  (c.steps.length > 1 && c.steps[i] ? { ...c, steps: c.steps.filter((_, n) => n !== i) } : c);
export const addStep = (c: CycleConfig, kind: StepKind): CycleConfig =>
  (c.steps.length >= MAX_STEPS ? c : { ...c, steps: [...c.steps, { kind, seconds: DEFAULT_SECONDS[kind] }] });

/* ─────────────── the clock ─────────────── */

export type CycleStatus = "idle" | "playing" | "paused" | "stepping";
export type CycleRun = { status: CycleStatus; index: number; time: number; lap: number };
export const IDLE: CycleRun = { status: "idle", index: 0, time: 0, lap: 0 };

/** A reload is never cut off: its step lasts at least as long as the gun's own clip. */
export const stepLength = (s: CycleStep, clipSeconds = 0) => (s.kind === "reload_floating" ? Math.max(s.seconds, clipSeconds) : s.seconds);

export const playRun = (r: CycleRun): CycleRun => (r.status === "idle" ? { ...IDLE, status: "playing" } : { ...r, status: "playing" });
export const pauseRun = (r: CycleRun): CycleRun => (r.status === "idle" ? r : { ...r, status: "paused" });
/** Step: play just the next step, then hold on its end. */
export function stepRun(r: CycleRun, c: CycleConfig): CycleRun {
  if (r.status === "idle") return { ...IDLE, status: "stepping" };
  const next = r.index + 1;
  return next < c.steps.length ? { status: "stepping", index: next, time: 0, lap: r.lap } : { status: "stepping", index: 0, time: 0, lap: r.lap + 1 };
}
export function tickRun(r: CycleRun, c: CycleConfig, dt: number, clipSeconds = 0): CycleRun {
  if (r.status === "idle" || r.status === "paused") return r;
  let { index, lap, time } = r;
  if (index >= c.steps.length) { index = 0; time = 0; }
  const length = stepLength(c.steps[index]!, clipSeconds);
  time += Math.max(0, dt);
  if (time < length - 1e-9) return { status: r.status, index, time, lap };
  if (r.status === "stepping") return { status: "paused", index, time: length, lap };
  if (index + 1 < c.steps.length) return { status: "playing", index: index + 1, time: 0, lap };
  return c.loop ? { status: "playing", index: 0, time: 0, lap: lap + 1 } : IDLE;
}

/* ─────────────── where the gun is ─────────────── */

export type Anchor = "center" | "ground" | "held";
const ANCHOR: Record<StepKind, Anchor | null> = { float_attachments: "center", pause: null, reload_floating: "center", drop_to_ground: "ground", pickup_3p: "held", return_center: "center" };
/** How long the movement into each step's place takes. */
const TRAVEL: Record<StepKind, number> = { float_attachments: 0.6, pause: 0, reload_floating: 0.6, drop_to_ground: 0.8, pickup_3p: 1.05, return_center: 0.92 };

/** Where the gun was left before step `index` (the middle on the very first pass). */
export function anchorBefore(c: CycleConfig, index: number, lap: number): Anchor {
  const n = c.steps.length;
  for (let back = 1; back <= n; back++) {
    const i = index - back;
    if (i < 0 && lap === 0) break;
    const a = ANCHOR[c.steps[((i % n) + n) % n]!.kind];
    if (a) return a;
  }
  return "center";
}

export type CycleFrame = { kind: StepKind; from: Anchor; to: Anchor; travel: number; floatOpen: boolean; progress: number };
export function cycleFrame(c: CycleConfig, r: CycleRun, clipSeconds = 0): CycleFrame {
  const index = Math.min(r.index, c.steps.length - 1), step = c.steps[index]!;
  const length = stepLength(step, clipSeconds), before = anchorBefore(c, index, r.lap), own = ANCHOR[step.kind];
  return {
    kind: step.kind,
    from: before,
    to: own ?? before,
    travel: own && own !== before ? clamp(r.time / Math.min(length, TRAVEL[step.kind]), 0, 1) : 1,
    /* shut 0.8 s before the step ends, so the parts are home when the next one starts */
    floatOpen: step.kind === "float_attachments" && r.time < length - 0.8,
    progress: clamp(r.time / length, 0, 1),
  };
}

export type Points = Record<Anchor, [number, number, number]>;
const ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function posePosition(f: CycleFrame, points: Points): [number, number, number] {
  const a = points[f.from], b = points[f.to], u = f.travel;
  if (f.from === f.to) return [...b];
  const flat = ease(f.to === "ground" ? u / 0.85 : u);
  let y = lerp(a[1], b[1], ease(u));
  /* a drop clears the anvil, then speeds up, with a small bounce as it lands */
  if (f.to === "ground") { const fall = clamp((u - 0.2) / 0.65, 0, 1); y = lerp(a[1], b[1], fall * fall) + 0.055 * Math.sin(Math.PI * clamp((u - 0.85) / 0.15, 0, 1)); }
  else if (f.to === "held") y += 0.09 * Math.sin(Math.PI * ease(u));
  return [lerp(a[0], b[0], flat), y, lerp(a[2], b[2], flat)];
}

/* ─────────────── on the anvil ─────────────── */

type Clip = { name: string; duration: number };
/** What the driver uses of `stage/anvil.ts`'s Anvil (its `lie`, how an item rests, is read if it is there). */
export type CycleAnvil = {
  step(dt: number): void;
  lift(): boolean;
  stopPreview(): void;
  floatAttachments(open: boolean): void;
  act(name: string): boolean;
  spinParts: boolean;
  readonly state: string;
  readonly previewStage?: string;
  readonly rise: number;
  readonly top: Vector3;
  readonly turn: Quaternion;
  readonly holder: { position: Vector3; quaternion: Quaternion; scale: Vector3; updateMatrixWorld(force?: boolean): void };
  readonly group: { position: Vector3 };
  readonly now: { root: { animations?: Clip[] }; dims: Vector3 } | null;
  /** The smith bringing a new item: cut short before the cycle starts. */
  readonly forge?: { finish(animate?: boolean): void };
};
export type CycleStage = {
  camera: { position: Vector3 };
  controls: { target: Vector3 };
  root?: unknown;
  allClips?: Clip[];
  dirty: boolean;
  groundAt(x: number, z: number): number | null;
  wakeFights(): void;
};

const LIFT = 0.34, CAMERA_DROP = 0.35;
const HELD_TILT = new Quaternion().setFromEuler(new Euler(0.15, -0.58, 0.13));

export class CycleDriver {
  run: CycleRun = IDLE;
  private anvil: CycleAnvil;
  private stage: CycleStage;
  private config: () => CycleConfig;
  private changed: () => void;
  private on: {
    root: object; points: Points; clip: Clip | null; offset: Vector3; entered: string; open: boolean; spin: boolean;
    own: boolean; step: CycleAnvil["step"];
  } | null = null;

  constructor(anvil: CycleAnvil, stage: CycleStage, config: () => CycleConfig, changed: () => void = () => {}) {
    this.anvil = anvil; this.stage = stage; this.config = config; this.changed = changed;
  }
  get active() { return !!this.on; }
  get clipSeconds() { return this.on?.clip?.duration ?? 0; }

  play() { this.go((r) => playRun(r)); }
  pause() { if (this.on) { this.run = pauseRun(this.run); this.changed(); } }
  stepOnce() { this.go((r) => stepRun(r, this.config())); }

  private go(next: (r: CycleRun) => CycleRun) {
    if (!this.on && !this.attach()) return;
    this.run = next(this.run);
    this.stage.wakeFights();
    this.changed();
  }

  private attach(): boolean {
    const a = this.anvil;
    if (!a.now) return false;
    a.stopPreview();
    a.forge?.finish(false);
    /* not up yet, or the view still far off: lift it, which brings the view over it */
    const far = this.stage.camera.position.distanceTo(this.stage.controls.target) > 3;
    if ((a.state !== "up" || far) && !a.lift()) return false;
    const root = a.now.root;
    const center = a.top.add(new Vector3(0, LIFT + a.rise, 0));
    const toward = this.stage.camera.position.clone().sub(center).setY(0);
    if (toward.lengthSq() < 1e-6) toward.set(0, 0, 1);
    toward.normalize();
    const ground = center.clone().addScaledVector(toward, 1.5);
    const thick = (Math.min(a.now.dims.x, a.now.dims.y, a.now.dims.z) / 2) * a.holder.scale.x;
    ground.y = (this.stage.groundAt(ground.x, ground.z) ?? a.group.position.y) + thick;
    const held = ground.clone().addScaledVector(toward, -0.22);
    held.y += 1.34;
    const clips = [...(root.animations ?? []), ...(root === this.stage.root ? this.stage.allClips ?? [] : [])];
    const own = Object.prototype.hasOwnProperty.call(a, "step"), step = a.step;
    this.on = { root, points: { center: center.toArray(), ground: ground.toArray(), held: held.toArray() }, clip: clips.find((c) => /reload/i.test(c.name)) ?? null,
      offset: new Vector3(), entered: "", open: false, spin: a.spinParts, own, step };
    a.step = (dt: number) => this.frame(dt);
    return true;
  }

  /** The anvil's frame, with the cycle laid over it. */
  private frame(dt: number) {
    const on = this.on!, a = this.anvil;
    /* walked away, another item on the anvil, or the anvil's own preview started: this one ends */
    if (a.state !== "up" || a.now?.root !== on.root || a.previewStage) { this.stop(); a.step(dt); return; }
    if (this.run.status === "paused") return;
    const config = this.config(), was = this.run;
    this.run = tickRun(was, config, dt, this.clipSeconds);
    if (this.run.status === "idle") { this.stop(); a.step(dt); return; }
    const f = cycleFrame(config, this.run, this.clipSeconds);
    const entered = `${this.run.lap}:${this.run.index}:${f.kind}`;
    const fresh = entered !== on.entered;
    if (fresh) { on.entered = entered; if (f.kind === "reload_floating" && on.clip) a.act(on.clip.name); }
    if (f.floatOpen !== on.open) { on.open = f.floatOpen; a.floatAttachments(f.floatOpen); }
    a.spinParts = config.spin;
    on.step.call(a, dt);

    const h = a.holder;
    h.position.fromArray(posePosition(f, on.points));
    const turnOf = (at: Anchor) => (at === "center" ? a.turn.clone() : at === "held" ? a.turn.clone().multiply(HELD_TILT)
      : ((a as unknown as { lie?: Quaternion }).lie ?? new Quaternion()).clone());
    h.quaternion.copy(turnOf(f.from)).slerp(turnOf(f.to), ease(f.travel));
    /* a gun with no reload clip of its own tips over and back instead */
    if (f.kind === "reload_floating" && !on.clip) h.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.3 * Math.sin(Math.PI * f.progress)));
    /* the view goes with it (by the change only, so J can still orbit and zoom) */
    this.follow(h.position.clone().sub(new Vector3().fromArray(on.points.center)));
    h.updateMatrixWorld(true);
    this.stage.dirty = true;
    if (fresh || was.status !== this.run.status) this.changed();
  }

  /** The view goes all the way with it sideways, but only part way down, so it looks down at a gun on the ground. */
  private follow(offset: Vector3) {
    const on = this.on!, by = offset.clone().sub(on.offset);
    this.stage.controls.target.add(by);
    this.stage.camera.position.add(by.clone().setY(by.y * CAMERA_DROP));
    on.offset.copy(offset);
  }

  stop() {
    const on = this.on, a = this.anvil;
    if (!on) return;
    if (on.own) a.step = on.step; else delete (a as { step?: unknown }).step;
    a.spinParts = on.spin;
    if (on.open) a.floatAttachments(false);
    /* walked away: the anvil has already put the view and the item where they belong */
    if (a.state === "up") {
      this.follow(new Vector3());
      if (a.now?.root === on.root) { a.holder.position.fromArray(on.points.center); a.holder.quaternion.copy(a.turn); a.holder.updateMatrixWorld(true); }
    }
    this.on = null;
    this.run = IDLE;
    this.stage.wakeFights();
    this.changed();
  }
}
