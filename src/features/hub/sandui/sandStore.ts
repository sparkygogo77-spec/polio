"use client";
/**
 * 🧭 SANDUI: what the sandbox's own interfaces hold, kept in this browser.
 *
 * - `windows`: the Builder interfaces popped up over the sandbox (J, 11 Dec: "it should popup over instead of taking the
 *   full screen"), each where J dragged it and at the size he gave it. `owner` says whose it is: a Builder interface
 *   shown in the sandbox, or one J dropped into the sandbox, which made it the sandbox's own ("i want our question
 *   interface for the builder to be seperate from the question interface in the sandbox").
 * - `own`: the interfaces that are the sandbox's own now (dropped in once, they stay its own).
 * - `buttons`: the buttons J placed ("place and drag a button and select a temp icon and color to create new ways to get
 *   to certain things"): where (a share of the sandbox's width and height), what they open, their icon and colour, and
 *   whether the coordinator has been told to make them for good ("solidified in the next turn by coordinator").
 * - `newIn`: new models from the chats come into the sandbox by themselves (on unless J turns it off).
 *
 * No React here beyond the store (tests run the rules in Node).
 */
import { create } from "zustand";

export type Owner = "builder" | "sandbox";
export type Win = { id: string; owner: Owner; x: number; y: number; w: number; h: number; z: number };
export type Placed = { docked?: boolean; id: string; to: string; label: string; icon: string; colour: string; x: number; y: number; told: boolean; at: string };

const KEY = "polio.sandbox.ui.v1";
export type Layout = "rows" | "cards";
type Point = Pick<Win, "x" | "y">;
export const pinKey = (w: Pick<Win, "owner" | "id" | "w" | "h">) => JSON.stringify([w.owner, w.id, w.w, w.h]);
export const layoutKey = (w: Pick<Win, "owner" | "id">, revision = 1) => JSON.stringify([w.owner, w.id, revision]);
export const snapsLeft = (left: number) => left <= 16;
type Saved = {
  pins: Record<string, Point>;
  layouts: Record<string, Layout>;
  hidden: string[];
  windows: Win[]; own: string[]; buttons: Placed[]; newIn: boolean };
const EMPTY: Saved = { pins: {}, layouts: {}, hidden: [], windows: [], own: [], buttons: [], newIn: true };

const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
export function readSaved(raw: string | null): Saved {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Saved> | null;
    if (!v || typeof v !== "object") return { ...EMPTY };
    return {
      pins: Object.fromEntries(Object.entries(v.pins ?? {}).filter(([, p]) => Number.isFinite(p?.x) && Number.isFinite(p?.y))),
      layouts: Object.fromEntries(Object.entries(v.layouts ?? {}).filter(([, l]) => l === "rows" || l === "cards")),
      hidden: Array.isArray(v.hidden) ? v.hidden.filter((k) => typeof k === "string") : [],
      windows: (Array.isArray(v.windows) ? v.windows : []).filter((w): w is Win => !!w && typeof w.id === "string").map((w) => ({ id: w.id, owner: w.owner === "sandbox" ? "sandbox" : "builder", x: num(w.x, 80), y: num(w.y, 60), w: num(w.w, 520), h: num(w.h, 480), z: num(w.z, 1) })),
      own: (Array.isArray(v.own) ? v.own : []).filter((x): x is string => typeof x === "string"),
      buttons: (Array.isArray(v.buttons) ? v.buttons : []).filter((b): b is Placed => !!b && typeof b.id === "string" && typeof b.to === "string").map((b) => ({ ...b, docked: b.docked === true, x: clamp01(num(b.x, 0.5)), y: clamp01(num(b.y, 0.5)), told: !!b.told })),
      newIn: v.newIn !== false,
    };
  } catch { return { ...EMPTY }; }
}
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** A window kept inside the box it pops up over (at least its head stays reachable), never bigger than it. */
export function fitWindow(w: Pick<Win, "x" | "y" | "w" | "h">, box: { w: number; h: number }): Pick<Win, "x" | "y" | "w" | "h"> {
  const ww = Math.min(Math.max(260, w.w), Math.max(1, box.w - 16)), hh = Math.min(Math.max(180, w.h), Math.max(1, box.h - 16));
  return { w: ww, h: hh, x: Math.max(8, Math.min(w.x, box.w - ww - 8)), y: Math.max(8, Math.min(w.y, box.h - hh - 8)) };
}

/** Where a new window opens: the middle of the box, a little lower and to the right of the last one opened. */
export function placeNew(open: readonly Win[], box: { w: number; h: number }, want = { w: 560, h: 520 }): Pick<Win, "x" | "y" | "w" | "h"> {
  const w = Math.min(want.w, Math.round(box.w * 0.62)), h = Math.min(want.h, Math.round(box.h * 0.78));
  const step = 28 * (open.length % 5);
  return fitWindow({ w, h, x: Math.round((box.w - w) / 2) + step, y: Math.round((box.h - h) / 2.4) + step }, box);
}

// Keep requested dimensions and coordinates independent of viewport clipping.
export function opening(s: Saved, id: string, owner: Owner, box: { w: number; h: number }, size = { w: 560, h: 520 }) {
  const pin = s.pins[pinKey({ id, owner, ...size })];
  if (pin) {
    const { x, y } = fitWindow({ ...size, ...pin }, box);
    return { ...size, x, y };
  }
  const { x, y } = placeNew(s.windows, box, size);
  return { ...size, x, y };
}

function read(): Saved { try { return readSaved(localStorage.getItem(KEY)); } catch { return { ...EMPTY }; } }
function keep(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* this visit only */ } }

