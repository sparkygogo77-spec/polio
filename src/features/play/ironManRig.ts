export type Body = "player" | "armor_stand";
export type Piece = "helmet" | "chest" | "pauldrons" | "arms" | "legs" | "boots";
// Half-open bounds in model pixels, origin at player neck, Y down.
// Neutral armor attachment surfaces, before decorative inflation or bone rotation.
export type Box = [x: number, y: number, z: number, width: number, height: number, depth: number];
export type Fit = Record<Piece, Box[]>;

function pair(x: number, y: number, height: number): Box[] {
  return [[-x - 4, y, -2, 4, height, 4], [x, y, -2, 4, height, 4]];
}

export function fitArmor(body: Body): Fit {
  // ArmorStandArmorModel moves head down and legs up. Trim the shared
  // torso at both seams and snap fractional leg pivots to +/-2.
  const inset = body === "armor_stand" ? 1 : 0;
  return {
    helmet: [[-4, inset - 8, -4, 8, 8, 8]],
    chest: [[-4, inset, -2, 8, 12 - 2 * inset, 4]],
    pauldrons: pair(4, 0, 3),
    arms: pair(4, 3, 9),
    legs: pair(0, 12 - inset, 8),
    boots: pair(0, 20 - inset, 4),
  };
}

// Indexed own-property checks: every() and forEach() skip holes, so a sparse box would pass.
function snappedBox(box: unknown): box is Box {
  if (!Array.isArray(box) || box.length !== 6) return false;
  for (let i = 0; i < 6; i++) {
    if (!Object.hasOwn(box, i) || !Number.isSafeInteger(box[i])) return false;
  }
  return true;
}

// Independent face constraints catch incorrect dimensions as well as translations.
export function validateArmorFit(body: Body, fit = fitArmor(body)) {
  const [neck, hip] = body === "player" ? [0, 12] as const : [1, 11] as const;
  const bands = {
    helmet: [neck - 8, neck], chest: [neck, hip], pauldrons: [0, 3],
    arms: [3, 12], legs: [hip, hip + 8], boots: [hip + 8, hip + 12],
  } as const;
  const violations: string[] = [];
  for (const piece of Object.keys(bands) as Piece[]) {
    const [top, bottom] = bands[piece];
    const outer = piece === "arms" || piece === "pauldrons";
    const edges = outer ? [-8, 4] : piece === "legs" || piece === "boots" ? [-4, 0] : [-4];
    const depth = piece === "helmet" ? 4 : 2;
    const boxes = fit[piece];
    if (!Array.isArray(boxes) || boxes.length !== edges.length) {
      violations.push(piece + " missing or extra part");
      continue;
    }
    for (let i = 0; i < edges.length; i++) {
      const left = edges[i]!;
      const box = Object.hasOwn(boxes, i) ? boxes[i] : undefined;
      if (!snappedBox(box)) {
        violations.push(piece + " off grid");
        continue;
      }
      const [x, y, z, w, h, d] = box;
      const errors = [x - left, y - top, z + depth, left + 8 / edges.length - x - w,
        bottom - y - h, depth - z - d];
      if (errors.some(n => n > 0)) violations.push(piece + " gap");
      if (errors.some(n => n < 0)) violations.push(piece + " clip");
    }
  }
  return { valid: violations.length === 0, violations };
}

// Shoulder pitch measured forward from hanging. Last channels drive paired jets.
const poses = {
  ground: [0, 0, 0, 0, 0],
  hover: [-12, -12, .45, .3, .3],
  boost: [-38, -38, 1, 1, 1],
  fire_left: [90, -18, .55, 0, .4],
  fire_right: [-18, 90, .55, .4, 0],
  dual_fire: [90, 90, .65, 0, 0],
} as const;
export type Pose = keyof typeof poses;
const palm = {
  insetPx: .5, radiusPx: 1.15, beamWidthPx: .65, chipFraction: .1,
  idle: .16, charged: .85, peak: 1, color: "#d5faff",
};
const timing = { hz: 60, blend: 24, brace: 5, charge: 36, fire: 6, cooldown: 24 };
export const IRON_MAN_SIM_SPEC = {
  version: 1, modelPixelsPerBlock: 16, axes: "neck origin, +Y down, -Z forward",
  units: { Unreal: "6.25 cm/px", Fabric: "0.0625 blocks/px" },
  box: "x y z width height depth", player: fitArmor("player"), armor_stand: fitArmor("armor_stand"),
  channels: ["leftDeg", "rightDeg", "bootJets", "leftJet", "rightJet"],
  poses, timing, palm, interpolation: "smoothstep", recoilDeg: 6,
  authority: "server", slots: [1, 2],
} as const;

const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
type Phase = "idle" | "charge" | "fire" | "cooldown";
export function repulsorCurve(phase: Phase, progress = 0) {
  const t = smooth(Number.isFinite(progress) ? progress : 0);
  const intensity = {
    idle: palm.idle, charge: palm.idle + (palm.charged - palm.idle) * t,
    fire: palm.peak, cooldown: palm.peak - (palm.peak - palm.idle) * t,
  }[phase];
  return {
    intensity, insetPx: palm.insetPx, radiusPx: palm.radiusPx,
    beamWidthPx: phase === "fire" ? palm.beamWidthPx : 0,
    sparkKick: phase === "fire" ? 1 - t : 0,
  };
}

