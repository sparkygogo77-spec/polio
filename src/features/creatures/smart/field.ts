/**
 * 🧠 SMARTMOBS (J, 12 Dec 2026: "I also want intelligent intelligent mobs, the most smart behavior based activites
 * involving their environment, surrounding mobs and opportunities"): every mob of a sandbox thinks here.
 *
 * Each frame the sandbox hands over who is where (`Body`) and what the land is like (`Land`). About four times a second
 * each mob (a) senses: what is in its sight cone with nothing in between, what is loud enough to hear, what the wind
 * carries to its nose; (b) keeps that in mind for as long as its kind remembers; (c) weighs what it could do
 * (`decide.ts`) from its needs and only from what is in its mind, never from where things really are; (d) gives one
 * `Order`: what to do, where to step next, and why, in words. The sandbox walks it there and plays its clips.
 * No three.js and no page, so node tests run it as it is; the kinds are plain files in `kinds/`.
 */
import { ringsOf } from "../fight";
import { sensesOf, type Senses } from "../senses";
import { beats, handPicked, kindFor, OLD, YOUNG, type Beats, type Kind } from "./kinds";
import { decide } from "./decide";
import { quakeSeq, quakesSince, type Quake } from "./quakes";

export type Body = {
  id: string; name: string; url?: string;
  x: number; y: number; z: number; heading: number; r: number; speed: number;
  /** Share of its health left (0..1). */
  hp: number; dead: boolean;
  /** Who it is fighting, chasing or eating now. */
  busy?: string | null;
  young?: boolean; old?: boolean;
  /** Senses J set by hand; else its species' own. */
  senses?: Senses;
  /** Moved by something else (a wolf pack's own hunt, the round mode's zombies): others sense it, it gets no orders. */
  driven?: boolean;
  /** Cannot be hurt (the person of the sandbox): nobody hunts it. */
  safe?: boolean;
  /** What it is called in a sentence ("cow"); else its kind's word. */
  label?: string;
  /** Where this one really lives, when its model says so (a croc with no swim keeps to land). */
  lives?: Kind["lives"];
  /** The mood J set: hunting makes it hungry, enraged takes its fear away too. */
  mood?: "calm" | "hunting" | "enraged";
  /** Lying down or asleep: it wins back its strength. */
  resting?: boolean;
  /** The water it needs to swim in (a creature of the water). */
  deep?: number;
};
export type Cover = "tree" | "grass" | "rock" | null;
export type Land = {
  ground: (x: number, z: number) => number | null;
  water: (x: number, z: number) => number | null;
  nearestWater?: (x: number, z: number, deep?: number) => [number, number] | null;
  cover?: (x: number, z: number) => Cover;
  onMap?: (x: number, z: number) => boolean;
  /** 🌋 Houses stand here (or right beside it). */
  village?: (x: number, z: number) => boolean;
  hour?: number; rain?: boolean;
  /** Where the wind blows to, blocks a second. */
  wind?: [number, number];
};

export type How = "sees" | "hears" | "smells" | "feels" | "was warned of";
/** One thing in a mob's mind: where and how it last sensed it. */
export type Mem = { id: string; kind: Kind; label: string; x: number; y: number; z: number; r: number; hp: number; dead: boolean; young: boolean; old: boolean; speed: number; heading: number; busy: string | null; safe: boolean; food: number; how: How; at: number; first: number; upwind: boolean };
export type Act = "free" | "goto" | "flee" | "hide" | "attack" | "drive" | "flank" | "stalk" | "ambush" | "wait" | "eat" | "drink" | "guard" | "ring" | "lookout" | "climb" | "shelter" | "sleep" | "rest" | "herd" | "roar" | "follow" | "search";
export type Pace = "still" | "creep" | "walk" | "run";
export type Order = { act: Act; pace: Pace; goal: [number, number] | null; /** The next step on the way. */ via: [number, number] | null; face: [number, number] | null; target: string | null; say: string; wants: string; score: number; since: number };
export type Needs = { hunger: number; thirst: number; tired: number; fear: number };
/** A call or a crash that carries: an alarm says what and where. */
export type Sound = { x: number; z: number; loud: number; kind: "alarm" | "roar" | "fight"; from: string; fromKind: string; about: Mem | null; at: number; hop: number };

