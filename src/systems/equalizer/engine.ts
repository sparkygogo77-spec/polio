"use client";
/**
 * 🎚 EQUALIZER: the sound itself. One song (a file, the practice beat, or a shared browser tab) runs through ten filters set
 * by the sliders, then to the speakers or buds; two analysers read it before the filters. A source heard somewhere else (the
 * whole PC, a microphone) is only read, never played again, so it cannot echo.
 *
 *   song ─┬─ readers (slow one for bass, fast one for the rest)
 *         └─ headroom (-8 dB) ─ ten filters ─┬─ all of it ──┬─ guard ─ out
 *                                            └─ one band ───┘   (Only)
 */
import { bandFromDb, BANDS, edges, FLOOR, N, songMap, standOut } from "./bands";
import { practiceBeat, PRACTICE_RATE, wav } from "./practice";
import { useEq, type Kind } from "./store";

type Graph = {
  ctx: AudioContext;
  pre: GainNode;
  eq: BiquadFilterNode[];
  all: GainNode;
  one: GainNode;
  pass: BiquadFilterNode[];
  guard: DynamicsCompressorNode;
  slow: AnalyserNode;
  fast: AnalyserNode;
  slowBins: Float32Array<ArrayBuffer>;
  fastBins: Float32Array<ArrayBuffer>;
};

let g: Graph | null = null;
let source: AudioNode | null = null, audio: HTMLAudioElement | null = null, stream: MediaStream | null = null, url = "";
/** Goes up with every new song, so a slow job for the last one is dropped. */
let turn = 0, captureRequest = 0;
let loop: [number, number] | null = null;

/** The song's map: columns, and the seconds they cover (a live source keeps its last minute). */
export const map: { cols: Float32Array[]; live: boolean; version: number } = { cols: [], live: false, version: 0 };
const LIVE_COLS = 480, LIVE_STEP = 0.125;

type Moment = { t: number; levels: Float32Array };
let past: Moment[] = [];
const usual = new Float32Array(N).fill(FLOOR);
let started = false, lastCol = 0;

function graph(): Graph {
  if (g) return g;
  const ctx = new AudioContext({ latencyHint: "interactive" });
  const pre = ctx.createGain(), all = ctx.createGain(), one = ctx.createGain(), guard = ctx.createDynamicsCompressor();
  /* Room for boosts, always the same, so moving one slider never changes the loudness of the rest. */
  pre.gain.value = 10 ** (-8 / 20);
  one.gain.value = 0;
  guard.threshold.value = -1; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = 0.002; guard.release.value = 0.1;
  const eq = BANDS.map((b) => {
    const f = ctx.createBiquadFilter();
    f.type = "peaking";
    f.frequency.value = b.hz;
    f.Q.value = Math.SQRT2;
    return f;
  });
  const pass = (["highpass", "highpass", "lowpass", "lowpass"] as const).map((type) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = -3;
    return f;
  });
  [pre, ...eq].reduce<AudioNode>((a, b) => a.connect(b), ctx.createGain());
  const end = eq[N - 1]!;
  end.connect(all).connect(guard);
  [...pass, one].reduce<AudioNode>((a, b) => a.connect(b), end).connect(guard);
  guard.connect(ctx.destination);
  const reader = (size: number) => {
    const a = ctx.createAnalyser();
    a.fftSize = size;
    a.smoothingTimeConstant = 0;
    a.minDecibels = -120;
    return a;
  };
  const slow = reader(16384), fast = reader(2048);
  g = {
    ctx,
    pre,
    eq,
    all,
    one,
    pass,
    guard,
    slow,
    fast,
    slowBins: new Float32Array(slow.frequencyBinCount),
    fastBins: new Float32Array(fast.frequencyBinCount),
  };
  apply();
  return g;
}

/** Current peak-guard gain reduction in dB (0 when untouched, negative when catching peaks). */
export const guardReductionDb = () => (g ? g.guard.reduction : 0);

