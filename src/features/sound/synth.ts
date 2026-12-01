/**
 * 🔊 SOUNDSTUDIO (J, 30 Nov 2026: "sound effect tracks created from a sound studio program built into the builder" and,
 * per mod project, "sound effects of the creatures").
 *
 * The engine under the studio, with nothing imported, so `tests/sound.mjs` runs it in plain Node: a sound is a few
 * layers on a timeline (a tone or a noise, each with its own pitch glide, loudness shape, filter, wobble and grit),
 * then an echo and a room. `render` turns it into samples; the page plays those through Web Audio and `wavBytes` /
 * `zipStore` write them into a Minecraft resource pack's `assets/<mod>/sounds/…` layout. No service, no key.
 */

export type Wave = "sine" | "triangle" | "saw" | "square" | "noise";
export type Filter = { kind: "low" | "high" | "band"; from: number; to: number; q: number };
export type Layer = {
  id: string;
  name: string;
  wave: Wave;
  /** Where it sits on the timeline, in seconds. */
  start: number;
  length: number;
  /** Pitch at its start and at its end (Hz); a noise ignores them. */
  from: number;
  to: number;
  /** Loudness, 0 to 1. */
  gain: number;
  /** Fade in and fade out, in seconds. */
  attack: number;
  release: number;
  filter?: Filter;
  /** Loudness wobble: times a second, and how deep (0 to 1). */
  wobble?: { rate: number; depth: number };
  /** Pitch wobble: times a second, and how far (semitones). */
  vibrato?: { rate: number; depth: number };
  /** Grit, 0 to 1. */
  grit?: number;
  mute?: boolean;
};
/** Where a sound plays on a model: the animation clip's name and the second in it. */
export type Cue = { clip: string; at: number };
export type Sound = {
  id: string;
  name: string;
  /** "spider", "shark", "mammoth": the folder it goes into. */
  creature: string;
  /** "bite", "hiss": the file's name. */
  action: string;
  layers: Layer[];
  cues: Cue[];
  echo?: { time: number; feedback: number; mix: number };
  /** How much room is on it, 0 to 1. */
  room?: number;
};

export const RATE = 44100;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** The same noise every time, so a sound renders the same twice. */
function noiseOf(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 2147483648 - 1;
  };
}

/** How long the layers run (seconds), without the echo's and the room's tail. */
export function bodyLength(sound: Sound): number {
  return sound.layers.reduce((m, l) => Math.max(m, l.start + l.length), 0);
}
/** The whole sound, tail and all. */
export function soundLength(sound: Sound): number {
  const tail = (sound.echo && sound.echo.mix > 0 ? Math.min(1.2, sound.echo.time * 4) : 0) + (sound.room ? 0.5 : 0);
  return Math.max(0.05, bodyLength(sound) + tail);
}

/** One layer by itself, from its own start (the studio draws each track with this). */
export function renderLayer(l: Layer, rate = RATE, seed = 1): Float32Array {
  const n = Math.max(1, Math.round(l.length * rate));
  const out = new Float32Array(n);
  const noise = noiseOf(seed);
  const f0 = Math.max(1, l.from), f1 = Math.max(1, l.to);
  const glide = Math.log(f1 / f0);
  const flt = l.filter;
  const c0 = flt ? Math.max(20, flt.from) : 0, cg = flt ? Math.log(Math.max(20, flt.to) / c0) : 0;
  const k = flt ? 1 / Math.max(0.3, flt.q) : 0;
  const drive = 1 + (l.grit ?? 0) * 10, driveNorm = Math.tanh(drive);
  const att = Math.max(1, l.attack * rate), rel = Math.max(1, l.release * rate);
  let phase = 0, ic1 = 0, ic2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, u = i / n;
    let x: number;
    if (l.wave === "noise") x = noise();
    else {
      let f = f0 * Math.exp(glide * u);
      if (l.vibrato) f *= Math.pow(2, (l.vibrato.depth * Math.sin(TAU * l.vibrato.rate * t)) / 12);
      phase += f / rate;
      phase -= Math.floor(phase);
      x = l.wave === "sine" ? Math.sin(TAU * phase) : l.wave === "saw" ? 2 * phase - 1 : l.wave === "square" ? (phase < 0.5 ? 1 : -1) : 1 - 4 * Math.abs(phase - 0.5);
    }
    if (flt) {
      const g = Math.tan(Math.PI * Math.min(rate * 0.45, c0 * Math.exp(cg * u)) / rate);
      const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      x = flt.kind === "low" ? v2 : flt.kind === "band" ? v1 : x - k * v1 - v2;
    }
    if (l.grit) x = Math.tanh(x * drive) / driveNorm;
    let env = Math.min(1, i / att, (n - i) / rel);
    env *= env; /* a curve the ear hears as even */
    if (l.wobble) env *= 1 - l.wobble.depth * (0.5 + 0.5 * Math.sin(TAU * l.wobble.rate * t));
    out[i] = x * env * l.gain;
  }
  return out;
}

