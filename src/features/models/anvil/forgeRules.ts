/**
 * 🔨 ANVILFORGE (J, 12 Dec 2026): "this should be into an anvil full of lava and I want a villager performing the task of
 * pulling it out with those metal pincer looking things and using his own anvil to merge something before new models are
 * placed in my anvil … where i can actively live expand and separate attachments, take them off put them back on … i
 * should be able to right click prompt and adjust the settings appropriate to each setting".
 *
 * The plain rules, with no page and no three.js (tests/anvilforge.mjs runs this file as it is):
 *   parts       which bones of a gun are attachments, what each is, and which way it comes off
 *   the forge   what the smith does at each moment of one piece
 *   settings    what each kind of part can be set to, read from its own card numbers first
 *   the note    what Polish again and Send set tell the chat that made it
 */

/* --------------------------------------------------------------------------------------------------------- the parts */

export type PartKind = "Magazine" | "Light" | "Laser" | "Silencer" | "Sight" | "Grip";
export type V3 = [number, number, number];
/** The gun's axes (the model chats' rule): +x the muzzle, +y up, z its sides. `pull` is in gun lengths. */
const SLOTS: { slot: string; kind: PartKind; pull: V3 }[] = [
  { slot: "mag", kind: "Magazine", pull: [0.1, -0.24, 0] },
  { slot: "rail", kind: "Light", pull: [0.34, -0.2, 0] },
  { slot: "guard", kind: "Laser", pull: [0.1, -0.4, 0] },
  { slot: "side", kind: "Laser", pull: [0.12, -0.1, 0.4] },
  { slot: "muzzle", kind: "Silencer", pull: [0.5, 0, 0] },
  { slot: "sight", kind: "Sight", pull: [0, 0.34, 0] },
  { slot: "gripL", kind: "Grip", pull: [-0.04, 0, -0.34] },
  { slot: "gripR", kind: "Grip", pull: [-0.04, 0, 0.34] },
];
/** "a_mag" → the magazine's slot. A model's own bones are `g_*`; what can come off is `a_*`. */
export function slotOf(node: string): { slot: string; kind: PartKind; pull: V3 } | null {
  const m = /^a_([a-z]+)(?:_?\d+)?$/i.exec(node);
  return (m && SLOTS.find((s) => s.slot.toLowerCase() === m[1]!.toLowerCase())) || null;
}
/** The two grip halves are one thing to him. */
export const groupOf = (slot: string) => (/^grip/i.test(slot) ? "grip" : slot);

/** An option's own list of parts ("mag2", ["sight1", "mag2"]) as the feed gives it. */
export type PartOption = { key: string; label: string; glb?: string; parts?: string[]; fresh?: string; why?: string; feel?: unknown };
const PREFIX: Record<string, RegExp> = { mag: /^mag/i, rail: /^(light|laser)/i, guard: /^laser/i, side: /^laser/i, muzzle: /^(silencer|comp)/i, sight: /^(sight|scope)/i, grip: /^grip/i };
/** Which part of `shown`'s list sits on this slot, and the option that is about that part alone. */
export function optionOfPart(group: string, shown: PartOption | null, options: readonly PartOption[]): { id: string; option: PartOption | null } | null {
  const own = shown?.parts ?? [], re = PREFIX[group];
  if (!re) return null;
  /* a rail holds a light or a laser: the light when there is one of each */
  const fits = own.filter((p) => re.test(p)), id = group === "rail" ? fits.find((p) => /^light/i.test(p)) ?? fits[0] : fits[0];
  if (!id) return null;
  return { id, option: options.find((o) => o.parts?.length === 1 && o.parts[0] === id) ?? null };
}
/** "O · Magazine · Long 14" → "Long 14". */
export const shortLabel = (label: string) => label.split("·").pop()!.trim() || label;

/* --------------------------------------------------------------------------------------------------------- the forge */

export type Step = "reach" | "dip" | "pull" | "turn" | "strike" | "carry" | "set" | "back" | "done";
const STEPS: [Step, number][] = [["reach", 0.35], ["dip", 0.45], ["pull", 0.45], ["turn", 0.45], ["strike", 1.2], ["carry", 0.6], ["set", 0.35], ["back", 0.4]];
export const FORGE_S = STEPS.reduce((n, [, s]) => n + s, 0);
export const STRIKES = 3;
/** Where the smith is in one piece, `t` seconds in (at speed 1), and how far through that step (0..1). */
export function forgeAt(t: number): { step: Step; k: number } {
  let at = Math.max(0, t);
  for (const [step, s] of STEPS) { if (at < s) return { step, k: at / s }; at -= s; }
  return { step: "done", k: 1 };
}
/** When a step begins (seconds in). */
export function startOf(step: Step): number { let n = 0; for (const [s, d] of STEPS) { if (s === step) return n; n += d; } return n; }
/** How hot the piece is: white out of the lava, cooling as he works it, cold a moment after it is set down. */
export function heatAt(t: number): number {
  if (t < startOf("pull")) return 1;
  return Math.max(0, Math.min(1, 1 - 0.75 * ((t - startOf("pull")) / (startOf("set") - startOf("pull")))));
}
/** 💍 ITEMFIX (J, 15 Dec: "lets polish teh anvil guys forge animations"): one blow's shape, as a smith swings: a slow lift
 *  that eases out at the top, a fall that speeds up until it lands (at `HIT_AT` of the blow), then a small bounce. */