/** The sliders, Only, Cut and the on/off switch, put on the sound with a tiny glide so nothing clicks. */
export function apply() {
  if (!g) return;
  const { gains, on, solo, cut } = useEq.getState();
  const t = g.ctx.currentTime;
  const glide = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.015);
  /* Cut is a narrower dip than a slider, so the bands beside it keep their sound. */
  g.eq.forEach((f, i) => {
    glide(f.gain, cut === i ? -30 : on ? gains[i]! : 0);
    glide(f.Q, cut === i ? 3 : Math.SQRT2);
  });
  if (solo !== null) {
    const [lo, hi] = edges(solo);
    const top = g.ctx.sampleRate / 2 - 100;
    g.pass.forEach((f, k) => f.frequency.setValueAtTime(k < 2 ? lo : Math.min(top, hi), t));
  }
  glide(g.all.gain, solo === null ? 1 : 0);
  glide(g.one.gain, solo === null ? 0 : 1.4);
}
useEq.subscribe((s, p) => {
  if (s.gains !== p.gains || s.on !== p.on || s.solo !== p.solo || s.cut !== p.cut) apply();
});

const say = (said: string) => useEq.setState({ said });

/** Lets go of the song, the shared tab and the microphone. */
export function stopAll() {
  turn++;
  captureRequest++;
  loop = null;
  source?.disconnect(); source = null;
  if (audio) { audio.onloadedmetadata = audio.onplay = audio.onpause = audio.onerror = null; audio.pause(); audio.removeAttribute("src"); audio.load(); audio = null; }
  stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); stream = null;
  if (url) URL.revokeObjectURL(url);
  url = "";
  past = []; usual.fill(FLOOR); started = false; lastCol = 0;
  map.cols = []; map.live = false; map.version++;
  useEq.setState({ kind: "none", name: "", playing: false, duration: 0, said: "", mapping: false, caught: [], looping: false, solo: null, cut: null });
}
export function releaseAudio() { stopAll(); void g?.ctx.close(); g = null; }
export function closeEqualizer() { releaseAudio(); useEq.setState({ open: false, full: false }); }

function plug(node: AudioNode, heard: boolean) {
  const x = graph();
  source = node;
  node.connect(x.slow); node.connect(x.fast);
  if (heard) node.connect(x.pre);
}

async function playBlob(blob: Blob, name: string, kind: Kind) {
  stopAll();
  const mine = turn, x = graph();
  void x.ctx.resume();
  url = URL.createObjectURL(blob);
  const a = new Audio(url);
  audio = a;
  a.loop = kind === "beat";
  a.onloadedmetadata = () => useEq.setState({ duration: Number.isFinite(a.duration) ? a.duration : 0 });
  a.onplay = () => useEq.setState({ playing: true });
  a.onpause = () => { if (mine === turn) useEq.setState({ playing: false }); };
  a.onerror = () => { if (mine !== turn) return; stopAll(); say(`“${name}” won’t play in this browser. Try an MP3, M4A, WAV or FLAC.`); };
  plug(x.ctx.createMediaElementSource(a), true);
  useEq.setState({ kind, name, mapping: true });
  a.play().catch(() => { if (mine === turn && !a.error) say("Press play to start."); });
  try {
    /* A very long file is mapped as it plays instead: unpacked, an hour of music is over a gigabyte. */
    if (blob.size > 80e6) throw new Error("long");
    const whole = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    if (mine !== turn) return;
    const cols = await songMap(whole.getChannelData(0), whole.getChannelData(whole.numberOfChannels > 1 ? 1 : 0), whole.sampleRate, () => mine !== turn);
    if (cols && mine === turn) { map.cols = cols; map.live = false; map.version++; }
  } catch { if (mine === turn) { map.live = true; map.version++; } }
  if (mine === turn) useEq.setState({ mapping: false });
}

export const openSong = (file: File) => playBlob(file, file.name.replace(/\.[^.]+$/, ""), "file");
export const playPractice = () => playBlob(new Blob([wav(practiceBeat(), PRACTICE_RATE)], { type: "audio/wav" }), "Practice beat", "beat");

export const canShare = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

function discardLateCapture(s: MediaStream, request: number) {
  if (request === captureRequest) return false;
  s.getTracks().forEach(t => t.stop());
  return true;
}

function listen(s: MediaStream, kind: Kind, name: string) {
  stopAll();
  stream = s;
  try {
    connectCapture(s, kind, name);
  } catch {
    stopAll();
    say("This browser could not start audio capture.");
  }
}

function connectCapture(s: MediaStream, kind: Kind, name: string) {
  const x = graph();
  void x.ctx.resume();
  plug(x.ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())), kind === "tab");
  s.getTracks().forEach((t) => { t.onended = () => { stopAll(); say("Sharing stopped."); }; });
  map.live = true; map.version++;
  useEq.setState({ kind, name, playing: true });
}