type Store = Saved & {
  loaded: boolean;
  /** the Interfaces list under the panel icons is open */
  launcher: boolean;
  /** the Place a button form is open */
  placing: boolean;
  load: () => void;
  open: (id: string, owner: Owner | null, at?: Pick<Win, "x" | "y" | "w" | "h">) => void;
  close: (id: string) => void;
  move: (id: string, to: Partial<Pick<Win, "x" | "y" | "w" | "h">>) => void;
  front: (id: string) => void;
  /** J dropped a Builder interface into the sandbox: from now on it is the sandbox's own */
  makeOwn: (id: string) => void;
  /** …and back to the Builder's (its own copy in the sandbox goes) */
  giveBack: (id: string) => void;
  place: (b: Omit<Placed, "id" | "told" | "at">) => Placed;
  pin: (w: Win, on: boolean) => void;
  show: (key: string, visible: boolean) => void;
  keepLayout: (key: string, choice: Layout | null) => void;
  moveButton: (id: string, x: number, y: number, docked?: boolean) => void;
  told: (id: string) => void;
  unplace: (id: string) => void;
  setNewIn: (on: boolean) => void;
  setLauncher: (on: boolean) => void;
  setPlacing: (on: boolean) => void;
};

const saved = (s: Saved): Saved => ({ pins: s.pins, layouts: s.layouts, hidden: s.hidden, windows: s.windows, own: s.own, buttons: s.buttons, newIn: s.newIn });

export const useSandUi = create<Store>((set, get) => {
  const put = (p: Partial<Saved>) => { set(p); keep(saved({ ...get(), ...p })); };
  return {
    ...EMPTY, loaded: false, launcher: false, placing: false,
    load: () => { if (!get().loaded) set({ ...read(), loaded: true }); },
    open: (id, owner, at) => {
      get().load();
      const s = get();
      const z = Math.max(0, ...s.windows.map((w) => w.z)) + 1;
      const was = s.windows.find((w) => w.id === id);
      const who: Owner = owner ?? (s.own.includes(id) ? "sandbox" : "builder");
      if (was) { put({ windows: s.windows.map((w) => (w.id === id ? { ...w, owner: who, z } : w)) }); return; }
      put({ windows: [...s.windows, { id, owner: who, x: at?.x ?? 80, y: at?.y ?? 60, w: at?.w ?? 560, h: at?.h ?? 520, z }] });
    },
    close: (id) => put({ windows: get().windows.filter((w) => w.id !== id) }),
    move: (id, to) => put({ windows: get().windows.map((w) => (w.id === id ? { ...w, ...to } : w)) }),
    front: (id) => { const z = Math.max(0, ...get().windows.map((w) => w.z)) + 1; if (get().windows.find((w) => w.id === id)?.z === z - 1) return; put({ windows: get().windows.map((w) => (w.id === id ? { ...w, z } : w)) }); },
    makeOwn: (id) => { const s = get(); put({ own: s.own.includes(id) ? s.own : [...s.own, id], windows: s.windows.map((w) => (w.id === id ? { ...w, owner: "sandbox" } : w)) }); },
    giveBack: (id) => { const s = get(); put({ own: s.own.filter((x) => x !== id), windows: s.windows.map((w) => (w.id === id ? { ...w, owner: "builder" } : w)) }); },
    place: (b) => {
      get().load();
      const made: Placed = { ...b, x: clamp01(b.x), y: clamp01(b.y), id: `b${Date.now().toString(36)}`, told: false, at: new Date().toISOString() };
      put({ buttons: [...get().buttons, made] });
      return made;
    },
    pin: (w, on) => {
      const pins = { ...get().pins };
      if (on) pins[pinKey(w)] = { x: w.x, y: w.y };
      else delete pins[pinKey(w)];
      put({ pins });
    },
    show: (key, visible) => put({ hidden: visible ? get().hidden.filter(k => k !== key) : get().hidden.includes(key) ? get().hidden : [...get().hidden, key] }),
    keepLayout: (key, choice) => {
      const layouts = { ...get().layouts };
      if (choice) layouts[key] = choice;
      else delete layouts[key];
      put({ layouts });
    },
    moveButton: (id, x, y, docked = false) => {
      const buttons = get().buttons;
      const b = buttons.find(item => item.id === id);
      if (!b) return;
      const moved = { ...b, docked, x: clamp01(x), y: clamp01(y) };
      put({ buttons: [...buttons.filter(item => item !== b), moved] });
    },
    told: (id) => put({ buttons: get().buttons.map((b) => (b.id === id ? { ...b, told: true } : b)) }),
    unplace: (id) => put({ buttons: get().buttons.filter((b) => b.id !== id) }),
    setNewIn: (newIn) => put({ newIn }),
    setLauncher: (launcher) => set({ launcher, ...(launcher ? {} : { placing: false }) }),
    setPlacing: (placing) => set({ placing, ...(placing ? { launcher: true } : {}) }),
  };
});

/** The words the coordinator gets for a placed button, to make it for good next turn. */
export function buttonNote(b: Placed, target: string, where: string): string {
  return [
    `Sandbox button placed by J (🧭 SANDUI "place a button"), to make for good next turn:`,
    `- ${b.icon} "${b.label}" in ${b.colour}, opens ${target}`,
    `- where: ${Math.round(b.x * 100)}% across, ${Math.round(b.y * 100)}% down the sandbox (${where})`,
    `- it stays in his browser until then (localStorage polio.sandbox.ui.v1, button ${b.id}).`,
  ].join("\n");
}
