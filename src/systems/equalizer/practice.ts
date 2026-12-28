/**
 * 🎚 EQUALIZER: a 16 second beat made here, one part joining every 4 seconds (kick, bass, voice-like tone, hats), so J can
 * learn which band is which before using a real song, and the test knows what should light up. No imports.
 */
export const PRACTICE_RATE = 44100;
export const PRACTICE_SECONDS = 16;

export function practiceBeat(): Float32Array {
  const rate = PRACTICE_RATE, out = new Float32Array(rate * PRACTICE_SECONDS);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  const add = (at: number, len: number, f: (t: number) => number, soft = 0.02) => {
    const s = Math.round(at * rate);
    for (let i = 0; i < len * rate && s + i < out.length; i++) {
      const t = i / rate;
      out[s + i]! += f(t) * Math.sin((Math.PI / 2) * Math.min(1, t / soft)) ** 2 * Math.min(1, (len - t) / 0.02);
    }
  };
  const tone = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t);
  for (let b = 0; b < PRACTICE_SECONDS * 2; b++) {
    const at = b / 2;
    if (b % 2 === 0) add(at, 0.35, (t) => 0.5 * tone(62, t) * Math.exp(-t * 9));
    if (at >= 4) add(at + 0.25, 0.22, (t) => 0.24 * tone(b % 4 < 2 ? 125 : 110, t));
    if (at >= 8 && b % 4 === 1) add(at, 0.8, (t) => 0.13 * tone(1000 + 8 * Math.sin(t * 34), t) * Math.exp(-t * 1.5));
    if (at >= 12) for (const o of [0, 0.25]) {
      let last = 0;
      add(at + o, 0.07, (t) => { const n = rnd(), v = n - last; last = n; return 0.11 * v * Math.exp(-t * 45); }, 0.002);
    }
  }
  return out;
}

/** The beat as a sound file. */
export function wav(samples: Float32Array, rate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const word = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  word(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); word(8, "WAVEfmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i]!)) * 32767, true);
  return buf;
}
