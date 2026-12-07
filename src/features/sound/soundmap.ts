/**
 * 🔊 SOUNDMAP rules (no React, no imports but data, so `tests/soundmap.mjs` runs them in Node):
 *   1. the map: every model's rows (`soundMap`), the studio's made sounds joined in from its presets;
 *   2. the track: the queued steps' sounds as marks on one time line (`trackMarks`), J's edits applied (`editMark`:
 *      retime by frame, swap, mute, volume); a step with no sound gives a red "missing" mark;
 *   3. the gaps: every step with nothing playing, with its suggestion (`gaps`);
 *   4. saving: `modFile` is what the mod reads (`assets/lanternring/soundmap.json`): per step, its sounds with tick,
 *      volume and pitch; `soundsJsonAdds` the `sounds.json` entries for made sounds the mod does not have yet.
 */
import { PRESETS } from "./presets.ts";
import { eventName, soundsJson } from "./synth.ts";
import { MODEL_LABELS, NO_ANIMS, ROWS, type MapRow } from "./soundmapData.ts";

export const TICKS = 20;
export type { MapRow };

/** Every row: the mod's, then the studio's made sounds (each cue a row on that clip). */
export function allRows(): MapRow[] {
  const made: MapRow[] = PRESETS.flatMap((p) => p.cues.map((c) => ({
    model: p.creature, anim: c.clip.replace(`${p.creature}_`, ""), step: c.clip, label: `${p.name} on ${c.clip.replace(/_/g, " ")}`,
    sound: `studio:${p.id}`, tick: Math.round(c.at * TICKS), volume: 1, pitch: 1, source: "made" as const, where: "sound studio preset",
  })));
  return [...ROWS, ...made];
}

/** The map, model by model, in the order the project shows them. */
export function soundMap(rows: MapRow[] = allRows()): { model: string; label: string; rows: MapRow[] }[] {
  const ids = Array.from(new Set(rows.map((r) => r.model)));
  return [
    ...ids.map((m) => ({ model: m, label: MODEL_LABELS[m] ?? m, rows: rows.filter((r) => r.model === m) })),
    ...NO_ANIMS.map((n) => ({ model: n.model, label: `${n.label} (no recorded animations yet)`, rows: [] })),
  ];
}

/** Every step with nothing playing (a step that has any sound is not a gap). */
export function gaps(rows: MapRow[] = allRows()): MapRow[] {
  const sounded = new Set(rows.filter((r) => r.source !== "missing").map((r) => r.step));
  return rows.filter((r) => r.source === "missing" && !sounded.has(r.step));
}

/** A short plain name for a sound id ("minecraft:item.crossbow.shoot" → "crossbow shoot"). */
export function shortName(id?: string): string {
  if (!id) return "missing";
  if (id.startsWith("studio:")) { const p = PRESETS.find((x) => `studio:${x.id}` === id); return p ? `${p.creature} ${p.name.toLowerCase()}` : id.slice(7); }
  const tail = id.replace(/^[a-z_]+:/, "").split(".");
  return tail.slice(1).join(" ").replace(/_/g, " ") || tail[0]!;
}

/* ---------- the track ---------- */
export type MarkEdit = { tick?: number; sound?: string; mute?: boolean; volume?: number };
export type Edits = Record<string, MarkEdit>;
export type Mark = {
  /** `<step>~<n>`: the same edit applies wherever the step is queued, and is what the mod file keys by. */
  id: string; step: string; item: string;
  /** Seconds on the queue's time line, and the tick inside the step. */
  at: number; tick: number;
  sound?: string; name: string; volume: number; pitch: number; muted: boolean; missing: boolean; suggest?: string; edited: boolean;
};
export type Queued = { key: string; node: string; seconds: number; variantId?: string };

/** The rows for one queued step: its variant's own rows first (construct-wall), else the step's. */
export function rowsForStep(q: Pick<Queued, "node" | "variantId">, rows: MapRow[] = allRows()): MapRow[] {
  const own = q.variantId ? rows.filter((r) => r.step === q.variantId) : [];
  return own.length ? own : rows.filter((r) => r.step === q.node);
}

