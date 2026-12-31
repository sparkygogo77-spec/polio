// Fixed 20 Hz authority. Coordinates are blocks, Y up, water at zero.
export const TITANOBOA_SIM_SPEC = {
  id: "TITANOBOA_COOP_BOSS", version: 1, targets: ["Unreal", "Fabric"],
  authority: "server", ticksPerSecond: 20, axes: "XYZ, Y up", units: "blocks",
  spine: { length: 200, width: 20, count: 20, spacing: 10,
    roles: ["head", "neck", ...Array.from({ length: 17 }, (_, i) => "mid" + i), "tail"],
    solver: "project each trailing joint onto a sphere around its leader" },
  hp: 600,
  stalk_submerged: { depth: 18, splash: 320, footstep: 140, approachPerTick: 2, trigger: 24 },
  breach_lunge: { jawTicks: 24, shockRadius: 32, shockDamage: 5, snapRadius: 14, snapDamage: 15 },
  co_op_coil: { ticks: 120, radius: 32, radiansPerTick: 0.09, weakSegments: [3, 9],
    scaleDamage: 100, wingmanInterval: 40, crushDamage: 100, requiresOtherPlayer: true },
  snapshot: { joints: "21 XYZ triples from nose to tail tip", order: "revision ascending" },
} as const;

const { spine, stalk_submerged: hunt, breach_lunge: leap, co_op_coil: coil } = TITANOBOA_SIM_SPEC;
type Point = [number, number, number];
export type BoaPlayer = { id: string; x: number; z: number; hp: number };
const phases = ["stalk_submerged", "breach_lunge", "co_op_coil", "defeated"] as const;
type Phase = typeof phases[number];
type Noise = "footstep" | "splash";
type Signal = { id: string; x: number; z: number; kind: Noise; tick: number };
export interface BoaState {
  tick: number;
  revision: number;
  joints: Point[];
  players: BoaPlayer[];
  phase: Phase;
  age: number;
  hp: number;
  sonar: Signal | null;
  wave: { x: number; z: number; tick: number } | null;
  victim: string | null;
  broken: number;
  wingman: boolean;
  angle: number;
  outcome: "rescued" | "crushed" | "missed" | null;
}

export function createBoa(players: BoaPlayer[] = [
  { id: "J", x: 64, z: 0, hp: 100 }, { id: "Mate", x: 88, z: 28, hp: 100 },
]): BoaState {
  if (new Set(players.map(p => p.id)).size !== players.length) throw Error("Duplicate player ID");
  return {
    tick: 0, revision: 0, players: structuredClone(players),
    joints: Array.from({ length: spine.count + 1 }, (_, i) => [-16 - i * spine.spacing, -hunt.depth, 0]),
    phase: "stalk_submerged", age: 0, hp: TITANOBOA_SIM_SPEC.hp, sonar: null, wave: null,
    victim: null, broken: 0, wingman: false, angle: 0, outcome: null,
  };
}

function distance([x, , z]: Point, p: { x: number; z: number }) {
  return Math.hypot(x - p.x, z - p.z);
}

// Called by the host with the authenticated player's ID and current roster position.
export function hearBoa(s: BoaState, id: string, kind: Noise) {
  const p = s.players.find(p => p.id === id && p.hp > 0);
  if (!p || s.phase !== "stalk_submerged" || distance(s.joints[0]!, p) > hunt[kind]) return false;
  s.sonar = { id, x: p.x, z: p.z, kind, tick: s.tick };
  s.outcome = null;
  s.revision++;
  return true;
}

function follow(joints: Point[], goal: Point, speed: number, center?: BoaPlayer) {
  const [x, y, z] = joints[0]!;
  const dx = goal[0] - x, dy = goal[1] - y, dz = goal[2] - z;
  const dist = Math.hypot(dx, dy, dz);
  const t = dist > 1e-9 ? Math.min(1, speed / dist) : 0;
  joints[0] = [x + t * dx, y + t * dy, z + t * dz];
  // Head travel < one link. Projection moves a follower by at most its
  // leader's travel, so links stay open even on a U-turn. A synced frame can
  // still hold coincident joints: those reopen straight back along -X.
  for (let i = 1; i < joints.length; i++) {
    const [a, b, c] = joints[i - 1]!;
    const [u, v, w] = joints[i]!;
    const linkLen = Math.hypot(u - a, v - b, w - c);
    const k = spine.spacing / linkLen;
    const link: Point = linkLen > 1e-9 ? [k * (u - a), k * (v - b), k * (w - c)] : [-spine.spacing, 0, 0];
    if (center) {
      // Steer toward the next chord of the wrap. Rotate on the constraint
      // sphere and limit travel from the previous tick, including the tail.
      const theta = Math.atan2(c - center.z, a - center.x) - 2 * Math.asin(spine.spacing / (2 * coil.radius));
      const tx = center.x + coil.radius * Math.cos(theta) - a;
      const tz = center.z + coil.radius * Math.sin(theta) - c;
      let low = 0, high = 1;
      for (let n = 0; n < 10; n++) {
        const mix = (low + high) / 2;
        const rx = link[0] * (1 - mix) + tx * mix;
        const ry = link[1] * (1 - mix);
        const rz = link[2] * (1 - mix) + tz * mix;
        const rLen = Math.hypot(rx, ry, rz);
        if (rLen <= 1e-9) { high = mix; continue; }
        const scale = spine.spacing / rLen;
        const candidate: Point = [a + rx * scale, b + ry * scale, c + rz * scale];
        if (Math.hypot(candidate[0] - u, candidate[1] - v, candidate[2] - w) <= 3.5) {
          low = mix;
          joints[i] = candidate;
        } else high = mix;
      }
      if (low) continue;
    }
    joints[i] = [a + link[0], b + link[1], c + link[2]];
  }
}

