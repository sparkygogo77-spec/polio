/**
 * 🌍 ONEWORLD phase 1: the ONE walk, swim and fly controller, on a `World` (`world.ts`). Play, Fly and Held in the
 * sandbox all move this player; double-Space flight lives here once (it used to live in `models/fly.ts`, the old Play
 * world's `playtest/physics.ts` and the Creatures box's `brain.ts`).
 *
 * Fly: WASD, Space up, Shift down, creative speed (10.92 blocks a second), Ctrl doubles it; never under the ground.
 * Walk: Play's own physics (🏃 ONESTEP, J 6 Dec 2026: "the running is different from thsi play mode to the sandbox"):
 *   the body is a `playtest/physics.ts` player and every step is its `step()`, at its 480 steps a second: the game's
 *   ground friction and air, the sprinting jump's push, super speed, the super jump (hold Shift, then Space), hard
 *   landings, walls and the 0.6 step up. Where the world is blocks the box walks on them; where the ground is a smooth
 *   height map (a loaded scene's mesh) the feet are kept on `heightAt`. Space jumps, Space twice flies.
 * Swim (🏊 SAMEFEEL2, J 6 Dec 2026: "I cant swim and go under the water"): the same body in the game's water: you sink
 *   slowly, Space swims up, Shift goes down, Ctrl with the eyes under sprint-swims where you look; the eyes go under.
 *
 * Headless: keys come in as codes, the stage turns `eye()` and `dir()` into its camera.
 */
import { useModPhysics } from "../play/modPhysics.ts";
import type { World } from "./world.ts";
import { DEFAULTS, catchUp, eyeHeightOf, newPlayer, step as bodyStep, type Input, type Player as Body, type World as BodyWorld } from "../playtest/physics.ts";

/** Minecraft's creative flight: 10.92 blocks a second; walking 4.317; jump 1.25 blocks. */
export const FLY_SPEED = 10.92;
export const WALK_SPEED = DEFAULTS.walk;
export const GRAVITY = DEFAULTS.gravity;
export const JUMP_V = DEFAULTS.jump;
export const EYE = 1.62;
/** Two Space presses closer than this toggle flight. */
export const DOUBLE_SPACE_MS = 300;

export type PlayerMode = "fly" | "walk";
type Ground = Pick<World, "heightAt" | "waterAt"> & Partial<Pick<World, "solid">>;

/**
 * The blocks Play's box walks on, from a World: its own solid blocks, except the part-filled top block of a smooth
 * height map (heightAt 3.4 must not stand you on 4); the feet are then kept on heightAt after each step.
 */
export function blocksOf(world: Ground): BodyWorld {
  const solid = world.solid?.bind(world) ?? ((x: number, y: number, z: number) => y < world.heightAt(x, z));
  return {
    surface: (x, z) => world.heightAt(x, z),
    water: (x, z) => world.waterAt(x, z),
    solid(x, y, z) {
      if (!solid(x + 0.5, y + 0.5, z + 0.5)) return false;
      const h = world.heightAt(x + 0.5, z + 0.5);
      return !(Number.isFinite(h) && y < h && h < y + 1 - 1e-6 && y + 1 > h);
    },
  };
}

export class Player {
  /** Sandbox power, deliberately local to this player and never saved. */
  superSpeed = false;
  webHeld = false;
  /** Bound only while the Play hotbar owns this player. */
  onPhysicsFrame?: (dt: number) => void;
  mode: PlayerMode = "fly";
  /** Blocks a second while flying (the wheel changes it). */
  speed = FLY_SPEED;
  /** The eye's place. */
  x = 0; y = 0; z = 0;
  yaw = 0;
  pitch = 0;
  vy = 0;
  onGround = false;
  /** In water (the body's own rule: water on the box). */
  swimming = false;
  /** The eye over the feet now: eases toward the body's (1.62, crouched 1.27, swimming 0.4) half the way a tick. */
  eyeLift = EYE;
  /** How far the eye has gone (tests read it). */
  moved = 0;
  /** Keys pressed (from the page) and held (from a test or a script). Held "Mouse0" swings a web, "Mouse2" zips. */
  keys = new Set<string>();
  held = new Set<string>();
  /** 🏃 ONESTEP: the walking body, a Play player (feet, speed, landing, shake); `x, y, z` is its eye. */
  body: Body = newPlayer([0, 0, 0]);
  private acc = 0;
  private lastSpace = 0;
  private jumpQueued = false;

