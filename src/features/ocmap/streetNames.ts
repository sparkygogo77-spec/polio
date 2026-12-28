/** Which streets show at a zoom, and where each name stands along its street on screen. No Three.js. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ScreenBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NameCandidate {
  key: string;
  /** Smaller goes first: main streets before small ones. */
  rank: number;
  /** Pieces of the street on screen, in pixels, points in order. */
  lines: readonly (readonly ScreenPoint[])[];
  w: number;
  h: number;
  /** Where the name stands now, on screen: it stays near there while it can. */
  held?: ScreenPoint | null;
}

export interface NamePlace {
  key: string;
  x: number;
  y: number;
  /** Radians, anticlockwise, always readable from left to right. */
  angle: number;
  line: number;
  /** The street's point before the name, and how far on to the next one (0 to 1). */
  piece: number;
  part: number;
}

/** How far the camera is from what it looks at (map units, 1.8 to a km) when each kind of street and name fades in. */
export const STREET_ZOOM = {
  secondaryNames: 34,
  primaryNames: 60,
  smallStreets: 13,
  smallNames: 4.5,
} as const;

/** 0 when still too far out, 1 when fully in; fades over the last fifth. */
export function zoomFade(away: number, showsAt: number): number {
  return Math.min(1, Math.max(0, (showsAt - away) / (showsAt * 0.2)));
}

const STEP_PX = 24;
/** A name needs its street this straight under it: end to end against along the street. */
const STRAIGHT = 0.985;

/** A turned name as a row of discs, so slanted names are not treated as big upright boxes. */
function discs(x: number, y: number, angle: number, w: number, h: number): ScreenPoint[] {
  const n = Math.max(1, Math.ceil(w / h));
  const out: ScreenPoint[] = [];
  for (let i = 0; i < n; i++) {
    const d = ((i + 0.5) / n - 0.5) * w;
    out.push({ x: x + Math.cos(angle) * d, y: y - Math.sin(angle) * d });
  }
  return out;
}

export function placeStreetNames(
  candidates: readonly NameCandidate[],
  blocked: readonly ScreenBox[],
  view: { w: number; h: number },
  most: number,
): NamePlace[] {
  const out: NamePlace[] = [];
  const taken: { p: ScreenPoint; r: number }[] = [];
  const free = (ds: readonly ScreenPoint[], r: number) =>
    ds.every(
      (d) =>
        d.x > r && d.y > r && d.x < view.w - r && d.y < view.h - r &&
        blocked.every((b) => d.x < b.x - r || d.x > b.x + b.w + r || d.y < b.y - r || d.y > b.y + b.h + r) &&
        taken.every((t) => Math.hypot(t.p.x - d.x, t.p.y - d.y) > t.r + r),
    );
  const order = [...candidates].sort((a, b) => a.rank - b.rank || Number(!!b.held) - Number(!!a.held) || (a.key < b.key ? -1 : 1));
  for (const c of order) {
    if (out.length >= most) break;
    const want = c.held ?? { x: view.w / 2, y: view.h / 2 };
    const spots: (NamePlace & { away: number })[] = [];
    c.lines.forEach((pts, line) => {
      const along = [0];
      for (let i = 1; i < pts.length; i++) along.push(along[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
      const total = along[along.length - 1]!;
      if (!(total >= c.w)) return;
      let from = 0;
      const at = (s: number, start: number) => {
        let i = start;
        while (i < pts.length - 2 && along[i + 1]! < s) i++;
        const span = along[i + 1]! - along[i]!;
        const part = span > 0 ? (s - along[i]!) / span : 0;
        return { i, part, x: pts[i]!.x + (pts[i + 1]!.x - pts[i]!.x) * part, y: pts[i]!.y + (pts[i + 1]!.y - pts[i]!.y) * part };
      };
      const slack = total - c.w;
      const steps = Math.min(200, Math.max(1, Math.ceil(slack / STEP_PX)));
      for (let k = 0; k <= steps; k++) {
        const s = (slack * k) / steps;
        const a = at(s, from);
        from = a.i;
        const mid = at(s + c.w / 2, a.i);
        if (mid.x < 0 || mid.y < 0 || mid.x > view.w || mid.y > view.h) continue;
        const b = at(s + c.w, mid.i);
        if (Math.hypot(b.x - a.x, b.y - a.y) < c.w * STRAIGHT) continue;
        let angle = Math.atan2(a.y - b.y, b.x - a.x);
        if (angle > Math.PI / 2) angle -= Math.PI;
        else if (angle <= -Math.PI / 2) angle += Math.PI;
        spots.push({ key: c.key, x: mid.x, y: mid.y, angle, line, piece: mid.i, part: mid.part, away: Math.hypot(mid.x - want.x, mid.y - want.y) });
      }
    });
    spots.sort((a, b) => a.away - b.away);
    for (const { away: _away, ...spot } of spots) {
      const ds = discs(spot.x, spot.y, spot.angle, c.w, c.h);
      const r = c.h / 2 + 2;
      if (!free(ds, r)) continue;
      for (const p of ds) taken.push({ p, r });
      out.push(spot);
      break;
    }
  }
  return out;
}

export interface StreetTile {
  names: string[];
  /** Name number, then each point as a step from the last, in 1/100000 degree. */
  lines: number[][];
}

export interface SmallStreet {
  name: string;
  points: { lat: number; lng: number }[];
}

export function readStreetTile(tile: StreetTile): SmallStreet[] {
  if (!Array.isArray(tile?.lines) || !Array.isArray(tile.names)) throw new Error("Invalid street tile");
  return tile.lines.map((nums) => {
    if (!Array.isArray(nums) || nums.length < 5 || nums.length % 2 !== 1 ||
        !nums.every(Number.isSafeInteger) || typeof tile.names[nums[0]!] !== "string") {
      throw new Error("Invalid street line");
    }
    const points: SmallStreet["points"] = [];
    let y = 0;
    let x = 0;
    for (let i = 1; i + 1 < nums.length; i += 2) {
      y += nums[i]!;
      x += nums[i + 1]!;
      if (Math.abs(y) > 9e6 || Math.abs(x) > 18e6) throw new Error("Invalid street coordinates");
      points.push({ lat: y / 1e5, lng: x / 1e5 });
    }
    return { name: tile.names[nums[0]!] ?? "", points };
  });
}

/** The map squares within `reachDeg` of a place, nearest first. */
export function tilesAround(lat: number, lng: number, reachDeg: number, step: number, known: ReadonlySet<string>): string[] {
  if (![lat, lng, reachDeg, step].every(Number.isFinite) || step <= 0 || reachDeg < 0) return [];
  const found: { key: string; d: number }[] = [];
  // Bound work by the published squares even if the index reports a tiny grid size.
  const south = Math.floor((lat - reachDeg) / step), north = Math.floor((lat + reachDeg) / step);
  const west = Math.floor((lng - reachDeg) / step), east = Math.floor((lng + reachDeg) / step);
  for (const key of known) {
    const [i, j] = key.split("_").map(Number);
    if (i === undefined || j === undefined || !(i >= south && i <= north && j >= west && j <= east)) continue;
    found.push({ key, d: Math.hypot((i + 0.5) * step - lat, (j + 0.5) * step - lng) });
  }
  return found.sort((a, b) => a.d - b.d).map((f) => f.key);
}
