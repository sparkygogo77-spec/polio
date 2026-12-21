/**
 * 📖 LANTERN_STORY_CAMPAIGN: the whole Lantern Ring story, Earth → Moon → Doom, as one deterministic, server-authoritative
 * co-op state machine (no clocks, no randomness: the same calls always give the same state).
 *
 *   Act 1 — Ring Awakening            find the ring, Ring Lab calibration, test emerald shield + beam
 *   Act 2 — Village Threat & MIB      survive the town alarm, expose the MIB agents OR team up with the Knight / Wizard, extract
 *   Act 3 — Ascent to the Moon        Lantern Flight bubble OR 2-seat Apollo Lander retro-burn, then the 0.22G Stalker ridge ambush
 *   Act 4 — Monolith Crater Defense   co-op channel the beam into the Monolith while repelling Stalker waves → Doom coordinates
 *   Act 5 — The Iron Sovereign        Twin Beams → Mountain Lift → Monarch Nova stagger → victory, New Game+ and Boss Replay
 *
 * Rules that keep it from ever locking up:
 *   - "co-op" steps need hands from min(2, players present) people, re-checked whenever someone leaves (a solo player is
 *     never stuck waiting for a partner who dropped);
 *   - one-of groups (Act 2: expose MIB OR coordinate with an ally) close when any member is done;
 *   - the Act 3 route can be changed until its first route step is done; the 2nd Lander seat flies on autopilot when solo;
 *   - unlocks (flags) are derived from the done-set, so a checkpoint rewind can never leave a half-given reward behind.
 * Multiplayer: 1–4 players, drop-in/drop-out with catch-up, cutscenes that wait for everyone connected (late joiners skip),
 * and compact snapshots with a checksum + sequence number (stale / foreign / corrupted ones are refused).
 * STORY_CAMPAIGN_SIM_SPEC is the Unreal (Quest DataAssets, GameplayTags, replicated fields) + Fabric export.
 */

export type ActId = 1 | 2 | 3 | 4 | 5;
export type AscentRoute = "flight" | "lander";
export type AllyChoice = "knight" | "wizard";

export interface ObjectiveDef {
  id: string;
  act: ActId;
  label: string;
  /** All of these must be done first. */
  after: string[];
  /** At least one of these must be done first (used to join the two Act 3 routes). */
  afterAny?: string[];
  /** One-of group: the first member done closes the rest. */
  group?: string;
  /** Only counts when the Act 3 route matches. */
  route?: AscentRoute;
  /** Progress needed (1 for a simple step). */
  target: number;
  /** Needs contributions from min(COOP_MIN, players present) different players. */
  coop?: boolean;
  /** A checkpoint is saved when this step completes. */
  checkpoint?: boolean;
  /** Unreal GameplayTag for this step. */
  tag: string;
}

export interface ActDef { id: ActId; key: string; name: string; place: "Earth" | "Moon" | "Doom Ravine"; cutscene: string; asset: string }

export const STORY_SNAPSHOT_VERSION = 1;
export const MAX_PLAYERS = 4;
export const COOP_MIN = 2;
export const MOON_GRAVITY = 0.22;
/** Cutscenes auto-continue after this many ticks even if someone never presses "continue". */
export const CUTSCENE_TIMEOUT_TICKS = 20 * 30;

export const ACTS: ActDef[] = [
  { id: 1, key: "ring_awakening", name: "Ring Awakening", place: "Earth", cutscene: "cs_ring_falls", asset: "DA_Quest_Act1_RingAwakening" },
  { id: 2, key: "village_threat", name: "Village Threat & MIB Alert", place: "Earth", cutscene: "cs_town_alarm", asset: "DA_Quest_Act2_VillageThreat" },
  { id: 3, key: "ascent", name: "Ascent to the Moon", place: "Moon", cutscene: "cs_liftoff", asset: "DA_Quest_Act3_Ascent" },
  { id: 4, key: "monolith_defense", name: "Monolith Crater Defense", place: "Moon", cutscene: "cs_monolith_wakes", asset: "DA_Quest_Act4_MonolithDefense" },
  { id: 5, key: "iron_sovereign", name: "The Iron Sovereign", place: "Doom Ravine", cutscene: "cs_doom_arrives", asset: "DA_Quest_Act5_IronSovereign" },
];
export const ACT_BY_ID: Record<number, ActDef> = Object.fromEntries(ACTS.map((a) => [a.id, a]));

const o = (id: string, act: ActId, label: string, after: string[], more: Partial<ObjectiveDef> & { tag: string }): ObjectiveDef =>
  ({ id, act, label, after, target: 1, ...more });

