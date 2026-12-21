/**
 * 👑 DOOM_BOSS_COOP_LAB: the three-phase co-op Doctor Doom boss, as a pure, deterministic, server-authoritative state machine.
 *
 *   Phase 1, The Iron Sovereign (100%–65%): low hover, regal cloak. Every volley picks two targets (left beam on the top threat,
 *     right beam on the next one), shows a 0.6 s green crackle telegraph, then fires two separate air-beams. A beam into iron
 *     cover chips it 30 points; cover at 10% or less breaks, and the next beam goes through into the player.
 *   Phase 2, Mountain-Lift & Implosion (65%–30%): he rips a 7x7x5 chunk of terrain/iron (seeded), cape billowing, with an
 *     internal green implosion timer. Two floating Anchor Nodes hold it up. Break both before the timer runs out and the chunk
 *     implodes on him (big hit, raw underbelly exposed for double damage); otherwise he throws it at the top-threat player.
 *   Phase 3, Monarch Nova Overdrive (30%–0%): a 4 s inward debris pull, then a 1.8 s open-palm vent window. Break both gauntlet
 *     capacitors in that window and he drops into a 5 s grounded punish (2.5x damage). Miss it and the nova detonates: a Green
 *     Lantern shield or standing cover soaks most of it.
 *   The AI partner ("wingman") is an optional bot ally that builds threat and always shoots the anchor/capacitor J is NOT on,
 *   so J can test the two-player break solo.
 *
 * Everything lives in one plain JSON state (`fight.s`), including the random seed, so the server steps it and clients copy it:
 * `exportBossSnapshot` / `applyBossSnapshot` give versioned full or delta snapshots (Fabric server sync), and
 * `DOOM_BOSS_SIM_SPEC` maps the same machine onto Unreal DataAssets, Niagara systems and an AnimBlueprint.
 * No DOM, no three.js: runs in Node.
 */

export const SNAPSHOT_VERSION = 1;
export const PHASE_2_AT = 0.65;
export const PHASE_3_AT = 0.3;
export const COVER_BREAK_AT = 10; // integrity (out of 100) at or below which iron cover breaks
export const COVER_CHIP = 30;
export const TIMINGS = {
  hover: 1.6, telegraph: 0.6, beamFire: 0.8,
  liftRip: 1.2, implosion: 4.0, liftRecover: 2.0, underbelly: 4.0,
  novaPull: 4.0, novaVent: 1.8, stagger: 5.0, novaRecover: 2.5,
  wingmanCooldown: 0.4,
} as const;
export const DAMAGE = {
  beam: 12, chunkThrow: 40, implodeOnDoom: 0.08, nova: 60,
  shieldKeeps: 0.25, coverKeepsNova: 0.4, novaShieldKeeps: 0.15,
  anchorHp: 40, capacitorHp: 30, wingmanShot: 10, wingmanBossShot: 6, wingmanAggroPerSec: 6,
} as const;
export const MULT = { anchoredChunk: 0.25, underbelly: 2, staggered: 2.5 } as const;
export const CHUNK_SIZE: readonly [number, number, number] = [7, 7, 5];

export type BossPhase = 1 | 2 | 3;
export type BossMode =
  | "hover" | "beam_telegraph" | "beam_fire"
  | "lift_rip" | "lift_carry" | "lift_recover"
  | "nova_pull" | "nova_vent" | "staggered" | "nova_recover"
  | "defeated";
export type Cape = "regal_cloak" | "flight_billow";
export type Side = "left" | "right";

