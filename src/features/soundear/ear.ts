"use client";
/**
 * 🔊 SOUNDEAR: the ear. Every gun and creature in the Builder is heard through here: one AudioContext, one limiter at
 * the end (so ten at once never clip), and on the way there what the distance, the walls and the water take off
 * (`earRules.heardAt`). Each play is noted on `window.__ear`, so a test reads what was heard with no speaker.
 */
import cueList from "./cues.json";
import madeList from "./made.json";
import { cuesFor, heardAt, isGun, isInside, passed, shotMix, soundFor, thingById, type Cue, type CueTable, type Moment, type Way } from "./earRules";

export interface Made { s: number; hit: number; want: number; lufs: number; peak: number; layers: string[] }
export const MADE = madeList as unknown as Record<string, Made>;
const CUES = cueList as unknown as CueTable;
export const have = (id: string): boolean => id in MADE;
export const fileOf = (id: string): string => `/sounds/ear/${id}.ogg`;

export interface HeardNote { id: string; at: number; gain: number; top: number; dist: number; wall: number; from?: string; clip?: string; skip?: number; state?: string }
type Win = Window & { __ear?: HeardNote[]; webkitAudioContext?: typeof AudioContext };

/** What is round you, told by the sandbox each frame: where your ears are, and what is solid. */
export interface Room { ear: () => { x: number; y: number; z: number }; /** the way your right ear points, level */ right: () => [number, number]; solid: (x: number, y: number, z: number) => boolean; wet: (x: number, y: number, z: number) => boolean }
let room: Room | null = null;
export const setRoom = (r: Room | null) => { room = r; };

let ctx: AudioContext | null = null, out: GainNode | null = null;
let on = true;
/** The one switch (the speaker in the bar): off, nothing new starts and what plays fades. */
export function setEar(is: boolean) { on = is; if (ctx && out) out.gain.setTargetAtTime(is ? 1 : 0, ctx.currentTime, 0.04); }
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const A = window.AudioContext ?? (window as Win).webkitAudioContext;
    if (!A) return null;
    try { ctx = new A(); } catch { return null; }
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 18; lim.attack.value = 0.002; lim.release.value = 0.16;
    out = ctx.createGain(); out.gain.value = on ? 1 : 0;
    /* what still gets past the limiter in its first two milliseconds is rounded off, never cut: straight to 0.8, bending to 1 */
    const round = ctx.createWaveShaper(), bend = new Float32Array(2049);
    for (let i = 0; i < bend.length; i++) { const x = (i / 1024 - 1) * 4, a = Math.abs(x); bend[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)) * 0.99; }
    round.curve = bend;
    const quarter = ctx.createGain(); quarter.gain.value = 0.25;
    out.connect(lim).connect(quarter).connect(round).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

const bufs = new Map<string, Promise<AudioBuffer | null>>(), ready = new Map<string, AudioBuffer>();
export function load(id: string): Promise<AudioBuffer | null> {
  let b = bufs.get(id);
  if (b) return b;
  const a = audio();
  if (!a || !have(id)) return Promise.resolve(null);
  b = fetch(fileOf(id)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((x) => a.decodeAudioData(x)).then((x) => { ready.set(id, x); return x; }).catch(() => { bufs.delete(id); return null; });
  bufs.set(id, b);
  return b;
}
/** Fetches a thing's sounds before they are wanted, so the first bite is not late. */
export const loadThing = (thing: string) => { for (const id of Object.keys(MADE)) if (id.startsWith(`${thing}/`)) void load(id); };

export interface Play { /** where it is; none: in your hand or on the page, as made */ at?: { x: number; y: number; z: number } | null; gain?: number; rate?: number; /** seconds into the file to start */ skip?: number; from?: string; clip?: string; /** as made, the one before it stopped (a round's press to hear) */ solo?: boolean }
export interface Voice { stop: () => void; seconds: number; ended: () => boolean }
const live = new Set<() => void>();
let last: Voice | null = null;
const MOST = 28;

/** Blocks of wall between your ears and a point. */
export function wallTo(p: { x: number; y: number; z: number }): number {
  if (!room) return 0;
  const e = room.ear(), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, d = Math.hypot(dx, dy, dz);
  if (d < 1.2 || d > 140) return 0;
  /* its own last block is not a wall (a foot stands on the ground) */
  const n = Math.min(90, Math.ceil(d / 0.5)), step = d / n;
  let hit = 0;
  for (let i = 1; i < n; i++) { const t = i / n; if (d - t * d < 0.9) break; if (room.solid(e.x + dx * t, e.y + dy * t, e.z + dz * t)) hit += step; }
  return hit < 0.4 ? 0 : hit;
}
/** Whether a point has a roof and walls round it. */
export function insideAt(p: { x: number; y: number; z: number }): boolean {
  if (!room) return false;
  const r = room, ray = (x: number, y: number, z: number, far: number) => { for (let d = 0.6; d < far; d += 0.5) if (r.solid(p.x + x * d, p.y + y * d, p.z + z * d)) return true; return false; };
  if (!ray(0, 1, 0, 12)) return false;
  const around: boolean[] = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; around.push(ray(Math.cos(a), 0.05, Math.sin(a), 14)); }
  return isInside(true, around);
}