export function trackMarks(queue: readonly Queued[], edits: Readonly<Edits> = {}, rows: MapRow[] = allRows()): { total: number; starts: number[]; marks: Mark[] } {
  let t = 0;
  const starts: number[] = [];
  const marks: Mark[] = [];
  for (const q of queue) {
    starts.push(t);
    const mine = rowsForStep(q, rows);
    const step = mine[0]?.step ?? q.variantId ?? q.node;
    const list = mine.length ? mine : [{ step, label: q.node, tick: 0, volume: 1, pitch: 1, source: "missing", model: "", anim: "", suggest: "Nothing in the map for this step yet." } as MapRow];
    list.forEach((r, i) => {
      const id = `${step}~${i}`;
      const e = edits[id] ?? {};
      const missing = r.source === "missing" && !e.sound;
      const tick = Math.max(0, Math.round(e.tick ?? r.tick));
      marks.push({
        id, step, item: q.key, at: Math.min(t + q.seconds, t + tick / TICKS), tick, sound: e.sound ?? r.sound, name: missing ? "missing" : shortName(e.sound ?? r.sound),
        volume: e.volume ?? r.volume, pitch: r.pitch, muted: !!e.mute, missing, suggest: r.suggest, edited: Object.keys(e).length > 0,
      });
    });
    t += q.seconds;
  }
  return { total: t, starts, marks };
}

/** One edit on one mark (merged with what is there); a tick is whole and never before the step. */
export function editMark(edits: Readonly<Edits>, id: string, p: MarkEdit): Edits {
  const next = { ...(edits[id] ?? {}), ...p };
  if (next.tick != null) next.tick = Math.max(0, Math.round(next.tick));
  if (next.volume != null) next.volume = Math.min(2, Math.max(0, Math.round(next.volume * 100) / 100));
  return { ...edits, [id]: next };
}

/** Dragging a mark `dx` pixels on a track `width` pixels wide showing `total` seconds: the new tick. */
export function dragTick(tick0: number, dx: number, width: number, total: number): number {
  return Math.max(0, Math.round(tick0 + (dx / Math.max(1, width)) * total * TICKS));
}

/** The short list a press offers to swap a sound for: the model's own sounds, then the suggestion's, at most 6. */
export function swapList(step: string, rows: MapRow[] = allRows()): string[] {
  const here = rows.find((r) => r.step === step);
  const model = here?.model;
  const fromSuggest = (here?.suggest?.match(/(minecraft|lanternring|studio):[a-z0-9_.\-]+/g) ?? []).map((s) => s.replace(/\.$/, ""));
  const sameModel = rows.filter((r) => r.model === model && r.sound).map((r) => r.sound!);
  return Array.from(new Set([...fromSuggest, ...rows.filter((r) => r.step === step && r.sound).map((r) => r.sound!), ...sameModel])).slice(0, 6);
}

/* ---------- saving: what the mod reads ---------- */
export type ModSound = { sound: string; tick: number; volume: number; pitch: number };
export type ModFile = { format: "lanternring-soundmap/1"; ticksPerSecond: number; note: string; steps: Record<string, ModSound[]>; missing: { step: string; suggest?: string }[] };

/**
 * `assets/lanternring/soundmap.json` for a mod lane to read: per 🎞 ANIMMAP step id (a WebState is the id minus
 * `web-`), the sounds to play on entering it, each at its tick. J's edits are applied; muted ones are left out;
 * `studio:<id>` becomes `lanternring:<id>` (its sounds.json entry is in `soundsJsonAdds`).
 */
export function modFile(edits: Readonly<Edits> = {}, rows: MapRow[] = allRows()): ModFile {
  const steps: Record<string, ModSound[]> = {};
  const byStep = new Map<string, MapRow[]>();
  for (const r of rows) byStep.set(r.step, [...(byStep.get(r.step) ?? []), r]);
  for (const [step, list] of byStep) {
    list.forEach((r, i) => {
      const e = edits[`${step}~${i}`] ?? {};
      const sound = e.sound ?? r.sound;
      if (!sound || e.mute) return;
      (steps[step] ??= []).push({ sound: modName(sound), tick: Math.round(e.tick ?? r.tick), volume: e.volume ?? r.volume, pitch: r.pitch });
    });
  }
  const missing = gaps(rows).filter((g) => !steps[g.step]).map((g) => ({ step: g.step, suggest: g.suggest }));
  return { format: "lanternring-soundmap/1", ticksPerSecond: TICKS, note: "Made by the Builder's sound map (🔊 SOUNDMAP). Play each step's sounds at their tick after entering it.", steps, missing };
}

/** A studio sound's name in the mod: the studio's own event name (`studio:spider-bite` → `lanternring:entity.spider.bite`). */
export function modName(sound: string): string {
  if (!sound.startsWith("studio:")) return sound;
  const p = PRESETS.find((x) => `studio:${x.id}` === sound);
  return p ? `lanternring:${eventName(p)}` : sound.replace(/^studio:/, "lanternring:");
}

/** sounds.json entries the mod needs for the studio sounds the file names, in the studio's own format (its Save writes the files). */
export function soundsJsonAdds(file: ModFile): Record<string, { subtitle: string; sounds: string[] }> {
  const used = new Set(Object.values(file.steps).flat().map((s) => s.sound));
  return soundsJson("lanternring", PRESETS.filter((p) => used.has(`lanternring:${eventName(p)}`)));
}