export type Mob = {
  id: string; b: Body; kind: Kind; lives: Kind["lives"]; label: string; senses: Senses; needs: Needs; mind: Map<string, Mem>;
  order: Order; home: [number, number]; young: boolean; old: boolean; nextAt: number; hpWas: number;
  /** Where it was hurt, and when: it keeps off that ground. */
  bad: { x: number; z: number; t: number }[];
  water: { at: [number, number] | null; t: number; from: [number, number] } | null;
  /** When it last called, climbed, struck (seconds of the field's time). */
  last: Record<string, number>; spots: Map<string, { t: number; at: [number, number] | null }>; rest: number; /** What it is after, and since when. */ chase: { id: string; t: number } | null; /** Breath left (0..1), and whether it is getting it back. */ breath: number; winded: boolean; seed: number; heardCalls: Set<string>;
  /** 🌋 GODWALK: the searching beam, radians off its heading (null: it looks with its eyes as usual). */
  scan: number | null;
};
/** A hunt shared by a pack: who is in it and since when all were ready. */
export type Hunt = { key: string; target: string; members: Map<string, number>; ready: number | null; t: number };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; };
export const turnBetween = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** How many meals a dead body is. */
export const meals = (r: number) => Math.max(0.6, 0.5 + r * r * 5);
const FREE: Order = { act: "free", pace: "walk", goal: null, via: null, face: null, target: null, say: "", wants: "", score: 0, since: 0 };

export class SmartField {
  t = 0;
  mobs = new Map<string, Mob>();
  /** Hunts given up: "who>what" and when. */
  quit = new Map<string, number>();
  bodies = new Map<string, Body>();
  sounds: Sound[] = [];
  hunts = new Map<string, Hunt>();
  /** What is left of each dead body (meals). */
  food = new Map<string, number>();
  land: Land = { ground: () => 0, water: () => null };
  /** How often each thinks (seconds). */
  static EVERY = 0.25;
  /** What thinking costs: the last frame's and the average (ms), and how many thoughts were had. */
  cost = { last: 0, mean: 0, thoughts: 0 };
  /** 🫨 FEELPACK: the last quake (Doom splitting the ground) this field has felt. */
  private quakeAt = quakeSeq();

  /** One frame: takes in who is where, then lets those whose turn it is think. */
  step(dt: number, bodies: readonly Body[], land: Land) {
    const t0 = now();
    this.t += dt; this.land = land;
    this.bodies.clear();
    for (const b of bodies) this.bodies.set(b.id, b);
    { const q = quakesSince(this.quakeAt); this.quakeAt = q.last; for (const x of q.quakes) this.quake(x); }
    for (const id of this.mobs.keys()) { const b = this.bodies.get(id); if (!b || b.dead) { this.mobs.delete(id); } }
    for (const [id] of this.food) if (!this.bodies.has(id)) this.food.delete(id);
    this.sounds = this.sounds.filter((s) => this.t - s.at < 1.5);
    for (const [k, w] of this.quit) if (this.t - w > 30) this.quit.delete(k);
    for (const [k, h] of this.hunts) if (this.t - h.t > 3) this.hunts.delete(k);
    for (const b of bodies) {
      if (b.dead) { if (!this.food.has(b.id)) this.food.set(b.id, meals(b.r)); continue; }
      let m = this.mobs.get(b.id);
      if (!m) { m = this.make(b); this.mobs.set(b.id, m); }
      m.b = b;
      this.live(m, dt);
      if (b.driven || this.t < m.nextAt) continue;
      m.nextAt = this.t + SmartField.EVERY * (0.85 + (m.seed % 7) * 0.05);
      this.sense(m);
      const was = m.order, o = decide(this, m);
      if (m.winded && o.pace === "run") { o.pace = "walk"; if (!/out of breath/.test(o.say)) o.say += ", out of breath"; }
      o.since = was.act === o.act && was.target === o.target ? was.since : this.t;
      o.via = o.goal && o.pace !== "still" ? this.route(m, o.goal, o.act === "flee" || o.act === "attack") : null;
      m.order = o;
      if (m.kind.hunts === "giants") m.scan = [...m.mind.values()].some((x) => !x.dead && this.t - x.at < 0.6 && (x.how === "sees" || x.how === "feels") && this.beats(m, x) === "kills") ? null : m.scan ?? 0;
      this.cost.thoughts++;
    }
    this.cost.last = now() - t0;
    this.cost.mean += (this.cost.last - this.cost.mean) * 0.05;
  }

