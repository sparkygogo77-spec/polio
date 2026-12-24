/**
 * 🔊 SPECIAL_WEAPONS_FX (J, 20 Dec 2026: "start giving me the proper bullet effects and sound effects for the special
 * weapons now"): the special weapons' sounds, made on the spot by the browser's sound engine (WebAudio), no sound files.
 *
 * Each sound is first a plain description (a "descriptor": which tones, which hiss, how they slide and fade), so a test
 * in Node can check it without any sound engine. `playSound` turns a descriptor into sound when the browser has one and
 * quietly does nothing (returns false) when it does not (Node, a locked tab).
 *   - Ray gun (Porter's X2): a retro sci-fi "pew" that sweeps down fast, then a resonant plasma splash thump on impact.
 *   - Wunderwaffe DG-2: a capacitor discharge crack, then a sizzling buzz on every arc that jumps to the next mob.
 */

export type Wave = "sine" | "square" | "sawtooth" | "triangle" | "noise";
export type Voice = {
  wave: Wave;
  /** pitch at the start and the end (Hz); ignored for noise */
  from: number;
  to: number;
  /** seconds after the sound starts */
  at: number;
  /** seconds it lasts (attack + fade) */
  dur: number;
  /** loudness 0..1 */
  gain: number;
  /** seconds to rise to full (a click-free start) */
  attack?: number;
  /** a filter sweep: lowpass, bandpass or highpass, its cutoff sliding from → to, q its ring */
  filter?: { type: "lowpass" | "bandpass" | "highpass"; from: number; to: number; q: number };
  /** a wobble on the pitch (Hz rate, Hz depth): the plasma's warble, the arc's mains buzz */
  wobble?: { rate: number; depth: number };
  /** slightly off-pitch copies for thickness (cents) */
  detune?: number;
};
export type SoundDesc = { name: string; dur: number; voices: Voice[] };

const end = (voices: Voice[]) => Math.max(0, ...voices.map((v) => v.at + v.dur));
const make = (name: string, voices: Voice[]): SoundDesc => ({ name, dur: Math.round(end(voices) * 1000) / 1000, voices });

/** Ray gun shot: a bright sweep from high to low (the "pew"), a square-wave edge and a sub thud for weight. Pack-a-Punched
 *  (Porter's X2) is a little lower, thicker and has a violet warble on top. */
export function raygunPew(upgraded = true): SoundDesc {
  const k = upgraded ? 0.85 : 1;
  const voices: Voice[] = [
    { wave: "sawtooth", from: 2100 * k, to: 240 * k, at: 0, dur: 0.24, gain: 0.42, attack: 0.004, detune: upgraded ? 14 : 6, filter: { type: "lowpass", from: 7000, to: 900, q: 6 } },
    { wave: "square", from: 2800 * k, to: 380 * k, at: 0.005, dur: 0.16, gain: 0.18, attack: 0.002, filter: { type: "bandpass", from: 3200, to: 700, q: 4 } },
    { wave: "triangle", from: 180, to: 62, at: 0, dur: 0.2, gain: 0.5, attack: 0.003 },
  ];
  if (upgraded) voices.push({ wave: "sine", from: 1300, to: 520, at: 0.02, dur: 0.3, gain: 0.16, attack: 0.01, wobble: { rate: 38, depth: 70 } });
  return make(upgraded ? "raygun-pap-pew" : "raygun-pew", voices);
}

/** Plasma splash on impact: a deep resonant thump, a filtered splash of hiss and a ringing tone that warbles away. */
export function plasmaSplash(size = 1): SoundDesc {
  const g = Math.max(0.2, Math.min(1.4, size));
  return make("plasma-splash", [
    { wave: "sine", from: 140, to: 34, at: 0, dur: 0.42, gain: 0.7 * g, attack: 0.003 },
    { wave: "noise", from: 0, to: 0, at: 0, dur: 0.34, gain: 0.38 * g, attack: 0.002, filter: { type: "bandpass", from: 1100, to: 180, q: 3 } },
    { wave: "sine", from: 330, to: 210, at: 0.01, dur: 0.55, gain: 0.2 * g, attack: 0.01, wobble: { rate: 22, depth: 18 }, filter: { type: "lowpass", from: 2400, to: 500, q: 9 } },
  ]);
}

