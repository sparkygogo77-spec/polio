/**
 * 🧙 WIZARD_SKILL_TREE_AND_COOP_SPELLS: J's "wizard tree skills you can level up sorcery spells".
 *
 * Pure, Node-testable, server-authoritative wizard progression + spell casting:
 *   - 3 branches × 6 nodes (3 tiers, prerequisites, level gates, up to 3 ranks each);
 *   - XP curve → levels → skill points, unlock/rank-up, free respec (full refund);
 *   - hotbar casting with mana, mana regen and cooldowns, stepped at 20 ticks a second;
 *   - co-op Green Lantern synergy: when an ALLY channels the emerald beam near you, Ward Dome and Shatter Lance hit harder
 *     (Lantern Resonance raises the boost further);
 *   - Soul Reveal exposes undercover MIB agents (they can't be targeted or splashed until revealed);
 *   - full + delta snapshots for multiplayer (export on the server, apply on clients) and WIZARD_SIM_SPEC for Fabric 26.3 /
 *     Unreal. Glyphs are plain geometric shapes (triangle, square, hexagon, octagon, ring) — never 5-sided.
 */

export type Branch = "aegis" | "arcane" | "hex";
export type Tier = 1 | 2 | 3;
export type SpellEffect =
  | "ward" | "link" | "reflect" | "heal_pulse" | "resonance" | "sanctum"
  | "bolts" | "chain" | "gravity" | "nova" | "lance" | "meteor"
  | "blind" | "silence" | "decoy" | "snare" | "reveal" | "blink";

/** Geometric arcane glyph. sides: 0 = ring/circle, else a regular polygon. Never 5 (no stars, no pentagrams). */
export interface Glyph { shape: "ring" | "triangle" | "square" | "hexagon" | "octagon" | "diamond" | "lattice"; sides: 0 | 3 | 4 | 6 | 8; rings: number; color: string }

export interface SpellDef {
  mana: number;
  cooldown: number; // seconds at rank 1
  power: number; // damage / shield hp / heal at rank 1
  duration: number; // seconds (statuses, wards)
  radius: number; // blocks
  needsTarget: boolean;
}

export interface SkillNode {
  id: string;
  name: string;
  branch: Branch;
  tier: Tier;
  kind: "active" | "passive";
  effect: SpellEffect;
  requires: string[];
  maxRank: number;
  cost: number; // skill points per rank
  minLevel: number;
  blurb: string;
  glyph: Glyph;
  spell?: SpellDef;
}

export const TICK_RATE = 20;
export const MAX_LEVEL = 30;
export const HOTBAR_SLOTS = 6;
export const TIER_LEVEL: Record<Tier, number> = { 1: 1, 2: 4, 3: 8 };
export const LANTERN_LINK = { base: 1.5, perResonance: 0.25, range: 12, drainPerSec: 4 };
export const REVEAL_DAMAGE_MULT = 1.25;
export const BRANCH_NAMES: Record<Branch, string> = { aegis: "Aegis (co-op wards)", arcane: "Pyro / Arcane (sorcery)", hex: "Hex & Sight (control)" };
export const BRANCH_COLORS: Record<Branch, string> = { aegis: "#7dff8a", arcane: "#ff9a4a", hex: "#b58cff" };

const g = (shape: Glyph["shape"], rings: number, color: string): Glyph => ({
  shape, rings, color,
  sides: shape === "ring" ? 0 : shape === "triangle" ? 3 : shape === "square" || shape === "diamond" ? 4 : shape === "hexagon" || shape === "lattice" ? 6 : 8,
});
const sp = (mana: number, cooldown: number, power: number, duration: number, radius: number, needsTarget: boolean): SpellDef =>
  ({ mana, cooldown, power, duration, radius, needsTarget });

const A = BRANCH_COLORS.aegis, P = BRANCH_COLORS.arcane, H = BRANCH_COLORS.hex;

