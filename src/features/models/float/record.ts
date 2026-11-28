"use client";
/**
 * 🏮 MODELBOARD 2: RECORD (J, 28 Nov 2026: "a record button to record my actions in a way that the agent can read most
 * efficiently the general speed … to understand and copy how fast i maybe want something to move through a motion, or
 * even to record drawings for certain motions and to maybe even allow me to let it consider other views or camera
 * angles at different points in the recording as stills, I want the edits made to go into the terminal of the
 * coordinator").
 *
 * While it records, the model in view keeps a track of what J does, in time (ms from the start):
 *   cam     the camera, kept only where it turned or moved (azimuth°, from-top°, distance, look-at), so a still turn
 *           costs nothing and a fast one keeps its pace;
 *   speed   how fast he turned it: degrees a second on average, at the fastest, and seconds spent turning;
 *   play    Play / Pause / a jump on the scrubber, with the frame;
 *   strokes Mark up strokes that landed on the model, as paths in fractions of the view (at most 32 points each);
 *   stills  the views he marked with the camera key (numbered on the one picture the line carries).
 * Stop puts one line in the coordinator's terminal (the kept edit list, as Mark up's lines are): a cube for the
 * model, a sentence, the compact JSON, and one picture with the stills numbered. Nothing is sent until he sends it.
 */
import { create } from "zustand";
import type { ModelStage } from "../viewer";
import { setEdits, setPics, nextIdOf, type Pic } from "@/features/markup/kept";

type Cam = [number, number, number, [number, number, number]];
type Track = {
  id: string; name: string; project?: string; ext?: "blend" | "glb"; start: number;
  raw: { t: number; c: Cam }[];
  play: [number, "play" | "pause" | "seek", number][];
  strokes: { t: number; tool: "draw" | "arrow"; pts: [number, number][] }[];
  stills: { t: number; c: Cam; url: string }[];
};

let track: Track | null = null;
let stageOf: (() => ModelStage | null) | null = null;
export const useRecording = create<{ id: string | null; stills: number; strokes: number; said: string }>(() => ({ id: null, stills: 0, strokes: 0, said: "" }));

const now = () => (track ? Math.round(performance.now() - track.start) : 0);
const camOf = (st: ModelStage): Cam => {
  const c = st.cameraInfo();
  return [c.azimuth, c.polar, c.distance, c.target as [number, number, number]];
};

export function startRecording(m: { id: string; name: string; project?: string; ext?: "blend" | "glb" }, stage: () => ModelStage | null) {
  const st = stage();
  if (!st) return;
  track = { ...m, start: performance.now(), raw: [], play: [], strokes: [], stills: [] };
  stageOf = stage;
  track.raw.push({ t: 0, c: camOf(st) });
  const tl = st.timeline();
  if (tl) track.play.push([0, tl.paused ? "pause" : "play", Math.floor(tl.time * 24) + 1]);
  useRecording.setState({ id: m.id, stills: 0, strokes: 0, said: "" });
}

export const recording = (id: string) => track?.id === id;

/** The camera moved (the stage's change): kept, thinned at the stop. */
export function noteCamera(id: string) {
  const st = stageOf?.();
  if (!track || track.id !== id || !st) return;
  const t = now();
  const last = track.raw[track.raw.length - 1];
  if (last && t - last.t < 60) return;
  track.raw.push({ t, c: camOf(st) });
}

export function notePlay(id: string, kind: "play" | "pause" | "seek", frame: number) {
  if (track?.id === id) track.play.push([now(), kind, frame]);
}

/** A Mark up stroke that landed on the model, in client pixels, with the view's box. */
export function noteStroke(id: string, pts: readonly [number, number][], tool: "draw" | "arrow", box: DOMRect) {
  if (!track || track.id !== id || pts.length < 2) return;
  const step = Math.max(1, Math.ceil(pts.length / 32));
  const keep = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  track.strokes.push({ t: now(), tool, pts: keep.map(([x, y]) => [r3((x - box.left) / box.width), r3((y - box.top) / box.height)]) });
  useRecording.setState({ strokes: track.strokes.length });
}

