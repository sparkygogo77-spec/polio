/**
 * 🌍 ONEWORLD phase 1: the ONE walk, swim and fly controller, on a `World` (`world.ts`). Play, Fly and Held in the
 * sandbox all move this player; double-Space flight lives here once (it used to live in `models/fly.ts`, the old Play
 * world's `playtest/physics.ts` and the Creatures box's `brain.ts`).
 *
 * Fly: WASD, Space up, Shift down, creative speed (10.92 blocks a second), Ctrl doubles it; never under the ground.
 * Walk: the same keys on the ground at 4.317 blocks a second, eyes 1.62 up, Space jumps, Space twice flies.
 * Swim: in water deeper than the eyes you float with your eyes just over the top; Space swims up.
 *
 * Import-free (no three.js, no DOM): keys come in as codes, the stage turns `eye()` and `dir()` into its camera.
 */
import type { World } from "./world.ts";

/** Minecraft's creative flight: 10.92 blocks a second; walking 4.317; jump 1.25 blocks. */
export const FLY_SPEED = 10.92;
export const WALK_SPEED = 4.317;
export const GRAVITY = 32;
export const JUMP_V = 9;
export const EYE = 1.62;
/** Two Space presses closer than this toggle flight. */
export const DOUBLE_SPACE_MS = 300;

export type PlayerMode = "fly" | "walk";

export class Player {
  mode: PlayerMode = "fly";
  /** Blocks a second while flying (the wheel changes it). */
  speed = FLY_SPEED;
  /** The eye's place. */
  x = 0; y = 0; z = 0;
  yaw = 0;
  pitch = 0;
  vy = 0;
  onGround = false;
  /** In water deeper than the eyes (walking mode floats). */
  swimming = false;
  /** How far the eye has gone (tests read it). */
  moved = 0;
  /** Keys pressed (from the page) and held (from a test or a script). */
  keys = new Set<string>();
  held = new Set<string>();
  private lastSpace = 0;

  place(x: number, y: number, z: number, yaw = this.yaw, pitch = this.pitch) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.pitch = pitch; this.vy = 0; this.onGround = false; this.moved = 0; }
  setMode(m: PlayerMode) { this.mode = m; this.vy = 0; }

  /** A key went down at `now` (ms). Space twice within 300 ms toggles flight; once, walking on the ground, jumps. */
  press(code: string, now: number, repeat = false): void {
    if (code === "Space" && !repeat) {
      if (now - this.lastSpace < DOUBLE_SPACE_MS) { this.setMode(this.mode === "fly" ? "walk" : "fly"); this.lastSpace = 0; }
      else { this.lastSpace = now; if (this.mode === "walk" && this.onGround) { this.vy = JUMP_V; this.onGround = false; } }
    }
    this.keys.add(code);
  }
  release(code: string): boolean { return this.keys.delete(code); }
  clear() { this.keys.clear(); }
  /** True when something held means the next steps move. */
  busy() { return this.keys.size > 0 || this.held.size > 0 || (this.mode === "walk" && !this.onGround); }

  /** Where the eye looks (unit vector). */
  dir(): [number, number, number] {
    const c = Math.cos(this.pitch);
    return [-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c];
  }
  look(dx: number, dy: number) {
    this.yaw -= dx * 0.0025;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * 0.0025));
  }

  /** One step on a world. */
  step(dt: number, world: Pick<World, "heightAt" | "waterAt">): void {
    dt = Math.min(dt, 0.1);
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const fwd = (k("KeyW") || k("ArrowUp") ? 1 : 0) - (k("KeyS") || k("ArrowDown") ? 1 : 0);
    const side = (k("KeyD") || k("ArrowRight") ? 1 : 0) - (k("KeyA") || k("ArrowLeft") ? 1 : 0);
    const fast = k("ControlLeft") || k("ControlRight") ? 2 : 1;
    const bx = this.x, by = this.y, bz = this.z;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const mx = -sy * fwd + cy * side, mz = -cy * fwd - sy * side;
    const len = Math.hypot(mx, mz) || 1, go = fwd || side ? 1 : 0;
    if (this.mode === "fly") {
      const v = this.speed * fast * dt;
      this.x += (mx / len) * v * go;
      this.z += (mz / len) * v * go;
      this.y += ((k("Space") ? 1 : 0) - (k("ShiftLeft") || k("ShiftRight") ? 1 : 0)) * v;
      const g = world.heightAt(this.x, this.z);
      if (Number.isFinite(g) && this.y < g + 0.3) this.y = g + 0.3;
      this.swimming = false;
    } else {
      const v = WALK_SPEED * (fast > 1 ? 1.3 : 1) * dt;
      this.x += (mx / len) * v * go;
      this.z += (mz / len) * v * go;
      const gh = world.heightAt(this.x, this.z);
      const g = Number.isFinite(gh) ? gh : 0;
      const w = world.waterAt(this.x, this.z);
      /* Water deeper than the eyes: you float with your eyes just over the top. */
      this.swimming = w !== null && w - g > EYE;
      const floor = this.swimming ? w! - EYE + 0.3 : g;
      if (this.swimming && k("Space")) this.vy = Math.max(this.vy, 2);
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= floor + EYE) { this.y = floor + EYE; this.vy = 0; this.onGround = true; } else this.onGround = false;
    }
    this.moved += Math.hypot(this.x - bx, this.y - by, this.z - bz);
  }
}