export const SKILL_NODES: SkillNode[] = [
  // ── Aegis: co-op wards ──
  { id: "ward_dome", name: "Ward Dome", branch: "aegis", tier: 1, kind: "active", effect: "ward", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "Shield dome on you and allies nearby. Lantern-linked: stronger.", glyph: g("hexagon", 2, A), spell: sp(30, 12, 120, 8, 4, false) },
  { id: "ally_link", name: "Ally Link", branch: "aegis", tier: 1, kind: "passive", effect: "link", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "+20% mana regen per rank while an ally is within 10 blocks.", glyph: g("ring", 2, A) },
  { id: "spell_reflect", name: "Spell Reflect", branch: "aegis", tier: 2, kind: "active", effect: "reflect", requires: ["ward_dome"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "For a few seconds, hits on you bounce back at the attacker.", glyph: g("diamond", 1, A), spell: sp(25, 15, 0.6, 3, 0, false) },
  { id: "bastion_pulse", name: "Bastion Pulse", branch: "aegis", tier: 2, kind: "active", effect: "heal_pulse", requires: ["ally_link"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "Heals you and every ally in range.", glyph: g("square", 2, A), spell: sp(35, 18, 40, 0, 8, false) },
  { id: "lantern_resonance", name: "Lantern Resonance", branch: "aegis", tier: 3, kind: "passive", effect: "resonance", requires: ["spell_reflect", "bastion_pulse"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "+0.25 Lantern-link boost per rank.", glyph: g("octagon", 3, A) },
  { id: "sanctum", name: "Sanctum", branch: "aegis", tier: 3, kind: "active", effect: "sanctum", requires: ["bastion_pulse"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "Big ward + heal on the whole team.", glyph: g("lattice", 3, A), spell: sp(60, 45, 80, 10, 10, false) },

  // ── Pyro / Arcane: sorcery offense ──
  { id: "bolt_volley", name: "Bolt Volley", branch: "arcane", tier: 1, kind: "active", effect: "bolts", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "Three quick bolts at one target.", glyph: g("triangle", 1, P), spell: sp(10, 1.5, 12, 0, 0, true) },
  { id: "chain_arc", name: "Chain Arc", branch: "arcane", tier: 1, kind: "active", effect: "chain", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "Lightning that jumps to 2 more enemies (60% each jump).", glyph: g("diamond", 2, P), spell: sp(18, 4, 30, 0, 6, true) },
  { id: "gravity_well", name: "Gravity Well", branch: "arcane", tier: 2, kind: "active", effect: "gravity", requires: ["chain_arc"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "Drags enemies together and roots them briefly.", glyph: g("ring", 3, P), spell: sp(25, 12, 10, 2, 8, false) },
  { id: "ember_nova", name: "Ember Nova", branch: "arcane", tier: 2, kind: "active", effect: "nova", requires: ["bolt_volley"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "Fire burst around you.", glyph: g("octagon", 1, P), spell: sp(30, 10, 35, 0, 5, false) },
  { id: "shatter_lance", name: "Shatter Lance", branch: "arcane", tier: 3, kind: "active", effect: "lance", requires: ["ember_nova"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "One huge piercing lance. Lantern-linked: stronger.", glyph: g("triangle", 3, P), spell: sp(45, 14, 140, 0, 0, true) },
  { id: "meteor_sigil", name: "Meteor Sigil", branch: "arcane", tier: 3, kind: "active", effect: "meteor", requires: ["gravity_well", "ember_nova"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "Meteor on a target area.", glyph: g("square", 3, P), spell: sp(70, 30, 90, 0, 6, true) },

  // ── Hex & Sight: control / counter-MIB ──
  { id: "blind_haze", name: "Blind Haze", branch: "hex", tier: 1, kind: "active", effect: "blind", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "Blinds enemies around the target.", glyph: g("ring", 1, H), spell: sp(15, 8, 0, 4, 5, true) },
  { id: "silence_pulse", name: "Silence Pulse", branch: "hex", tier: 1, kind: "active", effect: "silence", requires: [], maxRank: 3, cost: 1, minLevel: 1,
    blurb: "Enemies near you can't use abilities.", glyph: g("square", 1, H), spell: sp(20, 12, 0, 3, 6, false) },
  { id: "decoy_echo", name: "Decoy Echo", branch: "hex", tier: 2, kind: "active", effect: "decoy", requires: ["blind_haze"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "A copy of you that draws enemy attention.", glyph: g("hexagon", 1, H), spell: sp(20, 14, 60, 6, 0, false) },
  { id: "time_snare", name: "Time Snare", branch: "hex", tier: 2, kind: "active", effect: "snare", requires: ["silence_pulse"], maxRank: 3, cost: 1, minLevel: 4,
    blurb: "Slows one target to a crawl.", glyph: g("octagon", 2, H), spell: sp(25, 12, 0.2, 4, 0, true) },
  { id: "soul_reveal", name: "Soul Reveal", branch: "hex", tier: 3, kind: "active", effect: "reveal", requires: ["time_snare"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "Exposes undercover MIB agents nearby; they take +25% damage.", glyph: g("lattice", 2, H), spell: sp(35, 20, 0, 10, 16, false) },
  { id: "rift_step", name: "Rift Step", branch: "hex", tier: 3, kind: "active", effect: "blink", requires: ["decoy_echo"], maxRank: 3, cost: 2, minLevel: 8,
    blurb: "Blink up to 8 blocks toward a point.", glyph: g("diamond", 3, H), spell: sp(20, 6, 8, 0, 0, false) },
];

export const NODE_BY_ID: Record<string, SkillNode> = Object.fromEntries(SKILL_NODES.map((n) => [n.id, n]));

/* ───────── progression maths ───────── */
export const xpToNext = (level: number): number => (level >= MAX_LEVEL ? Infinity : Math.round(80 * level ** 1.5));
export const maxManaFor = (level: number): number => 100 + 8 * (level - 1);
export const rankPower = (base: number, rank: number): number => base * (1 + 0.25 * (Math.max(1, rank) - 1));
export const rankCooldown = (base: number, rank: number): number => base * (1 - 0.1 * (Math.max(1, rank) - 1));
export const BASE_MANA_REGEN = 5; // per second

/* ───────── state ───────── */
export interface Caster {
  id: string; x: number; z: number;
  hp: number; maxHp: number;
  level: number; xp: number; points: number;
  ranks: Record<string, number>;
  hotbar: (string | null)[];
  mana: number; maxMana: number;
  cooldowns: Record<string, number>;
  wardHp: number; wardT: number; reflectT: number; snareT: number;
  ringCharge: number; channeling: boolean;
  respecs: number;
  rev: number;
}
export type TargetKind = "mob" | "mib_agent";
export interface Target {
  id: string; kind: TargetKind; x: number; z: number;
  hp: number; maxHp: number; xpValue: number;
  undercover: boolean; revealedT: number;
  blindT: number; silenceT: number; snareT: number;
  dead: boolean;
  rev: number;
}
export interface Decoy { id: string; owner: string; x: number; z: number; hp: number; t: number }
export interface CastRecord { seq: number; tick: number; caster: string; spell: string; target: string | null; rank: number; lantern: boolean }
export interface WizardState {
  tick: number; seq: number;
  casters: Caster[]; targets: Target[]; decoys: Decoy[];
  castLog: CastRecord[];
}
export type WizardEvent = { type: string; [k: string]: unknown };
export type CastFail = "unknown" | "no_caster" | "locked" | "passive" | "cooldown" | "no_mana" | "no_target" | "hidden" | "dead_target";
export interface CastResult { ok: boolean; reason?: CastFail; events: WizardEvent[] }
export type UnlockFail = "unknown" | "no_caster" | "max_rank" | "level" | "prereq" | "points";
export interface UnlockResult { ok: boolean; reason?: UnlockFail; missing?: string[] }
export interface CastOpts { targetId?: string; x?: number; z?: number }

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function newCaster(id: string, opts: Partial<Pick<Caster, "x" | "z" | "level" | "ringCharge">> = {}): Caster {
  const level = Math.min(MAX_LEVEL, Math.max(1, opts.level ?? 1));
  return {
    id, x: opts.x ?? 0, z: opts.z ?? 0, hp: 100, maxHp: 100,
    level, xp: 0, points: level, // 1 point at level 1, +1 per level
    ranks: {}, hotbar: Array(HOTBAR_SLOTS).fill(null), mana: maxManaFor(level), maxMana: maxManaFor(level), cooldowns: {},
    wardHp: 0, wardT: 0, reflectT: 0, snareT: 0, ringCharge: opts.ringCharge ?? 100, channeling: false, respecs: 0, rev: 0,
  };
}
export function newTarget(id: string, kind: TargetKind, x: number, z: number, opts: Partial<Pick<Target, "hp" | "undercover" | "xpValue">> = {}): Target {
  const hp = opts.hp ?? (kind === "mib_agent" ? 150 : 80);
  return {
    id, kind, x, z, hp, maxHp: hp, xpValue: opts.xpValue ?? (kind === "mib_agent" ? 120 : 40),
    undercover: opts.undercover ?? kind === "mib_agent", revealedT: 0, blindT: 0, silenceT: 0, snareT: 0, dead: false, rev: 0,
  };
}

export const isHidden = (t: Target) => t.undercover && t.revealedT <= 0;
export const spentPoints = (c: Caster) => Object.entries(c.ranks).reduce((s, [id, r]) => s + r * (NODE_BY_ID[id]?.cost ?? 0), 0);

/* ───────── the sim ───────── */
export class WizardSim {
  s: WizardState;
  constructor(init?: { casters?: Caster[]; targets?: Target[] }) {
    this.s = { tick: 0, seq: 0, casters: init?.casters ?? [], targets: init?.targets ?? [], decoys: [], castLog: [] };
  }

  /* bookkeeping for deltas: every mutation bumps seq and stamps what it touched */
  private bump() { this.s.seq++; }
  private touch(e: { rev: number }) { e.rev = this.s.seq; }

  caster(id: string) { return this.s.casters.find((c) => c.id === id); }
  target(id: string) { return this.s.targets.find((t) => t.id === id); }

  addCaster(c: Caster) { this.bump(); this.s.casters = this.s.casters.filter((x) => x.id !== c.id).concat(c); this.touch(c); return c; }
  addTarget(t: Target) { this.bump(); this.s.targets = this.s.targets.filter((x) => x.id !== t.id).concat(t); this.touch(t); return t; }

  /* ── XP / levels ── */
  addXp(id: string, amount: number): WizardEvent[] {
    const c = this.caster(id); if (!c || amount <= 0) return [];
    this.bump(); this.touch(c);
    const ev: WizardEvent[] = [];
    c.xp += amount;
    while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
      c.xp -= xpToNext(c.level);
      c.level++; c.points++;
      c.maxMana = maxManaFor(c.level); c.mana = c.maxMana;
      ev.push({ type: "level_up", id, level: c.level, points: c.points });
    }
    if (c.level >= MAX_LEVEL) c.xp = 0;
    return ev;
  }

  /* ── unlocks ── */
  canUnlock(id: string, nodeId: string): UnlockResult {
    const c = this.caster(id); if (!c) return { ok: false, reason: "no_caster" };
    const n = NODE_BY_ID[nodeId]; if (!n) return { ok: false, reason: "unknown" };
    const rank = c.ranks[nodeId] ?? 0;
    if (rank >= n.maxRank) return { ok: false, reason: "max_rank" };
    const missing = n.requires.filter((r) => !((c.ranks[r] ?? 0) > 0));
    if (missing.length) return { ok: false, reason: "prereq", missing };
    if (c.level < n.minLevel) return { ok: false, reason: "level" };
    if (c.points < n.cost) return { ok: false, reason: "points" };
    return { ok: true };
  }
  unlock(id: string, nodeId: string): UnlockResult & { events: WizardEvent[] } {
    const r = this.canUnlock(id, nodeId);
    if (!r.ok) return { ...r, events: [] };
    const c = this.caster(id)!, n = NODE_BY_ID[nodeId]!;
    this.bump(); this.touch(c);
    c.points -= n.cost;
    c.ranks[nodeId] = (c.ranks[nodeId] ?? 0) + 1;
    if (n.kind === "active" && !c.hotbar.includes(nodeId)) {
      const slot = c.hotbar.indexOf(null);
      if (slot >= 0) c.hotbar[slot] = nodeId;
    }
    return { ok: true, events: [{ type: "unlock", id, node: nodeId, rank: c.ranks[nodeId] }] };
  }
  respec(id: string): WizardEvent[] {
    const c = this.caster(id); if (!c) return [];
    this.bump(); this.touch(c);
    const refund = spentPoints(c);
    c.points += refund; c.ranks = {}; c.hotbar = Array(HOTBAR_SLOTS).fill(null); c.respecs++;
    // cooldowns stay: respec can't be used to dodge them
    return [{ type: "respec", id, refund, points: c.points }];
  }
  setHotbar(id: string, slot: number, nodeId: string | null): boolean {
    const c = this.caster(id); if (!c || slot < 0 || slot >= HOTBAR_SLOTS) return false;
    if (nodeId !== null) { const n = NODE_BY_ID[nodeId]; if (!n || n.kind !== "active" || !((c.ranks[nodeId] ?? 0) > 0)) return false; }
    this.bump(); this.touch(c);
    c.hotbar = c.hotbar.map((h) => (h === nodeId ? null : h));
    c.hotbar[slot] = nodeId;
    return true;
  }

  /* ── co-op Lantern synergy ── */
  setChanneling(id: string, on: boolean) {
    const c = this.caster(id); if (!c) return;
    this.bump(); this.touch(c);
    c.channeling = on && c.ringCharge > 0;
  }
  /** The ally channelling an emerald beam within range, if any (never yourself). */
  lanternAlly(id: string): Caster | undefined {
    const c = this.caster(id); if (!c) return undefined;
    return this.s.casters.find((a) => a.id !== id && a.channeling && a.ringCharge > 0 && dist(a, c) <= LANTERN_LINK.range);
  }
  lanternMult(id: string): number {
    const c = this.caster(id); if (!c || !this.lanternAlly(id)) return 1;
    return LANTERN_LINK.base + LANTERN_LINK.perResonance * (c.ranks.lantern_resonance ?? 0);
  }

  /* ── combat helpers ── */
  private hitTarget(c: Caster, t: Target, dmg: number, spell: string, ev: WizardEvent[]) {
    if (t.dead) return;
    const amount = round3(dmg * (t.undercover && t.revealedT > 0 ? REVEAL_DAMAGE_MULT : 1));
    t.hp = Math.max(0, round3(t.hp - amount)); this.touch(t);
    ev.push({ type: "hit", id: t.id, by: c.id, spell, amount });
    if (t.hp <= 0) {
      t.dead = true;
      ev.push({ type: "kill", id: t.id, by: c.id, xp: t.xpValue });
      ev.push(...this.addXpInner(c, t.xpValue));
    }
  }
  private addXpInner(c: Caster, amount: number): WizardEvent[] {
    const before = this.s.seq; const out = this.addXp(c.id, amount); this.s.seq = before; this.touch(c); return out;
  }
  private visibleNear(p: { x: number; z: number }, r: number) {
    return this.s.targets.filter((t) => !t.dead && !isHidden(t) && dist(t, p) <= r);
  }

  /** Enemy hits a player: Spell Reflect bounces it, then the ward soaks, then HP. */
  damageCaster(id: string, amount: number, fromTargetId?: string): WizardEvent[] {
    const c = this.caster(id); if (!c || amount <= 0) return [];
    this.bump(); this.touch(c);
    const ev: WizardEvent[] = [];
    const from = fromTargetId ? this.target(fromTargetId) : undefined;
    if (c.reflectT > 0 && from && !from.dead) {
      const r = c.ranks.spell_reflect ?? 1;
      const back = round3(amount * rankPower(NODE_BY_ID.spell_reflect?.spell?.power ?? 0.6, r));
      ev.push({ type: "reflect", id, to: from.id, amount: back });
      this.hitTarget(c, from, back, "spell_reflect", ev);
      return ev;
    }
    let left = amount;
    if (c.wardHp > 0) { const soak = Math.min(c.wardHp, left); c.wardHp = round3(c.wardHp - soak); left = round3(left - soak); ev.push({ type: "ward_soak", id, amount: soak }); }
    if (left > 0) { c.hp = Math.max(0, round3(c.hp - left)); ev.push({ type: "player_hit", id, amount: left }); }
    return ev;
  }

  /* ── casting ── */
  castSlot(id: string, slot: number, opts: CastOpts = {}): CastResult {
    const c = this.caster(id); if (!c) return { ok: false, reason: "no_caster", events: [] };
    const nodeId = c.hotbar[slot]; if (!nodeId) return { ok: false, reason: "locked", events: [] };
    return this.cast(id, nodeId, opts);
  }
  cast(id: string, nodeId: string, opts: CastOpts = {}): CastResult {
    const c = this.caster(id); if (!c) return { ok: false, reason: "no_caster", events: [] };
    const n = NODE_BY_ID[nodeId]; if (!n) return { ok: false, reason: "unknown", events: [] };
    const rank = c.ranks[nodeId] ?? 0;
    if (rank <= 0) return { ok: false, reason: "locked", events: [] };
    if (n.kind !== "active" || !n.spell) return { ok: false, reason: "passive", events: [] };
    if ((c.cooldowns[nodeId] ?? 0) > 0) return { ok: false, reason: "cooldown", events: [] };
    const s = n.spell;
    if (c.mana < s.mana) return { ok: false, reason: "no_mana", events: [] };
    let t: Target | undefined;
    if (s.needsTarget) {
      t = opts.targetId ? this.target(opts.targetId) : undefined;
      if (!t) return { ok: false, reason: "no_target", events: [] };
      if (t.dead) return { ok: false, reason: "dead_target", events: [] };
      if (isHidden(t)) return { ok: false, reason: "hidden", events: [] };
    }

    this.bump(); this.touch(c);
    c.mana = round3(c.mana - s.mana);
    c.cooldowns[nodeId] = round3(rankCooldown(s.cooldown, rank));
    const power = rankPower(s.power, rank);
    const mult = this.lanternMult(id);
    const lantern = mult > 1 && (n.effect === "ward" || n.effect === "lance");
    const ev: WizardEvent[] = [{ type: "cast", id, spell: nodeId, rank, target: t?.id ?? null, lantern }];
    const allies = (r: number) => this.s.casters.filter((a) => dist(a, c) <= r);

    switch (n.effect) {
      case "ward": {
        const hp = round3(power * (lantern ? mult : 1));
        for (const a of allies(s.radius)) { a.wardHp = Math.max(a.wardHp, hp); a.wardT = s.duration; this.touch(a); ev.push({ type: "ward", id: a.id, hp }); }
        break;
      }
      case "reflect": c.reflectT = s.duration; ev.push({ type: "reflect_up", id, t: s.duration }); break;
      case "heal_pulse":
        for (const a of allies(s.radius)) { a.hp = Math.min(a.maxHp, round3(a.hp + power)); this.touch(a); ev.push({ type: "heal", id: a.id, amount: power }); }
        break;
      case "sanctum":
        for (const a of allies(s.radius)) {
          a.hp = Math.min(a.maxHp, round3(a.hp + power)); a.wardHp = Math.max(a.wardHp, power); a.wardT = s.duration; this.touch(a);
          ev.push({ type: "heal", id: a.id, amount: power }, { type: "ward", id: a.id, hp: power });
        }
        break;
      case "bolts": for (let i = 0; i < 3; i++) this.hitTarget(c, t!, power, nodeId, ev); break;
      case "chain": {
        const hit = new Set<string>(); let cur: Target | undefined = t; let dmg = power;
        for (let j = 0; j < 3 && cur; j++) {
          this.hitTarget(c, cur, dmg, nodeId, ev); hit.add(cur.id); dmg *= 0.6;
          const from: Target = cur;
          cur = this.visibleNear(from, s.radius).filter((x) => !hit.has(x.id)).sort((a, b) => dist(a, from) - dist(b, from))[0];
        }
        break;
      }
      case "gravity": {
        const centre = t ?? (opts.x !== undefined && opts.z !== undefined ? { x: opts.x, z: opts.z } : c);
        for (const x of this.visibleNear(centre, s.radius)) {
          const d = dist(x, centre), pull = Math.min(3, d);
          if (d > 0) { x.x = round3(x.x + ((centre.x - x.x) / d) * pull); x.z = round3(x.z + ((centre.z - x.z) / d) * pull); }
          x.snareT = Math.max(x.snareT, s.duration); this.touch(x);
          this.hitTarget(c, x, power, nodeId, ev);
        }
        break;
      }
      case "nova": for (const x of this.visibleNear(c, s.radius)) this.hitTarget(c, x, power, nodeId, ev); break;
      case "lance": this.hitTarget(c, t!, power * (lantern ? mult : 1), nodeId, ev); break;
      case "meteor": for (const x of this.visibleNear(t!, s.radius)) this.hitTarget(c, x, power, nodeId, ev); break;
      case "blind": for (const x of this.visibleNear(t!, s.radius)) { x.blindT = Math.max(x.blindT, s.duration); this.touch(x); ev.push({ type: "blind", id: x.id }); } break;
      case "silence": for (const x of this.visibleNear(c, s.radius)) { x.silenceT = Math.max(x.silenceT, s.duration); this.touch(x); ev.push({ type: "silence", id: x.id }); } break;
      case "decoy": {
        const d: Decoy = { id: `decoy_${c.id}_${this.s.seq}`, owner: c.id, x: c.x + 1.5, z: c.z, hp: power, t: s.duration };
        this.s.decoys.push(d); ev.push({ type: "decoy", id: d.id, owner: c.id });
        break;
      }
      case "snare": t!.snareT = Math.max(t!.snareT, s.duration); this.touch(t!); ev.push({ type: "snare", id: t!.id, speed: s.power }); break;
      case "reveal": {
        const dur = rankPower(s.duration, rank);
        for (const x of this.s.targets) {
          if (x.dead || !x.undercover || dist(x, c) > s.radius) continue;
          const wasHidden = x.revealedT <= 0;
          x.revealedT = Math.max(x.revealedT, dur); this.touch(x);
          ev.push({ type: "reveal", id: x.id, kind: x.kind, t: dur, fresh: wasHidden });
        }
        break;
      }
      case "blink": {
        const to = t ?? (opts.x !== undefined && opts.z !== undefined ? { x: opts.x, z: opts.z } : { x: c.x + 1, z: c.z });
        const d = dist(c, to), step = Math.min(power, d);
        if (d > 0) { c.x = round3(c.x + ((to.x - c.x) / d) * step); c.z = round3(c.z + ((to.z - c.z) / d) * step); }
        c.snareT = 0;
        ev.push({ type: "blink", id, x: c.x, z: c.z });
        break;
      }
      default: break;
    }
    this.s.castLog.push({ seq: this.s.seq, tick: this.s.tick, caster: id, spell: nodeId, target: t?.id ?? null, rank, lantern });
    if (this.s.castLog.length > 32) this.s.castLog.splice(0, this.s.castLog.length - 32);
    return { ok: true, events: ev };
  }

  /* ── time ── */
  step(dt = 1 / TICK_RATE): WizardEvent[] {
    this.bump(); this.s.tick++;
    const ev: WizardEvent[] = [];
    const dec = (v: number) => Math.max(0, round3(v - dt));
    for (const c of this.s.casters) {
      let changed = false;
      if (c.mana < c.maxMana) {
        const allyNear = this.s.casters.some((a) => a.id !== c.id && dist(a, c) <= 10);
        const regen = BASE_MANA_REGEN * (1 + (allyNear ? 0.2 * (c.ranks.ally_link ?? 0) : 0));
        c.mana = Math.min(c.maxMana, round3(c.mana + regen * dt)); changed = true;
      }
      for (const [k, v] of Object.entries(c.cooldowns)) { const left = dec(v); if (left <= 0) delete c.cooldowns[k]; else c.cooldowns[k] = left; changed = true; }
      if (c.wardT > 0) { c.wardT = dec(c.wardT); if (c.wardT <= 0) { c.wardHp = 0; ev.push({ type: "ward_end", id: c.id }); } changed = true; }
      if (c.reflectT > 0) { c.reflectT = dec(c.reflectT); changed = true; }
      if (c.snareT > 0) { c.snareT = dec(c.snareT); changed = true; }
      if (c.channeling) {
        c.ringCharge = Math.max(0, round3(c.ringCharge - LANTERN_LINK.drainPerSec * dt)); changed = true;
        if (c.ringCharge <= 0) { c.channeling = false; ev.push({ type: "ring_empty", id: c.id }); }
      }
      if (changed) this.touch(c);
    }
    for (const t of this.s.targets) {
      if (t.dead) continue;
      let changed = false;
      for (const k of ["revealedT", "blindT", "silenceT", "snareT"] as const) if (t[k] > 0) { t[k] = dec(t[k]); changed = true; }
      if (changed) this.touch(t);
    }
    for (const d of this.s.decoys) d.t = dec(d.t);
    this.s.decoys = this.s.decoys.filter((d) => d.t > 0 && d.hp > 0);
    return ev;
  }
}

/* ───────── multiplayer snapshots ───────── */
export const WIZARD_SNAPSHOT_VERSION = 1;
export interface WizardFullSnapshot { v: number; kind: "full"; seq: number; tick: number; state: WizardState }
export interface WizardDeltaSnapshot {
  v: number; kind: "delta"; fromSeq: number; seq: number; tick: number;
  casters: Caster[]; targets: Target[]; decoys: Decoy[]; casts: CastRecord[];
}
export type WizardSnapshot = WizardFullSnapshot | WizardDeltaSnapshot;

/** Server side. No `sinceSeq` → full snapshot; with it → only what changed after that seq. */
export function exportWizardSnapshot(sim: WizardSim, sinceSeq?: number): WizardSnapshot {
  const s = sim.s;
  if (sinceSeq === undefined) return { v: WIZARD_SNAPSHOT_VERSION, kind: "full", seq: s.seq, tick: s.tick, state: clone(s) };
  return {
    v: WIZARD_SNAPSHOT_VERSION, kind: "delta", fromSeq: sinceSeq, seq: s.seq, tick: s.tick,
    casters: clone(s.casters.filter((c) => c.rev > sinceSeq)),
    targets: clone(s.targets.filter((t) => t.rev > sinceSeq)),
    decoys: clone(s.decoys),
    casts: clone(s.castLog.filter((r) => r.seq > sinceSeq)),
  };
}

/** Client side. Refuses foreign versions, stale snapshots and deltas that skip over seqs this client never saw. */
export function applyWizardSnapshot(sim: WizardSim, snap: WizardSnapshot): { ok: boolean; reason?: "version" | "stale" | "gap" | "bad" } {
  if (!snap || typeof snap !== "object") return { ok: false, reason: "bad" };
  if (snap.v !== WIZARD_SNAPSHOT_VERSION) return { ok: false, reason: "version" };
  if (snap.kind === "full") {
    if (snap.seq < sim.s.seq) return { ok: false, reason: "stale" };
    sim.s = clone(snap.state);
    return { ok: true };
  }
  if (snap.kind !== "delta") return { ok: false, reason: "bad" };
  if (snap.seq <= sim.s.seq) return { ok: false, reason: "stale" };
  if (snap.fromSeq > sim.s.seq) return { ok: false, reason: "gap" };
  const merge = <T extends { id: string }>(into: T[], from: T[]) => {
    for (const e of from) { const i = into.findIndex((x) => x.id === e.id); if (i >= 0) into[i] = clone(e); else into.push(clone(e)); }
  };
  merge(sim.s.casters, snap.casters);
  merge(sim.s.targets, snap.targets);
  sim.s.decoys = clone(snap.decoys);
  const known = new Set(sim.s.castLog.map((r) => r.seq));
  sim.s.castLog.push(...clone(snap.casts.filter((r) => !known.has(r.seq))));
  if (sim.s.castLog.length > 32) sim.s.castLog.splice(0, sim.s.castLog.length - 32);
  sim.s.seq = snap.seq; sim.s.tick = snap.tick;
  return { ok: true };
}

/* ───────── Fabric 26.3 / Unreal export spec ───────── */
const pascal = (id: string) => id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");

export const WIZARD_SIM_SPEC = {
  name: "WIZARD_SKILL_TREE_AND_COOP_SPELLS",
  version: WIZARD_SNAPSHOT_VERSION,
  tickRate: TICK_RATE,
  authority: "server",
  progression: { maxLevel: MAX_LEVEL, xpToNext: "round(80 * level^1.5)", pointsPerLevel: 1, startPoints: 1, maxMana: "100 + 8*(level-1)", manaRegenPerSec: BASE_MANA_REGEN, tierLevel: TIER_LEVEL, rankPower: "+25% per rank", rankCooldown: "-10% per rank", respec: "free, full refund, cooldowns kept" },
  lanternLink: { ...LANTERN_LINK, boosts: ["ward_dome", "shatter_lance"], rule: "an ALLY (not you) channelling the emerald beam within range; Lantern Resonance adds per rank" },
  counterMib: { spell: "soul_reveal", rule: "undercover MIB agents can't be targeted or splashed until revealed; revealed take x" + REVEAL_DAMAGE_MULT },
  glyphRule: "geometric only: ring / triangle / square / diamond / hexagon / octagon / lattice. Polygon sides are 0, 3, 4, 6 or 8 — never 5.",
  fabric: {
    minecraft: "26.3",
    modid: "lantern",
    packets: [
      { id: "lantern:wizard_unlock_c2s", dir: "c2s", fields: ["nodeId:string"] },
      { id: "lantern:wizard_respec_c2s", dir: "c2s", fields: [] },
      { id: "lantern:wizard_hotbar_c2s", dir: "c2s", fields: ["slot:varint", "nodeId:string?"] },
      { id: "lantern:wizard_cast_c2s", dir: "c2s", fields: ["nodeId:string", "targetEntityId:varint?", "x:double?", "z:double?"] },
      { id: "lantern:wizard_channel_c2s", dir: "c2s", fields: ["on:bool"] },
      { id: "lantern:wizard_snapshot_s2c", dir: "s2c", fields: ["v:varint", "seq:varint", "tick:varint", "state:nbt"] },
      { id: "lantern:wizard_delta_s2c", dir: "s2c", fields: ["v:varint", "fromSeq:varint", "seq:varint", "tick:varint", "casters:nbt[]", "targets:nbt[]", "decoys:nbt[]", "casts:nbt[]"] },
      { id: "lantern:wizard_xp_s2c", dir: "s2c", fields: ["level:varint", "xp:varint", "points:varint"] },
    ],
    attachment: "lantern:wizard_progress (persistent player data attachment)",
  },
  unreal: {
    skillTreeAsset: "DA_WizardSkillTree",
    gameplayAbilityPrefix: "GA_Wizard_",
    nodes: SKILL_NODES.map((n) => ({
      id: n.id, name: n.name, branch: n.branch, tier: n.tier, kind: n.kind, requires: n.requires, maxRank: n.maxRank, cost: n.cost, minLevel: n.minLevel,
      dataAsset: `DA_Spell_${pascal(n.id)}`,
      niagara: n.kind === "active" ? `NS_Wizard_${pascal(n.id)}` : null,
      animMontage: n.kind === "active" ? `AM_Wizard_Cast_${pascal(n.id)}` : null,
      gameplayTag: `Wizard.${pascal(n.branch)}.${pascal(n.id)}`,
      glyph: n.glyph,
      spell: n.spell ?? null,
    })),
    animBlueprint: { abp: "ABP_Wizard", slots: ["UpperBody.Cast", "FullBody.Channel"], tags: ["Wizard.State.Casting", "Wizard.State.Channeling", "Wizard.State.Snared"] },
    replication: { snapshot: "Multicast_WizardSnapshot (reliable)", delta: "Multicast_WizardDelta (unreliable, seq-ordered, gap → request full)", cast: "Server_CastSpell (reliable)" },
  },
};