export interface BossPlayer { id: string; bot: boolean; hp: number; maxHp: number; shield: boolean; aggro: number; dist: number; down: boolean; coverId: string }
export interface IronCover { id: string; integrity: number; broken: boolean }
export interface AnchorNode { id: "anchor_a" | "anchor_b"; hp: number; alive: boolean }
export interface LiftedChunk { seed: number; size: [number, number, number]; implosionT: number; underbellyExposed: boolean; thrownAt: string | null }
export interface BossState {
  v: number; seed: number; rng: number; tick: number; time: number;
  hp: number; maxHp: number; phase: BossPhase; mode: BossMode; modeT: number;
  cape: Cape; capeBlend: number; hover: number;
  beams: { leftTarget: string | null; rightTarget: string | null; crackle: boolean; firing: boolean };
  chunk: LiftedChunk | null; underbellyT: number;
  anchors: AnchorNode[];
  capacitors: Record<Side, number>; ventOpen: boolean;
  players: BossPlayer[]; cover: IronCover[];
  wingman: boolean; wingmanCd: number; lastHuman: { anchor: AnchorNode["id"] | null; capacitor: Side | null };
  stats: { volleys: number; throws: number; implosions: number; staggers: number; novas: number };
}
export type BossEvent = { t: number; type: string; [k: string]: unknown };
export interface BossOptions { seed?: number; maxHp?: number; players?: string[]; wingman?: boolean; playerHp?: number }

export const WINGMAN_ID = "wingman";

/* ───────── helpers ───────── */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** mulberry32 step: returns [value 0..1, next state]. State is a plain uint32 so it travels in snapshots. */
function rand(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}
export function phaseFor(hp: number, maxHp: number): BossPhase {
  const f = hp / maxHp;
  return f > PHASE_2_AT ? 1 : f > PHASE_3_AT ? 2 : 3;
}

/* ───────── the fight ───────── */
export class DoomBossFight {
  s: BossState;

  constructor(o: BossOptions = {}) {
    const seed = (o.seed ?? 1) >>> 0, maxHp = o.maxHp ?? 1000, hp = o.playerHp ?? 100;
    const names = o.players?.length ? o.players : ["J"];
    this.s = {
      v: SNAPSHOT_VERSION, seed, rng: seed, tick: 0, time: 0,
      hp: maxHp, maxHp, phase: 1, mode: "hover", modeT: 0,
      cape: "regal_cloak", capeBlend: 0, hover: 1.5,
      beams: { leftTarget: null, rightTarget: null, crackle: false, firing: false },
      chunk: null, underbellyT: 0, anchors: [],
      capacitors: { left: DAMAGE.capacitorHp, right: DAMAGE.capacitorHp }, ventOpen: false,
      players: names.map((id, i) => mkPlayer(id, false, hp, 14 + i * 2)),
      cover: names.map((id) => ({ id: `cover_${id}`, integrity: 100, broken: false })),
      wingman: false, wingmanCd: 0, lastHuman: { anchor: null, capacitor: null },
      stats: { volleys: 0, throws: 0, implosions: 0, staggers: 0, novas: 0 },
    };
    if (o.wingman) this.setWingman(true);
  }

  /* ── queries ── */
  get hpFrac() { return this.s.hp / this.s.maxHp; }
  player(id: string) { return this.s.players.find((p) => p.id === id); }
  coverOf(id: string) { const p = this.player(id); return p ? this.s.cover.find((c) => c.id === p.coverId) : undefined; }
  /** Players by threat, highest first (ties: list order, so it stays deterministic). */
  threatOrder(): BossPlayer[] { return this.s.players.filter((p) => !p.down).map((p, i) => ({ p, i })).sort((a, b) => b.p.aggro - a.p.aggro || a.i - b.i).map((x) => x.p); }
  topThreat(): BossPlayer | undefined { return this.threatOrder()[0]; }
  /** What a hit on Doom is multiplied by right now. */
  damageMult(): number {
    const s = this.s;
    if (s.mode === "staggered") return MULT.staggered;
    if (s.underbellyT > 0) return MULT.underbelly;
    if (s.mode === "lift_carry" && s.anchors.some((a) => a.alive)) return MULT.anchoredChunk;
    return 1;
  }