  private make(b: Body): Mob {
    const kind = kindFor(b.name, b.url), seed = hash(b.id), named = `${b.name} ${b.url ?? ""}`;
    const grown = kind.id === "grazer" || kind.id === "fish" ? b.name.toLowerCase() : kind.label;
    const r = (n: number) => ((seed >>> n) % 100) / 100;
    return {
      id: b.id, b, kind, lives: b.lives ?? kind.lives, label: b.label ?? grown, senses: b.senses ?? sensesOf(named, b.r), needs: { hunger: 0.2 + r(2) * 0.4, thirst: 0.1 + r(5) * 0.3, tired: r(8) * 0.3, fear: 0 },
      mind: new Map(), order: { ...FREE }, home: [b.x, b.z], young: b.young ?? YOUNG.test(named), old: b.old ?? OLD.test(named), nextAt: this.t + r(3) * SmartField.EVERY, hpWas: b.hp,
      bad: [], water: null, last: {}, spots: new Map(), rest: 0, chase: null, breath: 1, winded: false, seed, heardCalls: new Set(), scan: null,
    };
  }

  /** Its needs grow with time; a blow frightens it and marks the ground it was hurt on. */
  private live(m: Mob, dt: number) {
    const N = m.needs, K = m.kind.minutesTo, b = m.b, o = m.order, work = b.busy || o.pace === "run" ? 1.6 : 1;
    if (b.senses) m.senses = b.senses;
    if (m.scan !== null) m.scan = SWEEP * Math.sin(this.t * 0.7 + (m.seed % 7));
    N.hunger = clamp(N.hunger + (dt / (K.hungry * 60)) * work);
    N.thirst = clamp(N.thirst + (dt / (K.thirsty * 60)) * work);
    N.tired = clamp(N.tired + (o.act === "sleep" || b.resting ? -dt / 40 : o.act === "rest" || o.act === "shelter" ? -dt / 90 : (dt / (K.tired * 60)) * work));
    N.fear = clamp(N.fear - dt * 0.07);
    const ran = o.pace === "run" && b.speed > 0.5;
    m.breath = clamp(m.breath + (ran ? -dt / m.kind.runsFor : dt / 12));
    if (m.breath <= 0) m.winded = true; else if (m.breath > 0.4) m.winded = false;
    if (b.mood === "hunting") N.hunger = Math.max(N.hunger, 0.7);
    if (b.mood === "enraged") { N.hunger = Math.max(N.hunger, 0.9); N.fear = 0; }
    if (o.act === "drink" && o.pace === "still") N.thirst = clamp(N.thirst - dt * 0.12);
    if (o.act === "eat" && o.pace === "still" && o.target) {
      const left = this.food.get(o.target) ?? 0, bite = Math.min(left, dt * 0.05 * Math.max(0.5, m.b.r));
      this.food.set(o.target, left - bite);
      if (left > 0) N.hunger = clamp(N.hunger - dt * 0.1);
    } else if (o.act === "free" && (m.kind.eats === "plants") && b.speed < 0.2) N.hunger = clamp(N.hunger - dt * 0.01);
    if (b.hp < m.hpWas - 1e-3) {
      const lost = m.hpWas - b.hp;
      if (!m.kind.fearless) N.fear = clamp(N.fear + (0.25 + lost * 1.5) * (1.2 - m.kind.bold));
      if (!m.bad.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 4)) m.bad.push({ x: b.x, z: b.z, t: this.t });
      if (m.bad.length > 6) m.bad.shift();
      this.call(m, "fight", 14 + b.r * 4, null, 0);
      m.last.hurt = this.t;
    }
    m.hpWas = b.hp;
    m.bad = m.bad.filter((p) => this.t - p.t < 180);
  }

  /**
   * 🫨 FEELPACK: the ground splits open at (x, z): each mob within its reach that fears anything takes fright, marks the
   * spot as bad ground and thinks again at once (it scatters: decide.ts).
   */
  quake(q: Pick<Quake, "x" | "z" | "r">) {
    for (const m of this.mobs.values()) {
      const d = Math.hypot(m.b.x - q.x, m.b.z - q.z);
      if (d > q.r + m.b.r || m.kind.fearless || m.b.dead) continue;
      m.needs.fear = clamp(Math.max(m.needs.fear, 0.7 + 0.3 * clamp(1 - d / q.r)));
      m.last.quake = this.t; m.last.quakeX = q.x; m.last.quakeZ = q.z;
      m.bad.push({ x: q.x, z: q.z, t: this.t }); if (m.bad.length > 6) m.bad.shift();
      m.nextAt = this.t;
    }
  }

  call(m: Mob, kind: Sound["kind"], loud: number, about: Mem | null, hop: number) {
    if (kind !== "fight") m.last[kind] = this.t;
    this.sounds.push({ x: m.b.x, z: m.b.z, loud, kind, from: m.id, fromKind: m.kind.id, about, at: this.t, hop });
    if (this.sounds.length > 60) this.sounds.shift();
  }

  get night(): boolean { const h = this.land.hour ?? 12; return h < 5.5 || h > 19.5; }
  get dusk(): boolean { const h = this.land.hour ?? 12; return this.night || h < 8 || h > 17; }
  depth(x: number, z: number): number { const w = this.land.water(x, z), g = this.land.ground(x, z); return w === null || g === null ? 0 : Math.max(0, w - g); }
  cover(x: number, z: number): Cover { return this.land.cover?.(x, z) ?? null; }

  /** How far it sees now (the dark and the rain take some; a lookout and one on high ground see further). */
  sightOf(m: Mob): number {
    const dark = this.night ? m.kind.nightEyes : this.dusk ? (1 + m.kind.nightEyes) / 2 : 1;
    return (m.b.senses ? m.senses.see : Math.max(m.senses.see, 16)) * dark * (this.land.rain ? 0.75 : 1) * (m.order.act === "lookout" || m.order.act === "climb" ? 1.5 : 1);
  }
  /** Half of its whole field of view (both eyes), radians: a lookout turns its head and sees all round. */
  fovOf(m: Mob): number { return m.order.act === "lookout" ? Math.PI : Math.min(Math.PI, ((m.senses.axis + m.senses.half) * Math.PI) / 180); }
  /** 🌋 GODWALK (J: "lighthouse searching style eyesight cone"): how far the searching beam reaches: narrow, so further. */
  beamOf(m: Mob): number { return this.sightOf(m) * 1.6; }
  /** 🌋 Big enough for it to care (J: "would not care about cows"); what J picked by hand in the size chart always is. */
  minds(m: Mob, o: { kind: Kind; r: number }): boolean { return !m.kind.notices || o.r >= m.kind.notices || handPicked(m.kind, o.kind) === "kills"; }
  smellOf(m: Mob): number { return (m.kind.smell[0]! + m.kind.smell[1]! * m.b.r) * (this.land.rain ? 0.5 : 1); }
  /** How far its sound carries: louder the heavier and the faster; one lying still is near silent. */
  loudOf(b: Body): number { return ringsOf(b.r, b.speed).heard * (b.busy ? 1.6 : 1); }

  /** Nothing between an eye and a body: hills, trunks and rocks block; a small still one in tall grass is missed unless near. */
  clear(a: Body, b: Body): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), L = this.land;
    if (d < 1.5 + a.r + b.r) return true;
    if (b.r < 1.3 && b.speed < 1.2 && d > 5 && this.cover(b.x, b.z) === "grass") return false;
    /* One lying still under the water shows hardly more than its eyes. */
    if (b.speed < 0.3 && d > 5 + b.r && this.depth(b.x, b.z) > Math.min(1, b.r * 0.4) && this.depth(a.x, a.z) < 0.5) return false;
    const ya = a.y + a.r * 0.9 + 0.6, yb = b.y + b.r * 0.8 + 0.4, n = Math.min(80, Math.ceil(d * 2));
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (d * k < a.r || d * (1 - k) < b.r) continue;
      const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = ya + (yb - ya) * k, g = L.ground(x, z);
      if (g !== null && g > y) return false;
      const c = this.cover(x, z);
      if ((c === "tree" || c === "rock") && g !== null && y < g + (c === "tree" ? 5 : 2.5)) return false;
    }
    return true;
  }

  /** How `m` notices `b` now, or null. */
  noticed(m: Mob, b: Body): How | null {
    const a = m.b, dx = b.x - a.x, dz = b.z - a.z, c = Math.hypot(dx, dz), d = c - b.r;
    if (c < a.r + b.r + 1) return "feels";
    if (m.scan !== null) { if (d <= this.beamOf(m) && Math.abs(turnBetween(a.heading + m.scan, Math.atan2(dx, dz))) <= BEAM + Math.min(0.3, b.r / Math.max(1, c)) && this.clear(a, b)) return "sees"; }
    else if (d <= this.sightOf(m) && Math.abs(turnBetween(a.heading, Math.atan2(dx, dz))) <= this.fovOf(m) && this.clear(a, b)) return "sees";
    if (!b.dead && d <= this.loudOf(b) * m.kind.ears) return "hears";
    if (b.speed > 0.1 && m.senses.feel > 0 && d <= m.senses.feel * Math.min(1, b.r / 2) && Math.abs(b.y - a.y) < 4) return "feels";
    /* The wind carries its scent: a long plume down the wind, only a little the other way. */
    const smell = this.smellOf(m) * (b.dead || b.hp < 0.6 ? 1.6 : 1), [wx, wz] = this.land.wind ?? [1, 0], w = Math.hypot(wx, wz);
    /* A fresh kill is smelled all round, not only down the wind. */
    if (d <= smell * (b.dead ? 0.5 : 0.2)) return "smells";
    if (w > 0.05) { const along = -(dx * wx + dz * wz) / w, side = Math.abs(dx * wz - dz * wx) / w; if (along > 0 && along <= smell && side <= b.r + 1.5 + along * 0.3) return "smells"; }
    return null;
  }

  private sense(m: Mob) {
    const a = m.b, w = this.land.wind ?? [1, 0];
    for (const b of this.bodies.values()) {
      if (b.id === m.id || Math.abs(b.x - a.x) > 130 || Math.abs(b.z - a.z) > 130) continue;
      if (m.kind.notices && b.busy !== m.id && !this.minds(m, { kind: this.mobs.get(b.id)?.kind ?? kindFor(b.name, b.url), r: b.r })) continue;
      const how = this.noticed(m, b);
      if (how) this.keep(m, b, how, -( (b.x - a.x) * w[0] + (b.z - a.z) * w[1]) > 0);
    }
    for (const s of this.sounds) {
      if (s.from === m.id || Math.hypot(s.x - a.x, s.z - a.z) > s.loud * Math.max(0.3, m.kind.ears) || m.kind.ears <= 0) continue;
      const key = `${s.from}:${s.at}`;
      if (m.heardCalls.has(key)) continue;
      if (m.heardCalls.size > 40) m.heardCalls.clear();
      m.heardCalls.add(key);
      if (s.kind === "alarm" && s.about && (s.fromKind === m.kind.id || m.kind.eats === "plants")) {
        /* Its kind calls: it knows what and where without having sensed it, and calls on. */
        const had = m.mind.get(s.about.id);
        if (!had || this.t - had.at > 1) m.mind.set(s.about.id, { ...s.about, how: "was warned of", at: this.t, first: had?.first ?? this.t });
        if (!m.kind.fearless) m.needs.fear = clamp(m.needs.fear + 0.35 * (1.2 - m.kind.bold));
        if (s.hop < 2 && s.fromKind === m.kind.id && this.t - (m.last.alarm ?? -99) > 6) { this.call(m, "alarm", 20 + a.r * 5, s.about, s.hop + 1); m.last.answered = this.t; }
      } else if (s.kind === "roar") { const from = this.bodies.get(s.from); if (from && from.r > a.r * 1.2 && !m.kind.fearless) m.needs.fear = clamp(m.needs.fear + 0.3 * (1.2 - m.kind.bold)); }
      m.last.noise = this.t; m.last.noiseX = s.x; m.last.noiseZ = s.z;
    }
    for (const [id, x] of m.mind) if (this.t - x.at > m.kind.remembers) m.mind.delete(id);
  }

  private keep(m: Mob, b: Body, how: How, upwind: boolean) {
    const had = m.mind.get(b.id), of = this.mobs.get(b.id), kind = of?.kind ?? had?.kind ?? kindFor(b.name, b.url), named = `${b.name} ${b.url ?? ""}`;
    m.mind.set(b.id, {
      id: b.id, kind, label: of?.label ?? b.label ?? had?.label ?? (kind.id === "grazer" || kind.id === "fish" ? b.name.toLowerCase() : kind.label), x: b.x, y: b.y, z: b.z, r: b.r, hp: b.hp, dead: b.dead, young: of?.young ?? b.young ?? YOUNG.test(named), old: of?.old ?? b.old ?? OLD.test(named),
      speed: b.speed, heading: b.heading, busy: b.busy ?? null, safe: !!b.safe, food: this.food.get(b.id) ?? (b.dead ? meals(b.r) : 0), how, at: this.t, first: had && this.t - had.at < 5 ? had.first : this.t, upwind,
    });
  }

  beats(m: Mob, o: { kind: Kind; r: number }): Beats { return beats(m.kind, m.b.r, o.kind, o.r); }
  /** How strong one is in a fight: its size, its kind, its health, its age. */
  power(o: { kind: Kind; r: number; hp: number; young: boolean; old: boolean }): number { return o.kind.might * Math.pow(Math.max(0.2, o.r), 1.5) * (0.3 + 0.7 * o.hp) * (o.young ? 0.4 : o.old ? 0.75 : 1); }
  powerOf(m: Mob): number { return this.power({ kind: m.kind, r: m.b.r, hp: m.b.hp, young: m.young, old: m.old }); }

  /** May it stand there: not off the map, not in the sea (a land animal) or out of it (a fish), and no steep step from `from`. */
  stands(m: Mob, x: number, z: number, from?: { x: number; z: number }): boolean {
    const L = this.land, g = L.ground(x, z);
    if (g === null || (L.onMap && !L.onMap(x, z))) return false;
    const d = this.depth(x, z), r = m.b.r, lives = m.lives;
    if (lives === "water") return d >= (m.b.deep ?? Math.max(0.6, Math.min(4, r * 0.5)));
    if (lives === "air") return true;
    if (lives === "land" && d > 0.5) return false;
    if (from) { const g0 = L.ground(from.x, from.z); if (g0 !== null && d < 1 && (g - g0 > 1.2 + r * 0.35 || g0 - g > 3 + r * 0.6)) return false; }
    return true;
  }

  /** The next step toward a goal: round water, cliffs, trunks (a big one that pushes through goes straight on) and bad ground. */
  route(m: Mob, goal: [number, number], urgent = false): [number, number] {
    const b = m.b, dx = goal[0] - b.x, dz = goal[1] - b.z, far = Math.hypot(dx, dz);
    if (far < 0.5) return goal;
    const want = Math.atan2(dx, dz), probe = Math.min(far, Math.max(2.5, b.r * 1.4 + 2)), push = m.kind.does.pushThrough > 0.4 && b.r > 1.5, flies = m.lives === "air" || m.lives === "water";
    let best: [number, number] | null = null, cost = Infinity;
    for (const off of OFFS) {
      const a = want + off, sx = Math.sin(a), cz = Math.cos(a);
      let c = Math.abs(off) * 1.2 + (Math.abs(turnBetween(b.heading, a)) > 2 ? 0.1 : 0), ok = true, px = b.x, pz = b.z;
      for (const k of [0.5, 1, 1.7]) {
        const d = probe * k;
        if (k > 1 && d > far) break;
        const x = b.x + sx * d, z = b.z + cz * d;
        if (!this.stands(m, x, z, { x: px, z: pz })) { if (k <= 1) ok = false; else c += 0.8; break; }
        if (!push && !flies) { const cov = this.cover(x, z); if (cov === "tree" || cov === "rock") { if (k <= 1) c += 2.5; else c += 0.6; } }
        if (!urgent && m.kind.avoids === "villages" && this.land.village?.(x, z) && !this.land.village(b.x, b.z)) c += 4;
        for (const p of m.bad) if (!urgent && Math.hypot(p.x - x, p.z - z) < 6 && Math.hypot(p.x - b.x, p.z - b.z) > Math.hypot(p.x - x, p.z - z)) c += 1.6;
        px = x; pz = z;
      }
      if (ok && c < cost) { cost = c; best = [b.x + sx * probe, b.z + cz * probe]; }
    }
    if (best && cost < 1e-6 + 0.11) return far < probe * 2.5 ? goal : [b.x + (dx / far) * probe * 2.5, b.z + (dz / far) * probe * 2.5];
    return best ?? [b.x, b.z];
  }

  /** Why, in words: what it does, what it wants, what it senses (the card when you point at it). */
  report(id: string): { name: string; does: string; wants: string; senses: string[]; needs: Needs } | null {
    const m = this.mobs.get(id);
    if (!m) return null;
    const b = m.b, near = [...m.mind.values()].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z));
    const fresh = near.filter((x) => this.t - x.at < 1.5), old = near.filter((x) => this.t - x.at >= 1.5);
    const said = new Map<string, number>();
    for (const x of fresh) { const k = `${x.how}|${x.label}|${x.dead}|${x.how === "smells" && x.upwind}`; said.set(k, (said.get(k) ?? 0) + 1); }
    const senses = [...said].slice(0, 4).map(([k, n]) => { const [how, label, dead, up] = k.split("|"); const what = dead === "true" ? `${n > 1 ? `${n} dead ${plural(label!)}` : `a dead ${label}`}` : n > 1 ? `${n} ${plural(label!)}` : `${article(label!)} ${label}`; return `${how} ${what}${up === "true" ? " upwind" : ""}`; });
    if (old[0] && senses.length < 4) senses.push(`remembers ${article(old[0].label)} ${old[0].dead ? "dead " : ""}${old[0].label} ${Math.round(this.t - old[0].at)} s ago`);
    return { name: m.label, does: m.order.say || "goes about its day", wants: m.order.wants || this.want(m), senses: senses.length ? senses : ["senses nobody near"], needs: { ...m.needs } };
  }
  want(m: Mob): string {
    const N = m.needs, list: [number, string][] = [[N.fear * 1.3, "to get away"], [m.kind.eats === "none" ? 0 : N.hunger, "food"], [N.thirst, "water"], [N.tired, "sleep"]];
    list.sort((a, b) => b[0] - a[0]);
    return list[0]![0] > 0.45 ? list[0]![1] : "nothing much: it is content";
  }
}
/** 🌋 The searching beam: half its width, and how far it swings to each side (radians). */
export const BEAM = 0.2, SWEEP = 1.25;
const OFFS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6];
const now = () => (typeof performance === "undefined" ? 0 : performance.now());
export const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
export const plural = (w: string) => (w === "wolf" ? "wolves" : /^(sheep|fish|cod|salmon|squid)$/.test(w) ? w : /(x|ch|sh|s)$/.test(w) ? w + "es" : w + "s");