export const OBJECTIVES: ObjectiveDef[] = [
  // Act 1 — Ring Awakening
  o("a1_find_ring", 1, "Discover the Green Lantern Ring", [], { tag: "Quest.Act1.FindRing", checkpoint: true }),
  o("a1_calibrate", 1, "Complete Ring Lab calibration (3 nodes)", ["a1_find_ring"], { tag: "Quest.Act1.Calibrate", target: 3 }),
  o("a1_shield", 1, "Test the emerald construct shield", ["a1_calibrate"], { tag: "Quest.Act1.ShieldTest" }),
  o("a1_beam", 1, "Test the emerald beam", ["a1_calibrate"], { tag: "Quest.Act1.BeamTest" }),
  // Act 2 — Village Threat & MIB Alert
  o("a2_alarm", 2, "Survive the first town alarm (3 waves)", [], { tag: "Quest.Act2.TownAlarm", target: 3, checkpoint: true }),
  o("a2_expose_mib", 2, "Expose the undercover MIB agents (3)", ["a2_alarm"], { tag: "Quest.Act2.ExposeMIB", target: 3, group: "mib_counter" }),
  o("a2_ally", 2, "Coordinate with the Loyal Knight or Wizard ally", ["a2_alarm"], { tag: "Quest.Act2.AllyCoordinate", group: "mib_counter" }),
  o("a2_extract", 2, "Reach safe extraction", [], { tag: "Quest.Act2.Extract", afterAny: ["a2_expose_mib", "a2_ally"] }),
  // Act 3 — Ascent to the Moon
  o("a3_choose", 3, "Choose the ascent: Lantern Flight or Apollo Lander", [], { tag: "Quest.Act3.ChooseAscent" }),
  o("a3_flight_bubble", 3, "Hold the emerald containment bubble to orbit", ["a3_choose"], { tag: "Quest.Act3.Flight.Bubble", route: "flight", target: 100 }),
  o("a3_flight_land", 3, "Bubble touchdown on the Moon", ["a3_flight_bubble"], { tag: "Quest.Act3.Flight.Touchdown", route: "flight", checkpoint: true }),
  o("a3_lander_board", 3, "Board the 2-seat Apollo Lunar Lander", ["a3_choose"], { tag: "Quest.Act3.Lander.Board", route: "lander", coop: true }),
  o("a3_lander_burn", 3, "Retro-burn touchdown", ["a3_lander_board"], { tag: "Quest.Act3.Lander.RetroBurn", route: "lander", target: 100, checkpoint: true }),
  o("a3_ridge", 3, "Survive the 0.22G Lunar Stalker ridge ambush", [], { tag: "Quest.Act3.RidgeAmbush", afterAny: ["a3_flight_land", "a3_lander_burn"] }),
  // Act 4 — Monolith Crater Defense
  o("a4_channel", 4, "Channel emerald energy into the Monolith", [], { tag: "Quest.Act4.Channel", target: 100, coop: true }),
  o("a4_waves", 4, "Repel the Lunar Stalker waves (4)", [], { tag: "Quest.Act4.StalkerWaves", target: 4 }),
  o("a4_coords", 4, "Decode the Doom coordinates", ["a4_channel", "a4_waves"], { tag: "Quest.Act4.DoomCoords", checkpoint: true }),
  // Act 5 — The Iron Sovereign
  o("a5_twin_beams", 5, "Phase 1 — Twin Beams", [], { tag: "Quest.Act5.Phase1.TwinBeams", target: 100, checkpoint: true }),
  o("a5_mountain_lift", 5, "Phase 2 — Mountain Lift", ["a5_twin_beams"], { tag: "Quest.Act5.Phase2.MountainLift", target: 100, checkpoint: true }),
  o("a5_monarch_nova", 5, "Phase 3 — Monarch Nova stagger", ["a5_mountain_lift"], { tag: "Quest.Act5.Phase3.MonarchNova", target: 100, coop: true }),
  o("a5_victory", 5, "The Iron Sovereign falls", ["a5_monarch_nova"], { tag: "Quest.Act5.Victory" }),
];
export const OBJECTIVE_BY_ID: Record<string, ObjectiveDef> = Object.fromEntries(OBJECTIVES.map((d) => [d.id, d]));

/* ───────── state ───────── */

