import * as THREE from "three";
import { create } from "zustand";

/**
 * Wall-jumping physics + immersive FPS gun & camera flip system.
 *
 * Pure and headless-safe (no DOM/canvas required): runs inside playtest/physics.ts at 480Hz,
 * drives camera roll/whip/FOV in flycam.ts, and drives FOV-aware gun flip/inversion in gun.ts.
 */

export type CameraFlipMode = "quick_whip" | "full_flip" | "gun_only";
export type GunFlipStyle = "invert" | "barrel360" | "whip";
export type WallSide = "left" | "right" | "front";

export type WallJumpSettings = {
  enabled: boolean;
  /** Max consecutive wall-jumps before touching ground (1 = single, 2 = double wall-jump, 3 = chain). */
  maxChains: number;
  /** Camera flip feel on wall-jump push-off. */
  cameraMode: CameraFlipMode;
  /** Gun flip animation style across the screen/FOV. */
  gunStyle: GunFlipStyle;
  /** Gun flip animation duration, seconds (snappy default 0.36s). */
  flipDuration: number;
  /** Camera flip/whip duration, seconds (ultra-quick default 0.24s so upright control returns before apex). */
  cameraDuration: number;
  /** Vertical launch speed on wall kick-off, blocks/s (normal jump = 8.4). */
  upBoost: number;
  /** Forward/look momentum boost on wall kick-off, blocks/s. */
  forwardBoost: number;
  /** Push away from wall normal, blocks/s. */
  kickAway: number;
  /** Camera whip peak roll in quick_whip mode, degrees. */
  cameraWhipDeg: number;
  /** Whether ADS keeps the gun centered while still rotating/inverting smoothly with the flip. */
  adsFlipEnabled: boolean;
  /** Survival testing mode: disables double-Space creative flight so wall-jumping never accidentally triggers Fly. */
  survivalNoFly: boolean;
  /** Optional flip-direction reversal toggle for comparing clockwise vs counter-clockwise camera/gun roll. */
  reverseRoll: boolean;
  /** Max fall speed while brushing a jumpable wall (gentle foot-plant friction), blocks/s. */
  wallSlideCap: number;
};

export const WALL_JUMP_DEFAULTS: WallJumpSettings = {
  enabled: true,
  maxChains: 2,
  cameraMode: "quick_whip",
  gunStyle: "invert",
  flipDuration: 0.36,
  cameraDuration: 0.24,
  upBoost: 11.4,
  forwardBoost: 7.6,
  kickAway: 6.8,
  cameraWhipDeg: 42,
  adsFlipEnabled: true,
  survivalNoFly: false,
  reverseRoll: false,
  wallSlideCap: 3.8,
};

export const WALL_JUMP_RANGES: Record<
  "maxChains" | "flipDuration" | "cameraDuration" | "upBoost" | "forwardBoost" | "kickAway" | "cameraWhipDeg" | "wallSlideCap",
  readonly [number, number]
> = {
  maxChains: [1, 3],
  flipDuration: [0.18, 0.65],
  cameraDuration: [0.14, 0.45],
  upBoost: [8.5, 16],
  forwardBoost: [3, 14],
  kickAway: [3.5, 11],
  cameraWhipDeg: [15, 85],
  wallSlideCap: [1.5, 10],
};

export type WallContact = {
  /** Outward unit horizontal normal pointing away from the wall surface into open air. */
  normal: [number, number];
  /** Which side of the player the wall sits on relative to yaw. */
  side: WallSide;
  /** Roll direction: +1 rolls clockwise (kicking off left wall), -1 rolls counter-clockwise (right wall). */
  spinSign: 1 | -1;
  /** Quantized face key so chaining requires kicking to a different wall face/plane. */
  wallKey: string;
};

export type WallJumpEvent = {
  id: number;
  at: number;
  side: WallSide;
  spinSign: 1 | -1;
  chain: number;
  normal: [number, number];
};

export type WallJumpState = {
  chainsUsed: number;
  lastWallKey: string | null;
  cooldownTicks: number;
  contact: WallContact | null;
  lastEvent: WallJumpEvent | null;
  nextId: number;
};

