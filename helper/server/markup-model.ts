/**
 * 🎯 MARK3D: A MODEL MARK-UP PRESS (`kind: "markup-model"`), saved like Mark up's (J, 15 Nov 2026: "a system that
 * allows me to draw and encourages me to give the most in depth interpretable corrections for the AI").
 *
 * The Models view sends each correction as data: a verb, an amount, what it goes toward, J's words, the sentence
 * it reads back as, the camera it was drawn from (as Blender takes it), its strokes anchored on the surface, and a
 * picture. Everything is checked and cut to size here. The full data goes to one JSON file and the pictures beside
 * it under handovers/open/markup/<date>/; the press row keeps the model, the sentences and the paths, so
 * console-presses.json stays small. The contract is Pleo/handovers/open/mark3d.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_PICTURE } from "./markup.ts";

export const MODEL_KIND = "markup-model";
export const MAX_CORRECTIONS = 30;
export const MAX_STROKES_EACH = 6;
export const MAX_ANCHORS = 160;
export const MAX_FACES = 200;
const VERBS = ["move", "bigger", "smaller", "thicker", "thinner", "remove", "add", "reshape", "recolour", "smoother", "sharper"];
const SHAPES = ["line", "loop", "arrow"];
const PIC_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

type Rec = Record<string, unknown>;
const n = (v: unknown, d = 4): number | null => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(d)) : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= -1 && v < 2 ** 31 ? v : null);
const str = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim();
  return s ? s.slice(0, max) : undefined;
};
const vec = (v: unknown, len = 3, d = 4): number[] | null => {
  if (!Array.isArray(v) || v.length !== len) return null;
  const out = v.map((x) => n(x, d));
  return out.every((x) => x !== null) ? (out as number[]) : null;
};
const obj = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});

function picture(v: unknown): { ext: string; data: Buffer } | null | "bad" {
  if (v === undefined || v === null || v === "") return null;
  const p = v as { mime?: unknown; data?: unknown };
  if (typeof p !== "object" || typeof p.data !== "string" || typeof p.mime !== "string") return "bad";
  const ext = PIC_TYPES[p.mime];
  if (!ext || p.data.length > MAX_PICTURE || !/^[A-Za-z0-9+/]+=*$/.test(p.data)) return "bad";
  return { ext, data: Buffer.from(p.data, "base64") };
}

function camera(v: unknown): Rec | null {
  const c = obj(v);
  const location = vec(c.location), target = vec(c.target), up = vec(c.up, 3, 4), q = vec(c.rotation_quaternion, 4, 5), e = vec(c.rotation_euler, 3, 5);
  const lens = n(c.lens, 2), res = vec(c.resolution, 2, 0);
  if (!location || !target || !q || !lens || lens <= 0 || !res) return null;
  const out: Rec = { location, target, rotation_quaternion: q, lens, sensor_width: 36, resolution: res };
  if (up) out.up = up;
  if (e) out.rotation_euler = e;
  for (const k of ["fov_y", "azimuth", "polar", "distance"]) { const x = n(c[k], 3); if (x !== null) out[k] = x; }
  const stop = str(c.stop, 20);
  if (stop) out.stop = stop;
  return out;
}

function anchor(v: unknown): Rec | null {
  const a = obj(v);
  const p = vec(a.p), nn = vec(a.n, 3, 3);
  if (!p || !nn) return null;
  const out: Rec = { p, n: nn, on: a.on === true };
  const part = str(a.part, 120), zone = str(a.zone, 40), tri = int(a.tri), quad = int(a.quad);
  if (part) out.part = part;
  if (zone) out.zone = zone;
  if (tri !== null) out.tri = tri;
  if (quad !== null) out.quad = quad;
  return out;
}

/** 🖍 MARKNOTES: what Select picked: its words, kind, box (Blender's axes), and blocks or parts when it has them. */
function pickedThing(v: unknown): Rec | null {
  const p = obj(v), box = obj(p.box), lo = vec(box.min), hi = vec(box.max), what = str(p.what, 120);
  if (!what || !lo || !hi) return null;
  const out: Rec = { what, kind: str(p.kind, 40) ?? "thing", box: { min: lo, max: hi } };
  const blocks = int(p.blocks), parts = Array.isArray(p.parts) ? p.parts.map((x) => str(x, 120)).filter(Boolean).slice(0, 6) : [];
  if (blocks !== null && blocks > 0) out.blocks = blocks;
  if (parts.length) out.parts = parts;
  return out;
}

/** 🖍 MARKNOTES: the moment of the take a stroke was drawn at. */
function takeAt(v: unknown): Rec | null {
  const t = obj(v), time = n(t.time, 3), frame = int(t.frame);
  if (time === null || frame === null) return null;
  const out: Rec = { time, frame };
  const frames = int(t.frames), fps = n(t.fps, 3);
  if (frames !== null) out.frames = frames;
  if (fps !== null) out.fps = fps;
  if (typeof t.paused === "boolean") out.paused = t.paused;
  return out;
}

