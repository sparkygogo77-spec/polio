/**
 * 🕳 SIMROOM (J, 1 Dec 2026: "give me a big generated cave"): a large cave made from a seed, the Creatures room's
 * default course. The same seed always gives the same cave.
 *
 * Blocks of one: a grid 160 long, 64 high, 128 deep, all rock, then carved out: a great hall in the middle, chambers
 * round it (lumpy, floors flatter than their roofs), winding tunnels joining each chamber to its nearest, a shaft
 * dropping from one chamber into a deep pit chamber, ledges on the hall's walls, stone pillars and stalactites. The
 * rock left over is merged into as few boxes as it takes, so the brain and Play walk it like any course. Deepslate
 * below y -12 is a look only (CreatureStage colours by depth).
 *
 * Import-free except types (Node runs it in tests/simroom-cave.mjs).
 */
import type { Box, Course, Spot, Vec } from "./brain";

export const CAVE = { min: [-80, -40, -64] as Vec, size: [160, 64, 128] as Vec };

function rng(seed: number) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
/** Smooth value noise in 0..1, period `scale` blocks. */
function noise3(seed: number) {
  const h = (i: number, j: number, k: number) => {
    let n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 974634521) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, z: number, scale: number) => {
    x /= scale; y /= scale; z /= scale;
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
  };
}

type Room = { c: Vec; r: Vec };

