/**
 * 🌳 BIOMES (J, 2 Dec: "take one real seed. map the best parts of it and load in certain parts based on what i need"):
 * a place cut from the real Minecraft world (`world/biomes/extract.mjs` writes `public/places/<id>.json`), decoded here.
 * Import-free so node tests run it directly. World coordinates: the place's middle is moved to x 0, z 0 and its sea
 * level (62) to y 0, so a place sits where the generated world sat.
 */

export type PlaceFile = { v: 1; id: string; name: string; biome: string; note?: string; x: number; z: number; w: number; d: number; y0: number; h: number; sea: number; solid: number; palette: string[]; data: string };
export type AtlasSpot = { id: string; name: string; biome: string; group: string; x: number; z: number; note: string; mobs: string[]; file?: string };
export type Atlas = { seed: string; version: string; why: string; map: { file: string; x0: number; z0: number; size: number; scale: number }; spots: AtlasSpot[] };

/** How a block is drawn. */
export type Kind = "air" | "solid" | "leaves" | "plant" | "water" | "lava";

const PLANT = /(short_grass|tall_grass|^fern|large_fern|flower|poppy|dandelion|tulip|orchid|allium|bluet|daisy|cornflower|lily_of|rose_bush|peony|lilac|sunflower|dead_bush|bush$|sapling|vine|kelp|seagrass|sea_pickle|coral$|coral_fan|wall_fan|sugar_cane|mushroom$|sweet_berry|torch|propagule|dripleaf|spore|hanging_roots|glow_lichen|roots$|bamboo$|cobweb|pointed_dripstone|leaf_litter|wildflowers|firefly_bush|cactus_flower|short_dry_grass|tall_dry_grass|pink_petals|lily_pad|snow$|carpet$|rail$|ladder|button|pressure_plate|lever|wheat|carrots|potatoes|beetroots|bell|chain$|lantern$)/;

export function kindOf(name: string): Kind {
  const n = name.replace(/^minecraft:/, "").split("|")[0]!;
  if (n === "air" || n === "cave_air" || n === "void_air" || n === "structure_void" || n === "light" || n === "barrier") return "air";
  if (n === "water" || n === "bubble_column") return "water";
  if (n === "lava") return "lava";
  if (n.endsWith("leaves")) return "leaves";
  if (PLANT.test(n)) return "plant";
  return "solid";
}

/** Blocks that hold water inside them (kelp and seagrass stand in water). */
export function wetPlant(name: string): boolean { return /(kelp|seagrass|sea_pickle|coral)/.test(name); }