  /* ── controls ── */
  setWingman(on: boolean): BossEvent[] {
    const s = this.s;
    s.wingman = on;
    const has = this.player(WINGMAN_ID);
    if (on && !has) { s.players.push(mkPlayer(WINGMAN_ID, true, 100, 16)); s.cover.push({ id: `cover_${WINGMAN_ID}`, integrity: 100, broken: false }); }
    if (!on && has) { s.players = s.players.filter((p) => p.id !== WINGMAN_ID); s.cover = s.cover.filter((c) => c.id !== `cover_${WINGMAN_ID}`); }
    return [this.ev("wingman", { on })];
  }
  setShield(playerId: string, on: boolean) { const p = this.player(playerId); if (p) p.shield = on; }
  resetCover() { for (const c of this.s.cover) { c.integrity = 100; c.broken = false; } }
  healPlayers() { for (const p of this.s.players) { p.hp = p.maxHp; p.down = false; } }
  /** Jump straight to a phase (test bench): sets HP to the top of that phase and starts its opening move. */
  jumpToPhase(phase: BossPhase): BossEvent[] {
    const s = this.s;
    s.hp = phase === 1 ? s.maxHp : phase === 2 ? s.maxHp * PHASE_2_AT : s.maxHp * PHASE_3_AT;
    return this.enterPhase(phase);
  }

  /** A player hits Doom. A single hit can never skip a whole phase: HP stops at the next phase line. */
  damageBoss(playerId: string, amount: number): BossEvent[] {
    const s = this.s, out: BossEvent[] = [];
    if (s.mode === "defeated" || amount <= 0) return out;
    const dealt = amount * this.damageMult();
    const floor = s.phase === 1 ? s.maxHp * PHASE_2_AT : s.phase === 2 ? s.maxHp * PHASE_3_AT : 0;
    s.hp = Math.max(floor, s.hp - dealt);
    const p = this.player(playerId); if (p) p.aggro += dealt;
    out.push(this.ev("boss_hit", { by: playerId, dealt: r3(dealt), hp: r3(s.hp) }));
    if (s.hp <= 0) { s.hp = 0; this.setMode("defeated"); s.chunk = null; s.anchors = []; out.push(this.ev("defeated", { by: playerId })); return out; }
    const ph = phaseFor(s.hp, s.maxHp);
    if (ph !== s.phase) out.push(...this.enterPhase(ph));
    return out;
  }

  shootAnchor(id: AnchorNode["id"], playerId: string, amount: number = DAMAGE.anchorHp): BossEvent[] {
    const s = this.s, a = s.anchors.find((x) => x.id === id);
    if (!a || !a.alive || s.mode !== "lift_carry") return [];
    const p = this.player(playerId);
    if (p && !p.bot) s.lastHuman.anchor = id;
    if (p) p.aggro += amount * 0.5;
    a.hp = Math.max(0, a.hp - amount);
    const out = [this.ev("anchor_hit", { id, by: playerId, hp: a.hp })];
    if (a.hp <= 0) {
      a.alive = false; out.push(this.ev("anchor_break", { id, by: playerId }));
      if (s.anchors.every((x) => !x.alive)) out.push(...this.implode());
    }
    return out;
  }

  shootCapacitor(side: Side, playerId: string, amount: number = DAMAGE.capacitorHp): BossEvent[] {
    const s = this.s;
    if (!s.ventOpen || s.capacitors[side] <= 0) return [];
    const p = this.player(playerId);
    if (p && !p.bot) s.lastHuman.capacitor = side;
    if (p) p.aggro += amount * 0.5;
    s.capacitors[side] = Math.max(0, s.capacitors[side] - amount);
    const out = [this.ev("capacitor_hit", { side, by: playerId, hp: s.capacitors[side] })];
    if (s.capacitors[side] <= 0) {
      out.push(this.ev("capacitor_break", { side, by: playerId }));
      if (s.capacitors.left <= 0 && s.capacitors.right <= 0) {
        s.ventOpen = false; s.stats.staggers++;
        this.setMode("staggered");
        out.push(this.ev("stagger", { secs: TIMINGS.stagger }));
      }
    }
    return out;
  }

