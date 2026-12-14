/**
 * ✒️ PENPHONE: the square code J points his phone at (a QR code, version 3, level L, up to 53 letters: the pad's address
 * and pairing code). Made here, so the code never leaves the PC. `tests/penphone-rules.mjs` reads one back.
 */
const N = 29, DATA = 55, EC = 15;

const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a: number, b: number) => (a && b ? EXP[(LOG[a]! + LOG[b]!) % 255]! : 0);

function parity(data: number[]): number[] {
  let gen = [1];
  for (let i = 0; i < EC; i++) { const next = Array<number>(gen.length + 1).fill(0); gen.forEach((g, j) => { next[j]! ^= g; next[j + 1]! ^= mul(g, EXP[i]!); }); gen = next; }
  const rest = [...data, ...Array<number>(EC).fill(0)];
  for (let i = 0; i < data.length; i++) { const k = rest[i]!; if (k) gen.forEach((g, j) => { rest[i + j]! ^= mul(g, k); }); }
  return rest.slice(data.length);
}

/** Rows of dark (true) and light squares; null when the words are too long for it. */
export function squareOf(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > DATA - 2) return null;
  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, 8); for (const b of bytes) put(b, 8); put(0, Math.min(4, DATA * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; data.length < DATA; pad ^= 0xec ^ 0x11) data.push(pad);
  const all = [...data, ...parity(data)].flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));

  const g: (boolean | null)[][] = Array.from({ length: N }, () => Array<boolean | null>(N).fill(null));
  const set = (r: number, c: number, v: boolean) => { if (r >= 0 && c >= 0 && r < N && c < N) g[r]![c] = v; };
  for (const [r, c] of [[0, 0], [0, N - 7], [N - 7, 0]] as const) for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
    const ring = Math.max(Math.abs(y - 3), Math.abs(x - 3));
    set(r + y, c + x, ring === 3 || ring <= 1);
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(22 + y, 22 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  for (let i = 8; i < N - 8; i++) { g[6]![i] = i % 2 === 0; g[i]![6] = i % 2 === 0; }
  /* level L, mask 0: its 15 bits, both copies */
  const fmt = 0b111011111000100, f = (i: number) => ((fmt >> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    const a = i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i];
    const b = i < 8 ? [8, N - 1 - i] : [N - 15 + i, 8];
    g[a[0]!]![a[1]!] = f(i); g[b[0]!]![b[1]!] = f(i);
  }
  g[N - 8]![8] = true;
  let at = 0, up = true;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let k = 0; k < N; k++) { const r = up ? N - 1 - k : k; for (const x of [c, c - 1]) if (g[r]![x] === null) g[r]![x] = ((all[at++] ?? 0) === 1) !== ((r + x) % 2 === 0); }
    up = !up;
  }
  return g.map((r) => r.map(Boolean));
}