/** The whole sound as samples between -1 and 1. */
export function render(sound: Sound, rate = RATE): Float32Array {
  const n = Math.round(soundLength(sound) * rate);
  const mix = new Float32Array(n);
  sound.layers.forEach((l, li) => {
    if (l.mute || l.gain <= 0 || l.length <= 0) return;
    const part = renderLayer(l, rate, li + 1);
    const at = Math.round(Math.max(0, l.start) * rate);
    for (let i = 0; i < part.length && at + i < n; i++) mix[at + i]! += part[i]!;
  });
  const e = sound.echo;
  if (e && e.mix > 0 && e.time > 0) {
    const d = Math.max(1, Math.round(e.time * rate)), fb = clamp(e.feedback, 0, 0.9);
    const line = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const back = i >= d ? line[i - d]! : 0;
      line[i] = mix[i]! + back * fb;
      mix[i]! += back * e.mix;
    }
  }
  if (sound.room && sound.room > 0) {
    /* Four echoes that feed themselves and two that smear: a small stone room. */
    const wet = new Float32Array(n);
    for (const ms of [29.7, 37.1, 41.1, 43.7]) {
      const d = Math.round((ms / 1000) * rate), buf = new Float32Array(n);
      for (let i = 0; i < n; i++) { buf[i] = mix[i]! + (i >= d ? buf[i - d]! * 0.74 : 0); wet[i]! += buf[i]! * 0.25; }
    }
    for (const ms of [5, 1.7]) {
      const d = Math.round((ms / 1000) * rate), g = 0.7, y = new Float32Array(n);
      for (let i = 0; i < n; i++) { const xd = i >= d ? wet[i - d]! : 0, yd = i >= d ? y[i - d]! : 0; y[i] = -g * wet[i]! + xd + g * yd; }
      wet.set(y);
    }
    const r = clamp(sound.room, 0, 1);
    for (let i = 0; i < n; i++) mix[i] = mix[i]! * (1 - r * 0.4) + wet[i]! * r;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) { const a = Math.abs(mix[i]!); if (a > peak) peak = a; }
  const fix = peak > 0.9 ? 0.9 / peak : 1;
  const fade = Math.min(n, Math.round(0.01 * rate));
  for (let i = 0; i < n; i++) mix[i]! *= fix * (i >= n - fade ? (n - i) / fade : 1);
  return mix;
}

/** The loudest point in each of `n` slices, for drawing a waveform. */
export function peaks(samples: Float32Array, n: number): number[] {
  const out: number[] = [];
  const step = samples.length / n;
  for (let b = 0; b < n; b++) {
    let m = 0;
    for (let i = Math.floor(b * step), end = Math.min(samples.length, Math.ceil((b + 1) * step)); i < end; i++) { const a = Math.abs(samples[i]!); if (a > m) m = a; }
    out.push(m);
  }
  return out;
}

/** A .wav file: one channel, 16 bits. */
export function wavBytes(samples: Float32Array, rate = RATE): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2), v = new DataView(out.buffer);
  const word = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  word(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); word(8, "WAVE"); word(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.round(clamp(samples[i]!, -1, 1) * 32767), true);
  return out;
}

/* ---- the mod's sounds folder (Minecraft's resource-pack layout) ---- */

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "sound";
/** `assets/lanterns/sounds/entity/spider/bite.wav`. */
export function packPath(mod: string, s: Pick<Sound, "creature" | "action">, ext = "wav"): string {
  return `assets/${slug(mod)}/sounds/entity/${slug(s.creature)}/${slug(s.action)}.${ext}`;
}
/** The game's name for it: `entity.spider.bite`. */
export const eventName = (s: Pick<Sound, "creature" | "action">) => `entity.${slug(s.creature)}.${slug(s.action)}`;
/** The pack's `sounds.json`: one event per sound, pointing at its file. */
export function soundsJson(mod: string, sounds: Pick<Sound, "creature" | "action">[]): Record<string, { subtitle: string; sounds: string[] }> {
  const out: Record<string, { subtitle: string; sounds: string[] }> = {};
  for (const s of sounds) out[eventName(s)] = { subtitle: `subtitles.${slug(mod)}.${eventName(s)}`, sounds: [`${slug(mod)}:entity/${slug(s.creature)}/${slug(s.action)}`] };
  return out;
}

let crcTable: Uint32Array | null = null;
function crc32(b: Uint8Array): number {
  if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** A plain .zip (files stored as they are), so a whole sounds folder downloads in one press. */
export function zipStore(files: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const enc = (s: string) => Uint8Array.from(Array.from(unescape(encodeURIComponent(s)), (ch) => ch.charCodeAt(0)));
  const parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let at = 0;
  for (const f of files) {
    const name = enc(f.name), crc = crc32(f.bytes);
    const head = new Uint8Array(30 + name.length), hv = new DataView(head.buffer);
    hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x0800, true); hv.setUint32(14, crc, true);
    hv.setUint32(18, f.bytes.length, true); hv.setUint32(22, f.bytes.length, true); hv.setUint16(26, name.length, true); head.set(name, 30);
    const cen = new Uint8Array(46 + name.length), cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, f.bytes.length, true); cv.setUint32(24, f.bytes.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, at, true); cen.set(name, 46);
    parts.push(head, f.bytes); dir.push(cen);
    at += head.length + f.bytes.length;
  }
  const dirLen = dir.reduce((a, d) => a + d.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, dirLen, true); ev.setUint32(16, at, true);
  const out = new Uint8Array(at + dirLen + 22);
  let o = 0;
  for (const p of [...parts, ...dir, end]) { out.set(p, o); o += p.length; }
  return out;
}

/* ---- in step with a model's animation ---- */

/** True when a looping clip went past `at` between two frames (`prev` below zero: the first frame seen). */
export function cueCrossed(prev: number, now: number, at: number): boolean {
  if (prev < 0) return now >= at && now - at < 0.25;
  if (now >= prev) return prev < at && at <= now;
  return at > prev || at <= now; /* the clip went round */
}
/** Which of a model's clips a cue means: the clip with that name, else the model itself when its file is named for it. */
export function cueClip(cue: Cue, clips: string[], model: string): string | null {
  if (clips.includes(cue.clip)) return cue.clip;
  return slug(model).includes(slug(cue.clip)) ? "" : null;
}
