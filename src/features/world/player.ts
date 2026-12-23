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
import { useWallJump } from "../play/wallJump.ts";
import type { World } from "./world.ts";
import { DEFAULTS, PLAYER_HEIGHT, PLAYER_WIDTH, catchUp, eyeHeightOf, newPlayer, step as bodyStep, type Input, type Player as Body, type World as BodyWorld } from "../playtest/physics.ts";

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

// Sample the local body, including the middle row of blocks when the feet straddle a cell.
const radius = PLAYER_WIDTH / 2 - 1e-7;
const offsets = [-radius, radius];
function obstructed(world: Ground, [x, feet, z]: Body["pos"]) {
  if (!world.solid) return feet < world.heightAt(x, z);
  for (const dx of offsets) for (const dz of offsets) {
    if (world.solid(x + dx, feet + 1e-7, z + dz) ||
        world.solid(x + dx, feet + PLAYER_HEIGHT / 2, z + dz) ||
        world.solid(x + dx, feet + PLAYER_HEIGHT - 1e-7, z + dz)) return true;
  }
  return false;
}

function flyBody(world: Ground, body: Body, target: Body["vel"], dt: number) {
  const { pos, vel } = body;
  // An orbit camera may start with its eye in air but its feet in terrain.
  // Find nearby clearance without ever searching through a ceiling.
  if (!world.solid) {
    const floor = world.heightAt(pos[0], pos[2]);
    if (Number.isFinite(floor)) pos[1] = Math.max(pos[1], floor);
  } else if (obstructed(world, pos)) {
    const start = [...pos] as Body["pos"];
    search: for (let i = 1; i <= 17; i++) {
      const d = i / 10;
      for (const [axis, sign] of [[1, 1], [1, -1], [0, 1], [0, -1], [2, 1], [2, -1]] as const) {
        if (axis !== 1 && d > 0.4) continue;
        pos[axis] = start[axis] + sign * d;
        if (!obstructed(world, pos)) break search;
        pos[axis] = start[axis];
      }
    }
  }
  const delta: Body["vel"] = [0, 0, 0];
  for (const axis of [0, 1, 2] as const) {
    const want = target[axis];
    // Integrate exponential easing over the frame. Brake a little longer than takeoff.
    const tau = want ? 0.012 : 0.05;
    const from = vel[axis] * want < 0 ? 0 : vel[axis];
    const change = (want - from) * -Math.expm1(-dt / tau);
    delta[axis] = want * dt - change * tau;
    vel[axis] = from + change;
    if (!want && Math.abs(vel[axis]) < 0.01) vel[axis] = 0;
  }
  // Even a boosted wheel-speed flight must visit every block. Slide along unblocked axes.
  const steps = Math.ceil(Math.hypot(...delta) / 0.45);
  for (let n = 0; n < steps; n++) {
    for (const axis of [1, 0, 2] as const) {
      if (!delta[axis]) continue;
      const start = pos[axis], distance = delta[axis] / steps;
      pos[axis] += distance;
      if (!obstructed(world, pos)) continue;
      let lo = 0, hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        pos[axis] = start + distance * mid;
        if (obstructed(world, pos)) hi = mid; else lo = mid;
      }
      pos[axis] = start + distance * lo;
      vel[axis] = delta[axis] = 0;
    }
  }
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
  private lastSpace = -Infinity;
  private jumpQueued = false;
  private wallJumpQueued = false;

  place(x: number, y: number, z: number, yaw = this.yaw, pitch = this.pitch) {
    this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.pitch = pitch;
    this.moved = 0; this.eyeLift = EYE;
    this.setMode(this.mode);
  }
  setMode(m: PlayerMode) {
    this.mode = m;
    this.lastSpace = -Infinity;
    this.jumpQueued = false;
    this.wallJumpQueued = false;
    this.acc = this.vy = 0;
    this.onGround = this.swimming = false;
    this.y += EYE - this.eyeLift;
    this.eyeLift = EYE;
    // Reset the fall peak, landing effects, jump buffer and internal tick velocity together.
    this.body = newPlayer([this.x, this.y - EYE, this.z], this.yaw, this.pitch);
    this.body.flying = this.body.wasFly = m === "fly";
  }

  /** A key went down at `now` (ms). Space twice within 300 ms toggles flight (unless Survival No-Fly is on); near a wall in mid-air it wall-jumps instead. */
  press(code: string, now: number, repeat = false): void {
    if (code === "Space" && !repeat && !this.keys.has(code)) {
      const noFly = useWallJump.getState().survivalNoFly;
      if (this.mode === "walk" && !this.onGround && this.body.wallReady) {
        this.lastSpace = -Infinity;
        this.jumpQueued = true;
        this.wallJumpQueued = true;
      } else if (!noFly && now - this.lastSpace < DOUBLE_SPACE_MS) {
        this.setMode(this.mode === "fly" ? "walk" : "fly");
      } else {
        this.lastSpace = now;
        if (this.mode === "walk" && this.onGround) this.jumpQueued = true;
      }
    }
    this.keys.add(code);
  }
  release(code: string): boolean { return this.keys.delete(code); }
  clear() { this.keys.clear(); this.lastSpace = -Infinity; this.jumpQueued = false; this.wallJumpQueued = false; }
  /** True when something held means the next steps move. */
  busy() { return this.keys.size > 0 || this.held.size > 0 || Math.hypot(...this.body.vel) > 0.01 || (this.mode === "walk" && (!this.onGround || !!this.body.landing)); }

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
  input(sprint = false): Input {
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const { slideEnabled, waterRunEnabled } = useModPhysics.getState();
    const wallJumpEnabled = useWallJump.getState().enabled;
    const jump = k("Space") || this.jumpQueued;
    return {
      forward: k("KeyW") || k("ArrowUp"), back: k("KeyS") || k("ArrowDown"), left: k("KeyA") || k("ArrowLeft"), right: k("KeyD") || k("ArrowRight"),
      jump, sprint: sprint || k("ControlLeft") || k("ControlRight"), superSpeed: this.superSpeed, crouch: k("ShiftLeft") || k("ShiftRight"),
      slideEnabled, waterRunEnabled, wallJumpEnabled, wallJumpPress: this.wallJumpQueued,
      fire: this.webHeld || this.held.has("Mouse0"), zip: this.held.has("Mouse2"), reel: this.held.has("KeyE"), flip: this.held.has("KeyQ"),
      yaw: this.yaw, pitch: this.pitch,
    };
  }

  /** One step on a world. */
  step(dt: number, world: Ground, sprint = false): void {
    const k = (c: string) => this.keys.has(c) || this.held.has(c);
    const bx = this.x, by = this.y, bz = this.z;
    if (this.mode === "fly") {
      dt = Math.min(dt, 0.1);
      const fwd = (k("KeyW") || k("ArrowUp") ? 1 : 0) - (k("KeyS") || k("ArrowDown") ? 1 : 0);
      const side = (k("KeyD") || k("ArrowRight") ? 1 : 0) - (k("KeyA") || k("ArrowLeft") ? 1 : 0);
      const fast = sprint || k("ControlLeft") || k("ControlRight") ? 2 : 1;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const mx = -sy * fwd + cy * side, mz = -cy * fwd - sy * side;
      const speed = this.speed * fast;
      const scale = speed / (Math.hypot(mx, mz) || 1);
      const up = Number(k("Space")) - Number(k("ShiftLeft") || k("ShiftRight"));
      const b = this.body;
      b.pos = [this.x, this.y - EYE, this.z];
      if (dt > 0) flyBody(world, b, [mx * scale, up * speed, mz * scale], dt);
      this.x = b.pos[0]; this.y = b.pos[1] + EYE; this.z = b.pos[2];
      this.vy = b.vel[1];
      b.peak = b.pos[1];
    } else {
      {
        /* 🏃 ONESTEP: Play's step, at Play's rate, on the world's blocks, with the smooth ground under it; 🏊 SAMEFEEL2:
           and in its water (the game's sinking, swimming and drag live in the body, not here). */
        const blocks = blocksOf(world), b = this.body;
        b.pos = [this.x, this.y - this.eyeLift, this.z];
        this.acc = catchUp(this.acc, dt, (h) => {
          bodyStep(blocks, b, this.input(sprint), h);
          this.jumpQueued = false;
          this.wallJumpQueued = false;
          const f = world.heightAt(b.pos[0], b.pos[2]);
          /* Only the part-filled top block is followed (under a roof heightAt is the roof's top: never lift onto it). */
          if (Number.isFinite(f) && b.pos[1] < f && f - b.pos[1] < 1) { b.pos[1] = f; if (b.vel[1] < 0) b.vel[1] = 0; b.onGround = true; }
          else if (b.onGround && Number.isFinite(f) && Math.abs(b.pos[1] - f) < 2e-3) b.pos[1] = f;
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
