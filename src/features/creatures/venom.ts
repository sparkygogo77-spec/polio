/**
 * 🕷 SPIDERACT (J, 3 Dec 2026, on spider_orb: "some attacks it should maybe stop and spit an acidic venom that melts the
 * ground, I should be able to customize the acidity and destruction and texture and consistency of its venom and the
 * damage and effects"): the spider's acid spit. Import-free (node tests run it); `models/stage/venom.ts` draws it and
 * `genWorld.ts` melts the ground.
 *
 * What each setting does (0..1 unless said):
 *   acidity      how fast a puddle eats down into the ground (blocks a second) and how hard it burns what stands in it
 *   destruction  how wide and deep the hole gets (0 = no hole at all)
 *   consistency  thin (a spray of many small drops, wide, soon gone) … thick (one or two heavy globs, a puddle that stays)
 *   damage       health taken when the spit hits (split over its drops; a creature has 20)
 *   texture      how it looks: bubbly, slick, stringy (ropes in the air) or foamy
 *   effects      burn (the puddle hurts over time), slow (what it hits or stands in it moves at half pace), smoke, glow
 */

export const TEXTURES = ["bubbly", "slick", "stringy", "foamy"] as const;
export type VenomTexture = (typeof TEXTURES)[number];
export type VenomEffects = { burn: boolean; slow: boolean; smoke: boolean; glow: boolean };
export type Venom = { acidity: number; destruction: number; consistency: number; damage: number; texture: VenomTexture; effects: VenomEffects };

export const VENOM: Venom = { acidity: 0.6, destruction: 0.5, consistency: 0.55, damage: 5, texture: "bubbly", effects: { burn: true, slow: false, smoke: true, glow: true } };

/** Six different venoms to try (lane rule "Mob takes": each a different thing, all loaded, no question). */
export const VENOM_TAKES: { id: string; label: string; hint: string; venom: Venom }[] = [
  { id: "glob", label: "Acid glob", hint: "One heavy glob: a deep hole, a puddle that stays and burns", venom: { acidity: 0.7, destruction: 0.65, consistency: 0.9, damage: 6, texture: "bubbly", effects: { burn: true, slow: false, smoke: true, glow: true } } },
  { id: "spray", label: "Thin spray", hint: "A wide spray of small drops: shallow pits, soon gone, hard to dodge", venom: { acidity: 0.45, destruction: 0.3, consistency: 0.08, damage: 4, texture: "slick", effects: { burn: false, slow: false, smoke: false, glow: true } } },
  { id: "rope", label: "Sticky rope", hint: "Ropes of venom that slow what they hit; little damage to the ground", venom: { acidity: 0.3, destruction: 0.15, consistency: 0.7, damage: 3, texture: "stringy", effects: { burn: false, slow: true, smoke: false, glow: false } } },
  { id: "foam", label: "Eating foam", hint: "Foam that eats the ground fast and wide but hardly hurts", venom: { acidity: 1, destruction: 0.8, consistency: 0.4, damage: 2, texture: "foamy", effects: { burn: true, slow: false, smoke: true, glow: false } } },
  { id: "bore", label: "Bore hole", hint: "A narrow shaft straight down: the most depth", venom: { acidity: 0.9, destruction: 1, consistency: 1, damage: 5, texture: "slick", effects: { burn: true, slow: true, smoke: true, glow: true } } },
  { id: "sting", label: "Stinging spit", hint: "All damage, no hole: it hurts and slows, the ground stays whole", venom: { acidity: 0.5, destruction: 0, consistency: 0.5, damage: 9, texture: "bubbly", effects: { burn: true, slow: true, smoke: false, glow: true } } },
];

