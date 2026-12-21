/** Arcade tuning. Energy points and effective knockback are independent game values. */
export const MOMENTUM_SIM_SPEC = {
  version: 1,
  axes: "Horizontal X/Z in metres. Map Z to Unreal Y and multiply metres by 100.",
  massKg: { zombie: 78, villager: 65, crawler: 45, brute: 165 },
  rounds: {
    "9mm": { energy: 100, impulse: 48 },
    "5.56": { energy: 165, impulse: 140 },
    "12ga_buck": { energy: 125, impulse: 510 },
    ".338_awm": { energy: 300, impulse: 1260 },
    raygun: { energy: 500, impulse: 900 },
  },
  zones: {
    head: { flesh: 24, bone: 65, lever: 1.35, pose: "head_snap" },
    chest: { flesh: 52, bone: 26, lever: 1, pose: "shoulder_spin" },
    stomach: { flesh: 60, bone: 0, lever: 0.72, pose: "gut_fold" },
    legs: { flesh: 25, bone: 35, lever: 0.22, pose: "leg_buckle" },
  },
  referenceKg: 78,
  launchMps: 2,
  stumbleMps: 1,
  forwardPose: "forward_stumble",
  launchPose: "backward_launch",
  effects: { flesh: "blood", bone: "bone" },
  rules: {
    loss: "min(incoming, (flesh + bone) * sqrt(massKg / referenceKg))",
    impulse: "round.impulse * loss / round.energy * sqrt(incoming / round.energy)",
    velocity: "velocity + unitShot * impulse / massKg",
    pitch: "dot(initialVelocity, unitShot) + impulse * lever / massKg. Negative falls toward shooter.",
    pose: "Legs always buckle. Otherwise launch at pitch >= launchMps, stumble at pitch <= -stumbleMps, else use zone pose.",
    penetration: "Subtract loss and continue in ray order while energy remains.",
    events: "Blood on impact. Bone when loss exceeds scaled flesh cost and zone contains bone.",
  },
} as const;

const spec = MOMENTUM_SIM_SPEC;
export type Caliber = keyof typeof spec.rounds;
export type HitZone = keyof typeof spec.zones;
export type Mob = keyof typeof spec.massKg;
export interface MomentumTarget {
  mob: Mob;
  zone: HitZone;
  vx: number;
  vz: number;
}

function impact(target: MomentumTarget, caliber: Caliber, incoming: number, dx: number, dz: number) {
  const { mob, zone, vx, vz } = target;
  if (!Number.isFinite(vx) || !Number.isFinite(vz)) throw new RangeError("Invalid velocity");
  const mass = spec.massKg[mob];
  const hit = spec.zones[zone];
  const round = spec.rounds[caliber];
  const thickness = Math.sqrt(mass / spec.referenceKg);
  const loss = Math.min(incoming, (hit.flesh + hit.bone) * thickness);
  const residual = incoming - loss;
  const impulse = round.impulse * loss / round.energy * Math.sqrt(incoming / round.energy);
  const delta = impulse / mass;
  // Translation conserves lateral motion. Pitch separately weights the kick by hit height.
  const pitch = vx * dx + vz * dz + delta * hit.lever;
  const fall = pitch < 0 ? "forward" : pitch > 0 ? "backward" : "vertical";
  const pose = zone === "legs" ? spec.zones.legs.pose
    : pitch >= spec.launchMps ? spec.launchPose
    : pitch <= -spec.stumbleMps ? spec.forwardPose : hit.pose;
  const events: (typeof spec.effects)[keyof typeof spec.effects][] = [spec.effects.flesh];
  if (hit.bone && loss > hit.flesh * thickness) events.push(spec.effects.bone);
  return {
    mob, zone, incoming, residual, penetrated: residual > 0, impulse,
    vx: vx + dx * delta, vz: vz + dz * delta, pitch, fall, pose, events,
  } as const;
}

export type MomentumHit = ReturnType<typeof impact>;

/** Supply intersections nearest first. Direction points away from the shooter. */
export function simulateShot(caliber: Caliber, targets: readonly MomentumTarget[], direction = { x: 1, z: 0 }) {
  const length = Math.hypot(direction.x, direction.z);
  if (!length || !Number.isFinite(length)) throw new RangeError("Invalid shot direction");
  let energy: number = spec.rounds[caliber].energy;
  const hits: MomentumHit[] = [];
  for (const target of targets) {
    if (energy <= 0) break;
    const hit = impact(target, caliber, energy, direction.x / length, direction.z / length);
    hits.push(hit);
    energy = hit.residual;
  }
  return hits;
}
