/**
 * 🎞 ANIMMAP2 (J's "sounds are named, not heard"): the game's sounds cannot ship with the Builder (they are Mojang's
 * files, not ours), so each one the map names gets its own short stand-in made with the sound studio's engine: the
 * amethyst rings like a chime, the beacon hums, the slime squelches, the crossbow clicks, the trident and wind whoosh,
 * the mace thumps. Played at the pitch and loudness the mod plays it at. A sound the map only suggests (a "missing"
 * step) plays its suggestion softly, so a gap can be heard as it would be. Import-free (types only): `tests/animmap.mjs`.
 */
import type { Layer, Sound } from "../sound/synth";

type L = Omit<Layer, "id" | "name" | "from" | "to" | "attack"> & { name?: string; from?: number; to?: number; attack?: number };
/** Families, first match wins: a word of the sound's id → its layers (at pitch 1, loudness 1). */
const FAMILIES: { test: RegExp; family: string; layers: L[]; room?: number }[] = [
  { test: /amethyst.*(chime|resonate)|note_block\.bell|\.bell\b/, family: "chime", room: 0.25, layers: [
    { wave: "sine", start: 0, length: 0.9, from: 1320, to: 1300, gain: 0.5, attack: 0.002, release: 0.8 },
    { wave: "sine", start: 0, length: 0.6, from: 3170, to: 3150, gain: 0.18, attack: 0.002, release: 0.5 },
    { wave: "triangle", start: 0, length: 0.4, from: 1980, to: 1960, gain: 0.12, attack: 0.002, release: 0.35, vibrato: { rate: 6, depth: 0.2 } },
  ] },
  { test: /amethyst.*place|\.place$/, family: "place", layers: [
    { wave: "noise", start: 0, length: 0.08, gain: 0.6, attack: 0.001, release: 0.07, filter: { kind: "band", from: 2600, to: 1800, q: 2 } },
    { wave: "sine", start: 0, length: 0.35, from: 1500, to: 1480, gain: 0.3, attack: 0.002, release: 0.3 },
  ] },
  { test: /beacon\.(activate|power_select)/, family: "beacon-up", room: 0.2, layers: [
    { wave: "saw", start: 0, length: 0.9, from: 180, to: 520, gain: 0.35, attack: 0.05, release: 0.4, filter: { kind: "low", from: 600, to: 2200, q: 2 }, vibrato: { rate: 5, depth: 0.3 } },
    { wave: "sine", start: 0.1, length: 0.8, from: 360, to: 1040, gain: 0.25, attack: 0.08, release: 0.4 },
  ] },
  { test: /beacon\.(ambient|deactivate)|conduit|respawn_anchor/, family: "beacon-down", room: 0.2, layers: [
    { wave: "saw", start: 0, length: 0.9, from: 420, to: 110, gain: 0.35, attack: 0.03, release: 0.5, filter: { kind: "low", from: 1800, to: 400, q: 2 }, wobble: { rate: 9, depth: 0.4 } },
    { wave: "sine", start: 0, length: 0.7, from: 220, to: 70, gain: 0.3, attack: 0.02, release: 0.4 },
  ] },
  { test: /slime|squish|silverfish/, family: "squelch", layers: [
    { wave: "noise", start: 0, length: 0.22, gain: 0.6, attack: 0.004, release: 0.18, wobble: { rate: 30, depth: 0.6 }, filter: { kind: "band", from: 900, to: 300, q: 3 } },
    { wave: "sine", start: 0, length: 0.15, from: 240, to: 90, gain: 0.35, attack: 0.002, release: 0.12 },
  ] },
  { test: /crossbow\.loading/, family: "click", layers: [
    { wave: "noise", start: 0, length: 0.04, gain: 0.7, attack: 0.001, release: 0.035, filter: { kind: "high", from: 3000, to: 5000, q: 1 } },
    { wave: "saw", start: 0.02, length: 0.3, from: 160, to: 260, gain: 0.2, attack: 0.02, release: 0.15, filter: { kind: "low", from: 900, to: 1400, q: 3 } },
  ] },
  { test: /crossbow\.shoot|bow\.shoot/, family: "twang", layers: [
    { wave: "triangle", start: 0, length: 0.35, from: 420, to: 160, gain: 0.45, attack: 0.001, release: 0.3, vibrato: { rate: 30, depth: 0.6 } },
    { wave: "noise", start: 0, length: 0.25, gain: 0.35, attack: 0.002, release: 0.2, filter: { kind: "band", from: 3000, to: 900, q: 1.5 } },
  ] },
  { test: /trident|wind_charge|elytra|swoop|riptide|whoosh/, family: "whoosh", layers: [
    { wave: "noise", start: 0, length: 0.55, gain: 0.6, attack: 0.08, release: 0.35, filter: { kind: "band", from: 500, to: 3200, q: 1.8 } },
    { wave: "sine", start: 0.05, length: 0.4, from: 300, to: 620, gain: 0.12, attack: 0.05, release: 0.3 },
  ] },
  { test: /mace|smash|anvil|\.land|thud/, family: "thump", room: 0.15, layers: [
    { wave: "sine", start: 0, length: 0.45, from: 110, to: 38, gain: 0.8, attack: 0.002, release: 0.4 },
    { wave: "noise", start: 0, length: 0.2, gain: 0.5, attack: 0.001, release: 0.18, grit: 0.4, filter: { kind: "low", from: 1400, to: 300, q: 1 } },
  ] },
  { test: /fishing_bobber|lead|retrieve|zip/, family: "zip", layers: [
    { wave: "noise", start: 0, length: 0.3, gain: 0.5, attack: 0.01, release: 0.2, filter: { kind: "band", from: 1800, to: 6000, q: 5 } },
    { wave: "triangle", start: 0, length: 0.25, from: 700, to: 1500, gain: 0.15, release: 0.15, wobble: { rate: 50, depth: 0.8 } },
  ] },
  { test: /pickup|pop/, family: "pop", layers: [
    { wave: "sine", start: 0, length: 0.12, from: 620, to: 980, gain: 0.5, attack: 0.002, release: 0.1 },
  ] },
  { test: /spider|step/, family: "skitter", layers: [
    { wave: "noise", start: 0, length: 0.18, gain: 0.45, attack: 0.002, release: 0.05, wobble: { rate: 45, depth: 0.95 }, filter: { kind: "band", from: 2500, to: 1800, q: 2 } },
  ] },
];
const BLIP: L[] = [{ wave: "triangle", start: 0, length: 0.15, from: 330, to: 220, gain: 0.3, attack: 0.008, release: 0.13 }];

