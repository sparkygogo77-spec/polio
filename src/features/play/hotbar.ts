/** The catalog is shared, but equipped items belong to one sandbox. */
export type HeldItem = { id: string; label: string; kind: "lantern" | "block" | "gun" | "hand" | "glove" | "ring" | "thing" | "power"; url?: string; colour?: string; top?: string; take?: string; review?: { question: string; option: string } };

/** 🔫 GUN1911B (J, 11 Dec 2026: "a nice silver or standard clean looking metal looking 1911 that has 1st person full
 *  effects while shooting"): the six 1911 takes of round gun1911b-1, each one you can hold and fire. */
export const GUNS: HeldItem[] = [
  ["A", "Big blocks"], ["B", "Fine blocks"], ["C", "Micro blocks"], ["D", "Sharp plates"], ["E", "Chamfered plates"], ["F", "Rounded plates"],
].map(([t, name]) => ({ id: `gun1911b_${t}`, label: `1911 · ${t} · ${name}`, kind: "gun" as const, url: `/models/gun1911b_${t}.glb`, take: t }));

/** 🎭 DOOMTEN (J, 13 Dec 2026: "already usable in the sandbox"): the Iron Monarch's four powers, fired from your own hands. */
export const POWERS: HeldItem[] = [["gauntlet", "Gauntlet beam"], ["twin", "Twin beam"], ["sphere", "Sphere: hold, let go"], ["nova", "Burst: hold, let go"]].map(([t, name]) => ({ id: `doom_${t}`, label: `Doom · ${name}`, kind: "power" as const, colour: "#1fd65a", take: t }));

/** 🎭 DOOM_BEAM_LAB (J, 20 Dec 2026: "give me the ability to swap to doom abilities or tools or items in the inventory"): the
 *  twin air-beam (both gauntlets twirl, the beam forms from an orb in the air) and the mountain lift, held like any power. */
export const DOOM_EXTRA: HeldItem[] = [["air", "Twin air-beam"], ["lift", "Mountain lift"]].map(([t, name]) => ({ id: `doom_${t}`, label: `Doom · ${name}`, kind: "power" as const, colour: "#1fd65a", take: t }));
/** Every Doom ability, in the order the Doom hotbar loads them (keys 4 to 9) and the panel shows them. */
export const DOOM_ABILITIES: { id: string; name: string }[] = [
  { id: "doom_gauntlet", name: "Single lance" }, { id: "doom_air", name: "Twin air-beam" }, { id: "doom_sphere", name: "Nova sphere" },
  { id: "doom_lift", name: "Mountain lift" }, { id: "doom_twin", name: "Joined twin" }, { id: "doom_nova", name: "Burst" },
];

/** Stock items available in E inventory. */
export const ITEMS: HeldItem[] = [
  { id: "dark_lantern", label: "Dark Lantern", kind: "lantern", url: "/models/dark_lantern.glb" },
  { id: "dark_lantern_g3", label: "Dark Lantern (G3)", kind: "lantern", url: "/models/dark_lantern_g3.glb" },
  { id: "dark_lantern_L1", label: "Dark Lantern (L1)", kind: "lantern", url: "/models/dark_lantern_L1.glb" },
  ...POWERS,
  ...DOOM_EXTRA,
  ...GUNS,
  { id: "grass", label: "Grass block", kind: "block", colour: "#8b5a2b", top: "#5f9f35" },
  { id: "stone", label: "Stone", kind: "block", colour: "#8a8a8a" },
  { id: "planks", label: "Oak planks", kind: "block", colour: "#b8945f" },
  { id: "glass", label: "Glass", kind: "block", colour: "#cfeefc" },
];

export const SLOTS = Array.from({ length: 9 }, (_, i) => ({ key: String(i + 1), code: `Digit${i + 1}` }));

export function slotOfCode(code: string): number {
  return SLOTS.findIndex((s) => code === s.code || code === `Numpad${s.key}`);
}

export const HAND: HeldItem = { id: "hand", label: "Empty hand", kind: "hand" };

/** 🔫 WAVE22: what makes two held things the same thing in the hand: its file and its take (a new take of the same file is
 *  another gun to hold), else its id. */
export function heldKey(item: HeldItem | null | undefined): string {
  if (!item) return "";
  return item.url ? `${item.url}#${item.take ?? ""}#${item.label}` : item.id;
}

/** Each Play kit owns its loadout. Catalog changes never refill an empty slot. */
export class Hotbar {
  readonly slots: (HeldItem | null)[] = SLOTS.map(() => null);
  readonly collected = new Map<string, HeldItem>();
  private shelf = new Set<string>();
  stowed = false;
  selected = 0;
  constructor(initial: HeldItem[] = [ITEMS[0]!, GUNS[0]!, ITEMS.find(i => i.id === "grass")!]) {
    for (const item of initial.slice(0, SLOTS.length)) this.equip(item);
    this.selected = 0;
  }

  get held(): HeldItem { return this.stowed ? HAND : this.slots[this.selected] ?? HAND; }

  indexOf(item: HeldItem) {
    return this.slots.findIndex(x => x && (item.url ? x.url === item.url : x.id === item.id));
  }

