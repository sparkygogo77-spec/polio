/**
 * 🎚 EQUALIZER: the ten bands of Sony's app, exact peaking-biquad transfer curve math, presets,
 * and the FFT sums that read a song in them. Zero imports so Node runs it directly (`tests/equalizer.mjs`).
 */
export type Band = { hz: number; label: string; name: string; hear: string; more: string; less: string; hue: number };

/** What usually lives in each band. A band is a pitch range, not one instrument: a kick also clicks up at 2k to 4k. */
export const BANDS: Band[] = [
  { hz: 31, label: "31", name: "Deep", hear: "Deep rumble you feel more than hear: 808 tails, film booms", more: "more shake", less: "less boom", hue: 5 },
  { hz: 63, label: "63", name: "Kick", hear: "The thump of the kick drum and the lowest bass notes", more: "harder thump", less: "lighter kick", hue: 28 },
  { hz: 125, label: "125", name: "Bass", hear: "Bass guitar and bass lines, the punch of the drums", more: "fuller bass", less: "leaner bass", hue: 48 },
  { hz: 250, label: "250", name: "Warm", hear: "Low piano and guitar, the chest of a deep voice", more: "warmer", less: "less muddy", hue: 80 },
  { hz: 500, label: "500", name: "Body", hear: "The body of voices, snares and guitars", more: "thicker", less: "less boxy", hue: 135 },
  { hz: 1000, label: "1k", name: "Voice", hear: "The middle of singing, horns and lead guitar", more: "voice forward", less: "voice back", hue: 165 },
  { hz: 2000, label: "2k", name: "Bite", hear: "Snare crack, guitar bite, the edge of words", more: "more attack", less: "softer", hue: 190 },
  { hz: 4000, label: "4k", name: "Clarity", hear: "Consonants, pick and stick noise, detail", more: "clearer", less: "less harsh", hue: 215 },
  { hz: 8000, label: "8k", name: "Sizzle", hear: "Hi-hats, cymbals and S sounds", more: "crisper", less: "less hiss", hue: 260 },
  { hz: 16000, label: "16k", name: "Air", hear: "Shimmer at the very top: breath, cymbal tails", more: "airier", less: "darker", hue: 305 },
];
export const N = BANDS.length;
export const MAX_DB = 6;
/** J's own "Custom 1", read off his phone (25 Dec 2026). */
export const CUSTOM_1 = [6, 3, 4, 3, 0, 2, 4, 3, 2, 1];
export const FLAT = BANDS.map(() => 0);
/** Quieter than this is silence. */
export const FLOOR = -90;

export interface EqPreset {
  id: string;
  label: string;
  note: string;
  gains: number[];
}

export const PRESETS: readonly EqPreset[] = [
  { id: "custom1", label: "Custom 1", note: "J's Sony phone tuning (warm bass + crisp clarity)", gains: [...CUSTOM_1] },
  { id: "flat", label: "All 0", note: "Untouched neutral reference curve", gains: [...FLAT] },
  { id: "bass", label: "Bass Punch", note: "Sub/kick lift with slight 250 Hz clean-up so lows stay tight", gains: [5, 5, 3, -1, 0, 1, 2, 2, 1, 1] },
  { id: "vocal", label: "Vocal Clarity", note: "Brings vocals and speech forward without harsh sizzle", gains: [-1, 0, 0, 1, 2, 4, 3, 3, 1, 0] },
  { id: "studio", label: "Studio Monitor", note: "Gentle detail tilt for checking mix balance", gains: [1, 1, 0, -1, 0, 1, 1, 2, 2, 2] },
  { id: "night", label: "Late Night", note: "Low-volume loudness contour so quiet listening still feels full", gains: [3, 3, 2, 0, -1, 0, 1, 2, 2, 3] },
];

/** Each band is one octave wide: half an octave either side of its middle. */
export const edges = (i: number): [number, number] => [BANDS[i]!.hz / Math.SQRT2, BANDS[i]!.hz * Math.SQRT2];
export const clampGain = (v: number) => (Number.isFinite(v) ? Math.max(-MAX_DB, Math.min(MAX_DB, Math.round(v))) : 0);
export const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
const db = (p: number) => (p > 1e-9 ? 10 * Math.log10(p) : FLOOR);

/**
 * Exact magnitude response (in dB) of one Web Audio peaking BiquadFilterNode at `freqHz`
 * (Robert Bristow-Johnson Audio EQ Cookbook bilinear transform).
 */
export function peakingResponseDb(
  freqHz: number,
  centerHz: number,
  gainDb: number,
  q = Math.SQRT2,
  sampleRate = 48000,
): number {
  if (!Number.isFinite(gainDb) || Math.abs(gainDb) < 1e-4) return 0;
  const f = Math.max(10, Math.min(sampleRate * 0.495, freqHz));
  const fc = Math.max(10, Math.min(sampleRate * 0.495, centerHz));
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
  const cosW0 = Math.cos(w0);

  const b0 = 1 + alpha * A;
  const b1 = -2 * cosW0;
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * cosW0;
  const a2 = 1 - alpha / A;

  const w = (2 * Math.PI * f) / sampleRate;
  const cos1 = Math.cos(w);
  const sin1 = Math.sin(w);
  const cos2 = Math.cos(2 * w);
  const sin2 = Math.sin(2 * w);

  const numRe = b0 + b1 * cos1 + b2 * cos2;
  const numIm = -(b1 * sin1 + b2 * sin2);
  const denRe = a0 + a1 * cos1 + a2 * cos2;
  const denIm = -(a1 * sin1 + a2 * sin2);

  const mag2 = (numRe * numRe + numIm * numIm) / Math.max(1e-18, denRe * denRe + denIm * denIm);
  return 10 * Math.log10(Math.max(1e-12, mag2));
}

