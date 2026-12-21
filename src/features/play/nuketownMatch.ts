export const zones = {
  green_house: { x: 27, y: 30 }, yellow_house: { x: 75, y: 30 },
  cul_de_sac_center: { x: 50, y: 32 }, bus_cover: { x: 45, y: 14 },
  moving_truck: { x: 60, y: 51 }, bunker_lane: { x: 30, y: 57 },
  backyard_spawn_a: { x: 9, y: 30 }, backyard_spawn_b: { x: 91, y: 30 },
} as const;

const walls = {
  green_house: { material: "wood", x: 27, y: 30, half: 9 },
  yellow_house: { material: "drywall", x: 75, y: 30, half: 10 },
  bus_cover: { material: "steel_bus", x: 45, y: 14, half: 8 },
  moving_truck: { material: "wood", x: 60, y: 51, half: 9 },
  bunker_lane: { material: "brick", x: 30, y: 57, half: 6 },
} as const;
export type Wall = keyof typeof walls;
export const wallIds = Object.keys(walls) as Wall[];

// Integrity points per hit, in whole 10% chips.
const damage = {
  M1911: { wood: 10, drywall: 20, steel_bus: 10, brick: 10 },
  AWM: { wood: 40, drywall: 50, steel_bus: 20, brick: 30 },
  Olympia: { wood: 30, drywall: 40, steel_bus: 10, brick: 20 },
  "Porter's X2 Ray Gun": { wood: 60, drywall: 70, steel_bus: 40, brick: 50 },
  "Wunderwaffe DG-2": { wood: 50, drywall: 60, steel_bus: 50, brick: 40 },
} as const;
export type Weapon = keyof typeof damage;
export const weapons = Object.keys(damage) as Weapon[];
export type Point = { x: number; y: number };
export type Team = "A" | "B";
const spawns = [
  { side: "A", name: "West yard", ...zones.backyard_spawn_a },
  { side: "A", name: "West flank", x: 9, y: 56 },
  { side: "B", name: "East yard", ...zones.backyard_spawn_b },
  { side: "B", name: "East flank", x: 91, y: 56 },
] as const;

export const NUKETOWN_SIM_SPEC = {
  version: 1, targets: ["Unreal", "Fabric"], zones, walls, spawns, damage,
  coordinates: { width: 100, height: 68, origin: "top left", x: "right", y: "down", unit: "meter" },
  cover: { axis: "vertical", initial: 100, chip: 10, breachAt: 0, holeHalfHeight: 4 },
  minSpawnDistance: 20, roundMs: 600000, scoreLimit: 75,
  streaks: [{ kills: 3, reward: "Radar" }, { kills: 5, reward: "Resupply" }],
} as const;
const spec = NUKETOWN_SIM_SPEC;
type Player = Point & { id: string; team: Team; weapon: Weapon; streak: number };
export type Match = {
  version: 1; remainingMs: number; score: Record<Team, number>;
  homeA: Team; flips: number; players: [Player, Player, ...Player[]]; integrity: Record<Wall, number>;
};

export function createMatch(): Match {
  return {
    version: spec.version, remainingMs: spec.roundMs, score: { A: 0, B: 0 }, homeA: "A", flips: 0,
    integrity: Object.fromEntries(wallIds.map(id => [id, spec.cover.initial])) as Record<Wall, number>,
    players: [
      { id: "you", team: "A", ...zones.backyard_spawn_a, weapon: "M1911", streak: 0 },
      { id: "rival", team: "B", x: 40, y: 30, weapon: "AWM", streak: 0 },
    ],
  };
}

export function snapshot(m: Match) { return JSON.stringify(m); }
export function restoreMatch(json: string): Match {
  const m: Match = JSON.parse(json);
  if (m.version !== spec.version || !Array.isArray(m.players) || m.players.length < 2 ||
      !m.players.every(p => weapons.includes(p.weapon) && Number.isFinite(p.x) && Number.isFinite(p.y)) ||
      !wallIds.every(id => m.integrity[id] >= 0 && m.integrity[id] <= 100 && m.integrity[id] % 10 === 0))
    throw new Error("Incompatible match snapshot");
  return m;
}

export function hasSight(m: Match, a: Point, b: Point) {
  return !wallIds.some(id => {
    const { x, y, half } = walls[id];
    const hole = m.integrity[id] === 0 ? spec.cover.holeHalfHeight : 0;
    // A ray running along the wall can overlap either remaining segment.
    if (a.x === b.x) {
      if (a.x !== x) return false;
      const low = Math.min(a.y, b.y), high = Math.max(a.y, b.y);
      return low <= y + half && high >= y - half && (low <= y - hole || high >= y + hole);
    }
    const t = (x - a.x) / (b.x - a.x);
    const offset = Math.abs(a.y + t * (b.y - a.y) - y);
    return t >= 0 && t <= 1 && offset <= half && offset >= hole;
  });
}

export function chooseSpawn(m: Match, team: Team) {
  const enemies = m.players.filter(p => p.team !== team);
  const ranked = spawns.map(s => {
    const distance = Math.min(...enemies.map(p => Math.hypot(s.x - p.x, s.y - p.y)));
    const exposed = enemies.filter(p => hasSight(m, p, s)).length;
    const close = distance < spec.minSpawnDistance;
    const flip = (team === "A") !== (s.side === m.homeA);
    return { ...s, distance, exposed, close, flip };
  });
  // Keep the current side while safe. If trapped everywhere, minimize risk.
  return ranked.sort((a, b) => Number(a.close) - Number(b.close) || a.exposed - b.exposed ||
    Number(a.flip) - Number(b.flip) || b.distance - a.distance)[0]!;
}

export type Action =
  | { type: "tick"; ms: number }
  | { type: "equip"; id: string; weapon: Weapon }
  | { type: "move"; id: string; point: Point }
  | { type: "shoot"; id: string; wall: Wall }
  | { type: "spawn"; id: string }
  | { type: "kill"; id: string; victim: string };

export function step(state: Match, action: Action): Match {
  if (!state.remainingMs) return state;
  if (action.type === "tick") {
    if (!Number.isSafeInteger(action.ms) || action.ms < 0) throw new RangeError("Invalid tick");
    return { ...state, remainingMs: Math.max(0, state.remainingMs - action.ms) };
  }
  const m = structuredClone(state);
  const p = m.players.find(v => v.id === action.id);
  if (!p) throw new Error("Unknown player");
  const spawn = (player: Player) => {
    const s = chooseSpawn(m, player.team);
    player.x = s.x;
    player.y = s.y;
    if (s.flip) {
      m.homeA = m.homeA === "A" ? "B" : "A";
      m.flips++;
    }
  };
  switch (action.type) {
    case "equip": p.weapon = action.weapon; break;
    case "move":
      p.x = action.point.x;
      p.y = action.point.y;
      break;
    case "shoot": {
      // Direct range test against the selected panel of cover.
      const id = action.wall;
      m.integrity[id] = Math.max(0, m.integrity[id] - damage[p.weapon][walls[id].material]);
      break;
    }
    case "spawn": spawn(p); break;
    case "kill": {
      const victim = m.players.find(v => v.id === action.victim);
      if (!victim || victim.team === p.team || !hasSight(m, p, victim)) return state;
      p.streak++;
      victim.streak = 0;
      if (++m.score[p.team] >= spec.scoreLimit) m.remainingMs = 0;
      else spawn(victim);
      break;
    }
  }
  return m;
}

export function earnedReward(m: Match, id: string) {
  const player = m.players.find(p => p.id === id);
  return spec.streaks.find(s => s.kills === player?.streak)?.reward;
}

