/**
 * 🐺 PACKHUNT: wolves in the sandbox. A pack of four (the game's pack) comes for a mammoth on land some seconds after it
 * is there, hunts it by `pack.ts`, and leaves; another comes a good while later. They live in the prey field's list, so
 * a blow, a click or a hunter reaches a wolf the way it reaches a cow (`prey:wolf:3`).
 */
import { type FightEvent, type Fighter } from "./fight";
import type { Foe } from "./guest";
import { Pack, PACK_STYLES } from "./pack";
import type { PreyAnimal } from "./prey";

export const WOLF_COMES = { first: 10, again: 90, size: 4, from: 24 };
const HUNTED = /mammoth|elephant/i;
type Ground = { ground: (x: number, z: number) => number | null; water: (x: number, z: number) => number | null; onMap?: (x: number, z: number) => boolean };
/** A big animal they may hunt, and how the sandbox lets them at it. */
export type Quarry = { id: string; name: string; busy: boolean; foe: () => Foe | null; /** Turn it on this wolf. */ turnOn: (wolf: string) => void };
type Hunt = { prey: string; pack: Pack; animals: Map<string, PreyAnimal>; facing: string };

export class Wolves {
  hunts: Hunt[] = [];
  style = "mixed";
  private due = new Map<string, number>();
  private n = 0;
  constructor(private make: (id: string, x: number, y: number, z: number) => PreyAnimal, private drop: (a: PreyAnimal) => void, private rand: () => number) {}

  /** A pack sets out for this one now (the tests and the takes; the sandbox sends its own). */
  send(q: Quarry, w: Ground, style = this.style): boolean {
    const at = q.foe()?.at();
    if (!at || this.hunts.some((h) => h.prey === q.id)) return false;
    const r = q.foe()!.radius();
    for (let t = 0; t < 24; t++) {
      const a = this.rand() * Math.PI * 2, d = r + WOLF_COMES.from, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d;
      if (!stands(w, x, z)) continue;
      const ids = Array.from({ length: WOLF_COMES.size }, () => `prey:wolf:${++this.n}`);
      const pack = new Pack(ids, x, z, PACK_STYLES[style] ?? PACK_STYLES.mixed!, this.rand);
      const animals = new Map<string, PreyAnimal>();
      for (const v of pack.wolves) { v.f.heading = a + Math.PI; animals.set(v.f.id, this.make(v.f.id, v.f.x, w.ground(v.f.x, v.f.z) ?? at.y, v.f.z)); }
      this.hunts.push({ prey: q.id, pack, animals, facing: "" });
      return true;
    }
    return false;
  }