/** Combined dB transfer response across all 10 cascaded peaking filters at `freqHz`. */
export function totalCurveDb(
  freqHz: number,
  gains: ArrayLike<number>,
  opts: { on?: boolean; cut?: number | null; sampleRate?: number } = {},
): number {
  const on = opts.on ?? true;
  const cut = opts.cut ?? null;
  const sampleRate = opts.sampleRate ?? 48000;
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const isCut = cut === i;
    const g = isCut ? -30 : on ? (gains[i] ?? 0) : 0;
    const q = isCut ? 8 : Math.SQRT2;
    sum += peakingResponseDb(freqHz, BANDS[i]!.hz, g, q, sampleRate);
  }
  return sum;
}

/** Plain-text copyable string matching Sony Headphones Connect's 10-band layout. */
export function formatSonySummary(gains: ArrayLike<number>): string {
  return (
    "Sony 10-Band EQ: " +
    BANDS.map((b, i) => `${b.label}:${signed(clampGain(gains[i] ?? 0))}`).join(" · ")
  );
}

/** One band's level from a list of dB bins (an AnalyserNode's), `step` Hz apart. */
export function bandFromDb(bins: Float32Array, step: number, i: number): number {
  const [lo, hi] = edges(i);
  let sum = 0;
  for (let k = Math.max(1, Math.ceil(lo / step)); k < bins.length && k * step < hi; k++) {
    const v = bins[k]!;
    if (v > -140) sum += 10 ** (v / 10);
  }
  return Math.max(FLOOR, db(sum));
}

/** Music is naturally quieter the higher it goes: this lifts the top so the ten bars can be compared by eye. */
export const forEye = (level: number, i: number) => level + (i - 1) * 2.5;

/**
 * Which bands stand out: how far each has jumped over its own usual level, with a smaller say for how loud it is beside the
 * others. Silent bands never count. Best first.
 */
export function standOut(levels: ArrayLike<number>, usual: ArrayLike<number>): number[] {
  const seen = Array.from({ length: N }, (_, i) => forEye(levels[i]!, i));
  const top = Math.max(...seen);
  if (top < -62) return [];
  return seen
    .map((v, i) => ({ i, v, s: levels[i]! - usual[i]! + 0.35 * (v - top) }))
    .filter((b) => b.v > top - 30 && b.v > -65)
    .sort((a, b) => b.s - a.s)
    .map((b) => b.i);
}

/** In-place FFT, power-of-two length. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = re[i]!; re[i] = re[j]!; re[j] = a;
      const b = im[i]!; im[i] = im[j]!; im[j] = b;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, wr = Math.cos((-2 * Math.PI) / len), wi = Math.sin((-2 * Math.PI) / len);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + half; k++) {
        const q = k + half, xr = re[q]! * cr - im[q]! * ci, xi = re[q]! * ci + im[q]! * cr;
        re[q] = re[k]! - xr; im[q] = im[k]! - xi; re[k] = re[k]! + xr; im[k] = im[k]! + xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

const SIZE = 8192;
/**
 * The whole song at once: ten levels per column, left to right. Both ears go through one FFT (left as the real part, right as
 * the imaginary part), so a sound on one side only still counts. Lets the page breathe every few columns; `stop` ends it.
 */
export async function songMap(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  stop: () => boolean = () => false,
): Promise<Float32Array[] | null> {
  if (!Number.isFinite(rate) || rate <= 0 || stop()) return null;
  const cols = Math.max(1, Math.min(1200, Math.floor(left.length / rate / 0.1)));
  const hop = left.length / cols, out: Float32Array[] = [];
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const win = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
  for (let c = 0; c < cols; c++) {
    if (c % 24 === 23) {
      await new Promise((r) => setTimeout(r, 0));
      if (stop()) return null;
    }
    const from = Math.round((c + 0.5) * hop - SIZE / 2);
    for (let i = 0; i < SIZE; i++) {
      re[i] = (left[from + i] ?? 0) * win[i]!;
      im[i] = (right[from + i] ?? 0) * win[i]!;
    }
    fft(re, im);
    const row = new Float32Array(N);
    for (let b = 0; b < N; b++) {
      const [lo, hi] = edges(b);
      let sum = 0;
      for (let k = Math.ceil((lo * SIZE) / rate); k < SIZE / 2 && (k * rate) / SIZE < hi; k++) {
        sum += re[k]! ** 2 + im[k]! ** 2 + re[SIZE - k]! ** 2 + im[SIZE - k]! ** 2;
      }
      row[b] = Math.max(FLOOR, db(sum / (SIZE * SIZE)));
    }
    out.push(row);
  }
  return out;
}

/**
 * How bright each square of the map is, 0 to 1: every band against its own loudest, so a quiet band still shows its moments;
 * a band far under the rest of the song is dimmed, so leftovers of a kick do not look like a part of their own.
 */
export function mapBrightness(cols: Float32Array[]): number[][] {
  const tops = BANDS.map((_, b) => cols.map((c) => c[b]!).sort((x, y) => x - y)[Math.floor((cols.length - 1) * 0.98)] ?? FLOOR);
  const most = Math.max(...tops.map(forEye));
  return BANDS.map((_, b) => {
    const top = tops[b]!, share = Math.max(0.12, Math.min(1, (forEye(top, b) - most + 36) / 16));
    return cols.map((c) => (top < -78 ? 0 : share * Math.max(0, Math.min(1, (c[b]! - top + 26) / 26)) ** 1.6));
  });
}

export const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
