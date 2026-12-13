import { solve } from "../doom/rig.ts";
import { Cape, N } from "../doom/cape.ts";

/** Cloth under a move, one sheet a frame at 24 a second. A loop runs until it settles, then its end is eased into its start. */
export function cloth(c) {
  const FPS = 24, n = Math.round(c.seconds * FPS), cape = new Cape(), air = (c.air ?? [0, 0, 0]).map((v) => v * 16), out = [];
  const one = (i) => { for (let k = 1; k <= 3; k++) cape.step(1 / FPS / 3, solve(c.pose((i - 1 + k / 3) / n)), air); };
  cape.hang(solve(c.pose(0)));
  if (c.loop) {
    for (let i = 0; i < Math.ceil(5 / c.seconds) * n; i++) one((i % n) + 1);
    const tail = []; out.push(cape.x.slice()); for (let i = 1; i <= n; i++) { one(i); out.push(cape.x.slice()); } for (let i = 1; i <= n; i++) { one(i); tail.push(cape.x.slice()); }
    const w = Math.max(4, Math.round(n * 0.45)), first = out.map((x) => x.slice()); // ease the second time round into the first
    for (let i = 0; i < w; i++) { const k = i / w; for (let j = 0; j < N * 3; j++) out[i][j] = (i ? tail[i - 1][j] : first[n][j]) * (1 - k) + first[i][j] * k; } out[n] = out[0].slice();
  } else { const at = solve(c.pose(0)); for (let i = 0; i < 90; i++) cape.step(1 / 30, at, air); out.push(cape.x.slice()); for (let i = 1; i <= n; i++) { one(i); out.push(cape.x.slice()); } }
  return out;
}
