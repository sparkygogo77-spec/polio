/** Deterministic match authority. Positions are map-local blocks, Y up. Advance
 * the clock before dispatching input. Only the host supplies inventories and deaths. */
export type Team = "A" | "B";
export type Point = { x: number; y: number; z: number };
export type SndMapConfig = {
  id: string;
  bounds: { min: Point; max: Point };
  spawns: Record<Team, Point[]>;
  sites: Record<Team, { center: Point; radius: number }>;
};

const teams = ["A", "B"] as const;
const other = (team: Team) => team === "A" ? "B" : "A";
const point = (x: number, z: number): Point => ({ x, y: 0, z });
const line = (x: number, z: number) => [point(x, z), point(x, z - 3), point(x, z + 3)];

// Nuketown follows the match lab's X/Z yard grid. Hijacked uses a local deck
// layout. Translate these anchors to the world's origin when installing a map.
export const SND_MAPS: Record<"nuketown" | "hijacked", SndMapConfig> = {
  nuketown: {
    id: "nuketown",
    bounds: { min: { x: 0, y: -6, z: 0 }, max: { x: 100, y: 20, z: 68 } },
    spawns: { A: line(9, 30), B: line(91, 30) },
    sites: { A: { center: point(52, 18), radius: 4 }, B: { center: point(56, 48), radius: 4 } },
  },
  hijacked: {
    id: "hijacked",
    bounds: { min: { x: 0, y: -8, z: 0 }, max: { x: 116, y: 16, z: 32 } },
    spawns: { A: line(10, 16), B: line(106, 16) },
    sites: { A: { center: point(48, 8), radius: 3 }, B: { center: point(72, 24), radius: 3 } },
  },
};

export type SndRules = {
  teamSize: number; roundsToWin: number; swapEvery: number;
  countdownMs: number; roundMs: number; plantMs: number; defuseMs: number;
  bombMs: number; roundEndMs: number; swapMs: number;
  lockIn: boolean; allowLeave: boolean; leavePenalty: "forfeit" | "lose_stake";
  currencyPerPlayer: number; requireWeapon: boolean;
};
export const DEFAULT_SND_RULES: SndRules = {
  teamSize: 3, roundsToWin: 4, swapEvery: 3,
  countdownMs: 5000, roundMs: 120000, plantMs: 5000, defuseMs: 7500,
  bombMs: 45000, roundEndMs: 3000, swapMs: 3000,
  lockIn: true, allowLeave: true, leavePenalty: "forfeit",
  currencyPerPlayer: 0, requireWeapon: false,
};

const axes = ["x", "y", "z"] as const;
function inside(map: SndMapConfig, p: Point) {
  return axes.every(k => Number.isFinite(p[k]) && p[k] >= map.bounds.min[k] && p[k] <= map.bounds.max[k]);
}
function near(a: Point, b: Point, radius: number) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= radius;
}

export function sndConfigError(map: SndMapConfig, rules: SndRules): string | null {
  if (!map.id.trim()) return "Name the map.";
  if (!axes.every(k => Number.isFinite(map.bounds.min[k]) && Number.isFinite(map.bounds.max[k])
    && map.bounds.min[k] < map.bounds.max[k])) return "Each minimum must be below its maximum.";
  for (const key of ["teamSize", "roundsToWin", "swapEvery", "countdownMs", "roundMs", "plantMs",
    "defuseMs", "bombMs", "roundEndMs", "swapMs"] as const) {
    if (!Number.isSafeInteger(rules[key]) || rules[key] <= 0) return "Use positive whole team sizes, rounds and milliseconds.";
  }
  if (rules.plantMs >= rules.roundMs || rules.defuseMs >= rules.bombMs) return "Allow time to finish planting and defusing.";
  if (!Number.isSafeInteger(rules.currencyPerPlayer) || rules.currencyPerPlayer < 0 ||
    !Number.isSafeInteger(rules.currencyPerPlayer * 2 * rules.teamSize)) return "Use a whole, non-negative currency stake within range.";
  const used: Point[] = [];
  for (const side of teams) {
    if (map.spawns[side].length < rules.teamSize) return `Place at least ${rules.teamSize} spawns on side ${side}.`;
    for (const p of map.spawns[side]) {
      if (!inside(map, p)) return `Move side ${side} spawns inside the boundary.`;
      if (used.some(q => near(p, q, 0))) return "Give each spawn its own position.";
      used.push(p);
    }
    const { center, radius } = map.sites[side];
    if (!inside(map, center) || !Number.isFinite(radius) || radius <= 0) return `Check site ${side} center and radius.`;
  }
  return null;
}

