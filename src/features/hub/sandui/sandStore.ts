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
import type { MagneticEdge } from "./holdRules";
import { create } from "zustand";
import { hearOtherTabs, isPlain, parsed, rebase } from "@/core/otherTabs";

export type Owner = "builder" | "sandbox";
export type Win = { id: string; owner: Owner; x: number; y: number; w: number; h: number; z: number };
export type Placed = { inFolder?: boolean; docked?: boolean; edge?: MagneticEdge; pinned?: boolean; rating?: number; id: string; to: string; label: string; icon: string; colour: string; x: number; y: number; told: boolean; at: string };

const KEY = "polio.sandbox.ui.v1";
export type Layout = "rows" | "cards";
type Point = Pick<Win, "x" | "y">;
export const pinKey = (w: Pick<Win, "owner" | "id" | "w" | "h">) => JSON.stringify([w.owner, w.id, w.w, w.h]);
export const layoutKey = (w: Pick<Win, "owner" | "id">, revision = 1) => JSON.stringify([w.owner, w.id, revision]);
export const snapsLeft = (left: number) => left <= 16;
const doom: Placed = {
  id: "builtin-doom", to: "doom", label: "Doom", icon: "⭐", colour: "#7bd389",
  docked: false, edge: "free", told: true, x: 0.5, y: 0.4, at: "2026-12-20",
};
const originalId = "bmxv9kjnh";
const isDoom = (b: Placed) => b.id === doom.id || b.id === originalId || b.to === doom.to;

// Prefer the person's shortcut over the automatically inserted December 19 copy.
function restoreDoom(buttons: Placed[], dismissed: string[]) {
  const removed = dismissed.includes(doom.id) || dismissed.includes(originalId);
  const chosen = buttons.find(b => b.id === originalId)
    ?? buttons.find(b => b.to === doom.to && b.id !== doom.id)
    ?? buttons.find(b => b.id === doom.id);
  if (!chosen) return removed ? buttons : [...buttons, doom];
  if (removed && (chosen.id === doom.id || chosen.id === originalId)) return buttons.filter(b => !isDoom(b));
  const oldDefault = chosen.id === doom.id && chosen.at === "2026-12-19" && chosen.icon === "🎭"
    && chosen.x === 0 && chosen.y === 0.35 && chosen.edge === "left" && !chosen.pinned
    && chosen.label === doom.label && chosen.colour === doom.colour;
  return buttons.filter(b => !isDoom(b) || b === chosen).map(b =>
    b !== chosen ? b : oldDefault ? { ...b, ...doom } : { ...b, told: true });
}
type Saved = {
  dismissedBuiltins: string[];
  ratings: Record<string, number>;
  pins: Record<string, Point>;
  layouts: Record<string, Layout>;
  hidden: string[];
  windows: Win[]; own: string[]; buttons: Placed[]; newIn: boolean };
const EMPTY: Saved = { dismissedBuiltins: [], ratings: {}, pins: {}, layouts: {}, hidden: [], windows: [], own: [], buttons: [doom], newIn: true };