export interface StoryPlayer {
  id: string;
  connected: boolean;
  host: boolean;
  joinedTick: number;
  /** Act they joined in (1 = from the start). */
  joinedAct: ActId;
  /** Rewards handed over on join so a late player matches the team. */
  caughtUp: string[];
}
export interface ProgressEntry { amount: number; by: string[] }
export interface StoryChoices { ascent: AscentRoute | null; ally: AllyChoice | null }
export interface StoryCore {
  act: ActId;
  done: string[];
  progress: Record<string, ProgressEntry>;
  choices: StoryChoices;
}
export interface Checkpoint { idx: number; label: string; tick: number; core: StoryCore }
export interface Cutscene { id: string; act: ActId; startTick: number; acks: string[] }
export interface StoryMeta { clears: number; ngPlus: number; bossReplay: boolean; newGamePlus: boolean }
export interface StoryState {
  campaignId: string;
  seq: number;
  tick: number;
  core: StoryCore;
  victory: boolean;
  mode: "story" | "boss_replay";
  players: StoryPlayer[];
  checkpoints: Checkpoint[];
  cutscene: Cutscene | null;
  meta: StoryMeta;
}
export type StoryEvent = { type: string; [k: string]: unknown };
export type StoryFail =
  | "unknown_objective" | "unknown_player" | "not_connected" | "wrong_act" | "already_done" | "locked" | "other_route"
  | "group_closed" | "no_route" | "route_locked" | "full" | "not_host" | "bad_checkpoint" | "not_victorious" | "cutscene";
export interface StoryResult { ok: boolean; reason?: StoryFail; events: StoryEvent[] }

export interface StoryFlags {
  ringBearer: boolean; ringCalibrated: boolean; shieldConstruct: boolean; beamConstruct: boolean;
  alarmSurvived: boolean; mibExposed: boolean; allyCoordinated: boolean; extracted: boolean;
  onMoon: boolean; ridgeSurvived: boolean; doomCoords: boolean; synergyLevel: number; doomDefeated: boolean;
}

const cloneCore = (c: StoryCore): StoryCore => ({
  act: c.act,
  done: [...c.done],
  progress: Object.fromEntries(Object.entries(c.progress).map(([k, v]) => [k, { amount: v.amount, by: [...v.by] }])),
  choices: { ...c.choices },
});
const freshCore = (act: ActId = 1): StoryCore => ({ act, done: [], progress: {}, choices: { ascent: null, ally: null } });

/** Unlocks come only from the done-set, so rewinds and snapshots can't leave stray rewards. */
export function flagsOf(core: StoryCore): StoryFlags {
  const d = new Set(core.done);
  const reached = (act: ActId) => core.act > act;
  return {
    ringBearer: d.has("a1_find_ring") || reached(1),
    ringCalibrated: d.has("a1_calibrate") || reached(1),
    shieldConstruct: d.has("a1_shield") || reached(1),
    beamConstruct: d.has("a1_beam") || reached(1),
    alarmSurvived: d.has("a2_alarm"),
    mibExposed: d.has("a2_expose_mib"),
    allyCoordinated: d.has("a2_ally"),
    extracted: d.has("a2_extract") || reached(2),
    onMoon: d.has("a3_flight_land") || d.has("a3_lander_burn") || reached(3),
    ridgeSurvived: d.has("a3_ridge") || reached(3),
    doomCoords: d.has("a4_coords") || reached(4),
    synergyLevel: (d.has("a1_calibrate") || reached(1) ? 1 : 0) + (d.has("a4_coords") || reached(4) ? 1 : 0),
    doomDefeated: d.has("a5_victory"),
  };
}

/** Catch-up rewards a late joiner gets so they match the team (ring, constructs, synergy, coordinates). */
export function catchUpFor(core: StoryCore): string[] {
  const f = flagsOf(core), out: string[] = [];
  if (f.ringBearer) out.push("lantern_ring");
  if (f.shieldConstruct) out.push("construct_shield");
  if (f.beamConstruct) out.push("construct_beam");
  if (f.synergyLevel >= 1) out.push("lantern_synergy_1");
  if (f.onMoon) out.push("moon_suit_0.22g");
  if (f.doomCoords) out.push("doom_coordinates", "lantern_synergy_2");
  return out;
}

/* ───────── the campaign ───────── */

export class StoryCampaign {
  s: StoryState;

  constructor(opts: { campaignId?: string; host?: string } = {}) {
    this.s = {
      campaignId: opts.campaignId ?? "lantern-story",
      seq: 0, tick: 0, core: freshCore(), victory: false, mode: "story",
      players: [], checkpoints: [], cutscene: null,
      meta: { clears: 0, ngPlus: 0, bossReplay: false, newGamePlus: false },
    };
    const ev: StoryEvent[] = [];
    if (opts.host) this.join(opts.host);
    this.saveCheckpoint(`Act 1 — ${ACT_BY_ID[1]!.name}`, ev);
    this.startCutscene(1, ev);
  }