export function cave(seed = 1): Course {
  const r = rng(seed), n3 = noise3(seed);
  const [NX, NY, NZ] = CAVE.size, [OX, OY, OZ] = CAVE.min;
  const solid = new Uint8Array(NX * NY * NZ).fill(1);
  const at = (x: number, y: number, z: number) => x + NX * (y + NY * z);
  const inside = (x: number, y: number, z: number) => x > 0 && y > 0 && z > 0 && x < NX - 1 && y < NY - 1 && z < NZ - 1;
  /* Carve every cell whose centre `test` says is air, in the box lo..hi (world blocks). */
  const carve = (lo: Vec, hi: Vec, test: (p: Vec) => boolean) => {
    for (let z = Math.max(1, Math.floor(lo[2] - OZ)); z <= Math.min(NZ - 2, Math.ceil(hi[2] - OZ)); z++)
      for (let y = Math.max(1, Math.floor(lo[1] - OY)); y <= Math.min(NY - 2, Math.ceil(hi[1] - OY)); y++)
        for (let x = Math.max(1, Math.floor(lo[0] - OX)); x <= Math.min(NX - 2, Math.ceil(hi[0] - OX)); x++)
          if (test([x + OX + 0.5, y + OY + 0.5, z + OZ + 0.5])) solid[at(x, y, z)] = 0;
  };
  /* A lumpy chamber: an ellipsoid whose edge wobbles with the noise; its floor flatter than its roof. */
  const chamber = (m: Room) => {
    const [cx, cy, cz] = m.c, [rx, ry, rz] = m.r;
    carve([cx - rx * 1.3, cy - ry, cz - rz * 1.3], [cx + rx * 1.3, cy + ry * 1.3, cz + rz * 1.3], (p) => {
      const dy = p[1] - cy, sy = dy < 0 ? ry * 0.55 : ry;
      const d = ((p[0] - cx) / rx) ** 2 + (dy / sy) ** 2 + ((p[2] - cz) / rz) ** 2;
      return d < (0.8 + 0.45 * n3(p[0], p[1], p[2], 7)) ** 2;
    });
  };
  const ball = (c: Vec, rad: number) => carve([c[0] - rad, c[1] - rad, c[2] - rad], [c[0] + rad, c[1] + rad, c[2] + rad], (p) =>
    (p[0] - c[0]) ** 2 + ((p[1] - c[1]) * 1.25) ** 2 + (p[2] - c[2]) ** 2 < (rad * (0.85 + 0.3 * n3(p[0], p[1], p[2], 4))) ** 2);
  /* A winding tunnel from a to b: balls along a line bent sideways and up and down by the noise. */
  const mids: Vec[] = [];
  const tunnel = (a: Vec, b: Vec, rad: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), steps = Math.ceil(L / 1.5), ph = r() * 100;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, bend = Math.sin(t * Math.PI);
      const c: Vec = [a[0] + (b[0] - a[0]) * t + (n3(ph + t * 40, 0, 0, 9) - 0.5) * 18 * bend, a[1] + (b[1] - a[1]) * t + (n3(0, ph + t * 40, 0, 9) - 0.5) * 8 * bend, a[2] + (b[2] - a[2]) * t + (n3(0, 0, ph + t * 40, 9) - 0.5) * 18 * bend];
      ball(c, rad * (0.8 + 0.4 * n3(c[0], c[1], c[2], 11)));
      if (s === Math.floor(steps / 2)) mids.push(c);
    }
  };

  /* The great hall in the middle, then chambers round it, none too near another. */
  const hall: Room = { c: [0, 0, 0], r: [26, 15, 22] };
  const rooms: Room[] = [hall];
  for (let tries = 0; rooms.length < 9 && tries < 400; tries++) {
    const rr: Vec = [9 + r() * 10, 6 + r() * 6, 9 + r() * 9];
    const c: Vec = [OX + rr[0] + 6 + r() * (NX - 2 * rr[0] - 12), -14 + r() * 22, OZ + rr[2] + 6 + r() * (NZ - 2 * rr[2] - 12)];
    if (rooms.some((m) => Math.hypot(m.c[0] - c[0], (m.c[1] - c[1]) * 2, m.c[2] - c[2]) < m.r[0] + rr[0] + 8)) continue;
    rooms.push({ c, r: rr });
  }
  for (const m of rooms) chamber(m);
  /* Each chamber joined to its nearest already-joined one: one connected cave, no dead islands. */
  const links: [Room, Room][] = [];
  for (let i = 1; i < rooms.length; i++) {
    let best = rooms[0]!, bd = Infinity;
    for (let j = 0; j < i; j++) { const d = Math.hypot(rooms[j]!.c[0] - rooms[i]!.c[0], rooms[j]!.c[2] - rooms[i]!.c[2]); if (d < bd) { bd = d; best = rooms[j]!; } }
    links.push([rooms[i]!, best]);
    tunnel(floorish(rooms[i]!), floorish(best), 3.2 + r() * 1.6);
  }
  /* One loop more, so there is more than one way round. */
  if (rooms.length > 3) tunnel(floorish(rooms[rooms.length - 1]!), floorish(rooms[1]!), 3);
  /* The shaft: from the chamber farthest out, straight down into a deep pit chamber. */
  const top = rooms.slice(1).sort((a, b) => Math.hypot(b.c[0], b.c[2]) - Math.hypot(a.c[0], a.c[2]))[0] ?? hall;
  const pit: Room = { c: [top.c[0], -31, top.c[2]], r: [9, 5, 9] };
  chamber(pit);
  carve([top.c[0] - 4, pit.c[1], top.c[2] - 4], [top.c[0] + 4, top.c[1], top.c[2] + 4], (p) => (p[0] - top.c[0]) ** 2 + (p[2] - top.c[2]) ** 2 < 3.3 ** 2);

  /* Ledges on the hall's walls (a slab 7 long, 5 out, at 6 and 11 up), stone pillars and stalactites. */
  const fill = (lo: Vec, hi: Vec) => { for (let z = lo[2]; z < hi[2]; z++) for (let y = lo[1]; y < hi[1]; y++) for (let x = lo[0]; x < hi[0]; x++) { const X = x - OX, Y = y - OY, Z = z - OZ; if (inside(X, Y, Z)) solid[at(X, Y, Z)] = 1; } };
  const cell = (p: Vec) => { const X = Math.floor(p[0]) - OX, Y = Math.floor(p[1]) - OY, Z = Math.floor(p[2]) - OZ; return X < 0 || Y < 0 || Z < 0 || X >= NX || Y >= NY || Z >= NZ ? 1 : solid[at(X, Y, Z)]!; };
  const floorBelow = (x: number, y: number, z: number) => { let yy = Math.floor(y); while (yy > OY && !cell([x, yy - 1, z])) yy--; return yy; };
  const ceilAbove = (x: number, y: number, z: number) => { let yy = Math.floor(y); while (yy < OY + NY && !cell([x, yy, z])) yy++; return yy; };
  const hallFloor = floorBelow(0, 0, 0);
  const ledges: Vec[] = [];
  for (const [dir, up] of [[-1, 6], [1, 11]] as const) {
    const y = hallFloor + up;
    let x = 0; while (Math.abs(x) < 60 && !cell([x, y, 0])) x += dir;
    const wall = x, from = dir < 0 ? wall + 1 : wall - 5, to = dir < 0 ? wall + 6 : wall;
    fill([from, y - 1, -4], [to, y, 4]);
    ledges.push([dir < 0 ? wall + 3.5 : wall - 2.5, y, 0.5]);
  }
  /* Two pillars floor to roof, and stalactites hanging from the hall's roof. */
  for (const [px, pz] of [[10, 9], [-12, -8]] as const) { const f = floorBelow(px, 0, pz), c = ceilAbove(px, 0, pz); fill([px, f, pz], [px + 3, c, pz + 3]); }
  for (let i = 0; i < 14; i++) {
    const x = Math.round(-20 + r() * 40), z = Math.round(-16 + r() * 32), c = ceilAbove(x, 2, z), d = 1 + Math.floor(r() * 4);
    fill([x, c - d, z], [x + 1 + (r() < 0.3 ? 1 : 0), c, z + 1]);
  }
  /* Uneven floor: knobs of one and two blocks over the hall and chambers. */
  for (const m of rooms) for (let i = 0; i < 10; i++) {
    const x = Math.round(m.c[0] + (r() - 0.5) * m.r[0] * 1.2), z = Math.round(m.c[2] + (r() - 0.5) * m.r[2] * 1.2);
    if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
    const f = floorBelow(x, m.c[1], z), w = 1 + Math.floor(r() * 3);
    fill([x, f, z], [x + w, f + 1 + (r() < 0.35 ? 1 : 0), z + w]);
  }

  /* The rock left, merged into boxes: runs along x, grown along z, then up y. */
  const used = new Uint8Array(solid.length), boxes: Box[] = [];
  for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const i0 = at(x, y, z);
    if (!solid[i0] || used[i0]) continue;
    let x1 = x; while (x1 + 1 < NX && solid[at(x1 + 1, y, z)] && !used[at(x1 + 1, y, z)]) x1++;
    const rowOk = (yy: number, zz: number) => { for (let xx = x; xx <= x1; xx++) { const k = at(xx, yy, zz); if (!solid[k] || used[k]) return false; } return true; };
    let z1 = z; while (z1 + 1 < NZ && rowOk(y, z1 + 1)) z1++;
    let y1 = y; while (y1 + 1 < NY) { let ok = true; for (let zz = z; zz <= z1 && ok; zz++) ok = rowOk(y1 + 1, zz); if (!ok) break; y1++; }
    for (let yy = y; yy <= y1; yy++) for (let zz = z; zz <= z1; zz++) for (let xx = x; xx <= x1; xx++) used[at(xx, yy, zz)] = 1;
    boxes.push({ min: [x + OX, y + OY, z + OZ], max: [x1 + 1 + OX, y1 + 1 + OY, z1 + 1 + OZ], kind: "rock" });
  }

  /* Where things start: the hall's floor, you a little back, the camera up in the hall. */
  /* On a block's middle, never on the seam between two boxes. */
  const onFloor = (x: number, y: number, z: number): Vec => [Math.floor(x) + 0.5, floorBelow(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5), Math.floor(z) + 0.5];
  const start = onFloor(0, 0, 0), player = onFloor(-8, 0, 10);
  const far = rooms.slice(1).sort((a, b) => Math.hypot(b.c[0], b.c[2]) - Math.hypot(a.c[0], a.c[2]))[1] ?? top;
  const mid: Vec = mids[0] ?? hall.c;
  const roof = ceilAbove(0.5, 2, -5.5);
  const shaftWall: Vec = (() => { const y = Math.round((top.c[1] + pit.c[1]) / 2); let x = Math.floor(top.c[0]) + 0.5; while (!cell([x, y, top.c[2]]) && x < top.c[0] + 8) x++; return [Math.floor(x), y + 0.5, Math.floor(top.c[2]) + 0.5]; })();
  const spots: Spot[] = [
    { id: "hall", label: "In the great hall", what: "On the hall's floor; the target is in the farthest chamber. Which tunnels does it take?", pos: start, n: [0, 1, 0], face: [1, 0, 0], marker: onFloor(far.c[0], far.c[1], far.c[2]) },
    { id: "ledge", label: "On a ledge", what: "On the low ledge of the hall's wall; the target on the hall's floor across from it.", pos: ledges[0]!, n: [0, 1, 0], face: [1, 0, 0], marker: onFloor(14, 0, 4) },
    { id: "roof", label: "Under the roof", what: "Upside down on the hall's roof (a web would hang here); the target on the floor below.", pos: [0.5, roof, -5.5], n: [0, -1, 0], face: [1, 0, 0], marker: onFloor(4, 0, -6) },
    { id: "shaft", label: "In the shaft", what: "On the shaft's wall halfway down; the target at the bottom of the pit.", pos: shaftWall, n: [-1, 0, 0], face: [0, -1, 0], marker: onFloor(pit.c[0], pit.c[1], pit.c[2]) },
    { id: "tunnel", label: "In a tunnel", what: "Halfway along a tunnel between two chambers; the target back in the hall.", pos: onFloor(mid[0], mid[1], mid[2]), n: [0, 1, 0], face: [1, 0, 0], marker: start },
  ];
  const lamps: Vec[] = [...rooms, pit].map((m) => [m.c[0], Math.min(m.c[1] + 3, ceilAbove(m.c[0], m.c[1], m.c[2]) - 2), m.c[2]] as Vec);
  return {
    id: `cave-${seed}`, label: `Cave (seed ${seed})`, seed, lamps,
    what: `A generated cave 160 × 64 × 128: a great hall with ledges, pillars and stalactites, ${rooms.length - 1} chambers joined by winding tunnels, a shaft into a deep pit. Seed ${seed}: the same seed, the same cave.`,
    boxes, inner: { min: [OX - 10, OY - 10, OZ - 10], max: [OX + NX + 10, OY + NY + 10, OZ + NZ + 10] },
    start, player, yaw: -Math.PI * 0.75,
    view: { pos: [start[0] + 4, start[1] + 9, start[2] + 16], target: [start[0], start[1] + 2, start[2]] },
    spots,
  };

  /** A point a little above a chamber's floor, where a tunnel should join it. */
  function floorish(m: Room): Vec { return [m.c[0], m.c[1] - m.r[1] * 0.25, m.c[2]]; }
}
