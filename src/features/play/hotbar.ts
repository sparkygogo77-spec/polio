/**
 * ✋ PLAYHAND (J, 3 Dec 2026), 🧠 SIMFABLE (J, 16 Dec 2026: "replace my hotbar with in game items only make markup
 * another keybind"; "whenever i press one the dark lantern in the sandbox takes control"): Play's hotbar, as the game's:
 * nine slots on keys 1 to 9, each holding one item. The chosen slot is what is in your hand; a number key picks its slot
 * and never cycles to another item. The controls (Mark up, a still, rings, free cam, shaders, rig, back, leave) are
 * letter keys of their own (`KEYS`), shown under their buttons, never in the hotbar.
 *
 * No imports: tests/playhand.mjs and tests/simfable.mjs run this file as it is.
 */

export type HeldItem = { id: string; label: string; kind: "lantern" | "block" | "gun" | "hand" | "glove" | "ring" | "thing" | "power"; url?: string; colour?: string; top?: string; take?: string };

/** 🔫 GUN1911B (J, 11 Dec 2026: "a nice silver or standard clean looking metal looking 1911 that has 1st person full
 *  effects while shooting"): the six 1911 takes of round gun1911b-1, each one you can hold and fire. */
export const GUNS: HeldItem[] = [
  ["A", "Big blocks"], ["B", "Fine blocks"], ["C", "Micro blocks"], ["D", "Sharp plates"], ["E", "Chamfered plates"], ["F", "Rounded plates"],
].map(([t, name]) => ({ id: `gun1911b_${t}`, label: `1911 · ${t} · ${name}`, kind: "gun" as const, url: `/models/gun1911b_${t}.glb`, take: t }));

/** 🎭 DOOMTEN (J, 13 Dec 2026: "already usable in the sandbox"): the Iron Monarch's four powers, fired from your own hands. */
export const POWERS: HeldItem[] = [["gauntlet", "Gauntlet beam"], ["twin", "Twin beam"], ["sphere", "Sphere: hold, let go"], ["nova", "Burst: hold, let go"]].map(([t, name]) => ({ id: `doom_${t}`, label: `Doom · ${name}`, kind: "power" as const, colour: "#1fd65a", take: t }));

/** The items under test, in the order key 1 goes through them. */
export const ITEMS: HeldItem[] = [
  { id: "dark_lantern", label: "Dark Lantern", kind: "lantern", url: "/models/dark_lantern.glb" },
  { id: "dark_lantern_g3", label: "Dark Lantern (G3)", kind: "lantern", url: "/models/dark_lantern_g3.glb" },
  { id: "dark_lantern_L1", label: "Dark Lantern (L1)", kind: "lantern", url: "/models/dark_lantern_L1.glb" },
  ...POWERS,
  ...GUNS,
  { id: "grass", label: "Grass block", kind: "block", colour: "#8b5a2b", top: "#5f9f35" },
  { id: "stone", label: "Stone", kind: "block", colour: "#8a8a8a" },
  { id: "planks", label: "Oak planks", kind: "block", colour: "#b8945f" },
  { id: "glass", label: "Glass", kind: "block", colour: "#cfeefc" },
];


export type Control = "item" | "markup" | "still" | "rings" | "free" | "shaders" | "rig" | "back" | "leave";
export type Slot = { key: string; code: string; control: Control; label: string };

/** 🧠 SIMFABLE: nine item slots on keys 1..9, as the game's hotbar (no controls in it). */
export const SLOTS: Slot[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ key: String(n), code: `Digit${n}`, control: "item" as const, label: `Slot ${n}` }));

/** 🧠 SIMFABLE (J: "make markup another keybind"; "give me keys under the icons"): the controls, each its own key. */
export type ControlKey = { control: Exclude<Control, "item">; code: string; key: string; label: string };
export const KEYS: ControlKey[] = [
  { control: "markup", code: "KeyM", key: "M", label: "Mark up: freezes everything, draw and add a note (you can still walk)" },
  { control: "still", code: "F2", key: "F2", label: "Still: keep this view as a reference" },
  { control: "rings", code: "KeyN", key: "N", label: "Rings: the sense rings and footfall waves" },
  { control: "shaders", code: "KeyL", key: "L", label: "Shaders on / off" },
  { control: "rig", code: "KeyG", key: "G", label: "Rig: the skeleton, pose and key a clip" },
  { control: "back", code: "Home", key: "Home", label: "Back to the view you started from" },
  { control: "leave", code: "Digit0", key: "0", label: "Leave Play" },
];
export function controlOfCode(code: string): Exclude<Control, "item"> | null {
  return KEYS.find((k) => k.code === code || (code === "Numpad0" && k.code === "Digit0"))?.control ?? null;
}

