/**
 * 🌊 SIMVIEW3 part B (J, 2 Dec: "ensure things have free random will"; 03:32 on the spider: "spider is moving hardly
 * normally, i want to see the status of what its thinking since its doing a bunch of uselss animations"): every
 * creature in the sandbox has a mind of its own. Import-free (node tests run it); `guest.ts` acts out what it picks.
 *
 * - Needs (0..1): hunger, tiredness, fear, curiosity, aggression. Each rises (or settles) over time at the creature's
 *   own rate, from what it is (a hunter, a grazer, a swimmer) and its size, and jumps on events (a hit: fear, or anger
 *   in a big hunter; a bigger creature near: fear).
 * - Each time an action ends it scores every action from its needs, adds a random term, and draws one by weight (never
 *   the plain best, so the same needs do not give the same life); the action it just did weighs a third, so it never
 *   loops. Each action lasts at least a few seconds and changes the needs it serves (eating fills, sleep rests …).
 * - Why: every choice carries its reason ("hungry 0.80 → hunt"), shown in its pane and over it.
 */

export type Need = "hunger" | "tiredness" | "fear" | "curiosity" | "aggression";
export type Action = "wander" | "explore" | "rest" | "sleep" | "look" | "hunt" | "eat" | "flee" | "follow";
export const ACTIONS: Action[] = ["wander", "explore", "rest", "sleep", "look", "hunt", "eat", "flee", "follow"];
export type Needs = Record<Need, number>;
/** 🦖 BEHAVE: `sheet` is its researched behaviour sheet (`behave.ts`), when it has one. */
export type Nature = { hunter: number; social: number; timid: number; rates: Needs; base: Needs; sheet?: Sheet | null };
import { sheetOf, type Sheet } from "./behave";
/** What it notices round it now (the viewer works it out). */
export type Sense = { prey: boolean; threat: boolean; kin: boolean; canEat: boolean; canSleep: boolean; canMove: boolean };
export type Choice = { action: Action; why: string; seconds: number; score: number };

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Its nature from what it is and its size (radius in blocks). */
export function natureOf(name: string, radius: number): Nature {
  const n = name.toLowerCase(), sheet = sheetOf(name);
  const hunter = sheet ? sheet.hunter : /spider|shark|megalodon|titanoboa|boa|snake|kraken|croc|wolf|orca/.test(n) ? 0.85 : /crab/.test(n) ? 0.55 : /mammoth|elephant|cow|deer|sheep|fish/.test(n) ? 0.12 : 0.4;
  const social = sheet ? sheet.social : /mammoth|elephant|cow|sheep|fish|deer/.test(n) ? 0.7 : /spider|shark|kraken|titanoboa/.test(n) ? 0.12 : 0.35;
  const big = clamp((radius - 1) / 10);
  const timid = clamp(0.6 - big * 0.7 - hunter * 0.25);
  /* 🦖 BEHAVE: one that sleeps much of its day tires sooner (a shark that must keep swimming hardly at all). */
  const tire = sheet ? 0.0015 + sheet.sleep * 0.008 : 0.004;
  return {
    hunter, social, timid, sheet,
    /* Per second: hunger fills in ~2-3 minutes (a hunter sooner), tiredness in ~4, curiosity in ~1. */
    rates: { hunger: 0.006 + hunter * 0.004, tiredness: tire, fear: -0.06, curiosity: 0.012 + (1 - big) * 0.006, aggression: 0.004 * hunter },
    base: { hunger: 0.25, tiredness: 0.2, fear: 0, curiosity: 0.45, aggression: 0.15 + hunter * 0.45 },
  };
}

/** How long each action lasts at least, and at most (seconds). */
/* At most 9.5 s, so every 10 s of its life holds a fresh choice. */
const LASTS: Record<Action, [number, number]> = { wander: [4, 8], explore: [6, 9.5], rest: [3, 7], sleep: [7, 9.5], look: [2.5, 5], hunt: [6, 9.5], eat: [3.5, 6], flee: [4, 8], follow: [5, 9] };