/** Plays one sound now, from where it is. */
export function hear(id: string, o: Play = {}): Voice {
  const none: Voice = { stop: () => undefined, seconds: MADE[id]?.s ?? 0, ended: () => true };
  if (!have(id) || !on || typeof window === "undefined") return none;
  const thing = thingById(id.split("/")[0]!), e = room?.ear();
  const dist = o.at && e ? Math.hypot(o.at.x - e.x, o.at.y - e.y, o.at.z - e.z) : 0;
  const wall = o.at ? wallTo(o.at) : 0;
  const me = !!(room && e && room.wet(e.x, e.y, e.z)), it = !!(room && o.at && room.wet(o.at.x, o.at.y, o.at.z));
  const way: Way = { dist, wall, surface: !!o.at && me !== it, under: me && it };
  const h = o.at && thing ? heardAt(way, thing) : { gain: 1, top: 20000, late: 0 };
  const gain = h.gain * (o.gain ?? 1);
  if (gain < 0.004) return none;
  const note: HeardNote = { id, at: performance.now(), gain: Math.round(gain * 1000) / 1000, top: h.top, dist: Math.round(dist * 10) / 10, wall: Math.round(wall * 10) / 10, ...(o.from ? { from: o.from } : {}), ...(o.clip ? { clip: o.clip } : {}), ...(o.skip ? { skip: Math.round(o.skip * 100) / 100 } : {}), state: "asked" };
  const log = ((window as Win).__ear ??= []); log.push(note); if (log.length > 300) log.splice(0, log.length - 300);
  const a = audio();
  if (!a || !out) return none;
  if (o.solo) last?.stop();
  if (live.size >= MOST) live.values().next().value?.();
  let stopped = false, over = false, kill: (() => void) | null = null;
  const voice: Voice = { seconds: none.seconds, ended: () => over, stop: () => { stopped = true; kill?.(); } };
  const asked = performance.now();
  const go = (buf: AudioBuffer | null) => {
    if (!buf || stopped || !out) { over = true; note.state = buf ? "stopped" : "missing"; return; }
    /* a file that took its time still meets its moment, unless that is long gone */
    const behind = (performance.now() - asked) / 1000, skip = (o.skip ?? 0) + (o.solo ? 0 : behind > 0.06 ? behind : 0);
    if (skip >= buf.duration - 0.05) { over = true; note.state = "late"; return; }
    const s = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + (o.solo ? 0 : h.late);
    s.buffer = buf; s.playbackRate.value = o.rate ?? 1;
    lp.type = "lowpass"; lp.frequency.value = Math.min(a.sampleRate * 0.45, h.top); lp.Q.value = 0.3;
    g.gain.value = skip > 0 ? 0 : gain; if (skip > 0) g.gain.setTargetAtTime(gain, t, 0.004);
    let end: AudioNode = s.connect(lp).connect(g);
    if (o.at && e && room && dist > 0.5 && a.createStereoPanner) {
      const p = a.createStereoPanner(), [rx, rz] = room.right();
      p.pan.value = Math.max(-0.85, Math.min(0.85, ((o.at.x - e.x) * rx + (o.at.z - e.z) * rz) / Math.max(1.5, dist)));
      end = end.connect(p);
    }
    end.connect(out);
    s.start(t, skip); note.state = "playing";
    kill = () => { live.delete(kill!); try { g.gain.setTargetAtTime(0, a.currentTime, 0.02); s.stop(a.currentTime + 0.12); } catch { /* ended */ } };
    live.add(kill);
    s.onended = () => { over = true; live.delete(kill!); s.disconnect(); lp.disconnect(); g.disconnect(); end.disconnect(); };
  };
  const b = ready.get(id);
  if (b) go(b); else void load(id).then(go);
  if (o.solo) last = voice;
  return voice;
}

