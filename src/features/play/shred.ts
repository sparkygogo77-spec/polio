/**
 * 💥 BLAST96 (J, 17 Dec 2026: "doesnt feel like my olympia shoots pellets bullet holes are stil the same i should be
 * shredding whatever i shoot apart with the physics properly with my shotgun for sure, same with explosions for
 * everything"): what a round or a blast does to what it hits, as numbers. Import-free (tests run it as it is).
 *
 * - `MATERIALS`: how much a block of a kind takes before it goes (`hp`, in 1911 rounds at close range), how much of a
 *   round gets through once it has gone (`pass`), and how it breaks: how many pieces, how big, how they bounce.
 * - `Damage`: hits add up on a block (three pellets on the same dirt break it); a broken block forgets its damage; the
 *   list is bounded (`cap`), oldest forgotten first. `reset()` clears it.
 * - `propagate`: a blast spreads cell by cell out from its centre and falls off with distance ((1 - d/R)^2). Open air
 *   carries it on; a block that breaks lets most of it through; a block that holds shields what is behind it.
 */
export type Material = { name: string; hp: number; density: number; embed: boolean; pass: number; shards: number; size: number; bounce: number; life: number; brittle: number; colour: string };
// Relative ballistic density uses the same scale as resistance.
const M = (name: string, hp: number, pass: number, shards: number, size: number, bounce: number, life: number, brittle: number, colour: string, embed = false): Material => ({ name, hp, density: hp, embed, pass, shards, size, bounce, life, brittle, colour });

export const MATERIALS: Record<string, Material> = {
  glass: M("glass", 0.25, 0.9, 10, 0.07, 0.45, 2.2, 1, "#cfe8f0"),
  leaves: M("leaves", 0.2, 0.85, 6, 0.09, 0.1, 1.4, 0.9, "#4c8a2a"),
  plant: M("plant", 0.05, 0.97, 3, 0.07, 0.05, 1, 1, "#5f9b37"),
  sand: M("sand", 0.9, 0.55, 8, 0.08, 0.05, 1.6, 0.7, "#d9cc93"),
  gravel: M("gravel", 1.3, 0.45, 8, 0.1, 0.25, 2.2, 0.6, "#857f7b"),
  dirt: M("dirt", 1.2, 0.5, 7, 0.11, 0.1, 2, 0.6, "#7a5636"),
  grass: M("grass", 1.2, 0.5, 7, 0.11, 0.1, 2, 0.6, "#6b8f3a"),
  clay: M("clay", 1.6, 0.45, 6, 0.12, 0.15, 2.2, 0.5, "#9aa3b2"),
  wood: M("wood", 0.6, 0.4, 6, 0.14, 0.3, 2.6, 0.4, "#8a6a3e"),
  log: M("log", 2.4, 0.35, 6, 0.15, 0.3, 2.6, 0.35, "#6b5233"),
  plaster: M("plaster", 0.5, 0.7, 8, 0.05, 0.15, 1.8, 0.9, "#f5dfb2"),
  brick: M("brick", 1.4, 0.4, 5, 0.06, 0.2, 2.2, 0.5, "#c84233"),
  stone: M("stone", 3.6, 0.3, 5, 0.13, 0.35, 2.6, 0.3, "#7d7d7d"),
  ore: M("ore", 4.5, 0.25, 5, 0.13, 0.35, 2.6, 0.25, "#8a8070"),
  steel: M("steel", Infinity, 0, 3, 0.05, 0.55, 2.4, 0.1, "#237477", true),
  bedrock: M("bedrock", Infinity, 0, 2, 0.08, 0.4, 1, 0, "#333333"),
};
const BY_KIND: [RegExp, string][] = [
  [/glass|pane|ice/, "glass"], [/leaf|leaves/, "leaves"], [/plant|flower|fern|reed|tall|bush|crop/, "plant"], [/sand/, "sand"], [/gravel/, "gravel"],
  [/grass/, "grass"], [/dirt|soil|mud|farm/, "dirt"], [/clay|terracotta/, "clay"], [/log|trunk/, "log"], [/plank|wood|board|fence|door/, "wood"],
  [/plaster|cream/, "plaster"], [/brick/, "brick"], [/ore|gold|diamond|copper/, "ore"], [/steel|iron|metal|plate/, "steel"],
  [/bedrock|obsidian|barrier/, "bedrock"], [/stone|cobble|rock|andesite|granite|diorite|deepslate|slate/, "stone"],
];
/** The material of a block kind ("stone", "gen_logs", "oak_planks", …). Unknown kinds break as stone. */
export function materialOf(kind: string): Material {
  const k = kind.toLowerCase();
  if (MATERIALS[k]) return MATERIALS[k]!;
  for (const [t, m] of BY_KIND) if (t.test(k)) return MATERIALS[m]!;
  return MATERIALS.stone!;
}