/** A colour for every block: a table for common ones, then guesses by name. */
const COLOUR: Record<string, string> = {
  grass_block: "#6fae46", dirt: "#7a5636", coarse_dirt: "#6e4e33", rooted_dirt: "#7a5636", podzol: "#5e4224", mycelium: "#7d6a7a", mud: "#3c3837", dirt_path: "#9a8350", farmland: "#5c3d22",
  stone: "#7d7d7d", deepslate: "#4d4d52", cobblestone: "#7a7a7a", mossy_cobblestone: "#6a7a5a", andesite: "#888888", diorite: "#c8c8c8", granite: "#9a6b58", tuff: "#6d6d63", calcite: "#dedede", gravel: "#7f7b78", clay: "#9ea4b0",
  sand: "#dbcf9a", sandstone: "#d8ca92", cut_sandstone: "#d9cb94", smooth_sandstone: "#dccf98", chiseled_sandstone: "#d6c78e", red_sand: "#b5622a", red_sandstone: "#b0602a", terracotta: "#985e43",
  snow_block: "#f4f8fa", snow: "#f4f8fa", powder_snow: "#f2f6f8", ice: "#9cc0f0", packed_ice: "#8db4ea", blue_ice: "#74a6ec",
  water: "#2f6fb8", lava: "#e05a10", obsidian: "#1a1424", bedrock: "#444", magma_block: "#8a3a10",
  oak_log: "#6b5232", birch_log: "#d8d6cc", spruce_log: "#3d2a17", jungle_log: "#5a4a22", acacia_log: "#6a6058", dark_oak_log: "#3a2a17", mangrove_log: "#5a3a2a", cherry_log: "#3a2028", pale_oak_log: "#7a7068",
  oak_planks: "#a2834f", spruce_planks: "#735533", birch_planks: "#c5b37b", jungle_planks: "#a07350", acacia_planks: "#a85a32", dark_oak_planks: "#432b14", mangrove_planks: "#773632",
  oak_leaves: "#4a8a2e", birch_leaves: "#6a9a40", spruce_leaves: "#3a5a3a", jungle_leaves: "#3f9a22", acacia_leaves: "#5a8a2a", dark_oak_leaves: "#3a7a22", mangrove_leaves: "#4a8a2a", azalea_leaves: "#5a8a3a", flowering_azalea_leaves: "#7a8a5a", cherry_leaves: "#e8a8c8", pale_oak_leaves: "#a0a898",
  cactus: "#3d7a2a", dead_bush: "#8a6a3a", short_grass: "#6fae46", tall_grass: "#6fae46", fern: "#4f8e36", kelp: "#3f7a2e", kelp_plant: "#3f7a2e", seagrass: "#5aa042", tall_seagrass: "#5aa042", vine: "#3a7a22", lily_pad: "#2a6a1a",
  moss_block: "#5a7a2a", hay_block: "#c0a020", bricks: "#9a5040", glass: "#cfe8f0", glass_pane: "#cfe8f0", white_wool: "#e8e8e8", bell: "#e8c040", composter: "#7a5a32", crafting_table: "#8a6a3a", chest: "#9a7030",
  brain_coral_block: "#c85aa0", tube_coral_block: "#3050d0", bubble_coral_block: "#a030a0", fire_coral_block: "#c03030", horn_coral_block: "#d0c030", prismarine: "#5aa8a0", sea_lantern: "#d8ecea", magma: "#8a3a10",
  coal_ore: "#5a5a5a", iron_ore: "#8a7a6a", copper_ore: "#7a7a6a", gold_ore: "#8a8a5a", redstone_ore: "#8a5a5a", lapis_ore: "#5a6a8a", diamond_ore: "#6a8a8a", emerald_ore: "#5a8a6a",
  deepslate_coal_ore: "#3d3d42", deepslate_iron_ore: "#5a5452", deepslate_copper_ore: "#555550", deepslate_gold_ore: "#5a5a42", deepslate_redstone_ore: "#5a3d3d", deepslate_lapis_ore: "#3d455a", deepslate_diamond_ore: "#455a5a",
  dripstone_block: "#866b5b", pointed_dripstone: "#866b5b", glow_lichen: "#7fd8b0",
  /* 🌊 DEEPSEA2: the deep dark sea's floor and its glowing blocks */
  sculk: "#0c2a33", sculk_catalyst: "#3fd0d8", sculk_vein: "#0c2a33", blackstone: "#2c2830", basalt: "#4a4a52", bone_block: "#e2dbc0", red_wool: "#b02a24", dark_prismarine: "#2f5a4c",
  shroomlight: "#f39a48", ochre_froglight: "#f5e09a", verdant_froglight: "#c8f0a8", pearlescent_froglight: "#f2d2ee", sea_pickle: "#a8e050", glowstone: "#f0d080", crying_obsidian: "#5a20a0", amethyst_block: "#8a62c0", smooth_basalt: "#4a4a50", mud_bricks: "#8a6a52", packed_mud: "#8e6a4e",
};

export function colourOf(name: string): string {
  const n = name.replace(/^minecraft:/, "").split("|")[0]!;
  const c = COLOUR[n];
  if (c) return c;
  if (/_log$|_wood$|_stem$/.test(n)) return "#6b5232";
  if (/planks|_stairs|_slab|_fence|_door|trapdoor/.test(n)) {
    for (const [k, v] of [["spruce", "#735533"], ["birch", "#c5b37b"], ["jungle", "#a07350"], ["acacia", "#a85a32"], ["dark_oak", "#432b14"], ["cobblestone", "#7a7a7a"], ["sandstone", "#d8ca92"], ["stone", "#7d7d7d"]] as const) if (n.includes(k)) return v;
    return "#a2834f";
  }
  if (n.endsWith("leaves")) return "#4a8a2e";
  if (/coral/.test(n)) return n.includes("dead") ? "#8a8278" : n.includes("tube") ? "#3050d0" : n.includes("brain") ? "#c85aa0" : n.includes("bubble") ? "#a030a0" : n.includes("fire") ? "#c03030" : "#d0c030";
  if (/terracotta/.test(n)) return "#985e43";
  if (/wool|concrete|carpet/.test(n)) return "#d8d8d8";
  if (/ore/.test(n)) return "#7a7a7a";
  if (/flower|tulip|poppy|dandelion|orchid|allium|daisy|cornflower|lily|rose|peony|lilac|petals/.test(n)) return "#d8c040";
  if (/grass|fern|bush|sapling/.test(n)) return "#5f9e3e";
  if (/deepslate|basalt|blackstone/.test(n)) return "#4d4d52";
  if (/sand/.test(n)) return "#d8ca92";
  return "#8a8a8a";
}

/** Tree trunks and giant mushrooms: solid, but not ground (nothing walks up a tree by walking). Stripped wood is building. */
export function isTrunk(name: string): boolean {
  const n = name.replace(/^minecraft:/, "").split("|")[0]!;
  return !n.startsWith("stripped_") && /_log$|_wood$|_stem$|mushroom_block$/.test(n);
}