export type WeaponStake = { instanceId: string; gunId: string; camoId: string; attachments: string[] };
export type WagerStake = { playerId: string; currency: number; weapon: WeaponStake | null };
export type SndEntry = {
  id: string; team: Team; currency: number; inventory: WeaponStake[];
  wagerWeaponId?: string;
};
type Player = SndEntry & { alive: boolean; left: boolean; position: Point };
type Hold = { kind: "plant" | "defuse"; id: string; site: Team; remainingMs: number };
type Bomb =
  | { kind: "carried"; id: string }
  | { kind: "dropped"; position: Point }
  | { kind: "planted"; position: Point; site: Team };
export type SndMatch = {
  version: 1; map: SndMapConfig; rules: SndRules; players: Player[];
  phase: "lobby" | "countdown" | "live" | "planted" | "round_end" | "side_swap" | "match_end";
  round: number; remainingMs: number; attacking: Team; score: Record<Team, number>;
  bomb: Bomb | null; hold: Hold | null;
  lastRound: { winner: Team; reason: "elimination" | "timeout" | "defused" | "exploded" } | null;
  winner: Team | null; forfeitedBy: string | null;
  escrow: WagerStake[]; payouts: WagerStake[];
};

export type SndAction =
  | { type: "join"; player: SndEntry }
  | { type: "start" }
  | { type: "tick"; ms: number }
  | { type: "move"; id: string; position: Point }
  | { type: "plant"; id: string; site: Team }
  | { type: "defuse" | "cancel" | "pickup" | "eliminate" | "leave" | "disconnect"; id: string };

export function createSndMatch(map = SND_MAPS.nuketown, overrides: Partial<SndRules> = {}, roster: SndEntry[] = []): SndMatch {
  const rules = { ...DEFAULT_SND_RULES, ...overrides };
  const error = sndConfigError(map, rules);
  if (error) throw new RangeError(error);
  const m: SndMatch = {
    version: 1, map: structuredClone(map), rules, players: [], phase: "lobby", round: 0, remainingMs: 0,
    attacking: "A", score: { A: 0, B: 0 }, bomb: null, hold: null, lastRound: null,
    winner: null, forfeitedBy: null, escrow: [], payouts: [],
  };
  for (const entry of roster) join(m, entry);
  return m;
}

function join(m: SndMatch, entry: SndEntry) {
  const slot = m.players.filter(p => p.team === entry.team).length;
  if (!teams.includes(entry.team) || slot >= m.rules.teamSize || !entry.id.trim() ||
    m.players.some(p => p.id === entry.id)) throw new Error("Invalid or duplicate player, or team full");
  if (!Number.isSafeInteger(entry.currency) || entry.currency < 0) throw new Error("Invalid balance");
  const ids = new Set(m.players.flatMap(p => p.inventory.map(w => w.instanceId)));
  for (const w of entry.inventory) {
    if (!w.instanceId.trim() || ids.has(w.instanceId) || !w.gunId.trim() || !w.camoId.trim() ||
      !w.attachments.every(a => a.trim())) throw new Error("Invalid or duplicate weapon");
    ids.add(w.instanceId);
  }
  m.players.push({ ...structuredClone(entry), alive: false, left: false, position: { ...m.map.spawns[entry.team][slot]! } });
}