const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
export function readSaved(raw: string | null): Saved {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Saved> | null;
    if (!v || typeof v !== "object") return { ...EMPTY };
    const dismissedBuiltins = Array.isArray(v.dismissedBuiltins) ? v.dismissedBuiltins.filter(id => typeof id === "string") : [];
    const buttons: Placed[] = [];
    for (const b of Array.isArray(v.buttons) ? v.buttons : []) {
      if (!b || typeof b.id !== "string" || typeof b.to !== "string" || dismissedBuiltins.includes(b.id) || buttons.some(x => x.id === b.id)) continue;
      const docked = b.docked ?? (b.edge === "left" || b.edge === "right" || b.edge === "bottom");
      const edge = !docked ? "free" : b.edge === "right" || b.edge === "bottom" ? b.edge : "left";
      buttons.push({ ...b, docked, edge, x: clamp01(num(b.x, 0.5)), y: clamp01(num(b.y, 0.5)), told: !!b.told });
    }
    return {
      dismissedBuiltins, buttons: restoreDoom(buttons, dismissedBuiltins),
      ratings: Object.fromEntries(Object.entries(v.ratings ?? {}).filter(([, n]) => Number.isInteger(n) && n >= 1 && n <= 10)),
      pins: Object.fromEntries(Object.entries(v.pins ?? {}).filter(([, p]) => Number.isFinite(p?.x) && Number.isFinite(p?.y))),
      layouts: Object.fromEntries(Object.entries(v.layouts ?? {}).filter(([, l]) => l === "rows" || l === "cards")),
      hidden: Array.isArray(v.hidden) ? v.hidden.filter((k) => typeof k === "string") : [],
      windows: (Array.isArray(v.windows) ? v.windows : []).filter((w): w is Win => !!w && typeof w.id === "string").map((w) => ({ id: w.id, owner: w.owner === "sandbox" ? "sandbox" : "builder", x: num(w.x, 80), y: num(w.y, 60), w: num(w.w, 520), h: num(w.h, 480), z: num(w.z, 1) })),
      own: (Array.isArray(v.own) ? v.own : []).filter((x): x is string => typeof x === "string"),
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

/** What the browser holds now; undefined when there is none, or it cannot be read. */
function held(): Saved | undefined {
  try { const raw = localStorage.getItem(KEY); return isPlain(parsed(raw)) ? readSaved(raw) : undefined; } catch { return undefined; }
}
/** False when the browser is too full: it stays for this visit. */
export function writeSaved(s: Saved): boolean { try { localStorage.setItem(KEY, JSON.stringify(saved(s))); return true; } catch { return false; } }

const byId = (list: readonly Placed[]) => Object.fromEntries(list.map((b) => [b.id, b]));
const asSet = (list: readonly string[]) => Object.fromEntries(list.map((k) => [k, true]));
/**
 * What this tab changed since `base` (the last copy it shared with the browser), over what another tab saved: by button, by
 * window key, by name. The windows are left out: what is open, and where, is each tab's own.
 */
export function joinSaved(base: Saved, mine: Saved, theirs: Saved): Omit<Saved, "windows"> {
  const names = (k: "hidden" | "own" | "dismissedBuiltins") => {
    const next = Object.keys(rebase(asSet(base[k]), asSet(mine[k]), asSet(theirs[k])));
    return next.join("\n") === mine[k].join("\n") ? mine[k] : next;
  };
  const dismissedBuiltins = names("dismissedBuiltins");
  let buttons = Object.values(rebase(byId(base.buttons), byId(mine.buttons), byId(theirs.buttons))).filter((b) => !dismissedBuiltins.includes(b.id));
  if (buttons.filter(isDoom).length > 1) buttons = restoreDoom(buttons, dismissedBuiltins);
  return {
    dismissedBuiltins, buttons, hidden: names("hidden"), own: names("own"),
    ratings: rebase(base.ratings, mine.ratings, theirs.ratings),
    pins: rebase(base.pins, mine.pins, theirs.pins),
    layouts: rebase(base.layouts, mine.layouts, theirs.layouts),
    newIn: mine.newIn === base.newIn ? theirs.newIn : mine.newIn,
  };
}

type Store = Saved & {
  loaded: boolean;
  /** the bottom edit folder is open */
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
  moveButton: (id: string, x: number, y: number, edge?: MagneticEdge | boolean) => void;
  editButton: (id: string, patch: Partial<Pick<Placed, "label" | "colour" | "pinned" | "rating" | "inFolder">>) => void;
  rateWindow: (w: Win, rating: number) => void;
  told: (id: string) => void;
  unplace: (id: string) => void;
  setNewIn: (on: boolean) => void;
  setLauncher: (on: boolean) => void;
  setPlacing: (on: boolean) => void;
};

const saved = (s: Saved): Saved => ({ dismissedBuiltins: s.dismissedBuiltins, ratings: s.ratings, pins: s.pins, layouts: s.layouts, hidden: s.hidden, windows: s.windows, own: s.own, buttons: s.buttons, newIn: s.newIn });

export const useSandUi = create<Store>((set, get) => {
  /** The last copy this tab shared with the browser. */
  let base: Saved = EMPTY;
  const put = (p: Partial<Saved>) => {
    const theirs = held() ?? base, mine = { ...saved(get()), ...p };
    /* Not read yet: the windows kept from the last visit are not this tab's to drop. */
    const windows = p.windows || get().loaded ? mine.windows : theirs.windows;
    const next = { ...joinSaved(base, mine, theirs), windows };
    base = theirs;
    set(next);
    if (writeSaved(next)) base = next;
  };
  hearOtherTabs(KEY, () => {
    const theirs = get().loaded ? held() : undefined;
    if (!theirs) return;
    const next = joinSaved(base, saved(get()), theirs);
    base = theirs;
    set(next);
  });
  return {
    ...EMPTY, loaded: false, launcher: false, placing: false,
    load: () => { if (!get().loaded) { base = held() ?? { ...EMPTY }; set({ ...base, loaded: true }); } },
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
      const existing = b.to === doom.to && get().buttons.find(isDoom);
      if (existing) return existing;
      const made: Placed = { ...b, edge: b.docked ? b.edge ?? "left" : "free", x: clamp01(b.x), y: clamp01(b.y), id: `b${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`, told: false, at: new Date().toISOString() };
      put({ buttons: [...get().buttons, made] });
      return made;
    },
    pin: (w, on) => {
      get().load();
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
    rateWindow: (w, rating) => put({ ratings: { ...get().ratings, [layoutKey(w)]: rating } }),
    editButton: (id, patch) => put({ buttons: get().buttons.map(b => b.id === id ? { ...b, ...patch } : b) }),
    moveButton: (id, x, y, target = "free") => {
      const buttons = get().buttons;
      const b = buttons.find(item => item.id === id);
      if (!b || b.pinned) return;
      const edge = typeof target === "boolean" ? target ? "left" : "free" : target;
      const moved = { ...b, edge, docked: edge !== "free", x: clamp01(x), y: clamp01(y) };
      put({ buttons: buttons.map(item => item === b ? moved : item) });
    },
    told: (id) => put({ buttons: get().buttons.map((b) => (b.id === id ? { ...b, told: true } : b)) }),
    unplace: (id) => {
      get().load();
      const { buttons, dismissedBuiltins } = get();
      put({ buttons: buttons.filter(b => b.id !== id),
        dismissedBuiltins: buttons.some(b => b.id === id && isDoom(b)) && !dismissedBuiltins.includes(doom.id)
          ? [...dismissedBuiltins, doom.id] : dismissedBuiltins });
    },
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