  /** Reuse the model's own slot, then a vacancy. A full bar swaps only the selected item.
   *  🔫 WAVE22: a gun clicked while another is in hand goes in the hand now (the old one keeps its own slot: 1-9 swap back). */
  equip(item: HeldItem) {
    if (item.kind === "hand") return;
    const existing = this.indexOf(item);
    const empty = this.slots[this.selected] ? this.slots.indexOf(null) : this.selected;
    this.selected = existing >= 0 ? existing : empty >= 0 ? empty : this.selected;
    this.slots[this.selected] = item;
    this.collected.set(item.url ?? item.id, item);
    this.stowed = false;
  }

  /** A whole new bar, in this order from slot 1 whatever slot was in hand before; the rest of the slots are emptied. */
  load(items: readonly HeldItem[], selected = 0) {
    for (let i = 0; i < this.slots.length; i++) {
      const item = this.slots[i] = items[i] ?? null;
      if (item) this.collected.set(item.url ?? item.id, item);
    }
    this.selected = SLOTS[selected] ? selected : 0;
    this.stowed = false;
  }

  /** By id: the stock items, then anything collected (a shelf gun from a round is not in ITEMS). */
  pick(id: string) {
    const item = ITEMS.find(x => x.id === id) ?? [...this.collected.values()].find(x => x.id === id || x.url === id);
    if (item) this.equip(item);
    return item ?? null;
  }

  /** 🔫 WAVE22: the next gun on the bar into the hand (a wheel or key that cycles guns only). */
  nextGun(step = 1): HeldItem | null {
    const n = this.slots.length;
    for (let k = 1; k <= n; k++) {
      const i = ((this.selected + step * k) % n + n) % n;
      if (this.slots[i]?.kind === "gun") { this.press(i); return this.slots[i]!; }
    }
    return null;
  }

  nextPower() {
    const i = POWERS.findIndex(x => x.id === this.held.id);
    this.equip(POWERS[(i + 1) % POWERS.length]!);
  }

  /** 🎭 DOOM_BEAM_LAB: every Doom ability onto the bar from slot `from` (keys 4..9 by default), the first one in hand. */
  loadDoom(from = 3) {
    const list = DOOM_ABILITIES.map(a => ITEMS.find(x => x.id === a.id)!).filter(Boolean).slice(0, SLOTS.length - from);
    list.forEach((item, i) => { const was = this.indexOf(item); if (was >= 0 && was !== from + i) this.slots[was] = null; this.slots[from + i] = item; this.collected.set(item.id, item); });
    this.selected = from; this.stowed = false;
    return list.length;
  }

  press(i: number) {
    if (!SLOTS[i]) return null;
    this.selected = i;
    this.stowed = false;
    return "item" as const;
  }

  /** Only new arrivals fill vacancies. Re-reading the shelf cannot undo Q. */
  private shelfLoaded = false;
  syncShelf(items: HeldItem[]) {
    const next = new Set(items.map(item => item.url!));
    for (const url of this.shelf) if (!next.has(url)) this.remove(url);
    for (const item of items) {
      if (!item.url) continue;
      /* 🔫 WAVE22 (J: "clicking the other guns ... keeping the old gun in my hand"): a shelf thing that came back changed (a
         new take, a new name, the same file) takes its slot's place, so the hand holds the new one, not the old copy */
      const at = this.indexOf(item);
      if (at >= 0) { if (heldKey(this.slots[at]) !== heldKey(item)) { this.slots[at] = item; this.collected.set(item.url, item); } continue; }
      if (this.shelf.has(item.url)) continue;
      this.collected.set(item.url, item);
      const vacant = this.slots.indexOf(null);
      if (vacant >= 0) this.slots[vacant] = item;
      else if (this.shelfLoaded || items.length === 1) this.equip(item);
    }
    this.shelfLoaded = true;
    this.shelf = next;
  }

  remove(url: string) {
    const i = this.slots.findIndex(x => x?.url === url);
    if (i >= 0) this.slots[i] = null;
    this.collected.delete(url);
  }

  drop() {
    const item = this.held;
    if (item === HAND) return null;
    this.slots[this.selected] = null;
    this.collected.delete(item.url ?? item.id);
    return item;
  }

  placeable() { return this.held.kind === "block"; }
}

export const corps = {
  "Green Will": "#3cff5a", "Yellow Fear": "#ffd21a", "Red Rage": "#ff2a1a",
  "Blue Hope": "#3aa8ff", "Indigo Compassion": "#6855ff", "Violet Love": "#a83cff",
  "Orange Greed": "#ff8a00", "White Life": "#ffffff", "Black/Dark Lantern": "#998cae",
};
export type Corps = keyof typeof corps;
export function ringIcon(item: HeldItem) {
  const words = (item.label + " " + item.id + " " + item.url).toLowerCase();
  const match = (Object.keys(corps) as Corps[]).find(c => words.includes(c.split(/[ /]/)[0]!.toLowerCase()));
  return { emblem: "lantern", emissive: item.colour ?? corps[match ?? (words.includes("dark") ? "Black/Dark Lantern" : "Green Will")], pulse: true };
}