function start(m: SndMatch) {
  if (m.players.length !== 2 * m.rules.teamSize) throw new Error("Fill both teams before starting");
  const { currencyPerPlayer: currency, requireWeapon } = m.rules;
  for (const p of m.players) {
    if (p.currency < currency || !Number.isSafeInteger(p.currency - currency + currency * m.players.length))
      throw new Error("Insufficient funds or payout outside balance range");
    const index = p.inventory.findIndex(w => w.instanceId === p.wagerWeaponId);
    if (requireWeapon && index < 0) throw new Error("Select an owned weapon for escrow");
    p.currency -= currency;
    const weapon = requireWeapon ? p.inventory.splice(index, 1)[0]! : null;
    if (currency || weapon) m.escrow.push({ playerId: p.id, currency, weapon });
  }
  countdown(m);
}

// Stable lobby order gets any remainder and distributes whole weapon instances.
// One payout record per currency share or gun. A finished match ignores further input.
function finish(m: SndMatch, winner: Team) {
  m.phase = "match_end";
  m.remainingMs = 0;
  m.winner = winner;
  m.hold = m.bomb = null;
  const side = m.players.filter(p => p.team === winner), here = side.filter(p => !p.left);
  // Every winner gone: they won it all the same, so they are paid.
  const recipients = here.length ? here : side;
  const total = m.escrow.reduce((sum, s) => sum + s.currency, 0);
  recipients.forEach((p, i) => {
    const currency = Math.floor(total / recipients.length) + Number(i < total % recipients.length);
    p.currency += currency;
    if (currency) m.payouts.push({ playerId: p.id, currency, weapon: null });
  });
  let i = 0;
  for (const { weapon } of m.escrow) {
    if (!weapon) continue;
    const p = recipients[i++ % recipients.length]!;
    p.inventory.push(weapon);
    m.payouts.push({ playerId: p.id, currency: 0, weapon: structuredClone(weapon) });
  }
  m.escrow = [];
}

function countdown(m: SndMatch) {
  m.round++;
  m.phase = "countdown";
  m.remainingMs = m.rules.countdownMs;
  const slots = { A: 0, B: 0 };
  for (const p of m.players) {
    p.alive = !p.left;
    const side = p.team === m.attacking ? "A" : "B";
    p.position = { ...m.map.spawns[side][slots[side]++]! };
  }
  const carrier = m.players.find(p => p.alive && p.team === m.attacking)!;
  m.bomb = { kind: "carried", id: carrier.id };
}

function endRound(m: SndMatch, winner: Team, reason: NonNullable<SndMatch["lastRound"]>["reason"]) {
  m.score[winner]++;
  m.lastRound = { winner, reason };
  m.hold = m.bomb = null;
  m.phase = "round_end";
  m.remainingMs = m.rules.roundEndMs;
}

function expire(m: SndMatch) {
  switch (m.phase) {
    case "countdown":
      m.phase = "live";
      m.remainingMs = m.rules.roundMs;
      break;
    case "live": endRound(m, other(m.attacking), "timeout"); break;
    case "planted": endRound(m, m.attacking, "exploded"); break;
    case "round_end": {
      const winner = m.lastRound!.winner;
      if (m.score[winner] >= m.rules.roundsToWin) finish(m, winner);
      else if (m.round % m.rules.swapEvery === 0) {
        m.attacking = other(m.attacking);
        m.phase = "side_swap";
        m.remainingMs = m.rules.swapMs;
      } else countdown(m);
      break;
    }
    case "side_swap": countdown(m); break;
  }
}

