/**
 * 🦅 PLAYIN (J, 2 Dec 2026: "make sure the fights and play exist IN THIS SANDBOX … i want to pop out like im flying
 * looking at the landscape from the same view im watching now").
 *
 * Free flight and walking inside the sandbox's own stage: the camera starts exactly where the sandbox camera is (same
 * place, same look) and the creatures, fights and fish go on living because nothing else is drawn. Fly: WASD + mouse,
 * Space up, Shift down, creative-flight speed (10.92 blocks a second), the wheel changes speed, Ctrl doubles it.
 * Walk (Play in the sandbox): the same keys on the ground, eyes 1.62 blocks up, Space jumps, Space twice flies (as in
 * the game's creative mode), water floats you at its top.
 *
 * Only THREE math here, no scene: the stage hands in its camera and its ground and water.
 */
import * as THREE from "three";

/** Minecraft's creative flight: 10.92 blocks a second; walking 4.317; jump 1.25 blocks. */
export const FLY_SPEED = 10.92;
export const WALK_SPEED = 4.317;
const GRAVITY = 32;
const JUMP_V = 9;
const EYE = 1.62;

export type FlyMode = "fly" | "walk";
export type FlyPose = { p: [number, number, number]; t: [number, number, number]; fov: number };
/** 🎬 ANIMPLAY: how the mouse is used now. "mouse": it is taken and turns the view; "cursor": Esc freed it, the view
 *  holds still so you can press buttons; "drag": never taken (the browser said no), a held drag turns the view. */
export type FlyLook = "mouse" | "cursor" | "drag";
export type FlyState = { on: boolean; mode: FlyMode; speed: number; pos: [number, number, number]; yaw: number; pitch: number; onGround: boolean; start: FlyPose | null; moved: number; play: boolean; look: FlyLook; fov: number | null };