  /** Doom (or a test button) hits a player. Cover is not involved here; a Lantern shield keeps 25%. */
  damagePlayer(playerId: string, amount: number, source = "test"): BossEvent[] {
    const p = this.player(playerId);
    if (!p || p.down) return [];
    const taken = p.shield ? amount * DAMAGE.shieldKeeps : amount;
    p.hp = Math.max(0, p.hp - taken);
    const out = [this.ev("player_hit", { id: p.id, source, taken: r3(taken), shielded: p.shield, hp: r3(p.hp) })];
    if (p.hp <= 0) { p.down = true; out.push(this.ev("player_down", { id: p.id })); }
    return out;
  }

  /* ── the clock ── */
  step(dt: number): BossEvent[] {
    const s = this.s, out: BossEvent[] = [];
    s.tick++; s.time += dt; s.modeT += dt;
    if (s.underbellyT > 0) s.underbellyT = Math.max(0, s.underbellyT - dt);
    this.cape(dt);
    if (s.mode === "defeated") return out;

    switch (s.mode) {
      case "hover":
        if (s.modeT >= TIMINGS.hover - 1e-9) out.push(...this.telegraph());
        break;
      case "beam_telegraph":
        if (s.modeT >= TIMINGS.telegraph - 1e-9) out.push(...this.fireBeams());
        break;
      case "beam_fire":
        if (s.modeT >= TIMINGS.beamFire - 1e-9) { s.beams.firing = false; this.setMode("hover"); }
        break;
      case "lift_rip":
        if (s.modeT >= TIMINGS.liftRip - 1e-9) out.push(...this.carry());
        break;
      case "lift_carry":
        if (s.chunk) {
          s.chunk.implosionT = Math.max(0, s.chunk.implosionT - dt);
          if (s.chunk.implosionT <= 1e-9) out.push(...this.throwChunk());
        }
        break;
      case "lift_recover":
        if (s.modeT >= TIMINGS.liftRecover - 1e-9) out.push(...this.rip());
        break;
      case "nova_pull":
        for (const p of s.players) if (!p.down) p.dist = Math.max(2, p.dist - 1.5 * dt);
        if (s.modeT >= TIMINGS.novaPull - 1e-9) {
          s.ventOpen = true; s.capacitors = { left: DAMAGE.capacitorHp, right: DAMAGE.capacitorHp };
          this.setMode("nova_vent"); out.push(this.ev("vent_open", { secs: TIMINGS.novaVent }));
        }
        break;
      case "nova_vent":
        if (s.modeT >= TIMINGS.novaVent - 1e-9) out.push(...this.detonate());
        break;
      case "staggered":
        if (s.modeT >= TIMINGS.stagger - 1e-9) { this.setMode("nova_recover"); out.push(this.ev("stagger_end", {})); }
        break;
      case "nova_recover":
        if (s.modeT >= TIMINGS.novaRecover - 1e-9) out.push(...this.pull());
        break;
    }
    out.push(...this.wingmanThink(dt));
    return out;
  }