/** A decoded place: one byte per block (palette index), ordered y, z, x. */
export class Place {
  readonly cells: Uint16Array;
  readonly kinds: Kind[];
  /** World offset: place block (i, j, k) is at world x = i - ox, y = j + y0 - sea, z = k - oz. */
  readonly ox: number; readonly oz: number;
  readonly f: PlaceFile;
  /** From a place file (run-length data), or straight from cells (the seeded generator). */
  constructor(f: PlaceFile, cells?: Uint16Array) {
    this.f = f;
    if (cells) this.cells = cells;
    else {
      this.cells = new Uint16Array(f.w * f.d * f.h);
      const bytes = decode64(f.data);
      let o = 0, at = 0;
      const read = () => { let v = 0, m = 1; for (;;) { const b = bytes[o++]!; v += (b & 127) * m; if (b < 128) return v; m *= 128; } };
      while (o < bytes.length) { const n = read(), p = read(); this.cells.fill(p, at, at + n); at += n; }
    }
    this.kinds = f.palette.map(kindOf);
    this.ox = Math.floor(f.w / 2); this.oz = Math.floor(f.d / 2);
  }
  get w() { return this.f.w; } get d() { return this.f.d; } get h() { return this.f.h; }
  /** Palette index at place cell (i, j, k); 0 (air) outside. */
  at(i: number, j: number, k: number): number {
    if (i < 0 || k < 0 || j < 0 || i >= this.f.w || k >= this.f.d || j >= this.f.h) return 0;
    return this.cells[(j * this.f.d + k) * this.f.w + i]!;
  }
  name(i: number, j: number, k: number): string { return this.f.palette[this.at(i, j, k)]!; }
  kind(i: number, j: number, k: number): Kind { return this.kinds[this.at(i, j, k)]!; }
  /** Sandbox y of place layer j (sea level is 0). */
  yOf(j: number): number { return j + this.f.y0 - this.f.sea; }
  /** The ground's top (sandbox y of the top face of the highest solid block) at a sandbox spot; leaves, plants and tree trunks are not ground. */
  groundAt(x: number, z: number): number {
    const i = Math.floor(x) + this.ox, k = Math.floor(z) + this.oz;
    const ci = Math.max(0, Math.min(this.f.w - 1, i)), ck = Math.max(0, Math.min(this.f.d - 1, k));
    for (let j = this.f.h - 1; j >= 0; j--) if (this.kind(ci, j, ck) === "solid" && !isTrunk(this.name(ci, j, ck))) return this.yOf(j) + 1;
    return this.yOf(0);
  }
  /** The top of anything (trees too) over a spot, sandbox y; for the camera. */
  topAt(x: number, z: number): number {
    const i = Math.max(0, Math.min(this.f.w - 1, Math.floor(x) + this.ox)), k = Math.max(0, Math.min(this.f.d - 1, Math.floor(z) + this.oz));
    for (let j = this.f.h - 1; j >= 0; j--) if (this.kind(i, j, k) !== "air") return this.yOf(j) + 1;
    return this.yOf(0);
  }
  /** The water's top over a spot (sandbox y), or null where it is dry. */
  waterAt(x: number, z: number): number | null {
    const i = Math.floor(x) + this.ox, k = Math.floor(z) + this.oz;
    if (i < 0 || k < 0 || i >= this.f.w || k >= this.f.d) return null;
    for (let j = this.f.h - 1; j >= 0; j--) {
      const kd = this.kind(i, j, k);
      if (kd === "water" || (kd === "plant" && wetPlant(this.name(i, j, k)))) return this.yOf(j) + 1;
      if (kd === "solid") return null;
    }
    return null;
  }
  /** Ground depth under a spot: solid blocks straight down from the top before air/water (or the place's bottom). */
  depthAt(x: number, z: number): number {
    const i = Math.floor(x) + this.ox, k = Math.floor(z) + this.oz;
    let j = this.f.h - 1;
    while (j >= 0 && this.kind(i, j, k) !== "solid") j--;
    let n = 0;
    while (j >= 0 && this.kind(i, j, k) === "solid") { n++; j--; }
    return n;
  }
  /** How many cells of each block name (tests, the pane). */
  census(): Record<string, number> {
    const n = new Array(this.f.palette.length).fill(0);
    for (const c of this.cells) n[c]++;
    const o: Record<string, number> = {};
    this.f.palette.forEach((p, i) => { if (n[i]) o[p.replace(/^minecraft:/, "")] = n[i]; });
    return o;
  }
  /** Half the width: how far from the middle the place reaches. */
  get half() { return Math.min(this.f.w, this.f.d) / 2; }
}

function decode64(s: string): Uint8Array {
  if (typeof atob === "function") { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  const B = (globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer;
  return new Uint8Array(B.from(s, "base64"));
}
