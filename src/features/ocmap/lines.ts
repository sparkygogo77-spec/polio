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