export class Mind {
  needs: Needs;
  action: Action | null = null;
  private before: Action | null = null;
  why = "";
  left = 0;
  /** Every choice, newest last (seconds of its own time; the tests read it). */
  readonly log: { t: number; action: Action; why: string }[] = [];
  t = 0;
  /** Off while a scenario button or a click drives it; it picks again when that is over. */
  held = false;
  /**
   * 💬 SANDWORDS (🧫 SIMTEST, 10 Dec: the croc showed calm while it thought "angry 0.64 → hunt"; an enraged T-rex lay
   * down): the mood set in its pane (calm, hunting, enraged) holds its anger where the mood says, and an enraged one
   * does not lie down.
   */
  mood: "calm" | "hunting" | "enraged" = "calm";
  readonly nature: Nature;
  private r: () => number;
  constructor(nature: Nature, r: () => number, start?: Partial<Needs>) {
    this.nature = nature; this.r = r;
    this.needs = { ...nature.base, ...start };
    /* No two minds start the same. */
    for (const k of Object.keys(this.needs) as Need[]) this.needs[k] = clamp(this.needs[k] + (r() - 0.5) * 0.3);
  }

  /** Needs drift with time and with what it is doing. */
  private drift(dt: number) {
    const N = this.needs, R = this.nature.rates, a = this.action;
    N.hunger = clamp(N.hunger + R.hunger * dt * (a === "hunt" || a === "flee" ? 1.6 : 1));
    N.tiredness = clamp(N.tiredness + (a === "sleep" ? -0.05 : a === "rest" ? -0.02 : a === "hunt" || a === "flee" || a === "explore" ? R.tiredness * 1.8 : R.tiredness) * dt);
    N.fear = clamp(N.fear + R.fear * dt);
    N.curiosity = clamp(N.curiosity + (a === "explore" || a === "look" ? -0.04 : a === "sleep" ? 0 : R.curiosity) * dt);
    N.aggression = clamp(N.aggression + (this.nature.base.aggression - N.aggression) * 0.02 * dt + R.aggression * dt * (N.hunger > 0.6 ? 1 : 0));
    if (a === "eat") N.hunger = clamp(N.hunger - 0.09 * dt);
    /* A hunt vents its anger, found prey or not. */
    if (a === "hunt") N.aggression = clamp(N.aggression - 0.03 * dt);
    /* 💬 SANDWORDS: the mood holds its anger (calm low, hunting at least half, enraged high). */
    if (this.mood === "calm") N.aggression = Math.min(N.aggression, 0.35);
    else N.aggression = Math.max(N.aggression, this.mood === "enraged" ? 0.8 : 0.5);
  }

  /** Events: a hit (fear, or anger in a big hunter), a meal, a bigger one near. */
  feel(e: "hit" | "kill" | "threat" | "ate") {
    const N = this.needs;
    if (e === "hit") { if (this.nature.hunter > 0.5 && this.nature.timid < 0.45) N.aggression = clamp(N.aggression + 0.35); else N.fear = clamp(N.fear + 0.45); }
    if (e === "kill") { N.hunger = clamp(N.hunger - 0.55); N.aggression = clamp(N.aggression - 0.3); }
    if (e === "threat") N.fear = clamp(N.fear + 0.25 * (0.4 + this.nature.timid));
    if (e === "ate") N.hunger = clamp(N.hunger - 0.4);
  }

  /** Every action's score from its needs and what it senses (0 = it cannot). */
  scores(s: Sense): Record<Action, number> {
    const N = this.needs, nat = this.nature, sh = nat.sheet;
    /* 🦖 BEHAVE (J: "it needs to patrol … inaccurately wandering and randomly resting"): with a sheet, "wander" is its
       patrol (a round of set stops, `behave.ts`), walked more the hungrier it is (looking for food); it rests when
       tired, not at random; sleep comes when it is tired, sooner for one that sleeps much of its day. */
    if (sh) return {
      wander: s.canMove ? 0.35 + N.hunger * 0.45 + N.curiosity * 0.1 : 0,
      explore: s.canMove ? N.curiosity * 0.3 * (1 - N.tiredness * 0.6) : 0,
      rest: 0.02 + Math.max(0, N.tiredness - 0.25) * 0.6,
      sleep: s.canSleep && N.tiredness > 0.55 - sh.sleep * 0.2 ? N.tiredness * (0.8 + sh.sleep) : 0,
      look: 0.05 + N.curiosity * 0.15 + N.fear * 0.3,
      hunt: s.prey && s.canMove ? (N.hunger * 1.1 + N.aggression * 0.5) * nat.hunter : 0,
      eat: s.canEat && sh.preyUpTo === 0 ? N.hunger * N.hunger * 0.9 : 0,
      flee: s.threat && s.canMove ? N.fear * 1.6 : 0,
      follow: s.kin && s.canMove ? nat.social * 0.45 : 0,
    };
    return {
      wander: s.canMove ? 0.22 + N.curiosity * 0.25 : 0,
      explore: s.canMove ? N.curiosity * 0.75 * (1 - N.tiredness * 0.6) : 0,
      rest: 0.08 + N.tiredness * 0.55,
      sleep: s.canSleep && N.tiredness > 0.45 ? N.tiredness * 1.1 : 0,
      look: 0.1 + N.curiosity * 0.3 + N.fear * 0.2,
      hunt: s.prey && s.canMove ? (N.hunger * 0.8 + N.aggression * 0.6) * nat.hunter : 0,
      eat: s.canEat ? N.hunger * N.hunger * 0.9 : 0,
      flee: s.threat && s.canMove ? N.fear * 1.6 : 0,
      follow: s.kin && s.canMove ? nat.social * 0.45 : 0,
    };
  }

