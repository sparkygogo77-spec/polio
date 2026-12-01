/**
 * 🔊 SOUNDSTUDIO: the sounds the studio starts with, one per creature action (J, 30 Nov 2026: "sound effects of the
 * creatures"). Each is made of layers he can move and reshape, and is tied to the animation clip it belongs to (the
 * seconds are the clip's own marks in `creatures/spider/clips/spider_clips.json`: the strike's hit at 0.17 s, bite A's
 * bite at 4.5 s). Nothing imported but types, so `tests/sound.mjs` reads it in plain Node.
 */
import type { Layer, Sound } from "./synth";

type L = Partial<Layer> & Pick<Layer, "name" | "wave" | "start" | "length">;
const layer = (id: string, l: L): Layer => ({ id, from: 440, to: 440, gain: 0.6, attack: 0.005, release: 0.05, ...l });
const sound = (id: string, name: string, creature: string, action: string, cues: Sound["cues"], layers: L[], more: Partial<Sound> = {}): Sound =>
  ({ id, name, creature, action, cues, layers: layers.map((l, i) => layer(`${id}-${i + 1}`, l)), ...more });

export const CREATURES: { id: string; name: string; emoji: string }[] = [
  { id: "spider", name: "Spider", emoji: "🕷" },
  { id: "shark", name: "Shark", emoji: "🦈" },
  { id: "mammoth", name: "Mammoth", emoji: "🐘" },
];

/** Each known clip's length in seconds (spider: `spider_clips.json`), so the studio can draw a sound along its animation. */
export const CLIPS: Record<string, number> = {
  spider_idle: 4, spider_walk: 6.38, spider_run: 5.5, spider_dash: 2.17, spider_bound: 5.62, spider_pounce: 1.08, spider_drop_from_ceiling: 1.96,
  spider_dragline_strike: 2.42, spider_strike: 0.75, spider_hurt: 0.88, spider_death: 2.67, spider_brood_burst: 4, spider_bite_a: 6.62, spider_bite_b: 7.75,
};
/** The model file (in the mod's project folder) that carries a creature's clips. */
export const MODELS: Record<string, string> = { spider: "creatures/spider/clips/spider_clips.glb" };

