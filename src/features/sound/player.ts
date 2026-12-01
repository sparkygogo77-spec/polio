"use client";
/**
 * 🔊 SOUNDSTUDIO: playing a sound through Web Audio. A sound is rendered once (`synth.render`) and kept until it
 * changes; each play is noted on `window.__soundPlays` so a test can see what played and when, with no speaker.
 */
import { RATE, render, type Sound } from "./synth";

export type Played = { id: string; at: number; clip?: string; clipTime?: number };
type Win = Window & { __soundPlays?: Played[]; webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;
const kept = new Map<string, { key: string; samples: Float32Array; buffer: AudioBuffer | null }>();

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const A = window.AudioContext ?? (window as Win).webkitAudioContext;
    if (!A) return null;
    try { ctx = new A(); } catch { return null; }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

/** The sound's samples, rendered once per change. */
export function samplesOf(sound: Sound): Float32Array {
  const key = JSON.stringify([sound.layers, sound.echo, sound.room]);
  const k = kept.get(sound.id);
  if (k && k.key === key) return k.samples;
  const samples = render(sound, RATE);
  kept.set(sound.id, { key, samples, buffer: null });
  return samples;
}

let last: AudioBufferSourceNode | null = null;
/** Plays it now. `solo` stops the one before (the studio's Play); the Model view lets them overlap. */
export function playSound(sound: Sound, note: Omit<Played, "id" | "at"> = {}, solo = false): { seconds: number; stop: () => void } {
  const samples = samplesOf(sound);
  const seconds = samples.length / RATE;
  if (typeof window !== "undefined") ((window as Win).__soundPlays ??= []).push({ id: sound.id, at: performance.now(), ...note });
  const a = audio();
  if (!a) return { seconds, stop: () => undefined };
  const k = kept.get(sound.id)!;
  if (!k.buffer) { k.buffer = a.createBuffer(1, samples.length, RATE); k.buffer.getChannelData(0).set(samples); }
  if (solo && last) { try { last.stop(); } catch { /* already ended */ } }
  const src = a.createBufferSource();
  src.buffer = k.buffer;
  src.connect(a.destination);
  src.start();
  if (solo) last = src;
  return { seconds, stop: () => { try { src.stop(); } catch { /* already ended */ } } };
}

/** Saves bytes as a file from the browser. */
export function download(name: string, bytes: Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