export type WallJumpFrame = {
  active: boolean;
  /** 0..1 normalized progress of the gun flip. */
  gunProgress: number;
  /** 0..1 normalized progress of the camera whip/flip. */
  camProgress: number;
  /** Wall side & spin sign of the current flip. */
  side: WallSide;
  spinSign: 1 | -1;
  chain: number;
  /** Camera roll in degrees (positive rolls right). Returns cleanly to 0° (or 360° = 0°) before apex. */
  camRollDeg: number;
  /** Subtle upward camera pitch lift in degrees on launch. */
  camPitchDeg: number;
  /** Extra momentum FOV punch in degrees. */
  camFovDeg: number;
  /** Gun roll in degrees (hipfire): smoothly reaches 180° invert or 360° barrel flip. */
  gunRollDeg: number;
  /** Gun roll in degrees when ADS'd (centered on sights, smoothly inverting & returning upright). */
  adsRollDeg: number;
  /** Gun pitch & yaw flair in degrees (e.g. front-wall kickback vault). */
  gunPitchDeg: number;
  gunYawDeg: number;
  /** View-space orbital offset (metres) when hipfiring so the gun sweeps around the FOV instead of staying glued to the bottom. */
  orbitX: number;
  orbitY: number;
  orbitZ: number;
  /** Extra tuck/release weight for the support hand during the peak of a wide hipfire flip (0..1). */
  supportLoose: number;
  /** Strength multiplier (0..1) for smooth blending. */
  blend: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** `v` when it is a finite number above 0, otherwise `fallback`. */
const finitePositive = (v: number, fallback: number) => (Number.isFinite(v) && v > 0 ? v : fallback);
const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const smootherstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

export function createWallJumpState(): WallJumpState {
  return {
    chainsUsed: 0,
    lastWallKey: null,
    cooldownTicks: 0,
    contact: null,
    lastEvent: null,
    nextId: 1,
  };
}

type SolidAt = (x: number, y: number, z: number) => boolean;

/** Whether either edge of the player box touches a solid block at one height. */
function touchesAt(solid: SolidAt, x: number, y: number, z: number, alongX: boolean, lateral: number): boolean {
  const fy = Math.floor(y);
  if (alongX) {
    const fx = Math.floor(x);
    return solid(fx, fy, Math.floor(z - lateral)) || solid(fx, fy, Math.floor(z + lateral));
  }
  const fz = Math.floor(z);
  return solid(Math.floor(x - lateral), fy, fz) || solid(Math.floor(x + lateral), fy, fz);
}

/** At least 2 of the 3 height samples must touch, so a low curb/step doesn't count as a wall. */
function wallAt(
  solid: SolidAt,
  x: number,
  z: number,
  alongX: boolean,
  lateral: number,
  yLow: number,
  yMid: number,
  yHigh: number,
): boolean {
  let hits = 0;
  if (touchesAt(solid, x, yLow, z, alongX, lateral)) hits++;
  if (touchesAt(solid, x, yMid, z, alongX, lateral)) hits++;
  if (touchesAt(solid, x, yHigh, z, alongX, lateral)) hits++;
  return hits >= 2;
}

/**
 * Probe solid blocks around the airborne player box (`PLAYER_WIDTH = 0.6`).
 * Returns the nearest/combined wall contact with outward normal and player-relative side, or null.
 */
export function detectWall(
  solid: (x: number, y: number, z: number) => boolean,
  pos: readonly [number, number, number],
  height: number,
  yaw: number,
  playerWidth = 0.6,
  probeDist = 0.22,
): WallContact | null {
  const half = playerWidth / 2;
  const reach = half + probeDist;
  const yLow = pos[1] + 0.32;
  const yHigh = pos[1] + Math.max(0.7, height - 0.32);
  const yMid = (yLow + yHigh) * 0.5;
  const lateral = half * 0.65;

  let nx = 0;
  let nz = 0;
  let wallKey = "";

  // Wall on +X side => outward normal points -X
  if (wallAt(solid, pos[0] + reach, pos[2], true, lateral, yLow, yMid, yHigh)) {
    nx -= 1;
    wallKey += "+x:" + Math.floor(pos[0] + reach);
  }
  // Wall on -X side => outward normal points +X
  if (wallAt(solid, pos[0] - reach, pos[2], true, lateral, yLow, yMid, yHigh)) {
    nx += 1;
    wallKey += (wallKey ? "|-x:" : "-x:") + Math.floor(pos[0] - reach);
  }
  // Wall on +Z side => outward normal points -Z
  if (wallAt(solid, pos[0], pos[2] + reach, false, lateral, yLow, yMid, yHigh)) {
    nz -= 1;
    wallKey += (wallKey ? "|+z:" : "+z:") + Math.floor(pos[2] + reach);
  }
  // Wall on -Z side => outward normal points +Z
  if (wallAt(solid, pos[0], pos[2] - reach, false, lateral, yLow, yMid, yHigh)) {
    nz += 1;
    wallKey += (wallKey ? "|-z:" : "-z:") + Math.floor(pos[2] - reach);
  }

  const len = Math.hypot(nx, nz);
  if (len < 1e-4) return null;
  nx /= len;
  nz /= len;

  // Player right vector in world XZ: yaw 0 looks along -Z, +X is right.
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const sideDot = nx * rightX + nz * rightZ;

  let side: WallSide;
  let spinSign: 1 | -1;
  if (sideDot > 0.35) {
    // Normal pushes right => wall is on player's LEFT.
    side = "left";
    spinSign = 1;
  } else if (sideDot < -0.35) {
    // Normal pushes left => wall is on player's RIGHT.
    side = "right";
    spinSign = -1;
  } else {
    // Wall is in front (or behind) => front vault kick-off.
    side = "front";
    spinSign = sideDot >= 0 ? 1 : -1;
  }

  return {
    normal: [nx, nz],
    side,
    spinSign,
    wallKey,
  };
}

/** Whether a wall-jump can fire right now given the contact and chain history. */
export function canWallJump(
  state: WallJumpState,
  contact: WallContact | null,
  cfg: Pick<WallJumpSettings, "enabled" | "maxChains">,
): boolean {
  if (!cfg.enabled || !contact) return false;
  if (state.cooldownTicks > 0) return false;
  if (state.chainsUsed >= cfg.maxChains) return false;
  if (state.chainsUsed > 0 && state.lastWallKey === contact.wallKey) return false;
  return true;
}

/**
 * Compute new world velocity (blocks/s) on wall kick-off:
 * higher vertical launch + outward wall kick + strong forward/wish momentum where you jumped toward.
 */
export function wallJumpVelocity(
  currentVel: readonly [number, number, number],
  contact: WallContact,
  fwd: readonly [number, number, number],
  wish: readonly [number, number, number],
  cfg: Pick<WallJumpSettings, "upBoost" | "forwardBoost" | "kickAway">,
): [number, number, number] {
  const [nx, nz] = contact.normal;

  // Prefer player wish direction if steering, otherwise forward look direction.
  const wishLen = Math.hypot(wish[0], wish[2]);
  let dirX = wishLen > 0.1 ? wish[0] / wishLen : fwd[0];
  let dirZ = wishLen > 0.1 ? wish[2] / wishLen : fwd[2];
  const dLen = Math.hypot(dirX, dirZ) || 1;
  dirX /= dLen;
  dirZ /= dLen;

  // Remove any component aimed back into the wall so the player always rockets cleanly off/along it.
  const intoWall = dirX * nx + dirZ * nz;
  if (intoWall < 0) {
    dirX -= nx * intoWall;
    dirZ -= nz * intoWall;
    const tangLen = Math.hypot(dirX, dirZ);
    if (tangLen > 0.05) {
      dirX /= tangLen;
      dirZ /= tangLen;
    } else {
      dirX = nx;
      dirZ = nz;
    }
  }

  // Carry existing momentum along the kick-off vector without losing speed, boosted by forwardBoost + kickAway.
  const curHoriz = Math.hypot(currentVel[0], currentVel[2]);
  const carryBoost = Math.max(cfg.forwardBoost, Math.min(13.5, curHoriz * 1.15));

  let vx = nx * cfg.kickAway + dirX * carryBoost;
  let vz = nz * cfg.kickAway + dirZ * carryBoost;

  // Cap extreme combined horizontal speed cleanly while staying exhilarating.
  const maxHoriz = Math.max(15.5, cfg.forwardBoost + cfg.kickAway + 1.5);
  const outHoriz = Math.hypot(vx, vz);
  if (outHoriz > maxHoriz) {
    vx = (vx / outHoriz) * maxHoriz;
    vz = (vz / outHoriz) * maxHoriz;
  }

  const vy = Math.max(cfg.upBoost, currentVel[1] * 0.35 + cfg.upBoost);
  return [vx, vy, vz];
}

/**
 * Scale orbital sweep and inversion angle smoothly with the player's current camera FOV.
 * Baseline 70° = 1.0x; wider FOV (90°-110°) lets the gun sweep wider and invert more cleanly;
 * narrower FOV (55°-65°) tightens the sweep so the weapon stays framed nicely inside the viewport.
 */
export function fovOrbitScale(fovDeg: number): number {
  const fov = Number.isFinite(fovDeg) ? fovDeg : 70;
  return clamp(fov / 70, 0.72, 1.45);
}

/**
 * Sample camera flip/whip roll, pitch lift and momentum FOV punch at normalized camera progress u ∈ [0, 1].
 * Note: `applyFeel` calls `camera.rotateZ(-roll * D)`, so returning `-spinSign` rotates the camera by
 * `+spinSign` (matching the wall kick-off direction on screen and matching `poseWallJumpGun`'s positive +Z roll).
 */
export function sampleCameraFlip(
  u: number,
  spinSign: 1 | -1,
  side: WallSide,
  cfg: Pick<WallJumpSettings, "cameraMode" | "cameraWhipDeg"> & { reverseRoll?: boolean },
): { rollDeg: number; pitchDeg: number; fovDeg: number } {
  if (u <= 0 || u >= 1) return { rollDeg: 0, pitchDeg: 0, fovDeg: 0 };

  // Fast launch pulse (peaks near u=0.35, settles smoothly back to 0 by u=1).
  const pulse = u < 0.35
    ? smoothstep(u / 0.35)
    : 1 - smootherstep((u - 0.35) / 0.65);

  const frontScale = side === "front" ? 0.65 : 1;
  // Counteract applyFeel's `-roll` sign so camera rotation matches the jump kick direction & gun flip.
  const camDir = cfg.reverseRoll ? spinSign : -spinSign;

  if (cfg.cameraMode === "full_flip") {
    // Extremely quick full 360° roll that returns to exact 0° upright control before apex.
    const spun = smootherstep(u) * 360 * camDir;
    return {
      rollDeg: spun,
      pitchDeg: (side === "front" ? 6.5 : 3.5) * pulse,
      fovDeg: 11 * pulse,
    };
  }

  if (cfg.cameraMode === "gun_only") {
    // Rock-steady camera (zero dizzy): tiny tactile 6° horizon kick + momentum FOV boost.
    return {
      rollDeg: 6 * camDir * frontScale * pulse,
      pitchDeg: 2 * pulse,
      fovDeg: 7 * pulse,
    };
  }

  // Default "quick_whip": snappy horizon whip-roll + momentum punch, crisp upright return.
  return {
    rollDeg: cfg.cameraWhipDeg * camDir * frontScale * pulse,
    pitchDeg: (side === "front" ? 6 : 3.5) * pulse,
    fovDeg: 9.5 * pulse,
  };
}

/**
 * Sample gun flip rotation & orbital path across the screen/FOV at normalized gun progress u ∈ [0, 1].
 * - Hipfire: gun leaves the bottom of the screen, orbits smoothly across the FOV, briefly rotates
 *   upside-down (180° in "invert" or full 360° in "barrel360"), and snaps back upright with spring settle.
 * - ADS: stays centered (orbit = 0 in gun.ts when aimed) while smoothly rotating upside-down around the sight line.
 */
export function sampleGunFlip(
  u: number,
  spinSign: 1 | -1,
  side: WallSide,
  fovDeg: number,
  cfg: Pick<WallJumpSettings, "gunStyle" | "adsFlipEnabled"> & { reverseRoll?: boolean },
): {
  gunRollDeg: number;
  adsRollDeg: number;
  gunPitchDeg: number;
  gunYawDeg: number;
  orbitX: number;
  orbitY: number;
  orbitZ: number;
  supportLoose: number;
  blend: number;
} {
  if (u <= 0 || u >= 1) {
    return {
      gunRollDeg: 0,
      adsRollDeg: 0,
      gunPitchDeg: 0,
      gunYawDeg: 0,
      orbitX: 0,
      orbitY: 0,
      orbitZ: 0,
      supportLoose: 0,
      blend: 0,
    };
  }

  const dirSign = (cfg.reverseRoll ? -spinSign : spinSign) as 1 | -1;
  const fovK = fovOrbitScale(fovDeg);
  // Smooth arch envelope: 0 at start, 1 at peak (u≈0.44), 0 at finish with tiny crisp settle.
  const arch = Math.sin(Math.PI * Math.pow(u, 0.88));
  const envelope = smoothstep(Math.min(1, u / 0.14)) * (1 - smootherstep(Math.max(0, (u - 0.78) / 0.22)));
  // Smooth upside-down bell peaking cleanly at 1.0 around u=0.45.
  const invertBell = u < 0.45
    ? smootherstep(u / 0.45)
    : 1 - smootherstep((u - 0.45) / 0.55);

  let gunRollDeg = 0;
  let adsRollDeg = 0;
  let orbitX = 0;
  let orbitY = 0;
  let orbitZ = 0;
  let gunPitchDeg = 0;
  let gunYawDeg = 0;

  if (cfg.gunStyle === "barrel360") {
    // Full 360° continuous flip around screen / sight axis.
    const angle = smootherstep(u) * 360 * dirSign;
    gunRollDeg = angle;
    adsRollDeg = cfg.adsFlipEnabled ? angle : 0;
    const theta = u * Math.PI * 2;
    const rx = 0.14 * fovK;
    const ry = 0.11 * fovK;
    orbitX = Math.sin(theta) * rx * dirSign * arch;
    orbitY = (0.5 - 0.5 * Math.cos(theta)) * ry * 1.45;
    orbitZ = -0.06 * arch * fovK;
    gunPitchDeg = (side === "front" ? 26 : 12) * arch;
    gunYawDeg = -14 * dirSign * arch;
  } else if (cfg.gunStyle === "whip") {
    // Tactical 95° cant & upward sweep (never full upside down).
    const cant = (82 + 18 * clamp(fovK - 0.72, 0, 0.75)) * dirSign * invertBell;
    gunRollDeg = cant;
    adsRollDeg = cfg.adsFlipEnabled ? cant * 0.6 : 0;
    orbitX = -0.09 * dirSign * fovK * arch;
    orbitY = 0.08 * fovK * arch;
    orbitZ = -0.04 * arch;
    gunPitchDeg = (side === "front" ? 18 : 8) * arch;
    gunYawDeg = -10 * dirSign * arch;
  } else {
    // Default "invert": gun lifts off the bottom, arcs around the screen/FOV and smoothly rotates upside down (~180°).
    // Scales smoothly from ~155° at tight 55° FOV to full 180°-195° upside-down sweep at 70°-110° FOV.
    const peakInvert = clamp(148 + 34 * fovK, 150, 195);
    gunRollDeg = peakInvert * dirSign * invertBell;
    adsRollDeg = cfg.adsFlipEnabled ? clamp(peakInvert * 0.96, 145, 185) * dirSign * invertBell : 0;

    // Sweeping orbital path: arcs outward & upward across the viewport, peaks near upper-mid, glides cleanly home.
    const sweepAngle = Math.PI * u;
    orbitX = (-0.11 * dirSign * Math.sin(sweepAngle) + 0.055 * dirSign * Math.sin(sweepAngle * 2)) * fovK;
    orbitY = 0.135 * fovK * Math.sin(sweepAngle);
    orbitZ = -0.07 * fovK * arch;
    gunPitchDeg = (side === "front" ? 28 : 14) * invertBell;
    gunYawDeg = -16 * dirSign * Math.sin(sweepAngle);
  }

  return {
    gunRollDeg,
    adsRollDeg,
    gunPitchDeg,
    gunYawDeg,
    orbitX,
    orbitY,
    orbitZ,
    supportLoose: arch * 0.35,
    blend: envelope,
  };
}

const IDLE_FRAME: WallJumpFrame = {
  active: false,
  gunProgress: 0,
  camProgress: 0,
  side: "left",
  spinSign: 1,
  chain: 0,
  camRollDeg: 0,
  camPitchDeg: 0,
  camFovDeg: 0,
  gunRollDeg: 0,
  adsRollDeg: 0,
  gunPitchDeg: 0,
  gunYawDeg: 0,
  orbitX: 0,
  orbitY: 0,
  orbitZ: 0,
  supportLoose: 0,
  blend: 0,
};

/**
 * Per Play session motion controller for wall-jump gun & camera flips (mirrors SlideMotion).
 */
export class WallJumpMotion {
  private lastSeenId = 0;
  private elapsed = 0;
  private active = false;
  private side: WallSide = "left";
  private spinSign: 1 | -1 = 1;
  private chain = 0;

  reset() {
    this.lastSeenId = 0;
    this.elapsed = 0;
    this.active = false;
    this.chain = 0;
  }

  step(
    dt: number,
    event: WallJumpEvent | null,
    fovDeg = 70,
    cfg: WallJumpSettings = WALL_JUMP_DEFAULTS,
  ): WallJumpFrame {
    if (event && event.id !== this.lastSeenId) {
      this.lastSeenId = event.id;
      this.elapsed = 0;
      this.active = true;
      this.side = event.side;
      this.spinSign = event.spinSign;
      this.chain = event.chain;
    }

    if (!this.active) return IDLE_FRAME;

    // One NaN here would stick in `elapsed` and leave the flip active forever.
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    this.elapsed += safeDt;
    const safeFov = finitePositive(fovDeg, 70);
    const gunDur = Math.max(0.1, finitePositive(cfg.flipDuration, WALL_JUMP_DEFAULTS.flipDuration));
    const camDur = Math.max(0.1, finitePositive(cfg.cameraDuration, WALL_JUMP_DEFAULTS.cameraDuration));
    const gunU = this.elapsed / gunDur;
    const camU = this.elapsed / camDur;

    if (gunU >= 1 && camU >= 1) {
      this.active = false;
      return IDLE_FRAME;
    }

    const cam = sampleCameraFlip(camU, this.spinSign, this.side, cfg);
    const gun = sampleGunFlip(gunU, this.spinSign, this.side, safeFov, cfg);

    return {
      active: true,
      gunProgress: clamp(gunU, 0, 1),
      camProgress: clamp(camU, 0, 1),
      side: this.side,
      spinSign: this.spinSign,
      chain: this.chain,
      camRollDeg: cam.rollDeg,
      camPitchDeg: cam.pitchDeg,
      camFovDeg: cam.fovDeg,
      gunRollDeg: gun.gunRollDeg,
      adsRollDeg: gun.adsRollDeg,
      gunPitchDeg: gun.gunPitchDeg,
      gunYawDeg: gun.gunYawDeg,
      orbitX: gun.orbitX,
      orbitY: gun.orbitY,
      orbitZ: gun.orbitZ,
      supportLoose: gun.supportLoose,
      blend: gun.blend,
    };
  }
}

const STORAGE_KEY = "polio.wallJump.v1";

const WJ_VIEW_X = new THREE.Vector3(1, 0, 0);
const WJ_VIEW_Y = new THREE.Vector3(0, 1, 0);
const WJ_VIEW_Z = new THREE.Vector3(0, 0, 1);
/* Scratch for poseWallJumpGun, which runs every frame of a flip. */
const WJ_LOCAL_PIVOT = new THREE.Vector3();
const WJ_WORLD_PIVOT = new THREE.Vector3();
const WJ_AFTER_PIVOT = new THREE.Vector3();

/**
 * Wall-jump gun flip pose (shared by gun.ts & headless tests):
 * - Hipfire: gun lifts off the bottom of the screen, orbits across the FOV and smoothly rotates upside down
 *   around its grip before snapping cleanly upright.
 * - ADS: pivot shifts smoothly onto the sight line (`eyeAt`) and orbital drift drops to 0 so the sights
 *   stay dead-centered on screen while the gun smoothly rotates/inverts with the flip.
 */
export function poseWallJumpGun(
  holder: THREE.Object3D,
  grip: THREE.Vector3,
  eyeAt: THREE.Vector3,
  wj: WallJumpFrame,
  aim: number,
  avail: number,
): number {
  if (!wj.active || avail < 1e-4) return 0;
  const hip = 1 - aim;
  WJ_LOCAL_PIVOT.copy(grip).lerp(eyeAt, aim);
  WJ_WORLD_PIVOT.copy(WJ_LOCAL_PIVOT).applyMatrix4(holder.matrix);
  const rollDeg = THREE.MathUtils.lerp(wj.gunRollDeg, wj.adsRollDeg, aim) * avail;
  const pitchDeg = wj.gunPitchDeg * (hip + aim * 0.15) * avail;
  const yawDeg = wj.gunYawDeg * (hip + aim * 0.1) * avail;
  holder.rotateOnWorldAxis(WJ_VIEW_Z, THREE.MathUtils.degToRad(rollDeg));
  if (Math.abs(pitchDeg) > 1e-4) holder.rotateOnWorldAxis(WJ_VIEW_X, THREE.MathUtils.degToRad(pitchDeg));
  if (Math.abs(yawDeg) > 1e-4) holder.rotateOnWorldAxis(WJ_VIEW_Y, THREE.MathUtils.degToRad(yawDeg));
  holder.updateMatrix();
  WJ_AFTER_PIVOT.copy(WJ_LOCAL_PIVOT).applyMatrix4(holder.matrix);
  holder.position.add(WJ_WORLD_PIVOT.sub(WJ_AFTER_PIVOT));
  holder.position.x += wj.orbitX * hip * avail;
  holder.position.y += wj.orbitY * hip * avail;
  holder.position.z += wj.orbitZ * hip * avail;
  holder.updateMatrix();
  return wj.supportLoose * hip * avail;
}

function sanitize(raw: Partial<WallJumpSettings>): WallJumpSettings {
  const out: WallJumpSettings = { ...WALL_JUMP_DEFAULTS };
  if (typeof raw.enabled === "boolean") out.enabled = raw.enabled;
  if (typeof raw.adsFlipEnabled === "boolean") out.adsFlipEnabled = raw.adsFlipEnabled;
  if (typeof raw.survivalNoFly === "boolean") out.survivalNoFly = raw.survivalNoFly;
  if (typeof raw.reverseRoll === "boolean") out.reverseRoll = raw.reverseRoll;
  if (raw.cameraMode === "quick_whip" || raw.cameraMode === "full_flip" || raw.cameraMode === "gun_only") {
    out.cameraMode = raw.cameraMode;
  }
  if (raw.gunStyle === "invert" || raw.gunStyle === "barrel360" || raw.gunStyle === "whip") {
    out.gunStyle = raw.gunStyle;
  }
  for (const key of Object.keys(WALL_JUMP_RANGES) as (keyof typeof WALL_JUMP_RANGES)[]) {
    const val = raw[key];
    if (typeof val === "number" && Number.isFinite(val)) {
      const [lo, hi] = WALL_JUMP_RANGES[key];
      out[key] = key === "maxChains" ? Math.round(clamp(val, lo, hi)) : clamp(val, lo, hi);
    }
  }
  return out;
}

function loadWallJumpSettings(): WallJumpSettings {
  try {
    if (typeof localStorage === "undefined") return WALL_JUMP_DEFAULTS;
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"));
  } catch {
    return WALL_JUMP_DEFAULTS;
  }
}

type WallJumpStore = WallJumpSettings & {
  /** What J sets himself: live now and saved, that change alone when a sandbox preset lies over his settings. */
  update(patch: Partial<WallJumpSettings>): void;
  /** A sandbox preset's settings: live now, never saved as J's own. */
  override(patch: Partial<WallJumpSettings>): void;
  /** The sandbox is left: J's own settings are live again. */
  clearOverride(): void;
  reset(): void;
};

/** J's own settings while a sandbox preset lies over them. */
let own: WallJumpSettings | null = null;
export const useWallJump = create<WallJumpStore>((set, get) => ({
  ...loadWallJumpSettings(),
  update(patch) {
    const next = sanitize({ ...get(), ...patch });
    if (own) own = sanitize({ ...own, ...patch });
    set(next);
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(own ?? next));
    } catch {
      /* session only */
    }
  },
  override(patch) {
    own ??= sanitize(get());
    set(sanitize({ ...own, ...patch }));
  },
  clearOverride() {
    if (own) set(own);
    own = null;
  },
  reset() {
    get().update(WALL_JUMP_DEFAULTS);
  },
}));