export const HIT_AT = 0.31;
const BOUNCE_TO = 0.45, BOUNCE = 0.12;
/** The hammer, 0 down on the piece … 1 up (the old one was a plain sine: no impact, the same speed up as down). Each blow
 *  starts and ends raised, so the blows run on from the raised hammer he brings in, and back out to it. */
export function hammerAt(k: number): number {
  const p = Math.max(0, k) * STRIKES - Math.floor(Math.max(0, k) * STRIKES);
  if (p < HIT_AT) { const f = p / HIT_AT; return 1 - f * f; }
  if (p < BOUNCE_TO) return BOUNCE * Math.sin(((p - HIT_AT) / (BOUNCE_TO - HIT_AT)) * Math.PI);
  return Math.sin(((p - BOUNCE_TO) / (1 - BOUNCE_TO)) * (Math.PI / 2));
}
/** How fast the hammer goes at `k` (per blow, + up, - down): the fall is fastest the moment it lands. */
export function hammerSpeed(k: number, dk = 1e-4): number { return (hammerAt(k + dk) - hammerAt(Math.max(0, k - dk))) / (2 * dk) / STRIKES; }
/** Whether this moment holds a blow (`was` → `k` crosses the landing). */
export const blows = (was: number, k: number) => Math.floor(k * STRIKES + (1 - HIT_AT) + 1e-9) - Math.floor(was * STRIKES + (1 - HIT_AT) + 1e-9);

/**
 * What has to be forged when a model goes on the anvil. A model he has not had before comes out of the lava whole, then
 * its parts one by one; when its gun is one he has (another option of the same round), only the part that is new does.
 */
export function forgePlan(o: { seen: boolean; sameGun: boolean; groups: readonly string[] }): string[] {
  if (o.seen) return [];
  if (o.sameGun && o.groups.length) return [...o.groups];
  return ["whole", ...o.groups];
}

/* -------------------------------------------------------------------------------------------------------- the settings */

export type Setting = { id: string; label: string; min: number; max: number; step: number; value: number; unit: string };
export type Values = Record<string, number>;
const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const get = (o: unknown, k: string): unknown => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined);
/** How it is drawn: the shader numbers every part has. */
const LOOK: Setting[] = [
  { id: "shine", label: "Shine", min: 0, max: 2, step: 0.05, value: 1, unit: "×" },
  { id: "metal", label: "Metal", min: 0, max: 2, step: 0.05, value: 1, unit: "×" },
  { id: "shade", label: "Texture brightness", min: 0.4, max: 1.8, step: 0.05, value: 1, unit: "×" },
];
/** Bullets named in a magazine's own words ("Long 14", "Drum 40"). */
export const roundsIn = (words: string, d = 8) => { const m = /\b(\d{1,3})\b/.exec(words); return m ? Math.max(1, Math.min(100, Number(m[1]))) : d; };