const typing = (e: Event) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Flyer {
  on = false;
  mode: FlyMode = "fly";
  /** Blocks a second while flying (the wheel changes it). */
  speed = FLY_SPEED;
  yaw = 0;
  pitch = 0;
  pos = new THREE.Vector3();
  vy = 0;
  onGround = false;
  /** The sandbox view flight started from (Back returns there). */
  start: FlyPose | null = null;
  /** How far the camera has gone since flight started (tests read it). */
  moved = 0;
  /** For a test or a script: keys held as if pressed. */
  held = new Set<string>();
  /** 🎬 ANIMPLAY: Play (walking in the sandbox, with your hand), not the free flight; stays on if Space twice flies. */
  play = false;
  /** 🎬 ANIMPLAY: the field of view to hold while this is on (Play's kept one); null leaves the camera's own. */
  fov: number | null = null;
  /** 🎬 ANIMPLAY (J, 3 Dec 2026: "pressing esc should enable cursor mode … instead of my cursor also moving the camera"):
   *  Esc frees the mouse and the view stops turning; Esc again, or a press on the view, takes it back. */
  cursor = false;
  private hadLock = false;
  private keys = new Set<string>();
  private lastSpace = 0;
  private drag: { x: number; y: number } | null = null;
  private off: (() => void) | null = null;

  private el: HTMLElement;
  private wake: () => void;
  constructor(el: HTMLElement, wake: () => void) { this.el = el; this.wake = wake; }

  /** Starts at the camera's own place and look (nothing moves on the first frame). */
  begin(cam: THREE.PerspectiveCamera, target: THREE.Vector3, mode: FlyMode) {
    this.start = { p: cam.position.toArray() as [number, number, number], t: target.toArray() as [number, number, number], fov: cam.fov };
    this.pos.copy(cam.position);
    const d = new THREE.Vector3();
    cam.getWorldDirection(d);
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
    this.mode = mode;
    this.play = mode === "walk";
    this.cursor = false;
    this.hadLock = false;
    this.vy = 0;
    this.moved = 0;
    this.onGround = false;
    this.on = true;
    this.listen();
  }
  end() {
    this.on = false;
    this.cursor = false;
    this.fov = null;
    this.keys.clear();
    this.off?.();
    this.off = null;
    if (typeof document !== "undefined" && document.pointerLockElement === this.el) document.exitPointerLock?.();
  }
  setMode(m: FlyMode) { this.mode = m; this.vy = 0; }
  dir(out = new THREE.Vector3()) {
    const c = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c);
  }

  private locked() { return typeof document !== "undefined" && document.pointerLockElement === this.el; }
  /** Which way the mouse is used now (shown on screen while you play). */
  lookNow(): FlyLook { return this.locked() ? "mouse" : this.cursor ? "cursor" : "drag"; }
  /** Esc: the mouse is yours again and the view holds still. */
  freeMouse() {
    this.cursor = true;
    this.drag = null;
    this.keys.clear();
    if (this.locked()) document.exitPointerLock?.();
    this.wake();
  }
  /** Esc again, or a press on the view: the mouse turns the view again. */
  takeMouse() {
    this.cursor = false;
    /* The browser refuses a lock for about a second after Esc let one go: then a drag turns the view until the next press. */
    try { if (!this.locked()) void this.el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
    this.wake();
  }
  private look(dx: number, dy: number) {
    this.yaw -= dx * 0.0025;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * 0.0025));
    this.wake();
  }
  private listen() {
    this.off?.();
    const el = this.el;
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.altKey) return;
      /* 🎬 ANIMPLAY: Esc swaps between the mouse turning the view and a free cursor; it never closes the view under you. */
      if (e.code === "Escape") {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        if (!e.repeat) { if (this.cursor) this.takeMouse(); else this.freeMouse(); }
        return;
      }
      if (!MOVE_KEYS.has(e.code)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.code === "Space" && !e.repeat) {
        const now = performance.now();
        if (now - this.lastSpace < 300) { this.setMode(this.mode === "fly" ? "walk" : "fly"); this.lastSpace = 0; }
        else { this.lastSpace = now; if (this.mode === "walk" && this.onGround) { this.vy = JUMP_V; this.onGround = false; } }
      }
      this.keys.add(e.code);
      this.wake();
    };
    const up = (e: KeyboardEvent) => { if (this.keys.delete(e.code)) { e.stopPropagation(); } };
    const blur = () => this.keys.clear();
    const press = (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.cursor = false;
      /* A click locks the mouse to the view (move = look); without the lock a drag looks. */
      try { if (document.pointerLockElement !== el) void el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (document.pointerLockElement === el) { this.look(e.movementX, e.movementY); return; }
      if (this.cursor || !this.drag) return;
      this.look(e.clientX - this.drag.x, e.clientY - this.drag.y);
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const release = () => { this.drag = null; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); e.stopPropagation();
      this.speed = Math.max(1, Math.min(400, this.speed * (e.deltaY < 0 ? 1.25 : 0.8)));
    };
    /* The browser's own Esc lets the mouse go without telling the page a key was pressed: that is cursor mode too. */
    const lockSeen = () => {
      if (this.locked()) { this.hadLock = true; this.cursor = false; }
      else if (this.hadLock) { this.hadLock = false; this.cursor = true; this.drag = null; this.keys.clear(); }
      this.wake();
    };
    document.addEventListener?.("pointerlockchange", lockSeen);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", press, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    this.off = () => {
      document.removeEventListener?.("pointerlockchange", lockSeen);
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      el.removeEventListener("wheel", wheel, true);
    };
  }

  /** True when something held means the next frames move (the stage keeps drawing). */
  busy() { return this.on && (this.keys.size > 0 || this.held.size > 0 || (this.mode === "walk" && !this.onGround)); }

  /**
   * One step: moves the eye, then puts the camera there looking along yaw/pitch, with the orbit target a little ahead
   * (so the stage's orbit controls, shake and labels keep working). `ground`/`water` give heights or null.
   */
  step(dt: number, cam: THREE.PerspectiveCamera, target: THREE.Vector3, ground: (x: number, z: number) => number | null, water: (x: number, z: number) => number | null) {
    if (!this.on) return;
    dt = Math.min(dt, 0.1);
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const fwd = (k("KeyW") || k("ArrowUp") ? 1 : 0) - (k("KeyS") || k("ArrowDown") ? 1 : 0);
    const side = (k("KeyD") || k("ArrowRight") ? 1 : 0) - (k("KeyA") || k("ArrowLeft") ? 1 : 0);
    const fast = k("ControlLeft") || k("ControlRight") ? 2 : 1;
    const before = this.pos.clone();
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const mx = -sy * fwd + cy * side, mz = -cy * fwd - sy * side;
    const len = Math.hypot(mx, mz) || 1;
    if (this.mode === "fly") {
      const v = this.speed * fast * dt;
      this.pos.x += (mx / len) * v * (fwd || side ? 1 : 0);
      this.pos.z += (mz / len) * v * (fwd || side ? 1 : 0);
      this.pos.y += ((k("Space") ? 1 : 0) - (k("ShiftLeft") || k("ShiftRight") ? 1 : 0)) * v;
      const g = ground(this.pos.x, this.pos.z);
      if (g !== null && this.pos.y < g + 0.3) this.pos.y = g + 0.3;
    } else {
      const v = WALK_SPEED * (fast > 1 ? 1.3 : 1) * dt;
      this.pos.x += (mx / len) * v * (fwd || side ? 1 : 0);
      this.pos.z += (mz / len) * v * (fwd || side ? 1 : 0);
      const g = ground(this.pos.x, this.pos.z) ?? 0;
      const w = water(this.pos.x, this.pos.z);
      /* Water deeper than the eyes: you float with your eyes just over the top. */
      const floor = w !== null && w - g > EYE ? w - EYE + 0.3 : g;
      if (this.mode === "walk" && k("Space") && w !== null && w - g > EYE) this.vy = Math.max(this.vy, 2);
      this.vy -= GRAVITY * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= floor + EYE) { this.pos.y = floor + EYE; this.vy = 0; this.onGround = true; } else this.onGround = false;
    }
    this.moved += before.distanceTo(this.pos);
    if (this.fov !== null && Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos);
    const d = this.dir();
    target.copy(this.pos).addScaledVector(d, 10);
    cam.lookAt(target);
  }

  state(): FlyState {
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return { on: this.on, mode: this.mode, speed: r(this.speed), pos: this.pos.toArray().map(r) as [number, number, number], yaw: r(this.yaw), pitch: r(this.pitch), onGround: this.onGround, start: this.start, moved: r(this.moved), play: this.play, look: this.lookNow(), fov: this.fov };
  }
}