  /* ── phase 1 ── */
  private telegraph(): BossEvent[] {
    const s = this.s, order = this.threatOrder(), first = order[0];
    if (!first) { this.setMode("hover"); return []; }
    s.beams = { leftTarget: first.id, rightTarget: (order[1] ?? first).id, crackle: true, firing: false };
    this.setMode("beam_telegraph");
    return [this.ev("telegraph", { left: s.beams.leftTarget, right: s.beams.rightTarget, secs: TIMINGS.telegraph })];
  }
  private fireBeams(): BossEvent[] {
    const s = this.s, out: BossEvent[] = [];
    s.beams.crackle = false; s.beams.firing = true; s.stats.volleys++;
    this.setMode("beam_fire");
    out.push(this.ev("beam_fire", { left: s.beams.leftTarget, right: s.beams.rightTarget }));
    for (const id of [s.beams.leftTarget, s.beams.rightTarget]) {
      if (!id) continue;
      const c = this.coverOf(id);
      if (c && !c.broken) {
        c.integrity = Math.max(0, c.integrity - COVER_CHIP);
        out.push(this.ev("cover_chip", { id: c.id, integrity: c.integrity }));
        if (c.integrity <= COVER_BREAK_AT) { c.broken = true; out.push(this.ev("cover_break", { id: c.id })); }
      } else out.push(...this.damagePlayer(id, DAMAGE.beam, "air_beam"));
    }
    return out;
  }

  /* ── phase 2 ── */
  private rip(): BossEvent[] {
    const s = this.s;
    const [r, next] = rand(s.rng); s.rng = next;
    s.chunk = { seed: Math.floor(r * 0x7fffffff), size: [...CHUNK_SIZE] as [number, number, number], implosionT: TIMINGS.implosion, underbellyExposed: false, thrownAt: null };
    s.anchors = [];
    this.setMode("lift_rip");
    return [this.ev("lift_rip", { liftedChunkSeed: s.chunk.seed, size: s.chunk.size })];
  }
  private carry(): BossEvent[] {
    const s = this.s;
    if (s.chunk) s.chunk.underbellyExposed = true; // the torn-out bottom shows raw stone/iron while he holds it overhead
    s.anchors = [{ id: "anchor_a", hp: DAMAGE.anchorHp, alive: true }, { id: "anchor_b", hp: DAMAGE.anchorHp, alive: true }];
    this.setMode("lift_carry");
    return [this.ev("anchors_spawn", { ids: s.anchors.map((a) => a.id), implosionT: TIMINGS.implosion })];
  }
  private implode(): BossEvent[] {
    const s = this.s, dmg = s.maxHp * DAMAGE.implodeOnDoom;
    const floor = s.maxHp * PHASE_3_AT;
    s.hp = Math.max(floor, s.hp - dmg);
    s.stats.implosions++; s.underbellyT = TIMINGS.underbelly;
    const seed = s.chunk?.seed ?? 0;
    s.chunk = null; s.anchors = [];
    this.setMode("lift_recover");
    const out = [this.ev("implode", { liftedChunkSeed: seed, dealt: r3(dmg), underbelly: TIMINGS.underbelly })];
    const ph = phaseFor(s.hp, s.maxHp);
    if (ph !== s.phase) out.push(...this.enterPhase(ph));
    return out;
  }
  private throwChunk(): BossEvent[] {
    const s = this.s, target = this.topThreat(), out: BossEvent[] = [];
    s.stats.throws++;
    if (s.chunk) s.chunk.thrownAt = target?.id ?? null;
    out.push(this.ev("throw", { at: target?.id ?? null, liftedChunkSeed: s.chunk?.seed }));
    if (target) {
      const c = this.coverOf(target.id);
      if (c && !c.broken) { c.integrity = 0; c.broken = true; out.push(this.ev("cover_break", { id: c.id, by: "chunk" })); out.push(...this.damagePlayer(target.id, DAMAGE.chunkThrow * 0.5, "chunk")); }
      else out.push(...this.damagePlayer(target.id, DAMAGE.chunkThrow, "chunk"));
    }
    s.chunk = null; s.anchors = [];
    this.setMode("lift_recover");
    return out;
  }

