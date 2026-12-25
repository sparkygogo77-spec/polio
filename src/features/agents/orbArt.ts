/**
 * THE ORBS' TEXTURES (Orbs 2, piece E): three sets J picks from in Tune.
 *
 *   · glass: no surface pattern, a clear sphere with a bright highlight and
 *     a soft inner refraction;
 *   · planet: soft bands, like a gas giant, that turn as the orb spins;
 *   · marble: veins of value noise, turning the same way.
 *
 * A texture is a greyscale strip drawn once per page on a small canvas (two
 * periods wide, so it can scroll and wrap) and laid over the orb's own colour
 * as light and shade in its alpha, so one strip serves every state colour.
 * The orb clips it to its circle and slides it sideways as it spins, under
 * the same shading gradient: a sphere turning, with no filter per frame.
 *
 * `stripPixels` is pure (tests read it); `stripUrl` needs a canvas.
 */
import type { TextureSet } from "./boardTune";

export const STRIP_W = 256, STRIP_H = 64;
/** A small steady random from a seed. */
function rand(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }

/** Value noise that wraps every `period` pixels across, so the strip joins up. */
function noise(period: number, seed: number) {
  const r = rand(seed), cells = 8, rows = 4;
  const g = Array.from({ length: (cells + 1) * (rows + 1) }, () => r());
  const at = (i: number, j: number) => g[(j % (rows + 1)) * (cells + 1) + (i % cells)] ?? 0;
  const s = (u: number) => u * u * (3 - 2 * u);
  return (x: number, y: number) => {
    const fx = ((x % period) / period) * cells, fy = (y / STRIP_H) * rows;
    const i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), v = s(fy - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/** The strip's pixels as RGBA, white light where the alpha says, dark shade below half. Null for glass, which has no pattern. */
export function stripPixels(set: TextureSet): Uint8ClampedArray | null {
  if (set === "glass") return null;
  const out = new Uint8ClampedArray(STRIP_W * STRIP_H * 4), period = STRIP_W / 2;
  const n1 = noise(period, 7), n2 = noise(period / 2, 19);
  for (let y = 0; y < STRIP_H; y++) for (let x = 0; x < STRIP_W; x++) {
    let v: number;
    if (set === "planet") {
      /* Bands across, bent a little by the noise so they swirl. */
      const yy = y + 6 * (n1(x, y) - 0.5);
      v = 0.5 + 0.32 * Math.sin(yy * 0.42) + 0.14 * Math.sin(yy * 1.3 + 1) + 0.12 * (n2(x, y) - 0.5);
    } else {
      /* Marble: thin bright veins where turbulent noise crosses zero. */
      const t = n1(x, y) * 0.65 + n2(x, y) * 0.35;
      const vein = Math.abs(Math.sin((x / period) * Math.PI * 2 + t * 9 + y * 0.05));
      v = 0.42 + 0.5 * Math.pow(1 - vein, 6) - 0.12 * t;
    }
    v = Math.min(1, Math.max(0, v));
    const k = (y * STRIP_W + x) * 4, light = v >= 0.5;
    out[k] = out[k + 1] = out[k + 2] = light ? 255 : 0;
    out[k + 3] = Math.round(Math.abs(v - 0.5) * 2 * (light ? 150 : 120));
  }
  return out;
}

const urls = new Map<TextureSet, string | null>();
/** The strip as a picture the orbs can use, made once per page. */
export function stripUrl(set: TextureSet): string | null {
  if (urls.has(set)) return urls.get(set) ?? null;
  const px = stripPixels(set);
  let url: string | null = null;
  if (px && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = STRIP_W; c.height = STRIP_H;
    const g = c.getContext("2d");
    if (g) { g.putImageData(new ImageData(px as unknown as Uint8ClampedArray<ArrayBuffer>, STRIP_W, STRIP_H), 0, 0); url = c.toDataURL("image/png"); }
  }
  urls.set(set, url);
  return url;
}

/**
 * 🔭 RINGS (J, 18 Nov: "can we get high res live texture sun blender models or will it always be too heavy"): the
 * orrery's sun is not a live 3D model (a real-time Blender scene in the panel is far too heavy), it is Blender frames
 * played as a looping texture. Today those are 🌌 ORBART's eight frames of the sun in purple fog (look C, 256 px,
 * `public/orb/`), played up and back so the sun breathes; about 63 kB (frames 4 to 8), fetched only when the orrery mounts.
 *
 * The true loop ORBART renders next (asked in handovers/open/rings.md): 24 frames, 384 px square, a seamless 2 s loop
 * of the sun turning while the fog drifts, WebP with alpha, named `public/orb/sun-loop-01..24.webp` (≈ 40 kB each,
 * under 1 MB together). When they land, `SUN_LOOP` points at them and nothing else changes.
 */
export const SUN_LOOP = {
  frames: [4, 5, 6, 7, 8, 7, 6, 5].map((n) => `/orb/orb-${n}.webp`),
  /** Frames a second; each frame cross-fades into the next, so 6 reads smooth. */
  fps: 6,
};
/** The two frames to show at time `t` (seconds) and how far the second has faded in (0..1). */
export function sunFrameAt(t: number, frames = SUN_LOOP.frames, fps = SUN_LOOP.fps) {
  const n = frames.length, f = Math.max(0, t) * fps, i = Math.floor(f) % n;
  return { a: frames[i]!, b: frames[(i + 1) % n]!, mix: f - Math.floor(f) };
}

/**
 * Labels that never overlap (RINGS, J: "large text clutters names associated with the orbs"). Each label brings its
 * spots in order of preference; it takes the first spot whose box is clear of the boxes already taken (other labels,
 * the sun, the planets) and inside the view. A label keeps last frame's spot while that spot is still clear, so names
 * do not jump about as the planets pass.
 *
 * Crowded (NEON's C138_HELIUM_MOD_AUDIT lay on C138_BROWSER_AUDIT): a label may lie over a planet, never over another
 * label. With no such spot it tries its short form, then steps aside to the nearest free place in the view, and only
 * when the view is full is it left out (its ring still names itself on hover).
 */
export interface Box { x: number; y: number; w: number; h: number }
interface LabelForm { w: number; h: number; spots: { x: number; y: number }[] }
export interface LabelAsk extends LabelForm { id: string; /** The same label cut shorter, for a crowded view. */ short?: LabelForm }
export interface PlacedLabel extends Box { short: boolean }
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export function placeLabels(asks: LabelAsk[], taken: Box[], view: Box, keep: Map<string, number> = new Map()): Map<string, PlacedLabel> {
  const out = new Map<string, PlacedLabel>(), labels: Box[] = [];
  const inView = (b: Box) => b.x >= view.x && b.y >= view.y && b.x + b.w <= view.x + view.w && b.y + b.h <= view.y + view.h;
  const free = (b: Box) => inView(b) && labels.every((o) => overlap(b, o) === 0);
  const under = (b: Box) => taken.reduce((sum, o) => sum + overlap(b, o), 0);
  for (const ask of asks) {
    let best: PlacedLabel | null = null;
    const forms = ask.short ? [ask, ask.short] : [ask];
    for (const form of forms) {
      const boxAt = (i: number): PlacedLabel => ({ ...form.spots[i]!, w: form.w, h: form.h, short: form !== ask });
      const was = keep.get(ask.id);
      let pick = -1, least = Infinity;
      if (was !== undefined && was < form.spots.length && free(boxAt(was)) && under(boxAt(was)) === 0) pick = was;
      else for (let i = 0; i < form.spots.length && least > 0; i++) {
        const b = boxAt(i);
        if (!free(b)) continue;
        const c = under(b);
        if (c < least) { least = c; pick = i; }
      }
      if (pick >= 0) { keep.set(ask.id, pick); best = boxAt(pick); break; }
    }
    const last = forms[forms.length - 1]!, home = last.spots[0];
    if (!best && home) {
      /* Stepped aside: rows and columns from its first spot outward, the nearest free one. */
      const dx = last.w / 4, dy = last.h, left = Math.ceil((view.x - home.x) / dx), top = Math.ceil((view.y - home.y) / dy);
      let near = Infinity;
      for (let r = top; home.y + r * dy + last.h <= view.y + view.h; r++) for (let q = left; home.x + q * dx + last.w <= view.x + view.w; q++) {
        const d = Math.hypot(q * dx, r * dy);
        if (d >= near) continue;
        const b = { x: home.x + q * dx, y: home.y + r * dy, w: last.w, h: last.h, short: last !== ask };
        if (free(b)) { near = d; best = b; }
      }
    }
    if (!best) continue;
    out.set(ask.id, best);
    labels.push(best);
  }
  return out;
}
