/**
 * 🐺 PACKHUNT (J, 8 Dec, on the mammoth throwing a wolf: "i liek the physics i want it to be realer because the wolf
 * will likely always be trying to get back to attacking the mammoth or flee after its first hit with its pack").
 *
 * A pack of wolves on one big animal, in blocks and seconds, no drawing: `tests/packhunt.mjs` runs it in Node, and
 * `wolves.ts` runs the same thing in the sandbox. Each wolf is a fighter of `fight.ts` (same leap, same contact, same
 * throw); this file only decides who goes when, and what the pack does after a hit.
 *
 *   circle (spread round it) → strike (one to three run in and leap) → a bite or a throw → fall back → gather →
 *   circle and strike again, or the whole pack flees together, never while one of them is still down.
 */
import { aimAt, apartOf, closeGap, keepApart, launchOf, makeFighter, move, stepFight, takeDodge, takeHit, THROWS_AT, type FightEvent, type Fighter } from "./fight.ts";
import { MC_MOBS } from "./mc.ts";

export type PackStyle = {
  label: string;
  /** The chance the pack flees together after a round in which somebody was hit. */
  flee: number;
  /** How many run in at once. */
  strikers: number;
  /** How far off its body they circle (blocks), and how long they circle before a strike (s). */
  ring: number; wait: number;
  /** They go in only from behind it. */
  rear?: boolean;
};
export const PACK_STYLES: Record<string, PackStyle> = {
  mixed: { label: "Strikes again or flees", flee: 0.4, strikers: 2, ring: 4.5, wait: 1.6 },
  again: { label: "Always back for more", flee: 0.08, strikers: 2, ring: 4, wait: 1.1 },
  once: { label: "One hit, then the pack runs", flee: 1, strikers: 1, ring: 5, wait: 2 },
  behind: { label: "From behind, one at a time", flee: 0.3, strikers: 1, ring: 5.5, wait: 1.4, rear: true },
  rush: { label: "All at once", flee: 0.35, strikers: 4, ring: 5, wait: 2.2 },
};

export const WOLF = { r: 0.4, mass: 0.15, prowl: 2.4, run: 6.2, hp: MC_MOBS.wolf!.health, /** A throw bruises: it never kills a fresh wolf. */ throwDamage: 3, limp: 3 };
export type Role = "ring" | "strike" | "fall" | "thrown" | "flee" | "feed" | "dead";
export type Mood = "gather" | "circle" | "strike" | "flee" | "feed";
export type Wolf = { f: Fighter; role: Role; slot: number; left: number; limp: number; /** Thrown, and has not struck back yet. */ wronged: boolean };
/** What happened, in order (the tests read it; the sandbox shows the last). */
export type PackNote = { t: number; id: string; what: "strike" | "bite" | "miss" | "thrown" | "landed" | "up" | "died" | "again" | "flee" | "feed" };
type Hit = Extract<FightEvent, { kind: "hit" }>;