  /* ── phase 3 ── */
  private pull(): BossEvent[] {
    const s = this.s;
    s.ventOpen = false; s.capacitors = { left: DAMAGE.capacitorHp, right: DAMAGE.capacitorHp };
    this.setMode("nova_pull");
    return [this.ev("nova_pull", { secs: TIMINGS.novaPull })];
  }
  private detonate(): BossEvent[] {
    const s = this.s, out: BossEvent[] = [];
    s.ventOpen = false; s.stats.novas++;
    out.push(this.ev("nova_detonate", {}));
    for (const p of s.players) {
      if (p.down) continue;
      const c = this.coverOf(p.id);
      let keep = 1, why = "open";
      if (p.shield) { keep = DAMAGE.novaShieldKeeps; why = "lantern_shield"; }
      else if (c && !c.broken) { keep = DAMAGE.coverKeepsNova; why = "cover"; c.integrity = Math.max(0, c.integrity - COVER_CHIP); if (c.integrity <= COVER_BREAK_AT) { c.broken = true; out.push(this.ev("cover_break", { id: c.id, by: "nova" })); } }
      const taken = DAMAGE.nova * keep;
      p.hp = Math.max(0, p.hp - taken);
      out.push(this.ev("player_hit", { id: p.id, source: "nova", taken: r3(taken), mitigated: why, hp: r3(p.hp) }));
      if (p.hp <= 0) { p.down = true; out.push(this.ev("player_down", { id: p.id })); }
      p.dist = 14;
    }
    this.setMode("nova_recover");
    return out;
  }

  /* ── phase changes ── */
  private enterPhase(ph: BossPhase): BossEvent[] {
    const s = this.s;
    s.phase = ph; s.beams = { leftTarget: null, rightTarget: null, crackle: false, firing: false };
    s.chunk = null; s.anchors = []; s.ventOpen = false;
    const out = [this.ev("phase", { phase: ph, name: PHASE_NAMES[ph] })];
    if (ph === 1) { s.hover = 1.5; this.setMode("hover"); }
    else if (ph === 2) { s.hover = 6; out.push(...this.rip()); }
    else { s.hover = 4; out.push(...this.pull()); }
    return out;
  }
  private setMode(m: BossMode) {
    const s = this.s;
    s.mode = m; s.modeT = 0;
    if (m === "staggered" || m === "defeated") s.hover = 0;
    else if (s.phase === 1) s.hover = 1.5;
    else if (s.phase === 2) s.hover = 6;
    else s.hover = 4;
  }
  /** The cape eases between the regal cloak (low/grounded) and the flight billow (lifting, flying, nova), never snapping. */
  private cape(dt: number) {
    const s = this.s;
    const want = s.mode === "lift_rip" || s.mode === "lift_carry" || s.mode === "nova_pull" || s.mode === "nova_vent" ? 1 : 0;
    s.capeBlend = want > s.capeBlend ? Math.min(want, s.capeBlend + 2 * dt) : Math.max(want, s.capeBlend - 2 * dt);
    s.cape = s.capeBlend >= 0.5 ? "flight_billow" : "regal_cloak";
  }

  /* ── the AI partner ── */
  private wingmanThink(dt: number): BossEvent[] {
    const s = this.s, w = this.player(WINGMAN_ID);
    if (!s.wingman || !w || w.down || s.mode === "defeated") return [];
    w.aggro += DAMAGE.wingmanAggroPerSec * dt;
    s.wingmanCd -= dt;
    if (s.wingmanCd > 1e-9) return [];
    s.wingmanCd = TIMINGS.wingmanCooldown;
    if (s.mode === "lift_carry") {
      const want: AnchorNode["id"] = s.lastHuman.anchor === "anchor_b" ? "anchor_a" : "anchor_b";
      const a = s.anchors.find((x) => x.id === want);
      if (a?.alive) return [this.ev("wingman_shot", { at: want }), ...this.shootAnchor(want, WINGMAN_ID, DAMAGE.wingmanShot)];
      return [];
    }
    if (s.mode === "nova_vent") {
      const want: Side = s.lastHuman.capacitor === "right" ? "left" : "right";
      if (s.capacitors[want] > 0) return [this.ev("wingman_shot", { at: want }), ...this.shootCapacitor(want, WINGMAN_ID, DAMAGE.wingmanShot)];
      return [];
    }
    if (s.mode === "nova_pull") return [];
    return [this.ev("wingman_shot", { at: "doom" }), ...this.damageBoss(WINGMAN_ID, DAMAGE.wingmanBossShot)];
  }