const KEY = "polio.sandbox.venom.v1";
const c01 = (v: unknown, d: number) => (typeof v === "number" && isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
/** A venom from anything saved (missing or bad parts take the default). */
export function cleanVenom(x: unknown): Venom {
  const v = (x ?? {}) as Partial<Venom>, e = (v.effects ?? {}) as Partial<VenomEffects>;
  return {
    acidity: c01(v.acidity, VENOM.acidity), destruction: c01(v.destruction, VENOM.destruction), consistency: c01(v.consistency, VENOM.consistency),
    damage: typeof v.damage === "number" && isFinite(v.damage) ? Math.max(0, Math.min(20, v.damage)) : VENOM.damage,
    texture: TEXTURES.includes(v.texture as VenomTexture) ? (v.texture as VenomTexture) : VENOM.texture,
    effects: { burn: e.burn ?? VENOM.effects.burn, slow: e.slow ?? VENOM.effects.slow, smoke: e.smoke ?? VENOM.effects.smoke, glow: e.glow ?? VENOM.effects.glow },
  };
}
export function loadVenom(): Venom { try { return cleanVenom(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return cleanVenom(null); } }
export function saveVenom(v: Venom) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* this visit only */ } }

/** Which creatures spit: spiders (by the file's or body's name). */
export const canSpit = (name: string): boolean => /spider/i.test(name);

/** Its colours: the drop, the scorched ground it leaves, and the smoke. */
export function venomColours(v: Venom): { drop: string; scorch: string; smoke: string } {
  const drop = v.texture === "foamy" ? "#e4f7a8" : v.texture === "stringy" ? "#c9e86a" : v.texture === "slick" ? "#7fd61f" : "#9be22d";
  return { drop, scorch: v.acidity > 0.66 ? "#2e3312" : "#4a4f22", smoke: "#c9d6a0" };
}

export type V3 = [number, number, number];
export type Drop = { p: V3; v: V3; size: number; by: string; damage: number; trail: V3[] };
export type Pool = { x: number; y: number; z: number; r: number; left: number; total: number; rate: number; eaten: number; layers: number; depth: number; by: string; burn: number; tick: number };
export type Target = { id: string; x: number; y: number; z: number; r: number; h: number };
export type VenomHooks = {
  /** The ground's top under a spot. */
  ground: (x: number, z: number) => number;
  /** One block eaten off the column's top. */
  melt: (x: number, z: number) => void;
  /** A creature hit by the spit or burnt by a puddle. */
  hit: (id: string, damage: number, by: string, kind: "splash" | "burn") => void;
};

const G = 24;
/** The most a column is ever eaten down by one puddle. */
export const MAX_DEPTH = 5;

/** How many drops one spit throws, their size (blocks, at the spitter's scale 1), and how far they spread (radians). */
export function dropsOf(v: Venom): { count: number; size: number; spread: number } {
  const k = v.consistency;
  return { count: Math.round(9 - 7.5 * k), size: 0.3 + 0.75 * k, spread: 0.24 - 0.21 * k };
}
/** The hole a drop of this size leaves: radius and depth in blocks (0 depth: none), and how fast it is eaten. */
export function holeOf(v: Venom, size: number): { r: number; depth: number; rate: number } {
  const narrow = v.consistency > 0.95 && v.destruction > 0.95;
  const r = v.destruction <= 0 ? 0 : narrow ? 1 : 0.6 + size * (0.8 + 3.2 * v.destruction);
  const depth = v.destruction <= 0 ? 0 : Math.max(1, Math.min(MAX_DEPTH, Math.round((0.6 + 0.4 * v.acidity) * (narrow ? MAX_DEPTH : 1 + size * 3.6 * v.destruction))));
  return { r, depth, rate: 0.4 + 3.2 * v.acidity };
}
/** How long a puddle stays (seconds). */
export const lastsOf = (v: Venom): number => 1.5 + 7.5 * v.consistency;

export class VenomSim {
  drops: Drop[] = [];
  pools: Pool[] = [];
  /** Seconds a creature stays slowed, by id. */
  slowed = new Map<string, number>();
  /** Columns eaten, in all (tests, the pane). */
  melted = 0;
  spits = 0;