  /* players */
  player(id: string): StoryPlayer | undefined { return this.s.players.find((p) => p.id === id); }
  connected(): StoryPlayer[] { return this.s.players.filter((p) => p.connected); }
  /** How many different players a co-op step needs right now. */
  coopNeed(): number { return Math.max(1, Math.min(COOP_MIN, this.connected().length)); }

  join(id: string): StoryResult {
    const ev: StoryEvent[] = [];
    const known = this.player(id);
    if (!known && this.connected().length >= MAX_PLAYERS) return { ok: false, reason: "full", events: ev };
    if (known?.connected) return { ok: true, events: ev };
    if (known && this.connected().length >= MAX_PLAYERS) return { ok: false, reason: "full", events: ev };
    const caughtUp = catchUpFor(this.s.core);
    if (known) {
      known.connected = true; known.caughtUp = caughtUp; known.joinedTick = this.s.tick;
      if (!this.s.players.some((p) => p.host && p.connected)) known.host = true;
    } else {
      this.s.players.push({
        id, connected: true, host: !this.s.players.some((p) => p.host && p.connected),
        joinedTick: this.s.tick, joinedAct: this.s.core.act, caughtUp,
      });
    }
    // late joiners don't hold up a cutscene already playing
    if (this.s.cutscene && !this.s.cutscene.acks.includes(id)) this.s.cutscene.acks.push(id);
    this.s.seq++;
    ev.push({ type: "join", id, act: this.s.core.act, caughtUp, rejoin: !!known });
    return { ok: true, events: ev };
  }

  leave(id: string): StoryResult {
    const ev: StoryEvent[] = [];
    const p = this.player(id);
    if (!p) return { ok: false, reason: "unknown_player", events: ev };
    if (!p.connected) return { ok: true, events: ev };
    p.connected = false;
    if (p.host) {
      p.host = false;
      const next = this.connected()[0];
      if (next) { next.host = true; ev.push({ type: "host", id: next.id }); }
    }
    this.s.seq++;
    ev.push({ type: "leave", id });
    // fewer hands now: co-op steps that were waiting on the leaver may already be satisfied
    this.settle(ev);
    this.checkCutscene(ev);
    return { ok: true, events: ev };
  }

  /* objectives */
  def(id: string): ObjectiveDef | undefined { return OBJECTIVE_BY_ID[id]; }
  isDone(id: string): boolean { return this.s.core.done.includes(id); }
  /** Steps of an act that must be done for the act to finish (route-aware, one-of groups count once). */
  requiredFor(act: ActId): string[] {
    const route = this.s.core.choices.ascent;
    return OBJECTIVES.filter((d) => d.act === act && !d.group && (!d.route || d.route === route)).map((d) => d.id);
  }
  groupDone(group: string): boolean { return OBJECTIVES.some((d) => d.group === group && this.isDone(d.id)); }

  status(id: string): "done" | "available" | "locked" | "other_route" | "group_closed" | "future" | "past" {
    const d = this.def(id);
    if (!d) return "locked";
    if (this.isDone(id)) return "done";
    if (d.act < this.s.core.act) return d.route && d.route !== this.s.core.choices.ascent ? "other_route" : d.group ? "group_closed" : "past";
    if (d.act > this.s.core.act) return "future";
    const can = this.canWork(id);
    if (can.ok) return "available";
    return can.reason === "other_route" || can.reason === "group_closed" ? can.reason : "locked";
  }

  canWork(id: string): { ok: boolean; reason?: StoryFail } {
    const d = this.def(id);
    if (!d) return { ok: false, reason: "unknown_objective" };
    if (this.isDone(id)) return { ok: false, reason: "already_done" };
    if (d.act !== this.s.core.act) return { ok: false, reason: "wrong_act" };
    if (this.s.victory) return { ok: false, reason: "already_done" };
    if (d.route) {
      const r = this.s.core.choices.ascent;
      if (!r) return { ok: false, reason: "no_route" };
      if (r !== d.route) return { ok: false, reason: "other_route" };
    }
    if (d.group && this.groupDone(d.group)) return { ok: false, reason: "group_closed" };
    if (id === "a3_choose" && !this.s.core.choices.ascent) return { ok: false, reason: "no_route" };
    if (!d.after.every((a) => this.isDone(a))) return { ok: false, reason: "locked" };
    if (d.afterAny && !d.afterAny.some((a) => this.isDone(a))) return { ok: false, reason: "locked" };
    return { ok: true };
  }

  available(): string[] { return OBJECTIVES.filter((d) => this.canWork(d.id).ok).map((d) => d.id); }