  private ev(type: string, data: Record<string, unknown>): BossEvent { return { t: r3(this.s.time), type, ...data }; }
}

function mkPlayer(id: string, bot: boolean, hp: number, dist: number): BossPlayer {
  return { id, bot, hp, maxHp: hp, shield: false, aggro: 0, dist, down: false, coverId: `cover_${id}` };
}

export const PHASE_NAMES: Record<BossPhase, string> = { 1: "The Iron Sovereign", 2: "Mountain-Lift & Implosion", 3: "Monarch Nova Overdrive" };

/* ───────── multiplayer snapshots ───────── */
export interface BossSnapshot { v: number; tick: number; full: boolean; d: Partial<BossState> }

/**
 * The server's copy of the fight, for clients. With no `base` it is the whole state; with a `base` (the last snapshot the
 * client acknowledged, as a state) only the top-level fields that changed are sent.
 */
export function exportBossSnapshot(fight: DoomBossFight | BossState, base?: BossState | null): BossSnapshot {
  const s = fight instanceof DoomBossFight ? fight.s : fight;
  if (!base) return { v: SNAPSHOT_VERSION, tick: s.tick, full: true, d: clone(s) };
  const d: Record<string, unknown> = {};
  for (const k of Object.keys(s) as (keyof BossState)[]) if (JSON.stringify(s[k]) !== JSON.stringify(base[k])) d[k] = clone(s[k]);
  return { v: SNAPSHOT_VERSION, tick: s.tick, full: false, d: d as Partial<BossState> };
}

/** Copy a snapshot into a client fight. Rejects other versions and stale deltas (older than what it already has). */
export function applyBossSnapshot(fight: DoomBossFight, snap: BossSnapshot | string): { ok: boolean; why?: string } {
  const sn: BossSnapshot = typeof snap === "string" ? JSON.parse(snap) : snap;
  if (!sn || sn.v !== SNAPSHOT_VERSION) return { ok: false, why: `version ${sn?.v} is not ${SNAPSHOT_VERSION}` };
  if (sn.full) { fight.s = clone(sn.d) as BossState; return { ok: true }; }
  if (sn.tick < fight.s.tick) return { ok: false, why: `stale delta (tick ${sn.tick} < ${fight.s.tick})` };
  fight.s = { ...fight.s, ...clone(sn.d) };
  return { ok: true };
}