  place(x: number, y: number, z: number, yaw = this.yaw, pitch = this.pitch) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.pitch = pitch; this.vy = 0; this.onGround = false; this.moved = 0; this.body = newPlayer([x, y - EYE, z], yaw, pitch); this.acc = 0; this.eyeLift = EYE; }
  setMode(m: PlayerMode) { this.mode = m; this.vy = 0; this.y += EYE - this.eyeLift; this.eyeLift = EYE; this.body.vel = [0, 0, 0]; this.body.pos = [this.x, this.y - EYE, this.z]; this.body.onGround = false; this.body.slide = null; this.body.sprintTime = 0; this.body.line = null; }

  /** A key went down at `now` (ms). Space twice within 300 ms toggles flight; once, walking on the ground, jumps. */
  press(code: string, now: number, repeat = false): void {
    if (code === "Space" && !repeat) {
      if (now - this.lastSpace < DOUBLE_SPACE_MS) { this.setMode(this.mode === "fly" ? "walk" : "fly"); this.lastSpace = 0; this.jumpQueued = false; }
      else { this.lastSpace = now; if (this.mode === "walk" && this.onGround) this.jumpQueued = true; }
    }
    this.keys.add(code);
  }
  release(code: string): boolean { return this.keys.delete(code); }
  clear() { this.keys.clear(); }
  /** True when something held means the next steps move. */
  busy() { return this.keys.size > 0 || this.held.size > 0 || (this.mode === "walk" && (!this.onGround || Math.hypot(...this.body.vel) > 0.01 || !!this.body.landing)); }

  /** Where the eye looks (unit vector). */
  dir(): [number, number, number] {
    const c = Math.cos(this.pitch);
    return [-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c];
  }
  look(dx: number, dy: number) {
    this.yaw -= dx * 0.0025;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * 0.0025));
  }

  /** What the keys ask of Play's body this step. */
  input(): Input {
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const { slideEnabled, waterRunEnabled } = useModPhysics.getState();
    const jump = k("Space") || this.jumpQueued;
    return {
      forward: k("KeyW") || k("ArrowUp"), back: k("KeyS") || k("ArrowDown"), left: k("KeyA") || k("ArrowLeft"), right: k("KeyD") || k("ArrowRight"),
      jump, sprint: k("ControlLeft") || k("ControlRight"), superSpeed: this.superSpeed, crouch: k("ShiftLeft") || k("ShiftRight"),
      slideEnabled, waterRunEnabled,
      fire: this.webHeld || this.held.has("Mouse0"), zip: this.held.has("Mouse2"), reel: this.held.has("KeyE"), flip: this.held.has("KeyQ"),
      yaw: this.yaw, pitch: this.pitch,
    };
  }

  /** One step on a world. */
  step(dt: number, world: Ground): void {
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const bx = this.x, by = this.y, bz = this.z;
    if (this.mode === "fly") {
      dt = Math.min(dt, 0.1);
      const fwd = (k("KeyW") || k("ArrowUp") ? 1 : 0) - (k("KeyS") || k("ArrowDown") ? 1 : 0);
      const side = (k("KeyD") || k("ArrowRight") ? 1 : 0) - (k("KeyA") || k("ArrowLeft") ? 1 : 0);
      const fast = k("ControlLeft") || k("ControlRight") ? 2 : 1;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const mx = -sy * fwd + cy * side, mz = -cy * fwd - sy * side;
      const len = Math.hypot(mx, mz) || 1, go = fwd || side ? 1 : 0;
      const v = this.speed * fast * dt;
      this.x += (mx / len) * v * go;
      this.z += (mz / len) * v * go;
      this.y += ((k("Space") ? 1 : 0) - (k("ShiftLeft") || k("ShiftRight") ? 1 : 0)) * v;
      const g = world.heightAt(this.x, this.z);
      if (Number.isFinite(g) && this.y < g + 0.3) this.y = g + 0.3;
      this.swimming = false;
      this.body.pos = [this.x, this.y - EYE, this.z];
      this.body.vel = [0, 0, 0];
    } else {
      {
        /* 🏃 ONESTEP: Play's step, at Play's rate, on the world's blocks, with the smooth ground under it; 🏊 SAMEFEEL2:
           and in its water (the game's sinking, swimming and drag live in the body, not here). */
        const blocks = blocksOf(world), b = this.body;
        b.pos = [this.x, this.y - this.eyeLift, this.z];
        this.acc = catchUp(this.acc, dt, (h) => {
          bodyStep(blocks, b, this.input(), h);
          this.jumpQueued = false;
          const f = world.heightAt(b.pos[0], b.pos[2]);
          /* Only the part-filled top block is followed (under a roof heightAt is the roof's top: never lift onto it). */
          if (Number.isFinite(f) && b.pos[1] < f && f - b.pos[1] < 1) { b.pos[1] = f; if (b.vel[1] < 0) b.vel[1] = 0; b.onGround = true; }
          else if (b.onGround && Number.isFinite(f) && b.pos[1] - f < 2e-3) b.pos[1] = f;
        });
        /* The camera's eye eases to the body's (Camera.tick: half the way a tick), so diving into a swim drops smoothly. */
        this.eyeLift += (eyeHeightOf(b) - this.eyeLift) * (1 - Math.pow(0.5, Math.min(dt, 0.25) * 20));
        this.x = b.pos[0]; this.y = b.pos[1] + this.eyeLift; this.z = b.pos[2];
        this.vy = b.vel[1];
        this.onGround = b.onGround;
        this.swimming = !!b.inWater;
      }
    }
    if (dt > 0) this.onPhysicsFrame?.(Math.min(dt, .1));
    this.moved += Math.hypot(this.x - bx, this.y - by, this.z - bz);
  }
}
