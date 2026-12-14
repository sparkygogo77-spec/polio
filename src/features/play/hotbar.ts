/**
 * ✋ PLAYHAND (J, 3 Dec 2026: "I need the controls to be my buttons 1-10 and I need tested items to be the first of those
 * buttons actually 1 should cycle testing items and the rest should be contorls like markup which freezes and lets me
 * draw and add the note"): Play's hotbar, ten slots on keys 1 to 0, as the game's bottom bar.
 *
 * Slot 1 is the item in your hand: each press of 1 moves to the next item under test (the Lantern Ring lanterns the
 * first-person lab tests, then blocks you can place). Slots 2 to 0 are controls.
 *
 * No imports: tests/playhand.mjs runs this file as it is.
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

export type Control = "item" | "markup" | "still" | "rings" | "free" | "shaders" | "rig" | "back" | "oldworld" | "leave";
export type Slot = { key: string; code: string; control: Control; label: string };

/** Keys 1..9 then 0, as the game's hotbar. */
export const SLOTS: Slot[] = [
  { key: "1", code: "Digit1", control: "item", label: "Item under test (1 again: the next one)" },
  { key: "2", code: "Digit2", control: "markup", label: "Mark up: freezes the world, draw on it and add a note" },
  { key: "3", code: "Digit3", control: "still", label: "Still: keep this view as a reference" },
  { key: "4", code: "Digit4", control: "rings", label: "Rings: the sense rings and footfall waves" },
  { key: "5", code: "Digit5", control: "free", label: "Free cam (F)" },
  { key: "6", code: "Digit6", control: "shaders", label: "Shaders on / off" },
  { key: "7", code: "Digit7", control: "rig", label: "Rig: the skeleton, pose and key a clip" },
  { key: "8", code: "Digit8", control: "back", label: "Back to the view you started from" },
  { key: "9", code: "Digit9", control: "oldworld", label: "Old world (Play's own block world)" },
  { key: "0", code: "Digit0", control: "leave", label: "Leave Play" },
];

export function slotOfCode(code: string): number {
  const i = SLOTS.findIndex((s) => s.code === code || (code.startsWith("Numpad") && s.key === code.slice(6)));
  return i;
}

/** 🔨 ANVIL: nothing in your hand: bare fists. */
export const HAND: HeldItem = { id: "hand", label: "Empty hand", kind: "hand" };

/** What is in your hand and which slot is chosen. */
export class Hotbar {
  /** 🔨 ANVIL: the item put away (H). */
  stowed = false;
  item = 0;
  selected = 0;
  /** 🏮 CHARGE: take this item in hand (an id not in the list leaves it as it is). */
  pick(id: string) { const i = ITEMS.findIndex((x) => x.id === id); if (i >= 0) { this.item = i; this.stowed = false; } }
  /** 🎭 DOOMTEN: the next power (R or T with one in hand). */
  nextPower() { const i = POWERS.findIndex((x) => x.id === this.held.id); this.pick(POWERS[(i + 1) % POWERS.length]!.id); }
  get held(): HeldItem { return this.stowed ? HAND : ITEMS[this.item]!; }
  /** A press of slot `i` (0-based). Returns the control to run; every press of slot 1 moves to the next item. */
  press(i: number): Control | null {
    const s = SLOTS[i];
    if (!s) return null;
    if (s.control === "item") {
      if (this.stowed) this.stowed = false; else this.item = (this.item + 1) % ITEMS.length;
      this.selected = 0;
      return "item";
    }
    return s.control;
  }
  /** Placeable now: a block is in your hand. */
  placeable() { return this.held.kind === "block"; }
}