export const PRESETS: Sound[] = [
  sound("spider-bite", "Bite", "spider", "bite", [{ clip: "spider_strike", at: 0.17 }, { clip: "spider_bite_a", at: 4.5 }, { clip: "spider_bite_b", at: 5.29 }], [
    { name: "Fang snap", wave: "noise", start: 0, length: 0.07, gain: 0.9, attack: 0.001, release: 0.06, filter: { kind: "high", from: 3200, to: 6500, q: 0.9 } },
    { name: "Crunch", wave: "square", start: 0.012, length: 0.13, from: 190, to: 58, gain: 0.55, attack: 0.002, release: 0.1, grit: 0.6, filter: { kind: "low", from: 1900, to: 480, q: 1.2 } },
    { name: "Chitter", wave: "saw", start: 0, length: 0.1, from: 1500, to: 880, gain: 0.22, release: 0.06, wobble: { rate: 62, depth: 0.85 } },
    { name: "Wet squelch", wave: "noise", start: 0.05, length: 0.24, gain: 0.5, attack: 0.01, release: 0.18, wobble: { rate: 34, depth: 0.6 }, filter: { kind: "band", from: 950, to: 300, q: 3 } },
  ], { room: 0.12 }),
  sound("spider-hiss", "Hiss", "spider", "hiss", [{ clip: "spider_bite_a", at: 3.54 }, { clip: "spider_hurt", at: 0 }], [
    { name: "Hiss", wave: "noise", start: 0, length: 0.95, gain: 0.7, attack: 0.07, release: 0.5, wobble: { rate: 27, depth: 0.35 }, filter: { kind: "band", from: 5200, to: 3400, q: 1.3 } },
    { name: "Breath", wave: "noise", start: 0.03, length: 0.8, gain: 0.22, attack: 0.1, release: 0.5, filter: { kind: "high", from: 7000, to: 8500, q: 0.7 } },
    { name: "Rattle", wave: "square", start: 0.05, length: 0.7, from: 72, to: 54, gain: 0.2, attack: 0.05, release: 0.3, wobble: { rate: 22, depth: 0.9 }, filter: { kind: "low", from: 700, to: 500, q: 1 } },
  ], { room: 0.18 }),
  sound("spider-web-spin", "Web spin", "spider", "web_spin", [{ clip: "spider_dragline_strike", at: 0.29 }], [
    { name: "Silk whirr", wave: "saw", start: 0, length: 0.7, from: 310, to: 920, gain: 0.4, attack: 0.04, release: 0.25, vibrato: { rate: 18, depth: 1 }, filter: { kind: "band", from: 1500, to: 3600, q: 4 } },
    { name: "Thread zip", wave: "noise", start: 0.08, length: 0.5, gain: 0.45, attack: 0.03, release: 0.3, filter: { kind: "band", from: 2400, to: 7200, q: 6 } },
    { name: "Spinneret ticks", wave: "triangle", start: 0, length: 0.6, from: 1800, to: 2500, gain: 0.2, release: 0.2, wobble: { rate: 40, depth: 1 } },
  ], { echo: { time: 0.07, feedback: 0.3, mix: 0.2 } }),
  sound("spider-sleep", "Sleep", "spider", "sleep", [{ clip: "spider_idle", at: 0 }], [
    { name: "Slow breath", wave: "noise", start: 0, length: 3.6, gain: 0.35, attack: 0.6, release: 0.9, wobble: { rate: 0.5, depth: 1 }, filter: { kind: "low", from: 420, to: 260, q: 0.8 } },
    { name: "Purr", wave: "sine", start: 0.2, length: 3.2, from: 48, to: 44, gain: 0.5, attack: 0.5, release: 0.8, wobble: { rate: 9, depth: 0.7 } },
    { name: "Leg twitch", wave: "triangle", start: 1.85, length: 0.05, from: 950, to: 700, gain: 0.15, attack: 0.002, release: 0.04 },
  ], { room: 0.3 }),
  sound("spider-feeding", "Feeding", "spider", "feeding", [{ clip: "spider_bite_a", at: 4.67 }, { clip: "spider_bite_b", at: 5.46 }], [
    { name: "Slurp", wave: "noise", start: 0, length: 1.2, gain: 0.5, attack: 0.05, release: 0.3, wobble: { rate: 6, depth: 0.9 }, filter: { kind: "band", from: 520, to: 1400, q: 5 } },
    { name: "Gulp 1", wave: "sine", start: 0.2, length: 0.15, from: 220, to: 90, gain: 0.5, attack: 0.01, release: 0.1 },
    { name: "Gulp 2", wave: "sine", start: 0.62, length: 0.15, from: 205, to: 84, gain: 0.5, attack: 0.01, release: 0.1 },
    { name: "Gulp 3", wave: "sine", start: 0.98, length: 0.16, from: 190, to: 78, gain: 0.45, attack: 0.01, release: 0.1 },
    { name: "Mandible clicks", wave: "square", start: 0.05, length: 1.05, from: 1200, to: 1250, gain: 0.14, release: 0.2, wobble: { rate: 14, depth: 1 }, filter: { kind: "high", from: 2000, to: 2000, q: 0.8 } },
  ], { room: 0.1 }),
  sound("shark-bite", "Bite", "shark", "bite", [{ clip: "shark_bite", at: 0.2 }], [
    { name: "Jaw snap", wave: "noise", start: 0, length: 0.12, gain: 0.9, attack: 0.001, release: 0.1, filter: { kind: "low", from: 2600, to: 320, q: 1 } },
    { name: "Thud", wave: "sine", start: 0, length: 0.32, from: 112, to: 38, gain: 0.8, attack: 0.002, release: 0.25, grit: 0.4 },
    { name: "Water rush", wave: "noise", start: 0.02, length: 0.7, gain: 0.5, attack: 0.03, release: 0.5, filter: { kind: "band", from: 720, to: 210, q: 0.8 } },
    { name: "Bubbles", wave: "sine", start: 0.15, length: 0.5, from: 520, to: 1400, gain: 0.2, attack: 0.02, release: 0.3, vibrato: { rate: 25, depth: 5 }, wobble: { rate: 18, depth: 1 } },
  ], { room: 0.25 }),
  sound("shark-swim", "Swim past", "shark", "swim", [{ clip: "shark_swim", at: 0 }], [
    { name: "Whoosh", wave: "noise", start: 0, length: 1.4, gain: 0.6, attack: 0.6, release: 0.7, filter: { kind: "low", from: 240, to: 1100, q: 1.4 } },
    { name: "Deep push", wave: "sine", start: 0.1, length: 1.2, from: 56, to: 40, gain: 0.5, attack: 0.4, release: 0.6 },
  ], { room: 0.3 }),
  sound("mammoth-trumpet", "Trumpet", "mammoth", "trumpet", [{ clip: "mammoth_trumpet", at: 0.3 }], [
    { name: "Rise", wave: "saw", start: 0, length: 0.36, from: 240, to: 560, gain: 0.5, attack: 0.03, release: 0.08, grit: 0.5, filter: { kind: "band", from: 900, to: 1500, q: 2 } },
    { name: "Hold", wave: "saw", start: 0.3, length: 1.05, from: 560, to: 468, gain: 0.55, attack: 0.05, release: 0.5, grit: 0.5, vibrato: { rate: 7, depth: 0.6 }, filter: { kind: "band", from: 1500, to: 1100, q: 2 } },
    { name: "Brass body", wave: "square", start: 0.3, length: 1, from: 280, to: 234, gain: 0.25, attack: 0.05, release: 0.5, vibrato: { rate: 7, depth: 0.6 }, filter: { kind: "low", from: 1400, to: 900, q: 1 } },
    { name: "Breath", wave: "noise", start: 0, length: 1.3, gain: 0.14, attack: 0.05, release: 0.6, filter: { kind: "band", from: 1500, to: 1500, q: 1 } },
  ], { room: 0.35 }),
  sound("mammoth-stomp", "Stomp", "mammoth", "stomp", [{ clip: "mammoth_walk", at: 0.4 }], [
    { name: "Foot", wave: "sine", start: 0, length: 0.5, from: 72, to: 28, gain: 0.9, attack: 0.002, release: 0.4, grit: 0.3 },
    { name: "Dirt", wave: "noise", start: 0, length: 0.35, gain: 0.5, attack: 0.002, release: 0.3, filter: { kind: "low", from: 620, to: 120, q: 0.9 } },
    { name: "Ground rumble", wave: "noise", start: 0.03, length: 0.9, gain: 0.4, attack: 0.02, release: 0.7, wobble: { rate: 11, depth: 0.6 }, filter: { kind: "low", from: 95, to: 70, q: 1.2 } },
  ], { room: 0.2 }),
];

export const presetOf = (id: string): Sound | undefined => PRESETS.find((s) => s.id === id);