  /** A player puts `amount` of work into a step (defaults to finishing it). */
  contribute(playerId: string, id: string, amount?: number): StoryResult {
    const ev: StoryEvent[] = [];
    const p = this.player(playerId);
    if (!p) return { ok: false, reason: "unknown_player", events: ev };
    if (!p.connected) return { ok: false, reason: "not_connected", events: ev };
    if (this.s.cutscene) return { ok: false, reason: "cutscene", events: ev };
    const can = this.canWork(id);
    if (!can.ok) return { ok: false, reason: can.reason, events: ev };
    const d = this.def(id)!;
    const pr = this.s.core.progress[id] ?? (this.s.core.progress[id] = { amount: 0, by: [] });
    const add = Math.max(0, amount ?? d.target - pr.amount);
    pr.amount = Math.min(d.target, pr.amount + add);
    if (!pr.by.includes(playerId)) pr.by.push(playerId);
    this.s.seq++;
    ev.push({ type: "progress", id, by: playerId, amount: pr.amount, target: d.target, hands: pr.by.length, need: d.coop ? this.coopNeed() : 1 });
    this.settle(ev);
    return { ok: true, events: ev };
  }

  /** Act 3 route vote: anyone may set it; it locks once a route step is done. */
  chooseAscent(playerId: string, route: AscentRoute): StoryResult {
    const ev: StoryEvent[] = [];
    const p = this.player(playerId);
    if (!p?.connected) return { ok: false, reason: p ? "not_connected" : "unknown_player", events: ev };
    if (this.routeLocked()) return { ok: false, reason: "route_locked", events: ev };
    const before = this.s.core.choices.ascent;
    if (before !== route) {
      // switching drops any half-done progress on the old route
      for (const d of OBJECTIVES) if (d.route && d.route !== route) delete this.s.core.progress[d.id];
      this.s.core.choices.ascent = route;
      this.s.seq++;
      ev.push({ type: "route", route, by: playerId, seats: route === "lander" ? this.landerSeats() : null });
    }
    // the vote itself is the "choose" step; it completes as soon as the step is open (after the liftoff cutscene)
    if (!this.isDone("a3_choose")) {
      const pr = this.s.core.progress.a3_choose ?? (this.s.core.progress.a3_choose = { amount: 0, by: [] });
      pr.amount = 1;
      if (!pr.by.includes(playerId)) pr.by.push(playerId);
    }
    this.settle(ev);
    return { ok: true, events: ev };
  }
  routeLocked(): boolean {
    return this.s.core.act > 3 || OBJECTIVES.some((d) => d.route && this.isDone(d.id));
  }
  /** Lander seats: two crew; when solo, seat 2 is the autopilot. */
  landerSeats(): [string, string] {
    const c = this.connected();
    return [c[0]?.id ?? "autopilot", c[1]?.id ?? "autopilot"];
  }

  chooseAlly(playerId: string, ally: AllyChoice): StoryResult {
    const ev: StoryEvent[] = [];
    if (!this.player(playerId)?.connected) return { ok: false, reason: "unknown_player", events: ev };
    const can = this.canWork("a2_ally");
    if (!can.ok) return { ok: false, reason: can.reason, events: ev };
    this.s.core.choices.ally = ally;
    this.s.seq++;
    ev.push({ type: "ally", ally });
    const r = this.contribute(playerId, "a2_ally");
    return { ...r, events: [...ev, ...r.events] };
  }

  /* cutscenes */
  ackCutscene(playerId: string): StoryResult {
    const ev: StoryEvent[] = [];
    const cs = this.s.cutscene;
    if (!cs) return { ok: true, events: ev };
    if (!this.player(playerId)?.connected) return { ok: false, reason: "unknown_player", events: ev };
    if (!cs.acks.includes(playerId)) { cs.acks.push(playerId); this.s.seq++; }
    this.checkCutscene(ev);
    return { ok: true, events: ev };
  }
  /** Advance time (only cutscene timeouts care). */
  step(ticks = 1): StoryEvent[] {
    const ev: StoryEvent[] = [];
    this.s.tick += ticks;
    this.checkCutscene(ev);
    return ev;
  }