/** The family a sound id falls in ("blip" when none fits). */
export const familyOf = (id: string) => FAMILIES.find((f) => f.test.test(id))?.family ?? "blip";

/** The game sound named in a "missing" step's suggestion ("minecraft:block.beacon.ambient (0.1) …" → that id). */
export function suggested(text?: string): string | null {
  const m = /minecraft:[a-z0-9_.]+[a-z0-9_]/.exec(text ?? "");
  return m ? m[0] : null;
}

/** A stand-in for game sound `id`, at the mod's pitch and loudness (both clamped to what Minecraft allows: 0.5–2, 0–2). */
export function standIn(id: string, pitch = 1, volume = 1): Sound {
  const p = Math.min(2, Math.max(0.5, pitch)), v = Math.min(2, Math.max(0, volume));
  const f = FAMILIES.find((x) => x.test.test(id));
  const layers: Layer[] = (f?.layers ?? BLIP).map((l, i) => ({
    ...l, id: `l${i}`, name: l.name ?? `${f?.family ?? "blip"} ${i + 1}`,
    from: (l.from ?? 0) * p, to: (l.to ?? 0) * p, attack: l.attack ?? 0.005, start: l.start / p, length: l.length / p, release: l.release / p,
    gain: Math.min(1, l.gain * v * 0.8),
    filter: l.filter ? { ...l.filter, from: l.filter.from * p, to: l.filter.to * p } : undefined,
  }));
  return { id: `standin:${id}@${p.toFixed(2)}x${v.toFixed(2)}`, name: id, creature: "standin", action: f?.family ?? "blip", layers, cues: [], room: f?.room };
}