/** What one hit did: broke it or not, how much damage it has now, the energy still going on through it. */
export type HitResult = { broke: boolean; damage: number; left: number; material: Material };

/** Hits adding up on blocks (keyed by any string: "x,y,z" in the world, "i,j" on a board). */
export class Damage {
  private map = new Map<string, number>();
  readonly cap: number;
  constructor(cap = 4000) { this.cap = cap; }
  get size() { return this.map.size; }
  get(key: string) { return this.map.get(key) ?? 0; }
  /** `energy` lands on the block at `key` of `material`. No energy, or a broken number, leaves it as it was; so does
   *  anything at all on what never breaks (steel, bedrock). */
  hit(key: string, material: Material, energy: number): HitResult {
    const had = this.map.get(key) ?? 0;
    if (!Number.isFinite(energy) || energy <= 0 || material.hp === Infinity) return { broke: false, damage: had, left: 0, material };
    const now = had + energy;
    if (now >= material.hp) {
      this.map.delete(key);
      /* what it took to break it is spent; what is over goes on, less what the material keeps */
      return { broke: true, damage: now, left: Math.max(0, energy - Math.max(0, material.hp - had)) * material.pass, material };
    }
    this.map.delete(key); this.map.set(key, now);
    while (this.map.size > this.cap) this.map.delete(this.map.keys().next().value!);
    return { broke: false, damage: now, left: 0, material };
  }
  forget(key: string) { this.map.delete(key); }
  reset() { this.map.clear(); }
}

/** How far a blast of `power` reaches (cells); a broken number reaches no further than no power does. */
export const blastRadius = (power: number) => !Number.isFinite(power) || power < 0 ? 0.6 : 0.6 + 1.5 * Math.sqrt(power);
/** Its energy at `d` from the centre: full at the centre, nothing at the edge. */
export const falloff = (power: number, d: number) => { const R = blastRadius(power); return d >= R ? 0 : power * (1 - d / R) ** 2; };

export type BlastCell = { at: [number, number, number]; d: number; energy: number; broke: boolean; material: Material | null };
/**
 * A blast at `centre` (cell units) with `power`: every cell within reach in order of distance, what reached it (the
 * falloff times what got through the cells on the way) and whether it broke. `solid(x,y,z)` and `kind(x,y,z)` read the
 * world; `damage` keeps what each block has taken (pass the world's own, so blasts add to earlier shots). `flat`: one
 * layer only (a board). No power, or a broken power or place, reaches nothing.
 */
export function propagate(centre: [number, number, number], power: number, solid: (x: number, y: number, z: number) => boolean, kind: (x: number, y: number, z: number) => string, damage: Damage, flat = false): BlastCell[] {
  if (!Number.isFinite(power) || power <= 0 || !centre || centre.length !== 3 || !centre.every(Number.isFinite)) return [];
  const R = blastRadius(power), r = Math.ceil(R);
  const [cx, cy, cz] = centre.map(Math.floor) as [number, number, number];
  const cells: { x: number; y: number; z: number; d: number }[] = [];
  for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = flat ? cz : cz - r; z <= (flat ? cz : cz + r); z++) {
    const d = Math.hypot(x + 0.5 - centre[0], y + 0.5 - centre[1], flat ? 0 : z + 0.5 - centre[2]);
    if (d < R) cells.push({ x, y, z, d });
  }
  cells.sort((a, b) => a.d - b.d);
  const out = new Map<string, number>(), res: BlastCell[] = [];
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (const c of cells) {
    let through = 0;
    // A face, edge or corner belongs to every touching cell. None shields another at the source.
    if (Math.abs(c.x + .5 - centre[0]) <= .5 && Math.abs(c.y + .5 - centre[1]) <= .5 &&
        (flat || Math.abs(c.z + .5 - centre[2]) <= .5)) through = 1;
    else for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const o = out.get(key(c.x + dx, c.y + dy, c.z + dz));
      if (o !== undefined && o > through) through = o;
    }
    if (through <= 0.01) continue;
    const energy = falloff(power, c.d) * through;
    if (!solid(c.x, c.y, c.z)) { out.set(key(c.x, c.y, c.z), through); continue; }
    const material = materialOf(kind(c.x, c.y, c.z));
    const h = damage.hit(key(c.x, c.y, c.z), material, energy);
    out.set(key(c.x, c.y, c.z), h.broke ? through * Math.max(0.85, material.pass) : through * 0.12);
    res.push({ at: [c.x, c.y, c.z], d: c.d, energy, broke: h.broke, material });
  }
  return res;
}

/** How hard a blast hits a body `d` away: the falloff, a quarter of it behind a block that held. */
export const blastHurt = (power: number, d: number, shielded: boolean) => falloff(power, d) * (shielded ? 0.25 : 1);