  /* checkpoints */
  rewind(playerId: string, idx: number): StoryResult {
    const ev: StoryEvent[] = [];
    const p = this.player(playerId);
    if (!p?.connected) return { ok: false, reason: "unknown_player", events: ev };
    if (!p.host) return { ok: false, reason: "not_host", events: ev };
    const cp = this.s.checkpoints.find((c) => c.idx === idx);
    if (!cp) return { ok: false, reason: "bad_checkpoint", events: ev };
    this.s.core = cloneCore(cp.core);
    this.s.checkpoints = this.s.checkpoints.filter((c) => c.idx <= idx);
    this.s.victory = false;
    this.s.cutscene = null;
    // everyone present gets their kit re-synced to the rewound point; meta unlocks (NG+, Boss Replay) are kept
    for (const pl of this.connected()) pl.caughtUp = catchUpFor(this.s.core);
    this.s.seq++;
    ev.push({ type: "rewind", idx, label: cp.label, act: this.s.core.act });
    // a checkpoint saved on an act's final step is "act complete, not yet advanced": roll it on so nobody is stuck there
    this.settle(ev);
    return { ok: true, events: ev };
  }

  /* after the credits */
  startNewGamePlus(playerId: string): StoryResult {
    const ev: StoryEvent[] = [];
    if (!this.player(playerId)?.host) return { ok: false, reason: "not_host", events: ev };
    if (!this.s.meta.newGamePlus) return { ok: false, reason: "not_victorious", events: ev };
    this.s.meta.ngPlus++;
    this.reset(1, "story", ev);
    ev.push({ type: "new_game_plus", level: this.s.meta.ngPlus });
    return { ok: true, events: ev };
  }
  startBossReplay(playerId: string): StoryResult {
    const ev: StoryEvent[] = [];
    if (!this.player(playerId)?.host) return { ok: false, reason: "not_host", events: ev };
    if (!this.s.meta.bossReplay) return { ok: false, reason: "not_victorious", events: ev };
    this.reset(5, "boss_replay", ev);
    ev.push({ type: "boss_replay" });
    return { ok: true, events: ev };
  }

  flags(): StoryFlags { return flagsOf(this.s.core); }
  actDone(act: ActId): boolean {
    if (act < this.s.core.act) return true;
    if (act > this.s.core.act) return false;
    const groups = new Set(OBJECTIVES.filter((d) => d.act === act && d.group).map((d) => d.group as string));
    return this.requiredFor(act).every((id) => this.isDone(id)) && [...groups].every((g) => this.groupDone(g));
  }
  /** Never true while the campaign is running: there is always something to do (or a cutscene to watch). */
  stuck(): boolean {
    if (this.s.victory || this.s.cutscene) return false;
    if (this.available().length) return false;
    // Act 3 before the route vote: the choice itself is the open step
    return !(this.s.core.act === 3 && !this.s.core.choices.ascent);
  }

  /* ───────── internals ───────── */
  private reset(act: ActId, mode: StoryState["mode"], ev: StoryEvent[]) {
    this.s.core = freshCore(act);
    if (act >= 4) this.s.core.choices.ascent = "flight";
    this.s.victory = false;
    this.s.mode = mode;
    this.s.checkpoints = [];
    this.s.cutscene = null;
    for (const pl of this.connected()) pl.caughtUp = catchUpFor(this.s.core);
    this.s.seq++;
    this.saveCheckpoint(`Act ${act} — ${ACT_BY_ID[act]!.name}`, ev);
    this.startCutscene(act, ev);
  }

  private finish(id: string, ev: StoryEvent[]) {
    if (this.isDone(id)) return;
    const d = this.def(id)!;
    this.s.core.done.push(id);
    this.s.seq++;
    ev.push({ type: "done", id, act: d.act, tag: d.tag });
    if (d.group) for (const g of OBJECTIVES) if (g.group === d.group && g.id !== id) { delete this.s.core.progress[g.id]; ev.push({ type: "closed", id: g.id, by: id }); }
    if (d.checkpoint) this.saveCheckpoint(d.label, ev);
  }

  /** Complete anything whose work is in, then roll acts forward. */
  private settle(ev: StoryEvent[]) {
    for (let guard = 0; guard < 64; guard++) {
      let moved = false;
      for (const [id, pr] of Object.entries(this.s.core.progress)) {
        const d = this.def(id);
        if (!d || this.isDone(id) || !this.canWork(id).ok) continue;
        // hands already given still count after a drop-out; the need itself shrinks when players leave
        if (pr.amount >= d.target && (!d.coop || pr.by.length >= this.coopNeed())) { this.finish(id, ev); moved = true; }
      }
      if (!this.s.victory && !this.s.cutscene && this.actDone(this.s.core.act)) { this.advance(ev); moved = true; }
      if (!moved) return;
    }
  }