/** J's camera key while recording: this view as a still. */
export function noteStill(id: string) {
  const st = stageOf?.();
  if (!track || track.id !== id || !st || track.stills.length >= 9) return;
  st.draw();
  track.stills.push({ t: now(), c: camOf(st), url: st.renderer.domElement.toDataURL("image/png") });
  useRecording.setState({ stills: track.stills.length });
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const angle = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** The track as the agent reads it: camera keys only where it changed, the pace, the strokes and the stills' views. */
export function compact(t: Omit<Track, "stills"> & { stills: { t: number; c: Cam }[] }, ms: number) {
  const keys: Track["raw"] = [];
  for (const s of t.raw) {
    const k = keys[keys.length - 1];
    if (!k || angle(s.c[0], k.c[0]) >= 2 || Math.abs(s.c[1] - k.c[1]) >= 2 || Math.abs(s.c[2] - k.c[2]) / Math.max(1e-6, k.c[2]) >= 0.03 || s.c[3].some((v, i) => Math.abs(v - k.c[3][i]!) > 0.02 * Math.max(1e-6, k.c[2]))) keys.push(s);
  }
  const lastRaw = t.raw[t.raw.length - 1];
  if (lastRaw && keys[keys.length - 1] !== lastRaw && keys.length) keys.push(lastRaw);
  let turned = 0, moving = 0, fastest = 0;
  for (let i = 1; i < t.raw.length; i++) {
    const a = t.raw[i - 1]!, b = t.raw[i]!;
    const d = angle(a.c[0], b.c[0]) + Math.abs(a.c[1] - b.c[1]);
    const dt = (b.t - a.t) / 1000;
    if (d > 0.2 && dt > 0) { turned += d; moving += dt; fastest = Math.max(fastest, d / dt); }
  }
  return {
    model: t.name, ...(t.project ? { project: t.project } : {}), ...(t.ext ? { file: `.${t.ext}` } : {}),
    ms, units: { t: "ms", cam: "[azimuth°, from-top°, distance, look-at xyz]", stroke: "fractions of the view, top-left 0,0" },
    cam: keys.map((k) => [k.t, r1(k.c[0]), r1(k.c[1]), r3(k.c[2]), k.c[3].map(r3)]),
    speed: { degPerSec: moving ? r1(turned / moving) : 0, fastest: r1(fastest), turningSec: r1(moving), turnedDeg: Math.round(turned) },
    ...(t.play.length ? { play: t.play } : {}),
    ...(t.strokes.length ? { strokes: t.strokes } : {}),
    ...(t.stills.length ? { stills: t.stills.map((s, i) => ({ n: i + 1, t: s.t, cam: [r1(s.c[0]), r1(s.c[1]), r3(s.c[2])] })) } : {}),
  };
}

async function sheet(urls: string[]): Promise<Pic | null> {
  if (!urls.length) return null;
  const imgs = await Promise.all(urls.map((u) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; })));
  const cols = Math.min(3, imgs.length), rows = Math.ceil(imgs.length / cols);
  const W = 360, H = Math.round((W * imgs[0]!.height) / Math.max(1, imgs[0]!.width));
  const c = document.createElement("canvas");
  c.width = cols * W; c.height = rows * H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#14101f"; g.fillRect(0, 0, c.width, c.height);
  imgs.forEach((im, i) => {
    const x = (i % cols) * W, y = Math.floor(i / cols) * H;
    g.drawImage(im, x, y, W, H);
    g.strokeStyle = "rgba(255,255,255,.25)"; g.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
    g.fillStyle = "#ff9238"; g.beginPath(); g.arc(x + 18, y + 18, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1a0d02"; g.font = "bold 14px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x + 18, y + 19);
  });
  const url = c.toDataURL("image/png");
  return { mime: "image/png", data: url.slice(url.indexOf(",") + 1) };
}

/** Stop: one line in the coordinator's terminal with the compact track and the stills. Answers the line's id. */
export async function stopRecording(box: { x: number; y: number; w: number; h: number }): Promise<number | null> {
  const t = track;
  if (!t) return null;
  const ms = now();
  noteCamera(t.id);
  if (!t.stills.length) noteStill(t.id);
  track = null;
  stageOf = null;
  const data = compact(t, ms);
  const said = [
    `Recording of ${t.name}${t.ext ? ` (.${t.ext}${t.project ? `, ${t.project}` : ""})` : ""}: ${r1(ms / 1000)} s; turned ${data.speed.turnedDeg}° at about ${data.speed.degPerSec}°/s (fastest ${data.speed.fastest}°/s); ${t.strokes.length} stroke${t.strokes.length === 1 ? "" : "s"}; ${t.stills.length} still${t.stills.length === 1 ? "" : "s"}, numbered on the picture.`,
    JSON.stringify(data),
  ].join("\n");
  let id = 0;
  setEdits((every) => {
    id = nextIdOf(every);
    return [...every, { id, kind: "area", note: "", after: [], said, board: "saved", model: t.ext ?? "glb", box, elements: [] }];
  });
  let picture: Pic | null = null;
  try { picture = await sheet(t.stills.map((s) => s.url)); } catch { picture = null; }
  setPics(id, { sig: `model-record:${t.id}:${t.start}`, picture, chip: null, missing: picture ? [] : ["the stills could not be drawn"] });
  useRecording.setState({ id: null, stills: 0, strokes: 0, said: "The recording is a line in your terminal." });
  (window as unknown as { __modelRecordLast?: unknown }).__modelRecordLast = { said, data };
  return id;
}
