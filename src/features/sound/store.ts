"use client";
/**
 * 🔊 SOUNDSTUDIO: J's sounds, kept in the browser. They start as the presets; every change he makes is his copy,
 * and a preset added later joins the list without touching what he changed.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { followOtherTabs, neverSaved } from "@/core/otherTabs";
import { PRESETS, presetOf } from "./presets";
import type { Cue, Layer, Sound } from "./synth";

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

type State = {
  sounds: Sound[];
  /** The Model view plays the sounds tied to a model's clips. */
  inModels: boolean;
  setInModels: (on: boolean) => void;
  patch: (id: string, p: Partial<Sound>) => void;
  patchLayer: (id: string, layer: string, p: Partial<Layer>) => void;
  addLayer: (id: string) => string;
  removeLayer: (id: string, layer: string) => void;
  setCues: (id: string, cues: Cue[]) => void;
  /** Back to how the preset came. */
  reset: (id: string) => void;
  /** A new empty sound for a creature. */
  add: (creature: string) => string;
};

const edit = (sounds: Sound[], id: string, f: (s: Sound) => Sound) => sounds.map((s) => (s.id === id ? f(s) : s));

export const useSounds = create<State>()(
  persist(
    (set, get) => ({
      sounds: copy(PRESETS),
      inModels: true,
      setInModels: (on) => set({ inModels: on }),
      patch: (id, p) => set((st) => ({ sounds: edit(st.sounds, id, (s) => ({ ...s, ...p })) })),
      patchLayer: (id, layer, p) => set((st) => ({ sounds: edit(st.sounds, id, (s) => ({ ...s, layers: s.layers.map((l) => (l.id === layer ? { ...l, ...p } : l)) })) })),
      addLayer: (id) => {
        const lid = `${id}-${Date.now().toString(36)}`;
        set((st) => ({ sounds: edit(st.sounds, id, (s) => ({ ...s, layers: [...s.layers, { id: lid, name: `Layer ${s.layers.length + 1}`, wave: "sine", start: 0, length: 0.3, from: 440, to: 220, gain: 0.5, attack: 0.01, release: 0.15 }] })) }));
        return lid;
      },
      removeLayer: (id, layer) => set((st) => ({ sounds: edit(st.sounds, id, (s) => ({ ...s, layers: s.layers.filter((l) => l.id !== layer) })) })),
      setCues: (id, cues) => set((st) => ({ sounds: edit(st.sounds, id, (s) => ({ ...s, cues })) })),
      reset: (id) => { const p = presetOf(id); if (p) set((st) => ({ sounds: edit(st.sounds, id, () => copy(p)) })); },
      add: (creature) => {
        const n = get().sounds.filter((s) => s.creature === creature).length + 1;
        const id = `${creature}-new-${Date.now().toString(36)}`;
        set((st) => ({ sounds: [...st.sounds, { id, name: `New sound ${n}`, creature, action: `sound_${n}`, cues: [], layers: [{ id: `${id}-1`, name: "Layer 1", wave: "sine", start: 0, length: 0.3, from: 440, to: 220, gain: 0.5, attack: 0.01, release: 0.15 }] }] }));
        return id;
      },
    }),
    {
      name: "polio.sound-studio.v1",
      partialize: (s) => ({ sounds: s.sounds, inModels: s.inModels }),
      merge: (kept, now) => {
        const k = (kept ?? {}) as Partial<State>;
        const mine = Array.isArray(k.sounds) ? k.sounds : [];
        const missing = PRESETS.filter((p) => !mine.some((s) => s.id === p.id));
        return { ...now, ...k, sounds: [...mine, ...copy(missing)] };
      },
    },
  ),
);

/* A sound added or changed in another tab is taken in, so the next change here does not save over it. */
followOtherTabs(useSounds, (saved, now, was) => {
  if (!Array.isArray(saved.sounds) || !saved.sounds.every((s) => typeof s?.id === "string" && Array.isArray(s.layers))) return null;
  const theirs = saved.sounds as Sound[];
  /* A preset the other tab's older copy lacks is in this tab's list already. */
  const mine = now.sounds.filter((s) => !theirs.some((t) => t.id === s.id) && presetOf(s.id));
  const unsaved = neverSaved(now.sounds, [...theirs, ...mine], was && (was.sounds ?? []), (s) => s.id);
  return { ...now, sounds: [...theirs, ...unsaved, ...mine], inModels: typeof saved.inModels === "boolean" ? saved.inModels : now.inModels };
});
