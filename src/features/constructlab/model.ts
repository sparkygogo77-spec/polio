/**
 * 🐂 CONSTRUCTLAB: the numbers behind a construct page, with no imports, so Node runs it straight in the tests.
 *
 * A construct is one JSON file in `constructs/` (its settings, units, where each lives in the mod, which scene).
 * `where` says what Save can do with a setting:
 *  - "file": a key in the mod's config/lanternring-tuning.json (RingTuning), read when Minecraft starts;
 *  - "code": a constant in the mod's Java (named in `code`), not editable in game yet;
 *  - "new": not in the mod at all, a what-if for the loop;
 *  - "page": only this page (your hold, loop speed).
 */

import type { FormSpec } from "./forms.ts";
export type Where = "file" | "code" | "new" | "page";

export type Setting = {
  key: string;
  group: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** The mod's own default. */
  modDefault: number;
  /** J's game when the file was read (his lanternring-tuning.json for "file" ones; else the mod default). */
  game: number;
  where: Where;
  fileKey?: string;
  code?: string;
  bool?: boolean;
  explain: string;
};

export type Construct = {
  id: string;
  name: string;
  ring: string;
  emoji: string;
  level: string;
  sim: string;
  modFiles: string[];
  tuningFile: string;
  gameRead: string;
  model: { file: string; px: number; noseIsMinusZ: boolean; boxes: Box[] };
  /** 🫨 FEELPACK: how it forms and shatters (forms.ts); its sliders (formTime, holdTime, shatterTime, scatter, piece, light) move it. */
  form?: FormSpec;
  groups: { id: string; label: string }[];
  settings: Setting[];
};

/** Every setting a construct page knows; a new construct adds its own keys here. */
export type Known = {
  chargeTime: number; hold: number; costMin: number; costMax: number; runTime: number; minRun: number; maxRun: number; fade: number;
  damage: number; hitAgain: number; flingForward: number; flingSide: number; flingUp: number; knockback: number; mobFire: number;
  diameter: number; depth: number; hardness: number; explosive: number; blastEvery: number; debrisShare: number; debrisChance: number;
  debrisCount: number; debrisThrow: number; debrisLands: number; fire: number; cooldown: number; afterglow: number; lightEvery: number;
  scale: number; simSpeed: number;
};
export type Values = Known & Record<string, number>;
export type Box = [number, number, number, number, number, number];

/** 🫨 FEELPACK: a construct's form with its sliders' values over it (null: it has no form). */
export function formOf(c: Construct, v: Record<string, number | undefined>): FormSpec | null {
  const f = c.form;
  if (!f) return null;
  const n = (k: string, d: number) => (typeof v[k] === "number" && Number.isFinite(v[k]) ? (v[k] as number) : d);
  return { ...f, formS: n("formTime", f.formS), holdS: n("holdTime", f.holdS), shatterS: n("shatterTime", f.shatterS), scatter: n("scatter", f.scatter), piece: n("piece", f.piece), light: n("light", f.light) };
}

/** Every setting at J's game values. */
export function gameValues(c: Construct): Values {
  const v: Record<string, number> = {};
  for (const s of c.settings) v[s.key] = s.game;
  return v as Values;
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** The bull's size in blocks from its model and its scale (RageBull.NOSE / RUMP). */
export function bullSize(c: Construct, v: Values) {
  const k = (v.scale ?? 8.5) / c.model.px;
  let x0 = 0, x1 = 0, z0 = 0, z1 = 0, h = 0;
  for (const [a, b, cc, d, top] of c.model.boxes) { x0 = Math.min(x0, a); x1 = Math.max(x1, cc); z0 = Math.min(z0, b); z1 = Math.max(z1, d); h = Math.max(h, top); }
  return {
    /** Nose ahead of its middle: 28 px in the model, as the mod says. */
    nose: 28 * k,
    /** Rump behind its middle: 16 px. */
    rump: 16 * k,
    width: (x1 - x0) * k,
    length: (z1 - z0) * k,
    height: h * k,
    k,
  };
}

/**
 * How far it runs, the mod's way: run = MIN_RUN + (MAX_RUN - MIN_RUN) × charge; it moves MAX_RUN / ticks(full run)
 * blocks a tick and stops on the first tick it is run blocks from where it appeared, so it can overshoot a little.
 */
export function track(c: Construct, v: Values) {
  const size = bullSize(c, v);
  const fraction = clamp((v.hold ?? 100) / 100, 0, 1);
  const run = v.minRun + (v.maxRun - v.minRun) * fraction;
  const fullTicks = Math.max(1, Math.round(v.runTime * 20));
  const speed = v.maxRun / fullTicks;
  const ticks = Math.max(0, Math.ceil(run / speed - 1e-9));
  const travelled = ticks * speed;
  /** It appears with its rump one block ahead of the player's feet. */
  const spawn = size.rump + 1;
  return {
    fraction,
    run,
    speed,
    ticks,
    seconds: ticks / 20,
    travelled,
    spawn,
    /** Where its middle stops, from the player's feet. */
    stop: spawn + travelled,
    /** How far the tunnel reaches from the player's feet: to its nose when it stops (RageBull.reach). */
    tunnelEnd: spawn + travelled + size.nose + 0.5,
    size,
    cost: v.costMin + (v.costMax - v.costMin) * fraction,
  };
}

/**
 * The tuning file with this page's "file" settings put in, kept the mod's way: only values that differ from the
 * mod's default are written (RingTuning.save), with "_only_changed": 1, and every other key J has is kept as it was.
 */
export function mergeTuning(c: Construct, v: Values, current: Record<string, unknown> | null): Record<string, unknown> {
  const out: Record<string, unknown> = { _only_changed: 1, ...(current ?? {}) };
  out._only_changed = 1;
  for (const s of c.settings) {
    if (s.where !== "file" || !s.fileKey) continue;
    const val = v[s.key];
    if (val === undefined) continue;
    if (Math.abs(val - s.modDefault) < 1e-6) delete out[s.fileKey];
    else out[s.fileKey] = Math.round(val * 20) / 20;
  }
  return out;
}

/** The settings the mod can't read yet ("code" and "new"), changed from the mod, for a mod chat to wire. */
export function proposal(c: Construct, v: Values) {
  const changed = c.settings.filter((s) => (s.where === "code" || s.where === "new") && Math.abs((v[s.key] ?? s.game) - s.modDefault) > 1e-6);
  return {
    construct: c.id,
    note: "Settings the mod does not read from a file yet. 'code' is a Java constant to change or move into RingTuning; 'new' is not in the mod.",
    settings: changed.map((s) => ({ key: s.key, where: s.where, code: s.code ?? null, mod: s.modDefault, want: v[s.key], unit: s.unit })),
  };
}

/** The pretty value for a slider: whole numbers plain, else up to 2 places. */
export function show(n: number, s: Pick<Setting, "bool" | "unit">) {
  if (s.bool) return n >= 0.5 ? "on" : "off";
  const t = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "");
  return s.unit === "%" ? `${t}%` : s.unit === "×" ? `${t}×` : t;
}

/** Where the strip puts things: px a block, the player's feet (x0) and the tunnel's end (end). `span` keeps one scale while a ghost is shown. */
export function stripLayout(t: { tunnelEnd: number; spawn: number; stop: number }, width: number, span = t.tunnelEnd) {
  const x0 = 28;
  const px = (width - x0 - 22) / Math.max(1, span);
  return { px, x0, end: x0 + t.tunnelEnd * px, spawn: x0 + t.spawn * px, stop: x0 + t.stop * px };
}