function advance(m: SndMatch, ms: number) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw new RangeError("Invalid tick");
  // Consume each deadline in order, including leftover time after planting.
  // The round/fuse wins exact ties with the hold.
  while (ms > 0 && m.remainingMs > 0) {
    const delta = Math.min(ms, m.remainingMs, m.hold?.remainingMs ?? Infinity);
    ms -= delta;
    m.remainingMs -= delta;
    if (m.hold) m.hold.remainingMs -= delta;
    if (!m.remainingMs) expire(m);
    else if (m.hold?.remainingMs === 0) {
      const { kind, id, site } = m.hold;
      m.hold = null;
      if (kind === "defuse") endRound(m, other(m.attacking), "defused");
      else {
        m.bomb = { kind: "planted", site, position: { ...m.players.find(p => p.id === id)!.position } };
        m.phase = "planted";
        m.remainingMs = m.rules.bombMs;
      }
    }
  }
}

function removeFromRound(m: SndMatch, p: Player) {
  p.alive = false;
  if (m.hold?.id === p.id) m.hold = null;
  if (m.bomb?.kind === "carried" && m.bomb.id === p.id) m.bomb = { kind: "dropped", position: { ...p.position } };
  // Once planted the attackers can still win from beyond the grave.
  if ((m.phase === "live" || m.phase === "countdown" || (m.phase === "planted" && p.team !== m.attacking)) &&
    !m.players.some(q => q.team === p.team && q.alive)) endRound(m, other(p.team), "elimination");
}

export function stepSnd(state: SndMatch, action: SndAction): SndMatch {
  if (state.phase === "match_end") return state;
  const m = structuredClone(state);
  if (action.type === "tick") {
    advance(m, action.ms);
    return m;
  }
  if (action.type === "join" || action.type === "start") {
    if (m.phase !== "lobby") return state;
    if (action.type === "join") join(m, action.player);
    else start(m);
    return m;
  }
  const p = m.players.find(q => q.id === action.id);
  if (!p || p.left) return state;
  if (action.type === "leave" || action.type === "disconnect") {
    if (m.phase === "lobby") {
      m.players = m.players.filter(q => q !== p);
      return m;
    }
    if (action.type === "leave" && !m.rules.allowLeave) return state;
    const decided = teams.find(team => m.score[team] >= m.rules.roundsToWin);
    p.left = true;
    removeFromRound(m, p);
    if (m.rules.leavePenalty === "forfeit" || !m.players.some(q => q.team === p.team && !q.left)) {
      // Leaving after the deciding round is no forfeit: that round stands.
      if (!decided) m.forfeitedBy = p.id;
      finish(m, decided ?? other(p.team));
    }
    return m;
  }
  if (!p.alive || (m.phase !== "live" && m.phase !== "planted")) return state;
  const bomb = m.bomb;
  switch (action.type) {
    case "move":
      if (!axes.every(k => Number.isFinite(action.position[k])) || (m.rules.lockIn && !inside(m.map, action.position))) return state;
      if (m.hold?.id === p.id && !near(p.position, action.position, 0)) m.hold = null;
      p.position = { ...action.position };
      break;
    case "eliminate": removeFromRound(m, p); break;
    case "pickup":
      if (p.team === m.attacking && bomb?.kind === "dropped" && near(p.position, bomb.position, 2))
        m.bomb = { kind: "carried", id: p.id };
      break;
    case "plant": {
      const site = m.map.sites[action.site];
      if (!m.hold && bomb?.kind === "carried" && bomb.id === p.id && site && near(p.position, site.center, site.radius))
        m.hold = { kind: "plant", id: p.id, site: action.site, remainingMs: m.rules.plantMs };
      break;
    }
    case "defuse":
      if (!m.hold && p.team !== m.attacking && bomb?.kind === "planted" && near(p.position, bomb.position, 2))
        m.hold = { kind: "defuse", id: p.id, site: bomb.site, remainingMs: m.rules.defuseMs };
      break;
    case "cancel":
      if (m.hold?.id === p.id) m.hold = null;
      break;
  }
  return m;
}