const wrap = (a: number) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class Pack {
  wolves: Wolf[] = [];
  mood: Mood = "circle";
  notes: PackNote[] = [];
  clock = 0;
  /** Far enough away after it fled: it can be taken out of the world. */
  gone = false;
  private left: number;
  /** Somebody was bitten or thrown since the pack last made up its mind. */
  private blood = false;
  private spin: 1 | -1;
  private turn = 0;
  private away = 0;
  constructor(ids: readonly string[], x: number, z: number, public style: PackStyle, private rand: () => number) {
    this.left = style.wait;
    this.spin = rand() < 0.5 ? 1 : -1;
    ids.forEach((id, i) => {
      const a = (i / ids.length) * Math.PI * 2;
      const f = makeFighter({ id, name: "wolf", x: x + Math.sin(a) * 1.2, z: z + Math.cos(a) * 1.2, r: WOLF.r, walk: WOLF.run, mass: WOLF.mass, hp: WOLF.hp, fear: 0.1, anger: 0.8 }, rand);
      f.scale = 1; f.tip = [0, 0.75]; f.tipY = 0.7;
      this.wolves.push({ f, role: "ring", slot: a, left: 0, limp: 0, wronged: false });
    });
  }
  private note(w: Wolf | null, what: PackNote["what"]) { this.notes.push({ t: Math.round(this.clock * 100) / 100, id: w?.f.id ?? "pack", what }); if (this.notes.length > 400) this.notes.shift(); }
  get alive() { return this.wolves.filter((w) => w.role !== "dead"); }
  wolf(id: string) { return this.wolves.find((w) => w.f.id === id) ?? null; }
  /** The one running in or nearest it: who the big animal turns on. */
  threat(prey: { x: number; z: number }): Wolf | null {
    if (this.mood === "flee" || this.mood === "feed") return null;
    const d = (w: Wolf) => Math.hypot(w.f.x - prey.x, w.f.z - prey.z) - (w.role === "strike" ? 6 : 0) + (w.f.air || w.role === "thrown" ? 20 : 0);
    return this.alive.sort((a, b) => d(a) - d(b))[0] ?? null;
  }

  /** The big animal's blow on a wolf: something this much heavier throws it. True when it died of it. */
  hurt(id: string, by: number, hit?: Hit): boolean {
    const w = this.wolf(id);
    if (!w || w.role === "dead") return false;
    const from = hit ?? { kind: "hit" as const, from: "", to: id, at: [w.f.x, w.f.z] as [number, number], gap: 0, damage: by, knock: 0.4, dir: [0, 0] as [number, number], mass: w.f.mass, speed: 0, blocked: false };
    const throws = !!from.launch || from.mass >= w.f.mass * THROWS_AT;
    const e: Hit = { ...from, damage: throws ? Math.min(by, WOLF.throwDamage) : by, launch: throws ? from.launch ?? launchOf(from.mass, w.f.mass, Math.max(3, from.speed)) : undefined };
    const died = takeHit(w.f, e);
    this.blood = true;
    if (died) { w.role = "dead"; this.note(w, "died"); }
    else if (w.f.air) { if (w.role !== "thrown") this.note(w, "thrown"); w.role = "thrown"; w.wronged = true; }
    else if (w.f.phase === "stagger") w.role = "thrown";
    return died;
  }
  dodge(id: string, from: { x: number; z: number }) { const w = this.wolf(id); if (w) takeDodge(w.f, from, this.rand); }

  /** One step. Its bites come back as "hit" events to the prey: the caller lands them (a hit on a wolf has already landed). */
  step(dt: number, prey: Fighter | null): FightEvent[] {
    const out: FightEvent[] = [];
    if (dt <= 0) return out;
    this.clock += dt; this.left -= dt;
    if (prey) this.sweep(prey, out);
    this.think(prey);
    for (const w of this.wolves) this.stepWolf(w, prey, dt, out);
    /* Nor in the big animal: the wolf gives way (a copy of it is pushed, never itself). */
    if (prey) for (const w of this.wolves) if (w.role !== "dead" && !w.f.air) keepApart(w.f, { ...prey });
    /* They never stand in each other. */
    const on = this.alive.filter((w) => !w.f.air);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i]!.f, b = on[j]!.f, dx = b.x - a.x, dz = b.z - a.z, d = Math.max(1e-4, Math.hypot(dx, dz)), over = 1 - d;
      if (over <= 0) continue;
      const k = Math.min(over / 2, dt * 3);
      a.x -= (dx / d) * k; a.z -= (dz / d) * k; b.x += (dx / d) * k; b.z += (dz / d) * k;
    }
    return out;
  }

  /**
   * Its tusks sweep a whole arc in front of it, not one point: while its blow swings, any wolf in that arc is caught and
   * thrown off along the swing (J's S5: the tusks catch a leaping wolf). Behind it, or under its belly, they are safe.
   */
  private swung = new Set<string>();
  private sweep(prey: Fighter, out: FightEvent[]) {
    if (prey.phase !== "strike" || prey.mass < WOLF.mass * THROWS_AT) { this.swung.clear(); return; }
    const reach = Math.max(prey.r, Math.hypot(...(prey.tip ?? [0, prey.r]))) + 1.3;
    for (const w of this.alive) {
      const dx = w.f.x - prey.x, dz = w.f.z - prey.z, d = Math.hypot(dx, dz), side = wrap(Math.atan2(dx, dz) - prey.heading);
      if (this.swung.has(w.f.id) || w.role === "thrown" || w.f.air || d > reach || Math.abs(side) > 1.15) continue;
      this.swung.add(w.f.id);
      if (this.rand() < 0.2) { this.dodge(w.f.id, prey); continue; }
      const a = Math.atan2(dx, dz) + (side >= 0 ? 0.6 : -0.6);
      const e: Hit = { kind: "hit", from: prey.id, to: w.f.id, at: [w.f.x, w.f.z], gap: 0, damage: prey.mc.damage, knock: 1, dir: [Math.sin(a), Math.cos(a)], mass: prey.mass, speed: Math.max(5, prey.speed), blocked: false };
      if (this.hurt(w.f.id, e.damage, e)) out.push({ ...e, damage: w.f.lastTaken }, { kind: "death", from: prey.id, to: w.f.id, at: e.at });
      else if (w.f.air) out.push({ ...e, damage: w.f.lastTaken });
    }
  }

  /** What the pack does next. */
  private think(prey: Fighter | null) {
    const live = this.alive, busy = live.some((w) => w.role === "strike" || w.role === "thrown");
    if (this.mood === "flee") { this.gone = !live.length || !prey || (!busy && live.every((w) => Math.hypot(w.f.x - prey.x, w.f.z - prey.z) > prey.r + 45)); return; }
    if (!live.length) { this.gone = true; return; }
    if (!prey) { this.run(null); return; }
    if (prey.phase === "dead") {
      if (busy) return;
      if (this.mood !== "feed") { this.mood = "feed"; this.left = 25; this.note(null, "feed"); for (const w of live) w.role = "feed"; }
      else if (this.left <= 0) this.run(prey);
      return;
    }
    if (this.mood === "strike") {
      if (!busy) { this.mood = "gather"; this.left = 0.8; }
      return;
    }
    /* A blow that lands while they gather or circle counts too: nobody leaves one lying. */
    if (busy) return;
    if (this.mood === "gather" && this.left <= 0) {
      if (this.blood) {
        this.blood = false;
        const few = live.length * 2 <= this.wolves.length, weak = prey.hp < prey.maxHp * 0.3;
        if (this.rand() < (few ? 0.9 : weak ? this.style.flee * 0.4 : this.style.flee)) { this.run(prey); return; }
        this.note(null, "again");
      }
      this.mood = "circle"; this.left = this.style.wait * (0.7 + this.rand() * 0.6);
      if (this.rand() < 0.5) this.spin = this.spin === 1 ? -1 : 1;
      this.spread(prey);
      return;
    }
    if (this.mood === "circle") {
      if (this.blood && this.left <= 0) { this.mood = "gather"; this.left = 0.5; return; }
      const near = live.filter((w) => Math.hypot(w.f.x - prey.x, w.f.z - prey.z) < prey.r + this.style.ring + 3);
      if (this.left > 0 || near.length < live.length) { if (this.left > -8 || !near.length) return; }
      /* The one it threw goes back in first; then whoever is furthest behind its tusks. */
      const behind = (w: Wolf) => Math.abs(wrap(Math.atan2(w.f.x - prey.x, w.f.z - prey.z) - prey.heading));
      const fit = near.filter((w) => !this.style.rear || behind(w) > 1.9 || this.left < -6);
      const go = fit.sort((a, b) => Number(b.wronged) - Number(a.wronged) || behind(b) - behind(a)).slice(0, this.style.strikers);
      if (!go.length) return;
      this.mood = "strike";
      for (const w of go) { w.role = "strike"; w.left = 5; w.f.phase = "approach"; w.f.telegraph = 0; w.wronged = false; this.note(w, "strike"); }
    }
  }
  private run(prey: Fighter | null) {
    this.mood = "flee"; this.note(null, "flee");
    const live = this.alive, n = Math.max(1, live.length);
    const cx = live.reduce((s, w) => s + w.f.x, 0) / n, cz = live.reduce((s, w) => s + w.f.z, 0) / n;
    this.away = prey ? Math.atan2(cx - prey.x, cz - prey.z) : this.rand() * Math.PI * 2;
    for (const w of live) if (w.role !== "thrown") w.role = "flee";
  }
  /** Even places round it, each the nearest to where that wolf is now. */
  private spread(prey: Fighter) {
    const at = (w: Wolf) => Math.atan2(w.f.x - prey.x, w.f.z - prey.z);
    const live = this.alive.sort((a, b) => at(a) - at(b)), first = live[0] ? at(live[0]) : 0;
    this.turn = 0;
    live.forEach((w, i) => { w.slot = first + (i / live.length) * Math.PI * 2; });
  }

  private stepWolf(w: Wolf, prey: Fighter | null, dt: number, out: FightEvent[]) {
    const f = w.f;
    w.left -= dt; w.limp = Math.max(0, w.limp - dt);
    /* Thrown: its arc, the crash, the skid, lying there, getting up: all of it `fight.ts`'s. */
    if (f.air || w.role === "thrown") {
      const was = f.phase, flew = !!f.air;
      for (const e of stepFight(f, prey ?? f, dt, this.rand)) { out.push(e); if (e.kind === "land" && w.role !== "dead") this.note(w, "landed"); }
      if (w.role === "dead") return;
      if (!flew && !["launched", "down", "getup", "stagger"].includes(f.phase)) {
        if (was === "getup") { this.note(w, "up"); w.limp = WOLF.limp; }
        f.phase = "approach"; f.tumble = 0;
        w.role = this.mood === "flee" ? "flee" : "fall"; w.left = 2;
      }
      return;
    }
    if (w.role === "dead") { f.speed = 0; return; }
    f.inv = Math.max(0, f.inv - dt);
    const run = WOLF.run * (w.limp > 0 ? 0.6 : 1);
    if (w.role === "flee" || !prey) {
      /* Together: one way for all, the slow ones waited for. */
      const live = this.alive, mid = live.reduce((s, o) => s + Math.sin(this.away) * o.f.x + Math.cos(this.away) * o.f.z, 0) / live.length;
      const ahead = Math.sin(this.away) * f.x + Math.cos(this.away) * f.z - mid;
      const cx = live.reduce((s, o) => s + o.f.x, 0) / live.length, cz = live.reduce((s, o) => s + o.f.z, 0) / live.length;
      const lane = (live.indexOf(w) - (live.length - 1) / 2) * 2.2, side = Math.cos(this.away) * (f.x - cx) - Math.sin(this.away) * (f.z - cz) - lane;
      move(f, this.away - clamp(side / 8, -0.5, 0.5), run * clamp(1 - ahead / 10, 0.6, 1.1), dt, 2, 3, out);
      return;
    }
    const dx = f.x - prey.x, dz = f.z - prey.z, d = Math.hypot(dx, dz), body = apartOf(prey);
    if (w.role === "strike") {
      if (f.phase === "approach") {
        /* The run-in, flat out; close and facing it, the leap. */
        const aim = aimAt(f, prey), gap = closeGap(f, prey);
        if (w.left <= 0) { w.role = "fall"; w.left = 1.5; return; }
        if (gap < 2.4 && Math.abs(wrap(aim - f.heading)) < 0.5) { f.phase = "windup"; f.t = 0.12; }
        else { move(f, aim, run, dt, 2.5, 3, out); return; }
      }
      for (const e of stepFight(f, prey, dt, this.rand)) {
        out.push(e);
        if (e.kind === "hit") { this.blood = true; this.note(w, "bite"); }
        else if (e.kind === "whiff" || e.kind === "dodge") this.note(w, "miss");
      }
      if (f.phase !== "windup" && f.phase !== "strike") { w.role = "fall"; w.left = 2; f.phase = "approach"; f.telegraph = 0; }
      return;
    }
    if (w.role === "feed") {
      const gap = closeGap(f, prey);
      move(f, Math.atan2(-dx, -dz), gap > 0.2 ? WOLF.prowl : 0, dt, 2, 3, out);
      return;
    }
    if (w.role === "fall") {
      /* Straight off it, out of reach of the tusks, before it turns to circle. */
      if (w.left <= 0 || d > prey.r + this.style.ring * 0.9) w.role = "ring";
      else { move(f, Math.atan2(dx, dz), run, dt, 3, 3, out); return; }
    }
    /* Round it at the ring's distance: always along the circle, never through it. */
    if (this.mood !== "strike") this.turn += (this.spin * 0.12 * dt) / Math.max(1, this.alive.length);
    const R = Math.max(prey.r, body) + this.style.ring + (this.mood === "gather" ? 1.5 : 0);
    const now = Math.atan2(dx, dz), step = clamp(wrap(w.slot + this.turn - now), -0.5, 0.5) * Math.min(1, 12 / R);
    const tx = prey.x + Math.sin(now + step) * R, tz = prey.z + Math.cos(now + step) * R;
    const ex = tx - f.x, ez = tz - f.z, e = Math.hypot(ex, ez), close = d < prey.r + this.style.ring * 0.6;
    if (e < 0.6) { move(f, Math.atan2(-dx, -dz), 0, dt, 2, 3, out); return; }
    move(f, Math.atan2(ex, ez), close || d > R + 8 ? run : e > 2.5 ? run * 0.65 : Math.min(WOLF.prowl, e * 1.5), dt, 2.5, 3, out);
  }
}