  step(dt: number, quarry: readonly Quarry[], w: Ground): FightEvent[] {
    const out: FightEvent[] = [];
    for (const q of quarry) {
      if (!HUNTED.test(q.name) || this.hunts.some((h) => h.prey === q.id)) continue;
      const foe = q.foe(), at = foe?.at();
      /* Not while you play a clip on it, nor in water. */
      if (!foe || !at || foe.dead() || q.busy || !stands(w, at.x, at.z)) continue;
      const left = (this.due.get(q.id) ?? WOLF_COMES.first) - dt;
      this.due.set(q.id, left);
      if (left <= 0) { this.due.set(q.id, this.send(q, w) ? WOLF_COMES.again : 5); }
    }
    for (const h of [...this.hunts]) {
      const q = quarry.find((x) => x.id === h.prey), foe = q?.foe() ?? null, at = foe?.at() ?? null;
      let prey: Fighter | null = foe && at ? foe.fighter?.() ?? null : null;
      if (prey && at) { prey = { ...prey, x: at.x, z: at.z }; if (foe!.dead()) prey.phase = "dead"; }
      /* Small steps, so a slow frame never carries a leap through it. */
      const n = Math.min(10, Math.max(1, Math.ceil(dt / 0.04)));
      for (let i = 0; i < n; i++) {
        const was = h.pack.wolves.map((v) => [v.f.x, v.f.z] as const);
        for (const v of h.pack.wolves) v.f.gy = w.ground(v.f.x, v.f.z) ?? v.f.gy;
        for (const e of h.pack.step(dt / n, prey)) {
          out.push(e);
          if (e.kind === "hit" && e.to === h.prey && foe) { const parts = foe.parts?.() ?? []; if (foe.hurt(e.damage, { from: e.from, part: parts[Math.floor(this.rand() * parts.length)], hit: e })) out.push({ kind: "death", from: e.from, to: h.prey, at: e.at }); }
          else if (e.kind === "dodge") foe?.dodge?.({ x: e.at[0], z: e.at[1] });
        }
        h.pack.wolves.forEach((v, k) => keepOnLand(v.f, was[k]!, w));
      }
      if (q && prey) { const t = h.pack.threat(prey); /* It finishes the blow it has begun before it turns on the next one. */
        const swinging = ["windup", "strike", "charge", "impact"].includes(prey.phase);
        if (t && !q.busy && !swinging && t.f.id !== h.facing) { h.facing = t.f.id; q.turnOn(t.f.id); } }
      for (const v of h.pack.wolves) {
        const a = h.animals.get(v.f.id);
        if (!a || a.dead) continue;
        a.hp = v.f.hp;
        a.drive(dt, { x: v.f.x, y: (w.ground(v.f.x, v.f.z) ?? a.at.y) + v.f.y, z: v.f.z, heading: v.f.heading, speed: v.f.speed, tumble: v.f.tumble ?? 0, leaping: !v.f.onGround && !v.f.air });
        /* Its carcass is the prey field's once it has come down. */
        if (v.role === "dead" && !v.f.air) a.fall(!!v.f.tumble);
      }
      if (h.pack.gone || (!h.pack.alive.length && [...h.animals.values()].every((a) => a.dead))) {
        for (const a of h.animals.values()) if (!a.dead) this.drop(a);
        this.hunts = this.hunts.filter((x) => x !== h);
        this.due.set(h.prey, WOLF_COMES.again);
      }
    }
    return out;
  }

  /** A wolf as something to fight; null for any other id. */
  foe(id: string, a: PreyAnimal): Foe | null {
    const h = this.hunts.find((x) => x.animals.get(id) === a), v = h?.pack.wolf(id);
    if (!h || !v) return null;
    const left = () => a.dead || h.pack.mood === "flee" || !this.hunts.includes(h);
    return {
      /* Once the pack runs it is out of the fight (the mammoth does not chase it over the world). */
      id, at: () => (left() && !a.dead ? null : a.at.clone()), radius: () => v.f.r, dead: () => v.role === "dead", parts: () => ["body"],
      hurt: (by, blow) => h.pack.hurt(id, by, blow?.hit), fighter: () => ({ ...v.f }), dodge: (from) => h.pack.dodge(id, from),
    };
  }
  state() { return this.hunts.map((h) => ({ prey: h.prey, style: h.pack.style.label, mood: h.pack.mood, wolves: h.pack.wolves.map((v) => ({ id: v.f.id, role: v.role, phase: v.f.phase, hp: v.f.hp, x: Math.round(v.f.x * 10) / 10, z: Math.round(v.f.z * 10) / 10, y: Math.round(v.f.y * 10) / 10 })), notes: h.pack.notes.slice(-40) })); }
  reset() { this.hunts = []; this.due.clear(); }
}

const stands = (w: Ground, x: number, z: number) => { const g = w.ground(x, z), top = w.water(x, z); return g !== null && (!w.onMap || w.onMap(x, z)) && (top === null || top - g < 0.4); };
/** A wolf stops at deep water, the map's edge and a wall over a block high; thrown at one, it drops where it hit. */
function keepOnLand(f: Fighter, was: readonly [number, number], w: Ground) {
  if (f.x === was[0] && f.z === was[1]) return;
  const g0 = w.ground(was[0], was[1]), g = w.ground(f.x, f.z), clear = 1.01 + f.y;
  if (stands(w, f.x, f.z) && (g0 === null || g! - g0 <= clear)) return;
  f.x = was[0]; f.z = was[1]; f.vx = f.vz = 0; f.speed = 0;
  if (f.air) f.air.vx = f.air.vz = 0;
}