/* ───────── Unreal / Fabric sim-spec ───────── */
export const DOOM_BOSS_SIM_SPEC = {
  schema: "polio.sim-spec/1",
  entity: "doctor_doom_boss",
  displayName: "Doctor Doom",
  authority: "server",
  tickRate: 20,
  source: "src/features/play/doomBossCoop.ts",
  targets: {
    fabric: { version: "26.3", entity: "polio:doom_boss", syncPacket: "polio:doom_boss_snapshot", snapshotVersion: SNAPSHOT_VERSION },
    unreal: { dataAsset: "DA_DoomBoss", animBlueprint: "ABP_DoomBoss", stateEnum: "EDoomBossMode", replication: "Server → OnRep_BossState" },
  },
  stats: { maxHp: 1000, phase2At: PHASE_2_AT, phase3At: PHASE_3_AT, damage: DAMAGE, multipliers: MULT, timings: TIMINGS },
  phases: [
    { phase: 1, name: PHASE_NAMES[1], hp: [1, PHASE_2_AT], hover: 1.5, cape: "regal_cloak",
      loop: ["hover", "beam_telegraph", "beam_fire"],
      attack: { id: "twin_air_beam", targets: ["leftTarget = top threat", "rightTarget = second threat (or the same one solo)"], telegraph: TIMINGS.telegraph, coverChip: COVER_CHIP, coverBreakAt: COVER_BREAK_AT, damage: DAMAGE.beam } },
    { phase: 2, name: PHASE_NAMES[2], hp: [PHASE_2_AT, PHASE_3_AT], hover: 6, cape: "flight_billow",
      loop: ["lift_rip", "lift_carry", "lift_recover"],
      attack: { id: "mountain_lift", chunk: CHUNK_SIZE, seedField: "liftedChunkSeed", implosionTimer: TIMINGS.implosion, anchors: 2, anchorHp: DAMAGE.anchorHp,
        onBothAnchorsBroken: { implodeOnDoom: DAMAGE.implodeOnDoom, underbellyMult: MULT.underbelly, underbellySecs: TIMINGS.underbelly },
        onTimer: { throwAt: "top threat", damage: DAMAGE.chunkThrow, coverHalves: true }, anchoredDamageMult: MULT.anchoredChunk } },
    { phase: 3, name: PHASE_NAMES[3], hp: [PHASE_3_AT, 0], hover: 4, cape: "flight_billow",
      loop: ["nova_pull", "nova_vent", "staggered | nova_detonate", "nova_recover"],
      attack: { id: "monarch_nova", pull: TIMINGS.novaPull, ventWindow: TIMINGS.novaVent, capacitors: ["left", "right"], capacitorHp: DAMAGE.capacitorHp,
        onBothCapacitors: { mode: "staggered", secs: TIMINGS.stagger, damageMult: MULT.staggered },
        onMiss: { damage: DAMAGE.nova, lanternShieldKeeps: DAMAGE.novaShieldKeeps, coverKeeps: DAMAGE.coverKeepsNova } } },
  ],
  coop: { wingman: { id: WINGMAN_ID, aggroPerSec: DAMAGE.wingmanAggroPerSec, shotCooldown: TIMINGS.wingmanCooldown, rule: "always shoots the anchor/capacitor the human is not on" } },
  niagara: {
    beam_telegraph: "NS_Doom_GreenCrackle", beam_fire: "NS_Doom_TwinAirBeam", cover_chip: "NS_IronChip", cover_break: "NS_IronShatter",
    lift_rip: "NS_Doom_TerrainRip", lift_carry: "NS_Doom_ImplosionCore", anchors_spawn: "NS_Doom_AnchorNode", implode: "NS_Doom_ChunkImplode",
    throw: "NS_Doom_ChunkTrail", nova_pull: "NS_Doom_DebrisInward", vent_open: "NS_Doom_PalmVent", stagger: "NS_Doom_Sparks", nova_detonate: "NS_Doom_MonarchNova",
  },
  anim: {
    states: { hover: "Hover_Regal", beam_telegraph: "Beam_Charge", beam_fire: "Beam_Fire", lift_rip: "Lift_Rip", lift_carry: "Lift_Hold", lift_recover: "Hover_Recover",
      nova_pull: "Nova_Gather", nova_vent: "Nova_OpenPalms", staggered: "Stagger_Grounded", nova_recover: "Hover_Recover", defeated: "Defeated" },
    blends: { cape: { param: "capeBlend", from: "regal_cloak", to: "flight_billow", ratePerSec: 2 }, hover: { param: "hover", units: "blocks" } },
  },
  snapshot: { version: SNAPSHOT_VERSION, delta: "top-level fields changed since the client's last acknowledged state", fields: [
    "v", "seed", "rng", "tick", "time", "hp", "maxHp", "phase", "mode", "modeT", "cape", "capeBlend", "hover", "beams", "chunk", "underbellyT",
    "anchors", "capacitors", "ventOpen", "players", "cover", "wingman", "wingmanCd", "lastHuman", "stats"] },
} as const;
