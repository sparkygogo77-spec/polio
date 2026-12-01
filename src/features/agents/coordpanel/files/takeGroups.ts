/**
 * 🔠 QBOARD (J, 1 Dec 2026 ~19:50, on Takes by round showing MOBS round 6 as seven "megalodon_r2_t1": "all of these rounds
 * and takes are the same thing so they shouldn't be distinguished here; this is the simulation, which is all the same,
 * and different from the models used in it").
 *
 * A round's takes grouped by MODEL: one entry per .glb (or model name), its clips / states listed inside it, never the
 * same model twice. A round whose takes are clips of a model placed in a world is a simulation scene, told apart from a
 * round of different models. Plain names ("Megalodon, take 1"), clip names as chips. No imports, so Node tests it.
 */

export type TakeIn = { key: string; label: string; model?: string; glb?: string; picture?: string; clip?: string };
export interface ModelGroup<T extends TakeIn = TakeIn> {
  /** The glb (or model name, or the take's key for a picture take): what makes it one entry. */
  id: string;
  /** "Megalodon, take 1" */
  name: string;
  /** The take a press on the name opens (the first). */
  first: T;
  /** Its clips / states, when the round shows one model doing several things. */
  clips: { label: string; take: T }[];
  /** A model shown once: its own words ("Sk8 grown"), not a clip. */
  note?: string;
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** "megalodon_r2_t1" → "Megalodon, take 1"; "spidercrab_clips" → "Spidercrab"; "great_white" → "Great white". */
export function modelName(model: string): string {
  const base = model.replace(/\.(glb|gltf)$/i, "").split(/[\\/]/).pop() ?? model;
  const take = /(?:^|[_-])t(\d+)$/i.exec(base);
  const words = base.replace(/(?:[_-]r\d+)?(?:[_-]t\d+)?$/i, "").replace(/[_-](clips?|states?|anim|model)$/i, "").replace(/[_-]+/g, " ").trim();
  return `${cap(words || base)}${take ? `, take ${Number(take[1])}` : ""}`;
}

/** "3 · Bite and shake" → "Bite and shake"; "T1 · Sk8 grown" → "Sk8 grown". */
export const clipWords = (label: string): string => label.replace(/^\s*[A-Z]?\d+\s*[·.:)-]\s*/i, "").trim() || label;

const keyOf = (t: TakeIn) => (t.glb ? t.glb.replace(/\\/g, "/").toLowerCase() : t.model ? t.model.toLowerCase() : `take:${t.key}`);

/** One entry per model, in the order the takes first name them. */
export function groupTakes<T extends TakeIn>(takes: readonly T[]): ModelGroup<T>[] {
  const by = new Map<string, ModelGroup<T>>();
  for (const t of takes) {
    const id = keyOf(t);
    let g = by.get(id);
    if (!g) {
      const named = t.model || (t.glb ? t.glb : "");
      g = { id, name: named ? modelName(named) : t.label, first: t, clips: [] };
      by.set(id, g);
    }
    g.clips.push({ label: clipWords(t.label), take: t });
  }
  /* A model shown once is just the model: its one label is not a clip. */
  for (const g of by.values()) if (g.clips.length === 1 && !g.first.clip) { const w = g.clips[0]!.label; g.clips = []; if (w && w !== g.name) g.note = w; }
  return [...by.values()];
}

/** A simulation scene: the round shows clips of models placed in a world (any take names a clip, or one model fills several takes). */
export const isScene = (takes: readonly TakeIn[]): boolean => takes.some((t) => !!t.clip) || groupTakes(takes).some((g) => g.clips.length > 1);
