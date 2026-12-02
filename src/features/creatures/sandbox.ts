"use client";
/**
 * 🌊 SIMVIEW2 step 0: the one sandbox in the model view. `main` is the model the view opened (its file's address); the
 * `guests` stand in the same world beside it, each alive, each with its own behaviour pane; `selected` is the one the
 * pane shows ("main" or a guest's id). A round's "open all" fills it with every take; J adds any model from the pane.
 * Kept in this browser, so a reload brings the same sandbox back.
 */
import { create } from "zustand";
import { memberId } from "./herd";

export type Member = { id: string; name: string; url: string };
type SandboxState = {
  main: string | null;
  guests: Member[];
  selected: string;
  open: (main: string, guests: { name: string; url: string }[]) => void;
  add: (m: { name: string; url: string }) => string | null;
  remove: (id: string) => void;
  swap: (id: string, to: { name: string; url: string }) => void;
  setMain: (url: string) => void;
  select: (id: string) => void;
  clear: () => void;
};

const KEY = "polio.sandbox.v1";
type Saved = Pick<SandboxState, "main" | "guests" | "selected">;
const load = (): Saved => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    if (v && Array.isArray(v.guests)) return { main: typeof v.main === "string" ? v.main : null, guests: v.guests.filter((g) => g && typeof g.url === "string"), selected: typeof v.selected === "string" ? v.selected : "main" };
  } catch { /* a private window: this visit only */ }
  return { main: null, guests: [], selected: "main" };
};
const keep = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify({ main: s.main, guests: s.guests, selected: s.selected })); } catch { /* this visit only */ } };

/** A fresh id for a member: its file's, with a number when that file is in the sandbox already. */
function freshId(url: string, taken: readonly string[]): string {
  const base = memberId(url);
  let id = base, n = 2;
  while (taken.includes(id) || id === "main") id = `${base}-${n++}`;
  return id;
}

export const useSandbox = create<SandboxState>((set, get) => {
  const put = (s: Partial<Saved>) => { set(s); keep({ ...get(), ...s }); };
  return {
    ...(typeof window === "undefined" ? { main: null, guests: [], selected: "main" } : load()),
    open: (main, list) => {
      const guests: Member[] = [];
      for (const g of list) if (g.url !== main) guests.push({ id: freshId(g.url, guests.map((x) => x.id)), name: g.name, url: g.url });
      put({ main, guests, selected: "main" });
    },
    add: (m) => {
      const s = get();
      if (!s.main) return null;
      const id = freshId(m.url, s.guests.map((x) => x.id));
      put({ guests: [...s.guests, { id, name: m.name, url: m.url }], selected: id });
      return id;
    },
    remove: (id) => { const s = get(); put({ guests: s.guests.filter((g) => g.id !== id), selected: s.selected === id ? "main" : s.selected }); },
    /* J (01:09: "keep the same sandbox and literally just swap the spiders out"): the guest's place stays; only its file changes. */
    swap: (id, to) => put({ guests: get().guests.map((g) => (g.id === id ? { ...g, name: to.name, url: to.url } : g)) }),
    setMain: (url) => put({ main: url }),
    select: (id) => put({ selected: id }),
    clear: () => put({ main: null, guests: [], selected: "main" }),
  };
});