/** Wunderwaffe shot: a hard white crack (a capacitor dumping), a falling electric hiss and a low mains buzz under it. */
export function wunderCrack(): SoundDesc {
  return make("wunderwaffe-crack", [
    { wave: "noise", from: 0, to: 0, at: 0, dur: 0.07, gain: 0.95, attack: 0.001, filter: { type: "highpass", from: 2600, to: 1800, q: 0.8 } },
    { wave: "noise", from: 0, to: 0, at: 0.01, dur: 0.45, gain: 0.45, attack: 0.004, filter: { type: "bandpass", from: 4800, to: 700, q: 2.5 } },
    { wave: "square", from: 100, to: 50, at: 0, dur: 0.55, gain: 0.22, attack: 0.006, wobble: { rate: 60, depth: 14 }, filter: { type: "lowpass", from: 1800, to: 400, q: 3 } },
    { wave: "sawtooth", from: 880, to: 90, at: 0, dur: 0.12, gain: 0.25, attack: 0.001 },
  ]);
}

/** The arc jumping on: one sizzle per hop, later and quieter as the bolt weakens. */
export function chainBuzz(hops: { hop: number; intensity: number }[]): SoundDesc {
  const voices: Voice[] = [];
  for (const h of hops) {
    const at = 0.05 + h.hop * 0.055, k = Math.max(0.08, Math.min(1, h.intensity));
    voices.push({ wave: "noise", from: 0, to: 0, at, dur: 0.16, gain: 0.5 * k, attack: 0.002, filter: { type: "bandpass", from: 3400 + h.hop * 200, to: 1400, q: 5 } });
    voices.push({ wave: "square", from: 120 + h.hop * 9, to: 95, at, dur: 0.22, gain: 0.16 * k, attack: 0.004, wobble: { rate: 55, depth: 20 } });
  }
  return make("chain-buzz", voices);
}

/* ───────────────────────── playing (browser only) ───────────────────────── */

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let noise: AudioBuffer | null = null;
/** Sounds still playing: each entry stops its sound, clears its timer and lets go of its nodes. */
const live = new Set<() => void>();
/** Master loudness for the special weapons (0..1). */
export const specialAudio = { volume: 0.6, played: [] as string[] };

function audio(): Ctx | null {
  if (ctx && ctx.state !== "closed") return ctx;
  ctx = null; // only a working engine is kept, so a failed start is tried again on the next sound
  const g = globalThis as unknown as { AudioContext?: new () => Ctx; webkitAudioContext?: new () => Ctx };
  const Make = g.AudioContext ?? g.webkitAudioContext;
  if (!Make) return null;
  try { ctx = new Make(); } catch { ctx = null; }
  return ctx;
}
function noiseBuffer(a: Ctx): AudioBuffer {
  if (noise) return noise;
  const len = Math.floor(a.sampleRate * 0.6), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
  let s = 1234567;
  for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
  return (noise = b);
}

/** Stops every special-weapon sound, clears their timers and closes the sound engine; the next sound starts a new one. */
export function resetSpecialAudio(): void {
  for (const release of [...live]) release();
  const old = ctx;
  ctx = null; noise = null;
  try { if (old && old.state !== "closed") old.close().catch(() => {}); } catch { /* already gone */ }
}

/** A number the sound engine takes: it holds them in 32 bits and throws on NaN, Infinity or one too big for that. */
const usable = (n: unknown): n is number => typeof n === "number" && Number.isFinite(Math.fround(n));
const or = (n: unknown, instead: number) => (usable(n) ? n : instead);
const playable = (v: Voice) => [v.at, v.dur, v.gain, v.from, v.to].every(usable);
/** The voice's filter with bad numbers made good: one cutoff stands in for the other, a plain ring for q. No cutoff = no filter. */
function filterOf(v: Voice): Voice["filter"] {
  const f = v.filter;
  if (!f || !(usable(f.from) || usable(f.to))) return undefined;
  return { type: f.type, from: or(f.from, f.to), to: or(f.to, f.from), q: or(f.q, 1) };
}
const disconnectAll = (nodes: AudioNode[]) => { for (const n of nodes) try { n.disconnect(); } catch { /* closed engine */ } };