/** Music from a browser tab (Spotify, YouTube): the tab goes quiet and its sound comes out through the sliders instead. */
export async function shareTab() {
  const request = ++captureRequest;
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 1 }, audio: { ...RAW, suppressLocalAudioPlayback: true }, systemAudio: "include",
    } as DisplayMediaStreamOptions);
    if (discardLateCapture(s, request)) return;
    const a = s.getAudioTracks()[0];
    if (!a) { s.getTracks().forEach((t) => t.stop()); say("That share had no sound. Share again and turn on “Also share tab audio”."); return; }
    const quiet = (a.getSettings() as { suppressLocalAudioPlayback?: boolean }).suppressLocalAudioPlayback === true;
    const isTab = (s.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)?.displaySurface === "browser";
    listen(s, quiet && isTab ? "tab" : "watch", isTab ? "Shared tab" : "Your PC’s sound");
  } catch (e) { if (request === captureRequest) say((e as Error).name === "NotAllowedError" ? "Nothing was shared." : "This browser can’t share sound. Open a song file instead."); }
}

/** A speaker in the room, through the microphone. It cannot hear earbuds. */
export async function listenToRoom() {
  const request = ++captureRequest;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: RAW });
    if (!discardLateCapture(s, request)) listen(s, "watch", "Microphone");
  }
  catch { if (request === captureRequest) say("The microphone is blocked. Allow it in the address bar, or open a song file."); }
}

export const now = () => audio?.currentTime ?? 0;
export function togglePlay() { void g?.ctx.resume(); if (audio?.paused) void audio.play().catch(() => say("Press play again.")); else audio?.pause(); }
export function seek(t: number) { if (!audio || !Number.isFinite(audio.duration)) return; endLoop(); audio.currentTime = Math.max(0, Math.min(audio.duration - 0.05, t)); }

/** How far what is heard trails what is read: the browser's own figure when it plays here, plus J's setting for the buds. */
const lag = () => { const s = useEq.getState(); return (s.kind === "watch" ? 0 : Math.min(0.6, g?.ctx.outputLatency || 0)) + s.delay / 1000; };

/** One reading. Returns the levels being HEARD now and which bands stand out, or null when nothing plays. */
export function read(): { levels: Float32Array; top: number[] } | null {
  if (!g || !source || !useEq.getState().playing) return null;
  if (loop && audio && (audio.currentTime >= loop[1] || audio.currentTime < loop[0] - 0.3)) audio.currentTime = loop[0];
  g.slow.getFloatFrequencyData(g.slowBins); g.fast.getFloatFrequencyData(g.fastBins);
  const t = performance.now() / 1000, rate = g.ctx.sampleRate, levels = new Float32Array(N);
  for (let i = 0; i < N; i++) levels[i] = i < 4 ? bandFromDb(g.slowBins, rate / 16384, i) : bandFromDb(g.fastBins, rate / 2048, i);
  const before = past[past.length - 1], dt = before ? Math.min(0.2, t - before.t) : 0;
  if (Math.max(...levels) > -75) {
    if (!started) { usual.set(levels); started = true; }
    else for (let i = 0; i < N; i++) usual[i]! += (levels[i]! - usual[i]!) * (1 - Math.exp(-dt / 4));
  }
  past.push({ t, levels });
  while (past.length > 2 && past[0]!.t < t - 4) past.shift();
  if (map.live && t - lastCol >= LIVE_STEP) { lastCol = t; map.cols.push(levels); if (map.cols.length > LIVE_COLS) map.cols.shift(); map.version++; }
  const at = t - lag();
  let heard = past[0]!;
  for (const m of past) { if (m.t > at) break; heard = m; }
  return { levels: heard.levels, top: standOut(heard.levels, usual) };
}

/** "What was that?": the last second and a half J heard, its three strongest bands, and (for a song played here) that moment on repeat. */
export function catchSound() {
  const end = performance.now() / 1000 - lag(), peak = new Float32Array(N).fill(FLOOR);
  const near = past.filter((m) => m.t >= end - 1.5 && m.t <= end);
  if (!near.length) return;
  for (const m of near) for (let i = 0; i < N; i++) peak[i] = Math.max(peak[i]!, m.levels[i]!);
  if (audio) { const here = audio.currentTime - lag(); loop = [Math.max(0, here - 1.5), Math.max(0.4, here + 0.1)]; }
  useEq.setState({ caught: standOut(peak, usual).slice(0, 3), looping: !!audio });
}
export function endLoop() { loop = null; useEq.setState({ caught: [], looping: false }); }
