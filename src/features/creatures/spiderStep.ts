/**
 * 🕸 SPIDERSTEP: the spider walks by its legs (J, 4 Dec 2026). The body goes where its planted feet carry it, never the
 * other way round (handovers/open/spidergait.md, "Build spec").
 *
 * A planted foot never moves in the world. Each planted leg has a pose: where its foot should be in body space. Walking
 * and turning draw every pose backward (the leg pushing); the body is then solved each frame as the place and heading
 * that best fit the planted feet to their poses, and its height and tilt as the plane through them. A leg in the air has
 * no say, a leg at full reach stops pushing, and with fewer than three feet down the body stays where it is.
 * The movement input only chooses the next footholds and how hard the legs push.
 *
 * Import-free on purpose: Node runs it directly in tests/spiderstep.mjs. Units are blocks and seconds; S is the leg span.
 */

type V3 = [number, number, number];
type V2 = [number, number];
export type StepLeg = {
  side: 1 | -1; k: number; foot: V3; from: V3; to: V3; t: number; dur: number; lift: number;
  lifted: boolean; trigger: number; wake: number; gone: boolean; settle: number;
  /** Where this planted foot should be in body space: [right, forward]. */
  pose?: V2;
};
export type StepBody = {
  /** The ground point under the body's middle. */
  pos: V3;
  /** The surface walked on, the body's own up (tilted by its feet) and its heading. */
  n: V3; up: V3; face: V3;
  legs: StepLeg[];
  /** What the legs last left behind: anything else (a corner, a landing, a teleport) re-seats the feet. */
  carried?: { pos: V3; n: V3; face: V3 } | null;
};
export type StepInput = { speed: number; aim: V3 | null; turnRate: number; rand: () => number };
export type StepShape = {
  S: number;
  /** Rest spot, hip (body space) and the furthest a foot may be from its hip. */
  home: (l: StepLeg) => V2; hip: (l: StepLeg) => V2; reach: number;
  /** The solid point under (or over a lip from) a wanted foot spot; null: nothing to hold. */
  foothold: (p: V3) => V3 | null;
  solid: (p: V3) => boolean;
};