  /** The reason for an action, from its strongest need. */
  reason(a: Action): string {
    const N = this.needs, f = (k: Need) => `${k === "tiredness" ? "tired" : k === "hunger" ? "hungry" : k === "fear" ? "afraid" : k === "curiosity" ? "curious" : "angry"} ${N[k].toFixed(2)}`;
    const by: Record<Action, Need> = { wander: "curiosity", explore: "curiosity", rest: "tiredness", sleep: "tiredness", look: N.fear > N.curiosity ? "fear" : "curiosity", hunt: N.hunger > N.aggression || this.mood === "calm" ? "hunger" : "aggression", eat: "hunger", flee: "fear", follow: "curiosity" };
    const sh = this.nature.sheet;
    if (sh && a === "wander") return N.hunger > 0.45 && sh.food.length ? `${f("hunger")} → patrols for ${sh.food[0]}` : `${f("curiosity")} → patrols its ground`;
    if (sh && a === "sleep" && sh.patrol.nest) return `${f("tiredness")} → sleeps at its nest`;
    return a === "follow" ? `keeps with its kind → follow` : `${f(by[a])} → ${a}`;
  }

  /** Weighted draw: each action by its score with a random term; the last one weighs a third (no loops). */
  choose(s: Sense): Choice {
    const sc = this.scores(s);
    if (this.mood === "enraged") { sc.rest = 0; sc.sleep = 0; sc.hunt *= 2; }
    const w = ACTIONS.map((a) => { let v = sc[a] * (0.55 + this.r() * 0.9); if (a === this.action) v *= 0.33; else if (a === this.before) v *= 0.6; return [a, Math.max(0, v) ** 2] as const; });
    const total = w.reduce((t, [, v]) => t + v, 0);
    let pickAt = this.r() * total, action: Action = "rest";
    for (const [a, v] of w) { if ((pickAt -= v) <= 0 && v > 0) { action = a; break; } }
    const [lo, hi] = LASTS[action];
    return { action, why: this.reason(action), seconds: lo + this.r() * (hi - lo), score: sc[action] };
  }

  /**
   * One step of its own time. Returns a new choice when the last action is over (or something urgent comes: a threat
   * while it is not fleeing), else null. `done` says the body finished what it was doing early (arrived, ate).
   */
  tick(dt: number, s: Sense, done = false): Choice | null {
    this.t += dt;
    this.drift(dt);
    if (this.held) return null;
    this.left -= dt;
    const urgent = s.threat && this.action !== "flee" && this.needs.fear > 0.55;
    if (this.action && this.left > 0 && !urgent && !(done && this.left < LASTS[this.action][1] - LASTS[this.action][0])) return null;
    const c = this.choose(s);
    this.before = this.action; this.action = c.action; this.why = c.why; this.left = c.seconds;
    this.log.push({ t: Math.round(this.t * 10) / 10, action: c.action, why: c.why });
    if (this.log.length > 200) this.log.shift();
    return c;
  }

  /** Its needs, rounded (the pane and the label over it). */
  now(): Needs { const o = {} as Needs; for (const k of Object.keys(this.needs) as Need[]) o[k] = Math.round(this.needs[k] * 100) / 100; return o; }
}

/** The actions it did in each `win`-second window of its log (tests: no two windows the same back to back). */
export function windows(log: readonly { t: number; action: Action }[], upTo: number, win = 10): string[] {
  const out: string[] = [];
  for (let a = 0; a < upTo; a += win) {
    const during = log.filter((x) => x.t < a + win && (x.t >= a || x === [...log].reverse().find((y) => y.t < a)));
    out.push(during.map((x) => x.action).join(","));
  }
  return out;
}