function release(s: BoaState, outcome: BoaState["outcome"]) {
  s.phase = s.hp ? "stalk_submerged" : "defeated";
  s.age = 0;
  s.sonar = s.victim = null;
  s.outcome = outcome;
}

function shatter(s: BoaState, index: 0 | 1) {
  s.broken |= 1 << index;
  s.hp = Math.max(0, s.hp - coil.scaleDamage);
  if (s.broken === 3 || !s.hp) release(s, "rescued");
  s.revision++;
}

export function hitBoaScale(s: BoaState, by: string, index: 0 | 1) {
  if (s.phase !== "co_op_coil" || by === s.victim || !s.players.some(p => p.id === by && p.hp > 0)
    || (index !== 0 && index !== 1) || (s.broken & (1 << index))) return false;
  shatter(s, index);
  return true;
}

export function setBoaWingman(s: BoaState, enabled: boolean) {
  s.wingman = enabled;
  s.revision++;
}

export function stepBoa(s: BoaState) {
  if (!s.hp) return;
  s.tick++;
  s.revision++;
  s.age++;
  const signal = s.sonar;
  const head = s.joints[0]!;
  if (!signal || s.phase === "stalk_submerged") {
    const orbit = s.tick * 0.014;
    const goal: Point = signal ? [signal.x, -hunt.depth, signal.z]
      : [90 * Math.sin(orbit), -hunt.depth, 56 * Math.cos(orbit)];
    follow(s.joints, goal, hunt.approachPerTick);
    if (signal && distance(s.joints[0]!, signal) <= hunt.trigger && s.joints[0]![1] <= -hunt.depth + 1) {
      s.phase = "breach_lunge";
      s.age = s.broken = 0;
      s.angle = Math.atan2(head[2] - signal.z, head[0] - signal.x);
    }
    return;
  }
  const p = s.players.find(p => p.id === signal.id && p.hp > 0);
  if (s.phase === "breach_lunge") {
    const t = s.age / leap.jawTicks;
    const y = -hunt.depth * (1 - t) + 20 * Math.sin(Math.PI * t);
    follow(s.joints, [signal.x + 12 * Math.cos(s.angle), y, signal.z + 12 * Math.sin(s.angle)], 4);
    if (head[1] < 0 && s.joints[0]![1] >= 0) {
      const [x, , z] = s.joints[0]!;
      s.wave = { x, z, tick: s.tick };
      for (const other of s.players) {
        if (distance(s.joints[0]!, other) <= leap.shockRadius) other.hp = Math.max(0, other.hp - leap.shockDamage);
      }
    }
    if (s.age < leap.jawTicks) return;
    if (!p || !p.hp || distance(s.joints[0]!, p) > leap.snapRadius) return release(s, "missed");
    p.hp = Math.max(0, p.hp - leap.snapDamage);
    if (!p.hp) return release(s, "missed");
    s.victim = p.id;
    s.phase = "co_op_coil";
    s.age = 0;
    return;
  }

  if (!p) return release(s, "missed");
  s.angle += coil.radiansPerTick;
  follow(s.joints, [p.x + coil.radius * Math.cos(s.angle), 0, p.z + coil.radius * Math.sin(s.angle)], 3, p);
  if (s.age >= coil.ticks) {
    p.hp = Math.max(0, p.hp - coil.crushDamage);
    release(s, "crushed");
  } else if (s.wingman && s.age % coil.wingmanInterval === 0) {
    shatter(s, s.broken & 1 ? 1 : 0);
  }
}

// Full independent frames. Flatten the spine without rounding so hosts can
// resume from a JSON frame without accumulating positional drift.
export type BoaSnapshot = Omit<BoaState, "joints"> & { v: number; xyz: number[] };
export function exportBoaSnapshot(s: BoaState): BoaSnapshot {
  const { joints, ...state } = s;
  return { ...structuredClone(state), v: TITANOBOA_SIM_SPEC.version, xyz: joints.flat() };
}

export function applyBoaSnapshot(client: BoaState, frame: BoaSnapshot | string) {
  let snap: BoaSnapshot;
  try { snap = typeof frame === "string" ? JSON.parse(frame) : structuredClone(frame); }
  catch { return false; }
  if (snap?.v !== TITANOBOA_SIM_SPEC.version || !Number.isSafeInteger(snap.revision)
    || snap.revision < client.revision || !Array.isArray(snap.xyz)
    || snap.xyz.length !== (spine.count + 1) * 3
    || !Number.isFinite(snap.hp) || snap.hp < 0
    || !Number.isSafeInteger(snap.tick) || snap.tick < 0
    || !Number.isSafeInteger(snap.age) || snap.age < 0
    || !Number.isFinite(snap.angle) || !phases.includes(snap.phase)
    || !Array.isArray(snap.players)) return false;
  // Index loops, not every(): every() skips the empty slots of a sparse array.
  for (let i = 0; i < snap.xyz.length; i++) if (!Number.isFinite(snap.xyz[i])) return false;
  for (let i = 0; i < snap.players.length; i++) {
    const p = snap.players[i];
    if (!p || typeof p !== "object" || !Number.isFinite(p.x) || !Number.isFinite(p.z)
      || !Number.isFinite(p.hp) || p.hp < 0) return false;
  }
  const { xyz, v, ...state } = snap;
  const joints: Point[] = [];
  for (let i = 0; i < xyz.length; i += 3) joints.push([xyz[i]!, xyz[i + 1]!, xyz[i + 2]!]);
  Object.assign(client, state, { joints });
  return true;
}