  /** One spit from a mouth at a spot: every drop flies an arc that lands near it. `scale` is the spitter's size. */
  spit(from: V3, to: V3, v: Venom, r: () => number, by: string, scale = 1) {
    const d = dropsOf(v);
    const dx = to[0] - from[0], dz = to[2] - from[2], far = Math.max(0.5, Math.hypot(dx, dz));
    const T = Math.max(0.45, Math.min(1.5, far / 22));
    const aim = Math.atan2(dx, dz);
    for (let i = 0; i < d.count; i++) {
      const a = aim + (r() - 0.5) * 2 * d.spread, reach = far * (1 + (r() - 0.5) * d.spread * 1.5);
      const t = T * (0.9 + r() * 0.2);
      this.drops.push({
        p: [from[0], from[1], from[2]], v: [(Math.sin(a) * reach) / t, (to[1] - from[1] + 0.5 * G * t * t) / t, (Math.cos(a) * reach) / t],
        size: d.size * scale * (0.8 + r() * 0.4), by, damage: v.damage / d.count, trail: [],
      });
    }
    this.spits++;
  }

  /** One frame: drops fly and land (a splash on what they hit, a puddle on the ground), puddles eat down and burn. */
  step(dt: number, v: Venom, hooks: VenomHooks, targets: readonly Target[]) {
    for (const [id, left] of this.slowed) { if (left - dt <= 0) this.slowed.delete(id); else this.slowed.set(id, left - dt); }
    const keep: Drop[] = [];
    for (const d of this.drops) {
      if (v.texture === "stringy") { d.trail.push([d.p[0], d.p[1], d.p[2]]); if (d.trail.length > 7) d.trail.shift(); }
      d.v[1] -= G * dt;
      d.p[0] += d.v[0] * dt; d.p[1] += d.v[1] * dt; d.p[2] += d.v[2] * dt;
      const struck = targets.find((t) => t.id !== d.by && Math.hypot(t.x - d.p[0], t.z - d.p[2]) < t.r && d.p[1] > t.y - 0.2 && d.p[1] < t.y + t.h);
      if (struck) {
        if (d.damage > 0) hooks.hit(struck.id, d.damage, d.by, "splash");
        if (v.effects.slow) this.slowed.set(struck.id, 4);
        continue;
      }
      const g = hooks.ground(d.p[0], d.p[2]);
      if (d.p[1] > g) { keep.push(d); continue; }
      const h = holeOf(v, d.size), lasts = lastsOf(v);
      this.pools.push({ x: d.p[0], y: g, z: d.p[2], r: Math.max(0.6, h.r || d.size * 1.6), left: lasts, total: lasts, rate: h.rate, eaten: 0, layers: 0, depth: h.depth, by: d.by, burn: v.effects.burn ? (0.6 + 2.4 * v.acidity) : 0, tick: 0 });
    }
    this.drops = keep;
    for (const p of this.pools) {
      p.left -= dt;
      if (p.layers < p.depth) {
        p.eaten += p.rate * dt;
        while (p.layers < p.depth && p.eaten >= p.layers + 1) {
          p.layers++;
          /* Each layer down is narrower: a bowl, its middle the deepest. */
          const rr = p.r * (1 - ((p.layers - 1) / p.depth) * 0.65);
          const x0 = Math.floor(p.x), z0 = Math.floor(p.z), n = Math.ceil(rr);
          for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
            if (Math.hypot(x0 + i + 0.5 - p.x, z0 + k + 0.5 - p.z) > Math.max(0.71, rr)) continue;
            hooks.melt(x0 + i, z0 + k); this.melted++;
          }
          p.y = hooks.ground(p.x, p.z);
        }
      }
      p.tick += dt;
      if (p.tick >= 0.5) {
        p.tick -= 0.5;
        for (const t of targets) {
          if (t.id === p.by || Math.hypot(t.x - p.x, t.z - p.z) > p.r + t.r * 0.5 || t.y > p.y + 1.5) continue;
          if (p.burn > 0) hooks.hit(t.id, p.burn * 0.5, p.by, "burn");
          if (v.effects.slow) this.slowed.set(t.id, 1.5);
        }
      }
    }
    this.pools = this.pools.filter((p) => p.left > 0 || p.layers < p.depth);
  }

  /** How fast a creature moves now (0.5 while slowed). */
  paceOf(id: string): number { return this.slowed.has(id) ? 0.5 : 1; }
}