/** What this kind of part can be set to. `feel` is its option's card (its own numbers are the starting ones). */
export function settingsFor(kind: PartKind | "Gun" | "Lantern" | "Thing", feel: unknown = null, words = ""): Setting[] {
  const sound = get(feel, "sound");
  const S = (id: string, label: string, min: number, max: number, step: number, value: number, unit: string): Setting => ({ id, label, min, max, step, value: Math.max(min, Math.min(max, value)), unit });
  switch (kind) {
    case "Light": return [
      S("reach", "Light distance", 4, 80, 1, /twin/i.test(words) ? 18 : /block/i.test(words) ? 24 : 40, "blocks"),
      S("power", "Power", 0, 4, 0.05, 1, "×"),
      S("width", "Beam width", 8, 90, 1, /twin/i.test(words) ? 70 : /block/i.test(words) ? 40 : 22, "°"),
      S("soft", "Soft edge", 0, 1, 0.05, 0.45, ""),
      S("warm", "Warmth", 0, 1, 0.05, 0.3, ""), ...LOOK];
    case "Laser": return [S("reach", "Line length", 1, 60, 1, 24, "blocks"), S("power", "Brightness", 0, 4, 0.05, 1, "×"), ...LOOK];
    case "Magazine": return [S("rounds", "Bullets", 1, 100, 1, roundsIn(words), ""), S("reload", "Reload speed", 0.4, 3, 0.05, 1, "×"), ...LOOK];
    case "Silencer": return [S("volume", "Loudness", 0, 1, 0.05, n(get(sound, "gain"), 0.4), ""), S("heard", "Heard over", 2, 96, 1, n(get(sound, "reach_blocks"), 16), "blocks"), S("flash", "Flash", 0, 3, 0.05, n(get(feel, "muzzle_flash_x"), 1), "×"), ...LOOK];
    case "Sight": return [S("zoom", "Zoom", 1, 8, 0.25, /scope/i.test(words) ? 4 : 1.25, "×"), S("aim", "Aim speed", 0.4, 3, 0.05, 1, "×"), ...LOOK];
    case "Grip": return [S("kick", "Kick", 0, 2, 0.05, 1, "×"), ...LOOK];
    case "Gun": return [
      S("damage", "Damage", 1, 200, 1, 40, ""), S("rounds", "Bullets", 1, 100, 1, 8, ""), S("reload", "Reload speed", 0.4, 3, 0.05, 1, "×"),
      S("rate", "Shots a minute", 60, 1200, 10, 625, ""), S("kick", "Kick", 0, 2, 0.05, 1, "×"), S("volume", "Loudness", 0, 1, 0.05, n(get(sound, "gain"), 0.9), ""), ...LOOK];
    case "Lantern": return [S("power", "Glow", 0, 3, 0.05, 1, "×"), ...LOOK];
    default: return [...LOOK];
  }
}
/** Only what he moved off its own number. */
export function changed(settings: readonly Setting[], values: Values): { s: Setting; to: number }[] {
  return settings.flatMap((s) => (values[s.id] !== undefined && Math.abs(values[s.id]! - s.value) > 1e-6 ? [{ s, to: values[s.id]! }] : []));
}
const say = (v: number, unit: string) => `${Math.round(v * 100) / 100}${unit === "×" || unit === "°" ? unit : unit ? ` ${unit}` : ""}`;

/* What the hand does with them all together: the parts that are on, over the gun's own numbers. */
export type HandTune = { rounds: number; reload: number; kick: number; volume: number; zoom: number; aim: number; flash: number; damage: number; rate: number };
export const PLAIN_HAND: HandTune = { rounds: 8, reload: 1, kick: 1, volume: 0.9, zoom: 1.25, aim: 1, flash: 1, damage: 40, rate: 625 };
/** `on`: each part that is on, by kind, with its settings as they stand now. The last word is the part's. */
export function handTune(gun: Values, on: readonly { kind: PartKind; values: Values }[]): HandTune {
  const out = { ...PLAIN_HAND };
  const put = (v: Values) => { for (const k of Object.keys(out) as (keyof HandTune)[]) if (v[k] !== undefined && k !== "kick" && k !== "reload") out[k] = v[k]!; };
  put(gun);
  out.kick = gun.kick ?? 1; out.reload = gun.reload ?? 1;
  for (const p of on) { put(p.values); if (p.values.kick !== undefined) out.kick *= p.values.kick; if (p.values.reload !== undefined) out.reload *= p.values.reload; }
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ the note */

/** Polish again: it goes to the end of the same turn's list, so the chat does it before it stops. */
export function polishNote(o: { name: string; option?: string; words: string; changes: readonly { s: Setting; to: number }[] }): string {
  const lines = [`Polish again, at the end of this turn's list: ${o.option ? `${o.option}, ` : ""}${o.name}`];
  if (o.words.trim()) lines.push(o.words.trim());
  for (const c of o.changes) lines.push(`- ${c.s.label}: ${say(c.s.value, c.s.unit)} → ${say(c.to, c.s.unit)}`);
  return lines.join("\n");
}
/** Send set: what is on, what is off, and every number he moved. */
export function setNote(o: { gun: string; on: readonly string[]; off: readonly string[]; changes: readonly { part: string; s: Setting; to: number }[] }): string {
  const lines = [`The set on the anvil: ${o.gun}`, `On: ${o.on.join(", ") || "nothing"}`];
  if (o.off.length) lines.push(`Off: ${o.off.join(", ")}`);
  for (const c of o.changes) lines.push(`- ${c.part}, ${c.s.label.toLowerCase()}: ${say(c.s.value, c.s.unit)} → ${say(c.to, c.s.unit)}`);
  return lines.join("\n");
}