  private advance(ev: StoryEvent[]) {
    const act = this.s.core.act;
    ev.push({ type: "act_complete", act, name: ACT_BY_ID[act]!.name });
    if (act === 5) {
      this.s.victory = true;
      this.s.meta.clears++;
      this.s.meta.newGamePlus = true;
      this.s.meta.bossReplay = true;
      this.s.seq++;
      ev.push({ type: "victory", clears: this.s.meta.clears, unlocks: ["new_game_plus", "boss_replay"] });
      return;
    }
    const next = (act + 1) as ActId;
    this.s.core.act = next;
    this.s.seq++;
    for (const pl of this.connected()) pl.caughtUp = catchUpFor(this.s.core);
    this.saveCheckpoint(`Act ${next} — ${ACT_BY_ID[next]!.name}`, ev);
    this.startCutscene(next, ev);
  }

  private saveCheckpoint(label: string, ev: StoryEvent[]) {
    const idx = (this.s.checkpoints[this.s.checkpoints.length - 1]?.idx ?? -1) + 1;
    this.s.checkpoints.push({ idx, label, tick: this.s.tick, core: cloneCore(this.s.core) });
    ev.push({ type: "checkpoint", idx, label });
  }

  private startCutscene(act: ActId, ev: StoryEvent[]) {
    this.s.cutscene = { id: ACT_BY_ID[act]!.cutscene, act, startTick: this.s.tick, acks: [] };
    ev.push({ type: "cutscene", id: this.s.cutscene.id, act });
    this.checkCutscene(ev);
  }

  private checkCutscene(ev: StoryEvent[]) {
    const cs = this.s.cutscene;
    if (!cs) return;
    const present = this.connected();
    const allSeen = present.length > 0 && present.every((p) => cs.acks.includes(p.id));
    if (allSeen || this.s.tick - cs.startTick >= CUTSCENE_TIMEOUT_TICKS) {
      this.s.cutscene = null;
      this.s.seq++;
      ev.push({ type: "cutscene_end", id: cs.id, timedOut: !allSeen });
      this.settle(ev);
    }
  }
}

/* ───────── multiplayer snapshots ───────── */

/** Compact wire form. Short keys keep it small; `h` is an FNV-1a checksum of everything else. */
export interface StorySnapshot {
  v: number; id: string; q: number; t: number;
  a: ActId; d: string[]; p: [string, number, string[]][]; c: [AscentRoute | null, AllyChoice | null];
  w: 0 | 1; m: 0 | 1; pl: [string, 0 | 1, 0 | 1, number, ActId][];
  cp: [number, string, number, StoryCore][]; cs: [string, ActId, number, string[]] | null;
  mt: [number, number, 0 | 1, 0 | 1];
  h: string;
}

const fnv = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};
const body = (s: Omit<StorySnapshot, "h">): string => JSON.stringify(s);

export function exportStorySnapshot(c: StoryCampaign): StorySnapshot {
  const s = c.s;
  const snap: Omit<StorySnapshot, "h"> = {
    v: STORY_SNAPSHOT_VERSION, id: s.campaignId, q: s.seq, t: s.tick,
    a: s.core.act, d: [...s.core.done],
    p: Object.entries(s.core.progress).map(([k, e]) => [k, e.amount, [...e.by]]),
    c: [s.core.choices.ascent, s.core.choices.ally],
    w: s.victory ? 1 : 0, m: s.mode === "boss_replay" ? 1 : 0,
    pl: s.players.map((p) => [p.id, p.connected ? 1 : 0, p.host ? 1 : 0, p.joinedTick, p.joinedAct]),
    cp: s.checkpoints.map((k) => [k.idx, k.label, k.tick, cloneCore(k.core)]),
    cs: s.cutscene ? [s.cutscene.id, s.cutscene.act, s.cutscene.startTick, [...s.cutscene.acks]] : null,
    mt: [s.meta.clears, s.meta.ngPlus, s.meta.bossReplay ? 1 : 0, s.meta.newGamePlus ? 1 : 0],
  };
  return { ...snap, h: fnv(body(snap)) };
}