/** The spec's numbers at S = 2 and S = 36, straight lines between. */
export function tableFor(S: number) {
  const at = (small: number, big: number) => Math.max(small * Math.min(1, S / 2), small + ((big - small) * (S - 2)) / 34);
  return {
    ride: at(0.25, 4.5), step: at(0.5, 9), lift: at(0.18, 3.3), walk: at(1, 7.5), run: at(3, 16), dash: at(5, 28),
    swing: Math.max(0.12, at(0.18, 0.38)), turn: (Math.max(60, Math.min(150, at(150, 60))) * Math.PI) / 180,
  };
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Right and forward along the surface, for a heading. */
function axes(n: V3, face: V3): { r: V3; f: V3 } {
  let f = norm(sub(face, mul(n, dot(face, n))));
  if (Math.hypot(...f) < 0.5) f = norm(sub([1, 0, 0.01], mul(n, n[0])));
  return { r: norm(cross(f, n)), f };
}
const toBody = (b: StepBody, p: V3): V2 => { const { r, f } = axes(b.n, b.face), d = sub(p, b.pos); return [dot(d, r), dot(d, f)]; };
const toWorld = (b: StepBody, q: V2): V3 => { const { r, f } = axes(b.n, b.face); return add(b.pos, add(mul(r, q[0]), mul(f, q[1]))); };
const foothold = (b: StepBody, sh: StepShape, q: V2): V3 => {
  /* Nothing there: feel again nearer the body, twice. */
  for (const near of [1, 0.75, 0.5]) { const hit = sh.foothold(toWorld(b, [q[0] * near, q[1] * near])); if (hit) return hit; }
  return toWorld(b, q);
};
const remember = (b: StepBody) => { b.carried = { pos: [...b.pos], n: [...b.n], face: [...b.face] }; };

/** Every foot straight down on its rest spot (a new spider, or put somewhere else). */
export function seat(b: StepBody, sh: StepShape) {
  for (const l of b.legs) { l.foot = foothold(b, sh, sh.home(l)); l.pose = toBody(b, l.foot); l.lifted = false; l.t = 0; }
  remember(b);
}
/** Moved by something other than the legs (a corner, a landing): half the feet step to the new ground, half are on it. */
function reseat(b: StepBody, sh: StepShape) {
  const was = b.carried;
  const far = !was || Math.hypot(...sub(b.pos, was.pos)) > 0.06 * sh.S || dot(b.n, was.n) < 0.99;
  for (const l of b.legs) {
    if (far && !l.gone) {
      const to = foothold(b, sh, sh.home(l));
      if ((l.k + (l.side > 0 ? 0 : 1)) % 2) { l.lifted = true; l.t = 0; l.from = l.foot; l.to = to; l.dur = tableFor(sh.S).swing * 0.6; l.lift = tableFor(sh.S).lift * 0.5; }
      else { l.foot = to; l.lifted = false; }
    }
    l.pose = toBody(b, l.foot);
  }
  remember(b);
}

/** Is the body's middle (0,0) inside the feet left down? */
function holds(points: V2[]) {
  if (points.length < 3) return false;
  const angles = points.map((p) => Math.atan2(p[1], p[0])).sort((a, b) => a - b);
  return angles.every((a, i) => (i + 1 < angles.length ? angles[i + 1]! - a : angles[0]! + Math.PI * 2 - a) < Math.PI);
}
const neighbour = (a: StepLeg, b: StepLeg) => a !== b && ((a.side === b.side && Math.abs(a.k - b.k) === 1) || (a.side !== b.side && a.k === b.k));

/** The planted feet decide where the body is. */
function carry(b: StepBody, sh: StepShape, dt: number) {
  const down = b.legs.filter((l) => !l.gone && !l.lifted);
  if (down.length < 3) return;
  /* Place and heading: the rigid fit of the poses onto the feet (front legs steer more). */
  const { r, f } = axes(b.n, b.face);
  const at = down.map((l) => { const d = sub(l.foot, b.pos); return { w: [1.5, 1.2, 1, 0.8][l.k]!, q: l.pose!, x: dot(d, r), z: dot(d, f), h: dot(d, b.n) }; });
  const total = at.reduce((s, p) => s + p.w, 0), mean = (pick: (p: (typeof at)[number]) => number) => at.reduce((s, p) => s + p.w * pick(p), 0) / total;
  const qx = mean((p) => p.q[0]), qz = mean((p) => p.q[1]), x = mean((p) => p.x), z = mean((p) => p.z);
  let sin = 0, cos = 0;
  for (const p of at) {
    const ax = p.q[0] - qx, az = p.q[1] - qz, bx = p.x - x, bz = p.z - z;
    cos += p.w * (ax * bx + az * bz); sin += p.w * (ax * bz - az * bx);
  }
  /* Positive turns right toward forward. */
  const th = Math.atan2(sin, cos), c = Math.cos(th), s = Math.sin(th);
  const px = x - (c * qx - s * qz), pz = z - (s * qx + c * qz);
  const face = norm(add(mul(f, c), mul(r, -s)));
  /* Height and tilt: the plane h = h0 + a·right + b·forward through the planted feet (rear legs hold more). */
  let W = 0, mx = 0, mz = 0, mh = 0;
  for (const [i, p] of at.entries()) { const w = 0.8 + down[i]!.k * 0.2; W += w; mx += w * p.x; mz += w * p.z; mh += w * p.h; }
  mx /= W; mz /= W; mh /= W;
  let xx = 0, zz = 0, xz = 0, xh = 0, zh = 0;
  for (const [i, p] of at.entries()) {
    const w = 0.8 + down[i]!.k * 0.2, dx = p.x - mx, dz = p.z - mz, dh = p.h - mh;
    xx += w * dx * dx; zz += w * dz * dz; xz += w * dx * dz; xh += w * dx * dh; zh += w * dz * dh;
  }
  const det = xx * zz - xz * xz;
  const sa = det > 1e-9 ? clamp((xh * zz - zh * xz) / det, -0.8, 0.8) : 0, sb = det > 1e-9 ? clamp((zh * xx - xh * xz) / det, -0.8, 0.8) : 0;
  const height = mh + sa * (px - mx) + sb * (pz - mz);
  const ease = Math.min(1, dt * 8);
  let pos = add(b.pos, add(add(mul(r, px), mul(f, pz)), mul(b.n, height * ease)));
  /* The middle never goes into what it stands on (stepping up a block). */
  for (let i = 0; i < 10 && sh.solid(pos); i++) pos = add(pos, mul(b.n, Math.max(0.01, 0.02 * sh.S)));
  /* Further in than a step: that is not a step to rise over, so keep the height it had. */
  if (sh.solid(pos)) pos = sub(pos, mul(b.n, dot(sub(pos, b.pos), b.n)));
  /* A wall (rock above step height) stops it: feet cannot carry the body into it. */
  if (sh.solid(add(pos, mul(b.n, 0.16 * sh.S))) && !sh.solid(add(b.pos, mul(b.n, 0.16 * sh.S)))) pos = b.pos;
  b.pos = pos; b.face = face;
  const tilt = norm(sub(b.n, add(mul(r, sa), mul(f, sb))));
  const up = norm(add(mul(b.up, 1 - ease), mul(tilt, ease)));
  b.up = Math.hypot(...up) > 0.5 ? up : tilt;
}

/** One frame: the legs push, swing and land, then carry the body. */
export function stepSpider(b: StepBody, sh: StepShape, input: StepInput, dt: number) {
  const T = tableFor(sh.S), v = input.speed, speed = Math.abs(v), rand = input.rand;
  const range = (a: number, z: number) => a + (z - a) * rand();
  const was = b.carried;
  if (!was || b.legs.some((l) => !l.pose) || Math.hypot(...sub(b.pos, was.pos)) > 1e-6 || dot(b.n, was.n) < 0.99999 || dot(b.face, was.face) < 0.99999) reseat(b, sh);
  /* The turn it asks for (positive: toward its right). */
  let omega = 0;
  if (input.aim) {
    const { r, f } = axes(b.n, b.face);
    const x = dot(input.aim, r), z = dot(input.aim, f);
    if (Math.hypot(x, z) > 0.1) omega = clamp(Math.atan2(x, z) * input.turnRate, -T.turn, T.turn);
  }
  /* How a foot at q drifts in body space while the body does that (the leg pushing). */
  const drift = (q: V2): V2 => [-omega * q[1], -v + omega * q[0]];
  const moving = speed > 0.02 * sh.S || Math.abs(omega) > 0.15;
  const swing = Math.max(0.06, T.swing / (1 + speed / (0.7 * sh.S)));
  const stretched = new Set<StepLeg>();
  for (const l of b.legs) {
    if (l.gone || l.lifted) continue;
    const q = l.pose!, d = drift(q), hip = sh.hip(l);
    let nx = q[0] + d[0] * dt, nz = q[1] + d[1] * dt;
    /* At full reach a leg pushes no further. */
    const out = Math.hypot(nx - hip[0], nz - hip[1]), was2 = Math.hypot(q[0] - hip[0], q[1] - hip[1]);
    if (out > sh.reach * 0.9) { stretched.add(l); if (out > sh.reach && out > was2) { nx = q[0]; nz = q[1]; } }
    l.pose = [nx, nz];
  }
  /* Where a swinging foot is going: its rest spot, ahead of the push, plus what the body will travel meanwhile. */
  const target = (l: StepLeg, left: number): V3 => {
    const home = sh.home(l), d = drift(home), m = Math.hypot(d[0], d[1]);
    const ahead = Math.min(0.11 * sh.S, m * 0.2), k = m > 1e-9 ? ahead / m : 0;
    const q: V2 = [home[0] - d[0] * (k + left), home[1] - d[1] * (k + left)];
    return foothold(b, sh, q);
  };
  for (const l of b.legs) {
    if (l.gone) continue;
    l.wake = Math.max(0, l.wake - dt);
    if (!l.lifted) continue;
    l.t += dt / l.dur;
    const t = Math.min(1, l.t), e = t < 0.7 ? (t / 0.7) * (t / 0.7) * (3 - 2 * (t / 0.7)) * 0.92 : 0.92 + 0.08 * Math.sin(((t - 0.7) / 0.3) * Math.PI / 2);
    const aim = target(l, (1 - t) * l.dur), k = Math.min(1, dt * 14);
    l.to = add(mul(l.to, 1 - k), mul(aim, k));
    const arc = add(add(mul(l.from, 1 - e), mul(l.to, e)), mul(b.n, Math.sin(Math.min(1, t * 1.15) * Math.PI) * l.lift));
    /* Something solid on the way down: that is the foothold. */
    const early = t > 0.6 && t < 1 && sh.solid(arc);
    l.foot = arc;
    if (t >= 1 || early) {
      l.lifted = false;
      l.foot = early ? sh.foothold(arc) ?? l.to : l.to;
      /* This frame's push counts for it too, or every landing would hold the body back. */
      const at = toBody(b, l.foot), d = drift(at);
      l.pose = [at[0] + d[0] * dt, at[1] + d[1] * dt];
      const front = b.legs.find((o) => o.side === l.side && o.k === l.k - 1);
      if (front) front.wake = 0.3;
    }
  }
  /* Who needs to step, the neediest first. */
  const waiting = b.legs.filter((l) => !l.gone && !l.lifted).map((l) => {
    const q = l.pose!, home = sh.home(l), d = drift(home), m = Math.hypot(d[0], d[1]);
    const dx = q[0] - home[0], dz = q[1] - home[1];
    /* Moving: how far the push has taken it past home, or how far off to the side. Still: how far off at all. */
    const behind = moving && m > 1e-9 ? (dx * d[0] + dz * d[1]) / m : 0;
    const off = moving && m > 1e-9 ? Math.max(behind, Math.abs(dx * d[1] - dz * d[0]) / m / 1.6) : Math.hypot(dx, dz);
    return { l, off: off / (0.12 * sh.S), away: Math.hypot(dx, dz) };
  }).sort((a, z) => z.off - a.off);
  for (const { l, off, away } of waiting) {
    if (!l.trigger || l.trigger < 0.5) l.trigger = range(0.75, 1.15);
    const need = off > l.trigger * (l.wake > 0 ? 0.65 : 1) || stretched.has(l);
    const urgent = off > l.trigger * 1.7 || stretched.has(l);
    const rest = b.legs.filter((o) => o !== l && !o.gone && !o.lifted);
    const lifted = b.legs.filter((o) => o.lifted && !o.gone).length;
    const held = b.legs.some((o) => o.lifted && !o.gone && neighbour(l, o) && (!urgent || o.side === l.side));
    /* Only with three or more left down round the body's middle. */
    if (held || lifted >= 4 || !holds(rest.map((o) => o.pose!))) continue;
    if (need) {
      l.lifted = true; l.t = 0; l.from = l.foot; l.trigger = range(0.75, 1.15);
      l.dur = swing * range(0.8, 1.2);
      l.to = target(l, l.dur);
      l.lift = T.lift * range(0.8, 1.2) * (l.k === 0 ? 1.5 : 1);
    } else if (!moving) {
      /* Standing still is not frozen: a foot re-settles now and then. */
      l.settle -= dt;
      if (l.settle <= 0) {
        l.settle = range(0.6, 1.6);
        if (away > 0.03 * sh.S) { l.lifted = true; l.t = 0; l.from = l.foot; l.to = target(l, 0); l.dur = T.swing; l.lift = T.lift * 0.5; }
      }
    }
  }
  carry(b, sh, dt);
  remember(b);
}

/** A spider on its own (the tests): the sandbox spider's shape at leg span S, on whatever ground is given. */
export function newSpider(S: number, ground: { foothold: StepShape["foothold"]; solid: StepShape["solid"] }, at: V3 = [0, 0, 0]): { body: StepBody; shape: StepShape } {
  const u = S / 8;
  const body: StepBody = { pos: [...at], n: [0, 1, 0], up: [0, 1, 0], face: [1, 0, 0], legs: [] };
  for (const side of [1, -1] as const) for (let k = 0; k < 4; k++) body.legs.push({ side, k, foot: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 0, dur: 0.3, lift: 0.6, lifted: false, trigger: 1, wake: 0, gone: false, settle: 0 });
  const shape: StepShape = {
    S, reach: 4.6 * u, ...ground,
    home: (l) => [l.side * [2.9, 3.6, 3.6, 3.0][l.k]! * u, [3.3, 1.5, -0.7, -2.7][l.k]! * u],
    hip: (l) => [l.side * 0.55 * u, [1.0, 0.45, -0.15, -0.7][l.k]! * u],
  };
  seat(body, shape);
  return { body, shape };
}