export function slotOfCode(code: string): number {
  return SLOTS.findIndex((s) => s.code === code || (code.startsWith("Numpad") && s.key === code.slice(6)));
}

/** 🔨 ANVIL: nothing in your hand: bare fists. */
export const HAND: HeldItem = { id: "hand", label: "Empty hand", kind: "hand" };

/** 🧠 SIMFABLE: what the nine slots hold when you start: the game's own things, the lantern last (it never comes up by
 *  itself). Items you pick up, drop or are handed by a round fill the empty slots. */
export const LOADOUT: (string | null)[] = ["gun1911b_D", "doom_gauntlet", "grass", "stone", "planks", "glass", null, null, "dark_lantern"];

/** What is in your hand and which slot is chosen. */
export class Hotbar {
  /** 🔨 ANVIL: the item put away (H). */
  stowed = false;
  /** The nine slots (item ids; null is an empty slot). */
  slots: (string | null)[] = [...LOADOUT];
  /** The chosen slot (0-based): what is in your hand. */
  selected = 0;
  /** Index in ITEMS of what is in hand (-1: empty hand). */
  get item() { const id = this.slots[this.selected]; return id ? ITEMS.findIndex((x) => x.id === id) : -1; }
  get held(): HeldItem {
    if (this.stowed) return HAND;
    const id = this.slots[this.selected];
    return (id && ITEMS.find((x) => x.id === id)) || HAND;
  }
  /** The item in slot `i` (null: empty). */
  at(i: number): HeldItem | null { const id = this.slots[i]; return (id && ITEMS.find((x) => x.id === id)) || null; }
  /** 🏮 CHARGE: take this item in hand: its slot if it has one; another lantern or power in place of the one in hand;
   *  else the first empty slot, else in place of the one in hand (an id not in ITEMS leaves it as it is). */
  pick(id: string) {
    if (!ITEMS.some((x) => x.id === id)) return;
    let i = this.slots.indexOf(id);
    /* another lantern (the charge pane's pick) or power takes the place of the one in hand, not a new slot */
    const kind = ITEMS.find((x) => x.id === id)!.kind, here = this.at(this.selected);
    if (i < 0 && here && here.kind === kind && (kind === "lantern" || kind === "power")) i = this.selected;
    if (i < 0) { i = this.slots.indexOf(null); if (i < 0) i = this.selected; }
    this.slots[i] = id;
    this.selected = i; this.stowed = false;
  }
  /** 🧠 SIMFABLE: picked up off the ground: into the first empty slot, as in the game (the hand is not changed). Returns
   *  the slot, or -1 when the bar is full. A new item joins ITEMS. */
  give(item: HeldItem): number {
    if (!ITEMS.some((x) => x.id === item.id)) ITEMS.push(item);
    const had = this.slots.indexOf(item.id);
    if (had >= 0) return had;
    const i = this.slots.indexOf(null);
    if (i < 0) return -1;
    this.slots[i] = item.id;
    return i;
  }
  /** 💍 ITEMFIX: out of your hand (Q): the slot is empty afterwards. */
  takeOut(): HeldItem | null { const h = this.at(this.selected); if (!h || this.stowed) return null; this.slots[this.selected] = null; return h; }
  /** 🎭 DOOMTEN: the next power (R or T with one in hand), in the same slot. */
  nextPower() { const i = POWERS.findIndex((x) => x.id === this.held.id); const next = POWERS[(i + 1) % POWERS.length]!.id; this.slots[this.selected] = next; this.stowed = false; }
  /** A press of slot `i` (0-based): that slot is in your hand. Always "item"; null for no such slot. */
  press(i: number): Control | null {
    if (!SLOTS[i]) return null;
    this.selected = i; this.stowed = false;
    return "item";
  }
  /** Placeable now: a block is in your hand. */
  placeable() { return this.held.kind === "block"; }
}