function face(v: unknown): Rec | null {
  const f = obj(v);
  const centre = vec(f.centre), normal = vec(f.normal, 3, 3), tri = int(f.tri);
  if (!centre || !normal || tri === null) return null;
  const out: Rec = { tri, centre, normal };
  const part = str(f.part, 120), zone = str(f.zone, 40), quad = int(f.quad), hits = int(f.hits);
  if (part) out.part = part;
  if (zone) out.zone = zone;
  if (quad !== null) out.quad = quad;
  if (hits !== null) out.hits = hits;
  return out;
}

function amount(v: unknown): Rec | null {
  const a = obj(v);
  if (a.kind === "distance") { const x = n(a.value); return x !== null && x >= 0 ? { kind: "distance", value: x, unit: "units" } : null; }
  if (a.kind === "scale") { const x = n(a.value); return x !== null && x > 0 ? { kind: "scale", value: x } : null; }
  if (a.kind === "words" && (a.value === "a little" || a.value === "a lot")) return { kind: "words", value: a.value };
  return null;
}

function toward(v: unknown): Rec | null {
  const t = obj(v);
  if (t.kind === "direction") { const d = vec(t.vector, 3, 3); return d ? { kind: "direction", vector: d, words: str(t.words, 60) ?? "" } : null; }
  if (t.kind === "stroke") { const s = int(t.stroke); return s !== null ? { kind: "stroke", stroke: s, where: str(t.where, 200) ?? "" } : null; }
  if (t.kind === "colour") { const hex = typeof t.hex === "string" && /^#[0-9a-f]{6}$/i.test(t.hex) ? t.hex.toLowerCase() : null; return hex ? { kind: "colour", hex, from: str(t.from, 160) ?? "" } : null; }
  if (t.kind === "part") { const p = vec(t.p); return { kind: "part", part: str(t.part, 120) ?? "", zone: str(t.zone, 40) ?? "", ...(int(t.tri) !== null ? { tri: int(t.tri) } : {}), ...(p ? { p } : {}) }; }
  return null;
}

export type ModelDone = { ok: true; extra: Rec } | { ok: false; status: number; error: string };

/**
 * Checks a model mark-up press, writes its data file and pictures, and hands back what goes in the row.
 * `handovers` is the folder console-presses.json is in.
 */
export function markupModelRow(handovers: string, b: Rec, now: Date): ModelDone {
  const day = now.toISOString().slice(0, 10);
  const stamp = now.toISOString().slice(11, 23).replace(/[:.]/g, "");
  const rel = `open/markup/${day}`;
  const files: { name: string; data: Buffer | string }[] = [];

  const m = obj(b.model);
  const name = str(m.name, 200);
  if (!name) return { ok: false, status: 400, error: "a model mark-up names its model" };
  const hash = typeof m.hash === "string" && /^[0-9a-f]{64}$/.test(m.hash) ? m.hash : undefined;
  const model: Rec = { name, ...(hash ? { hash } : {}) };
  const url = str(m.url, 400);
  if (url) model.url = url;
  for (const k of ["bytes", "triangles"]) { const x = int(m[k]); if (x !== null) model[k] = x; }
  if (Array.isArray(m.parts)) model.parts = m.parts.map((p) => str(p, 120)).filter(Boolean).slice(0, 200);
  const box = obj(m.box), lo = vec(box.min), hi = vec(box.max);
  if (lo && hi) model.box = { min: lo, max: hi };
  model.axes = "blender";
  model.unit = str(m.unit, 120) ?? "model unit";

  if (!Array.isArray(b.corrections) || !b.corrections.length) return { ok: false, status: 400, error: "a model mark-up has at least one correction" };
  if (b.corrections.length > MAX_CORRECTIONS) return { ok: false, status: 400, error: `at most ${MAX_CORRECTIONS} corrections in one send` };
  const corrections: Rec[] = [];
  const pictures: string[] = [];
  for (const [i, raw] of (b.corrections as unknown[]).entries()) {
    const c = obj(raw);
    const at = `correction ${i + 1}`;
    const cam = camera(c.camera);
    if (!cam) return { ok: false, status: 400, error: `${at} has no camera Blender can take (location, target, rotation, lens, resolution)` };
    const sentence = str(c.sentence, 600);
    if (!sentence) return { ok: false, status: 400, error: `${at} has no sentence` };
    if (!Array.isArray(c.strokes) || !c.strokes.length) return { ok: false, status: 400, error: `${at} has no stroke` };
    const strokes: Rec[] = [];
    for (const [j, rs] of (c.strokes as unknown[]).slice(0, MAX_STROKES_EACH).entries()) {
      const s = obj(rs);
      const shape = SHAPES.includes(s.shape as string) ? (s.shape as string) : null;
      const anchors = Array.isArray(s.anchors) ? (s.anchors as unknown[]).slice(0, MAX_ANCHORS).map(anchor).filter((a): a is Rec => !!a) : [];
      const sc = camera(s.camera), picked = pickedThing(s.picked), take = takeAt(s.take);
      if (!shape || (!anchors.length && !picked) || !sc) return { ok: false, status: 400, error: `${at}, stroke ${j + 1}: a line, loop or arrow with anchors and a camera` };
      const row: Rec = { id: int(s.id) ?? j + 1, shape, role: s.role === "target" ? "target" : "mark", camera: sc, anchors, ...(picked ? { picked } : {}), ...(take ? { take } : {}) };
      const screen = Array.isArray(s.screen) ? (s.screen as unknown[]).slice(0, 200).map((p) => vec(p, 2, 4)).filter(Boolean) : [];
      if (screen.length) row.screen = screen;
      const faces = Array.isArray(s.faces) ? (s.faces as unknown[]).slice(0, MAX_FACES).map(face).filter(Boolean) : [];
      if (faces.length) row.faces = faces;
      for (const k of ["parts", "zones"]) if (Array.isArray(s[k])) row[k] = (s[k] as unknown[]).map((x) => str(x, 120)).filter(Boolean).slice(0, 12);
      strokes.push(row);
    }
    const out: Rec = { n: int(c.n) ?? i + 1, sentence, camera: cam, strokes };
    if (VERBS.includes(c.verb as string)) out.verb = c.verb;
    const am = amount(c.amount), tw = toward(c.toward);
    if (am) out.amount = am;
    if (tw) out.toward = tw;
    const words = str(c.words, 500), made = str(c.made, 600);
    if (words) out.words = words;
    if (made && made !== sentence) out.made = made;
    if (c.edited === true) out.edited = true;
    if (Array.isArray(c.gaps)) { const g = c.gaps.map((x) => str(x, 20)).filter(Boolean).slice(0, 3); if (g.length) out.gaps = g; }
    const pic = picture(c.picture);
    if (pic === "bad") return { ok: false, status: 400, error: `${at}'s picture is not one the helper takes` };
    if (pic) { const f = `${stamp}-model-c${i + 1}.${pic.ext}`; files.push({ name: f, data: pic.data }); out.picture = `${rel}/${f}`; pictures.push(out.picture as string); }
    /* 🖼 PROMPTPICS3: pictures J pasted on this mark's words, beside it; its words name them `[picture k]`. */
    if (Array.isArray(c.pictures) && c.pictures.length) {
      const own: string[] = [], number = new Map<string, number>();
      for (const [k, raw] of (c.pictures as unknown[]).slice(0, 4).entries()) {
        const jp = picture(raw);
        if (jp === "bad") return { ok: false, status: 400, error: `${at}'s picture ${k + 1} is not one the helper takes` };
        if (!jp) continue;
        const f = `${stamp}-model-c${i + 1}-j${k + 1}.${jp.ext}`;
        files.push({ name: f, data: jp.data }); own.push(`${rel}/${f}`); pictures.push(`${rel}/${f}`);
        const tag = int((raw as Rec).tag);
        if (tag !== null) number.set(String(tag), own.length);
      }
      if (own.length) {
        out.pictures = own;
        if (typeof out.words === "string") out.words = (out.words as string).replace(/\[pic (\d+)\]/g, (m, t: string) => (number.has(t) ? `[picture ${number.get(t)}]` : m));
      }
    }
    corrections.push(out);
  }

  const extra: Rec = { model: { name, ...(hash ? { hash } : {}) } };
  const note = str(b.note, 4000);
  if (note) extra.note = note;
  const pic = picture(b.picture);
  if (pic === "bad") return { ok: false, status: 400, error: "the overview picture is not one the helper takes" };
  if (pic) { const f = `${stamp}-model.${pic.ext}`; files.push({ name: f, data: pic.data }); extra.picture = `${rel}/${f}`; }
  const mt = obj(b.meter);
  const meter: Rec = {};
  const score = int(mt.score);
  if (score !== null) meter.score = score;
  if (Array.isArray(mt.nudges)) meter.nudges = mt.nudges.map((x) => str(x, 160)).filter(Boolean).slice(0, 6);
  if (mt.angles && typeof mt.angles === "object") meter.angles = Object.fromEntries(Object.entries(mt.angles as Rec).slice(0, 8).map(([k, v]) => [k.slice(0, 20), str(v, 10) ?? ""]));
  for (const k of ["unmarkedZones", "unmarkedParts"]) if (Array.isArray(mt[k])) meter[k] = (mt[k] as unknown[]).map((x) => str(x, 120)).filter(Boolean).slice(0, 60);

  const dataName = `${stamp}-model.json`;
  const data = { kind: MODEL_KIND, at: now.toISOString(), model, note, corrections, meter, ...(extra.picture ? { picture: extra.picture } : {}) };
  files.push({ name: dataName, data: `${JSON.stringify(data, null, 1)}\n` });
  extra.data = `${rel}/${dataName}`;
  extra.sentences = corrections.map((c) => `${c.n}. ${c.sentence}`);
  if (pictures.length) extra.pictures = pictures;
  if (meter.score !== undefined) extra.depth = meter.score;

  try {
    const dir = join(handovers, ...rel.split("/"));
    mkdirSync(dir, { recursive: true });
    for (const f of files) writeFileSync(join(dir, f.name), f.data);
  } catch (e) { return { ok: false, status: 500, error: `couldn't write the mark-up's files: ${(e as Error).message}` }; }
  return { ok: true, extra };
}