export interface SuitSnapshot {
  version: 1;
  slot: 1 | 2;
  tick: number;
  pose: Pose;
  from: number[];
  blend: number;
  phase: Phase;
  elapsed: number;
  queued: boolean;
  brace: number;
  unibeam: boolean;
}
export function createSuit(slot: 1 | 2 = 1): SuitSnapshot {
  return { version: 1, slot, tick: 0, pose: "ground", from: [...poses.ground],
    blend: timing.blend, phase: "idle", elapsed: 0, queued: false, brace: 0, unibeam: false };
}
export function exportSuitSnapshot(s: SuitSnapshot): SuitSnapshot {
  return { ...s, from: [...s.from] };
}

// Only feed this receiver packets from the authenticated server channel.
export function applySuitSnapshot(current: SuitSnapshot, packet: SuitSnapshot | null | undefined) {
  if (!packet || typeof packet !== "object") return current;
  if (packet.version !== 1 || packet.slot !== current.slot || packet.tick <= current.tick ||
      !Number.isSafeInteger(packet.tick) || !Object.hasOwn(poses, packet.pose) ||
      !Array.isArray(packet.from) || packet.from.length !== 5 ||
      !Array.from(packet.from).every((v, i) => Number.isFinite(v) &&
        (i < 2 ? v >= -38 && v <= 96 : v >= 0 && v <= 1)) ||
      !Number.isInteger(packet.blend) || packet.blend < 0 || packet.blend > timing.blend ||
      !["idle", "charge", "fire", "cooldown"].includes(packet.phase) ||
      !Number.isInteger(packet.elapsed) || packet.elapsed < 0 ||
      packet.elapsed > (packet.phase === "idle" ? 0 : timing[packet.phase]) ||
      !Number.isInteger(packet.brace) || packet.brace < 0 || packet.brace > timing.brace ||
      (packet.queued && packet.phase !== "charge") ||
      typeof packet.queued !== "boolean" || typeof packet.unibeam !== "boolean") return current;
  return exportSuitSnapshot(packet);
}

export function sampleSuit(s: SuitSnapshot) {
  const t = smooth(s.blend / timing.blend);
  const channel = (i: number) => s.from[i]! * (1 - t) + poses[s.pose][i]! * t;
  const progress = s.phase === "idle" ? 0 : s.elapsed / timing[s.phase];
  const active = repulsorCurve(s.phase, progress);
  const idle = repulsorCurve("idle");
  const left = s.pose === "dual_fire" || s.pose === "fire_left";
  const right = s.pose === "dual_fire" || s.pose === "fire_right";
  const kick = s.phase === "fire" ? IRON_MAN_SIM_SPEC.recoilDeg * Math.sin(Math.PI * progress) : 0;
  return {
    leftDeg: channel(0) + (left ? kick : 0), rightDeg: channel(1) + (right ? kick : 0),
    bootJets: channel(2), leftJet: channel(3), rightJet: channel(4),
    left: left ? active : idle, right: right ? active : idle,
    charge: s.phase === "charge" ? progress : 0,
    chestBurst: s.unibeam && s.phase === "fire",
  };
}

export interface SuitInput { pose?: Pose; charge?: boolean; fire?: boolean; unibeam?: boolean }

// One fixed server tick. Consume damage once per trigger here, never on render or packet receipt.
export function stepSuit(previous: SuitSnapshot, input: SuitInput = {}) {
  const s = exportSuitSnapshot(previous);
  s.tick++;
  if (input.pose && Object.hasOwn(poses, input.pose) && input.pose !== s.pose &&
      s.phase !== "fire" && s.phase !== "cooldown") {
    const v = sampleSuit(previous);
    s.from = [v.leftDeg, v.rightDeg, v.bootJets, v.leftJet, v.rightJet];
    s.pose = input.pose;
    s.blend = 0;
    s.phase = "idle";
    s.elapsed = 0;
    s.queued = s.unibeam = false;
    s.brace = 0;
  }
  s.blend = Math.min(timing.blend, s.blend + 1);
  let blockDamage = 0;
  if (s.phase === "fire" || s.phase === "cooldown") {
    if (++s.elapsed >= timing[s.phase]) {
      s.phase = s.phase === "fire" ? "cooldown" : "idle";
      s.elapsed = 0;
      s.unibeam = false;
    }
  } else if (s.pose.includes("fire")) {
    if (input.charge || input.fire) s.phase = "charge";
    if (input.fire) {
      s.queued = true;
      s.unibeam = s.pose === "dual_fire" && !!input.unibeam;
    }
    if (s.phase === "charge") s.elapsed = Math.min(timing.charge, s.elapsed + 1);
    if (s.queued && s.elapsed === timing.charge && s.blend === timing.blend && ++s.brace > timing.brace) {
      s.brace = 0;
      s.phase = "fire";
      s.elapsed = 0;
      s.queued = false;
      blockDamage = palm.chipFraction;
    }
  }
  return { state: s, blockDamage };
}
