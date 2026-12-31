/**
 * The saber's sound, made live with Web Audio (no sound files). Nothing is created until the first ignition, which is
 * always a press, so the browser lets it play. The hum bends up and swells with the blade's tip speed.
 */
import type { SaberEvent } from "./saberPhysics";

export type SaberAudio = { hum: (ignition: number, tipSpeed: number) => void; play: (e: SaberEvent) => void; volume: (v: number) => void; close: () => void };

export function createSaberAudio(level: number): SaberAudio | null {
  const Ctx = typeof window === "undefined" ? undefined : window.AudioContext;
  if (!Ctx) return null;
  let ctx: AudioContext;
  try { ctx = new Ctx(); } catch { return null; }
  void ctx.resume().catch(() => {});
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  master.gain.value = level;
  master.connect(limit).connect(ctx.destination);

  /* hum: two slightly detuned saws and a low sine through one filter, with a slow wobble */
  const humGain = ctx.createGain(), tone = ctx.createBiquadFilter();
  humGain.gain.value = 0; tone.type = "lowpass"; tone.frequency.value = 420; tone.Q.value = 3;
  tone.connect(humGain).connect(master);
  const voices = ([["sawtooth", 92, 0.3], ["sawtooth", 93.4, 0.3], ["sine", 46, 0.7]] as const).map(([type, hz, g]) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.value = hz; v.gain.value = g;
    o.connect(v).connect(tone); o.start();
    return { o, hz };
  });
  const wobble = ctx.createOscillator(), depth = ctx.createGain();
  wobble.frequency.value = 7; depth.gain.value = 26;
  wobble.connect(depth).connect(tone.frequency); wobble.start();

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = (from: number, to: number, secs: number, gain: number, q = 1) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + secs);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + secs);
    s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5, secs + 0.02);
  };
  const note = (type: OscillatorType, from: number, to: number, secs: number, gain: number) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + secs);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + secs);
    o.connect(g).connect(master); o.start(t); o.stop(t + secs + 0.02);
  };
  let lastBurn = 0;
  return {
    hum(ignition, speed) {
      const t = ctx.currentTime, k = Math.min(1, speed / 20);
      humGain.gain.setTargetAtTime(ignition * (0.16 + k * 0.3), t, 0.03);
      tone.frequency.setTargetAtTime(420 + k * 1500, t, 0.03);
      for (const v of voices) v.o.frequency.setTargetAtTime(v.hz * (1 + k * 0.55), t, 0.04);
    },
    play(e) {
      const p = e.power;
      if (e.type === "ignite") { hiss(500, 5200, 0.34, 0.5); note("sawtooth", 60, 190, 0.3, 0.3); }
      else if (e.type === "retract") { hiss(4200, 260, 0.42, 0.4); note("sawtooth", 180, 48, 0.4, 0.26); }
      else if (e.type === "swing") hiss(380, 900, 0.22, 0.12 * p, 2);
      else if (e.type === "clash") { hiss(2600, 700, 0.3, 0.55 * p); note("square", 420, 120, 0.22, 0.16 * p); }
      else if (e.type === "slice") hiss(1900, 300, 0.35, 0.35);
      else if (e.type === "burn") { if (ctx.currentTime - lastBurn > 0.05) { lastBurn = ctx.currentTime; hiss(3200, 1800, 0.09, 0.12 * p); } }
      else if (e.type === "shot") note("square", 1500, 260, 0.16, 0.06);
      else if (e.type === "deflect" || e.type === "perfect") { note("triangle", e.type === "perfect" ? 2100 : 1300, 340, 0.2, 0.3); hiss(3000, 900, 0.14, 0.25); }
      else if (e.type === "remoteHit") { note("sawtooth", 300, 50, 0.35, 0.22); hiss(1200, 200, 0.4, 0.3); }
      else if (e.type === "hurt") note("sine", 170, 60, 0.2, 0.35);
      else if (e.type === "throw") hiss(300, 1300, 0.4, 0.2, 2);
      else if (e.type === "catch") note("square", 160, 90, 0.08, 0.2);
    },
    volume(v) { master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); },
    close() { void ctx.close().catch(() => {}); },
  };
}