/** Plays a descriptor. False when there is no sound engine (Node) or it cannot start; never throws. */
export function playSound(desc: SoundDesc, volume = 1): boolean {
  specialAudio.played.push(desc.name); if (specialAudio.played.length > 16) specialAudio.played.shift();
  const a = audio();
  if (!a) return false;
  const nodes: AudioNode[] = [], started: AudioScheduledSourceNode[] = [];
  const keep = <N extends AudioNode>(n: N, voice?: AudioNode[]): N => { nodes.push(n); voice?.push(n); return n; };
  let timer: ReturnType<typeof setTimeout> | undefined, ok = false;
  const release = () => {
    clearTimeout(timer);
    live.delete(release);
    for (const s of started) { s.onended = null; try { s.stop(); } catch { /* already over */ } }
    disconnectAll(nodes);
  };
  try {
    if (a.state === "suspended") a.resume().catch(() => {}); // still locked: a later click lets it in
    const t0 = a.currentTime + 0.005, master = keep(a.createGain());
    let last = 0;
    master.gain.value = Math.max(0, Math.min(1, or(specialAudio.volume, 0.6) * or(volume, 1)));
    master.connect(a.destination);
    for (const v of desc.voices.slice(0, 24)) {
      if (!playable(v)) continue;
      // Always start < start + atk < stop: the ramps below need three separate moments.
      const at = Math.max(0, v.at), dur = Math.max(0.005, v.dur), start = t0 + at, stop = start + dur;
      const atk = Math.max(0.0005, Math.min(or(v.attack, 0.005), dur * 0.5));
      // A bad filter, wobble or detune costs the voice only that, never its tone or the voices after it.
      const filter = filterOf(v), wobble = v.wobble && usable(v.wobble.rate) && usable(v.wobble.depth) ? v.wobble : undefined, detune = or(v.detune, 0);
      const mine: AudioNode[] = [];
      last = Math.max(last, at + dur);
      const amp = keep(a.createGain(), mine);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, v.gain), start + atk);
      amp.gain.exponentialRampToValueAtTime(0.0001, stop);
      let out: AudioNode = amp;
      if (filter) {
        const f = keep(a.createBiquadFilter(), mine);
        f.type = filter.type; f.Q.value = filter.q;
        f.frequency.setValueAtTime(filter.from, start);
        f.frequency.exponentialRampToValueAtTime(Math.max(20, filter.to), stop);
        amp.connect(f); out = f;
      }
      out.connect(master);
      const sources: AudioScheduledSourceNode[] = [];
      if (v.wave === "noise") {
        const n = keep(a.createBufferSource(), mine); n.buffer = noiseBuffer(a); n.loop = true; n.connect(amp); sources.push(n);
      } else {
        for (const cents of detune ? [-detune, detune] : [0]) {
          const o = keep(a.createOscillator(), mine); o.type = v.wave; o.detune.value = cents;
          o.frequency.setValueAtTime(Math.max(1, v.from), start);
          o.frequency.exponentialRampToValueAtTime(Math.max(1, v.to), stop);
          if (wobble) { const lfo = keep(a.createOscillator(), mine), depth = keep(a.createGain(), mine); lfo.frequency.value = wobble.rate; depth.gain.value = wobble.depth; lfo.connect(depth).connect(o.frequency); lfo.start(start); started.push(lfo); lfo.stop(stop); }
          o.connect(amp); sources.push(o);
        }
      }
      let playing = sources.length;
      for (const s of sources) {
        s.onended = () => { if (--playing === 0) disconnectAll(mine); };
        s.start(start); started.push(s); s.stop(stop + 0.02);
      }
    }
    timer = setTimeout(release, (last + 0.2) * 1000);
    (timer as { unref?: () => void }).unref?.(); // in Node, a sound never holds the program open
    live.add(release);
    return (ok = true);
  } catch { return false; } finally { if (!ok) release(); }
}
