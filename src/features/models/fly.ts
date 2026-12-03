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
 * Only THREE math here, no scene: the stage hands in its camera and its World.
 *
 * 🌍 ONEWORLD: the walking, swimming, flying and double-Space now live once in `world/player.ts` (`Player`); this is
 * its page shell (keys, mouse, wheel, pointer lock) and its camera.
 */
import * as THREE from "three";
import { Player } from "../world/player.ts";
import { looseWorld, type World } from "../world/world.ts";

export { FLY_SPEED, WALK_SPEED } from "../world/player.ts";

export type FlyMode = "fly" | "walk";
export type FlyPose = { p: [number, number, number]; t: [number, number, number]; fov: number };
export type FlyState = { on: boolean; mode: FlyMode; speed: number; pos: [number, number, number]; yaw: number; pitch: number; onGround: boolean; start: FlyPose | null; moved: number; swimming: boolean; hand: boolean; ground: number | null };

const typing = (e: Event) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Flyer {
  on = false;
  /** 🌍 ONEWORLD: the one player (its walk, swim and fly). */
  readonly player = new Player();
  get mode(): FlyMode { return this.player.mode; }
  /** Blocks a second while flying (the wheel changes it). */
  get speed() { return this.player.speed; }
  set speed(v: number) { this.player.speed = v; }
  get yaw() { return this.player.yaw; }
  get pitch() { return this.player.pitch; }
  get onGround() { return this.player.onGround; }
  get moved() { return this.player.moved; }
  pos = new THREE.Vector3();
  /** The sandbox view flight started from (Back returns there). */
  start: FlyPose | null = null;
  /** For a test or a script: keys held as if pressed. */
  get held() { return this.player.held; }
  set held(v: Set<string>) { this.player.held = v; }
  /** 🌍 ONEWORLD: Held (J's hand-held Play) in the sandbox: first person in this world, the old Held behind Old world. */
  hand = false;
  /** The World's ground under the eye after the last step (tests compare the eye with it). */
  ground: number | null = null;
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
    this.player.place(cam.position.x, cam.position.y, cam.position.z, Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y))));
    this.player.setMode(mode);
    this.on = true;
    this.listen();
  }
  end() {
    this.on = false;
    this.hand = false;
    this.player.clear();
    this.off?.();
    this.off = null;
    if (typeof document !== "undefined" && document.pointerLockElement === this.el) document.exitPointerLock?.();
  }
  setMode(m: FlyMode) { this.player.setMode(m); }
  dir(out = new THREE.Vector3()) {
    const [x, y, z] = this.player.dir();
    return out.set(x, y, z);
  }

  private look(dx: number, dy: number) {
    this.player.look(dx, dy);
    this.wake();
  }
  private listen() {
    this.off?.();
    const el = this.el;
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.altKey) return;
      if (!MOVE_KEYS.has(e.code)) return;
      e.preventDefault(); e.stopPropagation();
      this.player.press(e.code, performance.now(), e.repeat);
      this.wake();
    };
    const up = (e: KeyboardEvent) => { if (this.player.release(e.code)) { e.stopPropagation(); } };
    const blur = () => this.player.clear();
    const press = (e: PointerEvent) => {
      if (e.button !== 0) return;
      /* A click locks the mouse to the view (move = look); without the lock a drag looks. */
      try { if (document.pointerLockElement !== el) void el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (document.pointerLockElement === el) { this.look(e.movementX, e.movementY); return; }
      if (!this.drag) return;
      this.look(e.clientX - this.drag.x, e.clientY - this.drag.y);
      this.drag = { x: e.clientX, y: e.clientY };
    };
    const release = () => { this.drag = null; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); e.stopPropagation();
      this.speed = Math.max(1, Math.min(400, this.speed * (e.deltaY < 0 ? 1.25 : 0.8)));
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", press, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    this.off = () => {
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
  busy() { return this.on && this.player.busy(); }

  /**
   * One step: moves the eye (the one Player on the stage's World), then puts the camera there looking along yaw/pitch,
   * with the orbit target a little ahead (so the stage's orbit controls, shake and labels keep working). Old callers
   * may still hand in a ground and a water function instead of a World.
   */
  step(dt: number, cam: THREE.PerspectiveCamera, target: THREE.Vector3, world: World | ((x: number, z: number) => number | null), water?: (x: number, z: number) => number | null) {
    if (!this.on) return;
    const w = typeof world === "function" ? looseWorld(world, water) : world;
    this.player.step(dt, w);
    this.ground = w.heightAt(this.player.x, this.player.z);
    this.pos.set(this.player.x, this.player.y, this.player.z);
    cam.position.copy(this.pos);
    const d = this.dir();
    target.copy(this.pos).addScaledVector(d, 10);
    cam.lookAt(target);
  }

  state(): FlyState {
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return { on: this.on, mode: this.mode, speed: r(this.speed), pos: this.pos.toArray().map(r) as [number, number, number], yaw: r(this.yaw), pitch: r(this.pitch), onGround: this.onGround, start: this.start, moved: r(this.moved), swimming: this.player.swimming, hand: this.hand, ground: this.ground !== null && Number.isFinite(this.ground) ? r(this.ground) : null };
  }
}
