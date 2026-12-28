/** Roads and rivers as points along the ground, with each corner turned into a small curve. No Three.js. */
export interface FlatPoint {
  x: number;
  z: number;
}

export interface RoundingRules {
  /** Longest gap between two points; Infinity leaves the straights whole. */
  step: number;
  /** How far before and after a corner its curve may start and end. */
  reach: number;
  /** Furthest a corner may move: one figure for all, or asked for each corner. */
  maxShift: number | ((corner: FlatPoint) => number);
  /** Asked for each point of a curve, with the spot on the sharp line it stands in for. One "no" leaves the corner sharp. */
  allow?: (curved: FlatPoint, sharp: FlatPoint) => boolean;
}

const toward = (a: FlatPoint, b: FlatPoint, u: number): FlatPoint => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
const gap = (a: FlatPoint, b: FlatPoint) => Math.hypot(b.x - a.x, b.z - a.z);

/** The curve that replaces corner `b`: it leaves and joins the two straights in their own direction. Null for no real corner. */
function curveAt(a: FlatPoint, b: FlatPoint, c: FlatPoint, rules: RoundingRules): FlatPoint[] | null {
  const before = gap(a, b);
  const after = gap(b, c);
  if (before === 0 || after === 0) return null;
  // 0 for straight on, 2 for straight back.
  const kink = Math.hypot((c.x - b.x) / after - (b.x - a.x) / before, (c.z - b.z) / after - (b.z - a.z) / before);
  if (kink < 0.03) return null;
  // The corner itself moves by reach x kink / 4. Two corners share the straight between them.
  const maxShift = typeof rules.maxShift === "number" ? rules.maxShift : rules.maxShift(b);
  const reach = Math.min(rules.reach, before * 0.45, after * 0.45, (maxShift * 4) / kink);
  const from = toward(b, a, reach / before);
  const to = toward(b, c, reach / after);
  const parts = Math.max(4, Math.ceil(kink / 0.15));
  const out: FlatPoint[] = [];
  for (let i = 0; i <= parts; i++) {
    const u = i / parts;
    const at = toward(toward(from, b, u), toward(b, to, u), u);
    if (rules.allow && !rules.allow(at, u < 0.5 ? toward(from, b, u * 2) : toward(b, to, u * 2 - 1))) return null;
    out.push(at);
  }
  return out;
}

/** The same line with no two points further apart than `step`; every corner stays where it is. */
export function steppedLine(points: readonly FlatPoint[], step: number): FlatPoint[] {
  return roundedLine(points, { step, reach: 0, maxShift: 0, allow: () => false });
}

/** Past a piece's end by this much still counts as beside it. */
const END_SLACK = 0.02;

function runsBeside(p: FlatPoint, a: FlatPoint, b: FlatPoint, within: number): boolean {
  const len = gap(a, b);
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  const along = (p.x - a.x) * ux + (p.z - a.z) * uz;
  return along >= -END_SLACK && along <= len + END_SLACK && Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux) <= within;
}

/**
 * One street's lines, cut to `step` and with every stretch drawn once. The map data doubles back along the other side of the road;
 * see-through lines laid over each other would show as bright blotches.
 */
export function drawnOnce(lines: readonly (readonly FlatPoint[])[], step: number, within: number): FlatPoint[][] {
  const kept: Array<[FlatPoint, FlatPoint]> = [];
  const runs: FlatPoint[][] = [];
  for (const line of lines) {
    let run: FlatPoint[] | null = null;
    const points = steppedLine(line, step);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const len = gap(a, b);
      if (len === 0) continue;
      const beside = kept.filter(([c, d]) => Math.abs((b.x - a.x) * (d.x - c.x) + (b.z - a.z) * (d.z - c.z)) > 0.9 * len * gap(c, d));
      if ([0.1, 0.5, 0.9].every((u) => beside.some(([c, d]) => runsBeside(toward(a, b, u), c, d, within)))) {
        run = null;
        continue;
      }
      kept.push([a, b]);
      if (run) run.push(b);
      else runs.push((run = [a, b]));
    }
  }
  return runs;
}

/** One line from end to end through a road's scattered pieces: points within `merge` of each other count as one. */
export function centerLine(lines: readonly (readonly FlatPoint[])[], merge: number): FlatPoint[] {
  const left: FlatPoint[] = [];
  for (const p of lines.flat()) if (left.every((q) => gap(p, q) > merge)) left.push(p);
  if (left.length === 0) return [];
  const middle = { x: left.reduce((n, p) => n + p.x, 0) / left.length, z: left.reduce((n, p) => n + p.z, 0) / left.length };
  const take = (score: (p: FlatPoint) => number) => left.splice(left.reduce((best, p, i) => (score(p) < score(left[best]!) ? i : best), 0), 1)[0]!;
  // The point furthest from the middle is one of the road's ends; from there, always on to the nearest.
  const out = [take((p) => -gap(p, middle))];
  while (left.length > 0) {
    const last = out[out.length - 1]!;
    out.push(take((p) => gap(p, last)));
  }
  // The nearest is the wrong one at a hairpin: turn any stretch round when that makes the whole line shorter.
  for (let again = true; again; ) {
    again = false;
    for (let i = 1; i < out.length - 1; i++) {
      for (let k = i + 1; k < out.length; k++) {
        const after = out[k + 1];
        const now = gap(out[i - 1]!, out[i]!) + (after ? gap(out[k]!, after) : 0);
        const turned = gap(out[i - 1]!, out[k]!) + (after ? gap(out[i]!, after) : 0);
        if (turned > now - 1e-9) continue;
        out.splice(i, k - i + 1, ...out.slice(i, k + 1).reverse());
        again = true;
      }
    }
  }
  return out;
}

export function roundedLine(points: readonly FlatPoint[], rules: RoundingRules): FlatPoint[] {
  const out: FlatPoint[] = [];
  const straightTo = (to: FlatPoint) => {
    const from = out[out.length - 1];
    if (from) {
      const parts = Math.ceil(gap(from, to) / rules.step);
      for (let i = 1; i < parts; i++) out.push(toward(from, to, i / parts));
    }
    out.push(to);
  };
  points.forEach((p, i) => {
    const a = points[i - 1];
    const c = points[i + 1];
    const curve = a && c ? curveAt(a, p, c, rules) : null;
    if (!curve) straightTo(p);
    else {
      straightTo(curve[0]!);
      out.push(...curve.slice(1));
    }
  });
  return out;
}

/** The sign a road carries: a blue and red Interstate shield, or the plain silver badge of a California route. */
export interface RouteSign {
  kind: "interstate" | "state";
  number: string;
}

/** Read from the road's id: "i-405", "sr-91", "pch-sr1". Null for a road with no number. */
export function routeSign(id: string): RouteSign | null {
  const interstate = /^i-(\d+)$/.exec(id);
  if (interstate) return { kind: "interstate", number: interstate[1]! };
  const state = /(?:^|-)sr-?(\d+)$/.exec(id);
  return state ? { kind: "state", number: state[1]! } : null;
}