let takes = 0;
/** A gun goes off. Near, far, indoors or through a can, by where you and it are. */
export function shoot(gun: string, o: Play & { silenced?: boolean; inside?: boolean } = {}) {
  const e = room?.ear(), dist = o.at && e ? Math.hypot(o.at.x - e.x, o.at.y - e.y, o.at.z - e.z) : 0;
  const inside = o.inside ?? (o.at ? insideAt(o.at) : e ? insideAt(e) : false);
  for (const [m, k] of shotMix({ dist, silenced: o.silenced, inside, take: takes++ })) hear(`${gun}/${m}`, { ...o, gain: (o.gain ?? 1) * k });
}

/** One creature's (or gun's) ear: told each frame which clip it plays and where in it, it plays the clip's moments. */
export class ClipEar {
  private clip = "";
  private before = -1;
  private cues: Cue[] = [];
  private quiet = 0;
  private bed: Voice | null = null;
  private lastAt = new Map<string, number>();
  /** A sound round's option: this one sound and no other, as made (not by distance), at its own mark in this clip. */
  only: { id: string; clip: string; heard: number } | null = null;
  constructor(readonly thing: string, readonly who = "") { loadThing(thing); }
  /** The second of a moment's file that meets the clip's mark. */
  private lead = (m: Moment) => MADE[this.only?.id ?? soundFor(have, this.thing, m) ?? ""]?.hit ?? 0;
  step(clip: string, time: number, seconds: number, o: { at?: Play["at"]; now?: number; gain?: number; rate?: number; silent?: boolean; /** on a round's stand: every moment, every loop */ all?: boolean; silenced?: boolean } = {}) {
    const now = (o.now ?? performance.now()) / 1000;
    if (clip !== this.clip) { this.clip = clip; this.before = -1; this.cues = !clip ? [] : this.only ? (clip === this.only.clip ? this.own(clip, seconds) : []) : cuesFor(CUES, this.thing, clip, seconds); }
    const was = this.before;
    this.before = time;
    if (!clip || o.silent || time === was) return;
    for (const { moment, skip } of passed(this.cues, this.lead, was, time)) this.say(moment, { at: o.at, gain: o.gain, rate: o.rate, skip, clip, now, all: o.all, silenced: o.silenced });
  }
  say(moment: Moment, o: { at?: Play["at"]; gain?: number; rate?: number; skip?: number; clip?: string; now?: number; all?: boolean; silenced?: boolean } = {}): boolean {
    const now = o.now ?? performance.now() / 1000, gun = isGun(this.thing);
    if (this.only) { this.bed = hear(this.only.id, { solo: true, skip: o.skip, clip: o.clip, from: "round" }); this.only.heard++; return true; }
    if (moment === "idle" && !o.all) {
      /* wings hum as long as they beat; a throat speaks up now and then, not at every loop */
      if (this.thing === "wasp") { if (this.bed && now < this.quiet) return false; this.quiet = now + (MADE["wasp/idle"]?.s ?? 4) - 0.16; }
      else { if (now < this.quiet) return false; this.quiet = now + 7 + Math.random() * 11; }
    } else if (now - (this.lastAt.get(moment) ?? -9) < (gun ? 0.03 : moment === "beat" ? 0.1 : 0.22)) return false;
    this.lastAt.set(moment, now);
    const base = { at: o.at, gain: o.gain, skip: o.skip, from: this.who || this.thing, clip: o.clip, rate: (o.rate ?? 1) * (gun ? 0.985 + Math.random() * 0.03 : 0.96 + Math.random() * 0.08) };
    if (moment === "shot") { shoot(this.thing, { ...base, silenced: o.silenced }); return true; }
    const id = soundFor(have, this.thing, moment);
    if (!id) return false;
    /* a new voice takes over from the one before it: a creature has one throat (feet and fists are not in it) */
    const voice = moment !== "step" && moment !== "beat" && moment !== "wings" && !gun;
    if (voice) { if (this.bed && moment !== "attack") this.bed.stop(); }
    const v = hear(id, base);
    if (voice) this.bed = v;
    return true;
  }
  private own(clip: string, seconds: number): Cue[] {
    const id = this.only!.id, m = id.split("/")[1]!, shot = /^(shot|far|indoors|silenced)/.test(m);
    const at = cuesFor(CUES, this.thing, clip, seconds).find(([x]) => (shot ? x === "shot" : x === m)) ?? cuesFor(CUES, this.thing, clip, seconds).find(([x]) => soundFor(have, this.thing, x) === id);
    return [[m, at ? at[1] : MADE[id]?.hit ?? 0]];
  }
  /** From the top again, with the clip. */
  again() { this.clip = ""; this.before = -1; }
  /** Since this moment was last heard from it (seconds). */
  since(moment: Moment) { return performance.now() / 1000 - (this.lastAt.get(moment) ?? -99); }
  hush() { this.bed?.stop(); this.bed = null; this.before = -1; this.clip = ""; }
}