/** Client side: apply what the server sent. Refuses other versions, other campaigns, stale (older seq) or corrupted data. */
export function applyStorySnapshot(c: StoryCampaign, snap: StorySnapshot): { ok: boolean; reason?: "version" | "foreign" | "stale" | "checksum" } {
  if (snap.v !== STORY_SNAPSHOT_VERSION) return { ok: false, reason: "version" };
  if (snap.id !== c.s.campaignId) return { ok: false, reason: "foreign" };
  const { h, ...rest } = snap;
  if (fnv(body(rest)) !== h) return { ok: false, reason: "checksum" };
  if (snap.q < c.s.seq) return { ok: false, reason: "stale" };
  const s = c.s;
  s.seq = snap.q; s.tick = snap.t;
  s.core = {
    act: snap.a, done: [...snap.d],
    progress: Object.fromEntries(snap.p.map(([k, amount, by]) => [k, { amount, by: [...by] }])),
    choices: { ascent: snap.c[0], ally: snap.c[1] },
  };
  s.victory = snap.w === 1;
  s.mode = snap.m === 1 ? "boss_replay" : "story";
  s.players = snap.pl.map(([id, on, host, joinedTick, joinedAct]) => ({
    id, connected: on === 1, host: host === 1, joinedTick, joinedAct, caughtUp: [],
  }));
  for (const p of s.players) if (p.connected) p.caughtUp = catchUpFor(s.core);
  s.checkpoints = snap.cp.map(([idx, label, tick, core]) => ({ idx, label, tick, core: cloneCore(core) }));
  s.cutscene = snap.cs ? { id: snap.cs[0], act: snap.cs[1], startTick: snap.cs[2], acks: [...snap.cs[3]] } : null;
  s.meta = { clears: snap.mt[0], ngPlus: snap.mt[1], bossReplay: snap.mt[2] === 1, newGamePlus: snap.mt[3] === 1 };
  return { ok: true };
}

/* ───────── Unreal / Fabric export ───────── */

export const STORY_CAMPAIGN_SIM_SPEC = {
  name: "LANTERN_STORY_CAMPAIGN",
  version: STORY_SNAPSHOT_VERSION,
  authority: "server",
  players: { min: 1, max: MAX_PLAYERS, coopHands: `min(${COOP_MIN}, players present), re-checked on leave`, dropIn: "catch-up kit from completed acts; cutscene already playing is skipped" },
  rules: {
    oneOfGroups: { mib_counter: ["a2_expose_mib", "a2_ally"] },
    ascentRoutes: { flight: ["a3_flight_bubble", "a3_flight_land"], lander: ["a3_lander_board", "a3_lander_burn"], lock: "after the first route step is done", landerSoloSeat2: "autopilot" },
    moonGravity: MOON_GRAVITY,
    cutsceneTimeoutTicks: CUTSCENE_TIMEOUT_TICKS,
    flags: "derived from completed objectives only (rewind-safe)",
    afterVictory: ["new_game_plus", "boss_replay"],
  },
  unreal: {
    questDataAssets: ACTS.map((a) => ({
      asset: a.asset,
      class: "UPolioQuestActDataAsset",
      act: a.id, name: a.name, place: a.place, introCutscene: a.cutscene,
      objectives: OBJECTIVES.filter((d) => d.act === a.id).map((d) => ({
        id: d.id, label: d.label, tag: d.tag, target: d.target, after: d.after,
        afterAny: d.afterAny ?? [], group: d.group ?? null, route: d.route ?? null, coop: !!d.coop, checkpoint: !!d.checkpoint,
      })),
    })),
    gameplayTags: [...ACTS.map((a) => `Quest.Act${a.id}`), ...OBJECTIVES.map((d) => d.tag), "Quest.Route.Flight", "Quest.Route.Lander", "Quest.Unlock.NewGamePlus", "Quest.Unlock.BossReplay"],
    replicated: {
      actor: "APolioStoryGameState",
      fields: ["Seq:int32", "Act:uint8", "Done:TArray<FName>", "Progress:TArray<FQuestProgress>", "AscentRoute:EAscentRoute", "AllyChoice:EAllyChoice", "Victory:bool", "Cutscene:FCutsceneState", "Meta:FStoryMeta"],
      rpcs: ["Server_Contribute(FName Objective, float Amount)", "Server_ChooseAscent(EAscentRoute)", "Server_ChooseAlly(EAllyChoice)", "Server_AckCutscene()", "Server_Rewind(int32 Checkpoint)"],
    },
  },
  fabric: {
    minecraft: "26.3",
    modid: "lantern",
    packets: [
      { id: "lantern:story_snapshot_s2c", dir: "s2c", fields: ["snapshot:json"] },
      { id: "lantern:story_contribute_c2s", dir: "c2s", fields: ["objective:string", "amount:float"] },
      { id: "lantern:story_choose_c2s", dir: "c2s", fields: ["kind:string", "value:string"] },
      { id: "lantern:story_ack_cutscene_c2s", dir: "c2s", fields: [] },
      { id: "lantern:story_rewind_c2s", dir: "c2s", fields: ["checkpoint:int"] },
    ],
    advancements: OBJECTIVES.map((d) => `lantern:story/${d.id}`),
    persistent: "world SavedData 'lantern_story' (core + checkpoints + meta)",
  },
};
