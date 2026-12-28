/**
 * Builds the OC Map's roads from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *   node scripts/build-oc-streets.mjs <major.json> <minor.json> <links.json>
 * Inputs are Overpass "out tags geom" answers for ways inside Orange County:
 *   major = motorway|trunk|primary|secondary, minor = named tertiary|unclassified|residential,
 *   links = motorway_link|trunk_link|primary_link (the ramps, which carry a freeway's end onto the road it joins).
 * Writes src/features/ocmap/data/streets.ts and public/ocmap/streets/*.json (small streets, one file a map square).
 */
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "..");
const [major, minor] = process.argv.slice(2, 4).map((f) => JSON.parse(fs.readFileSync(f, "utf8")).elements.filter((e) => e.type === "way" && e.geometry));

const KY = 110.916, KX = 111.32 * Math.cos((33.68 * Math.PI) / 180);
const xy = (p) => [p[1] * KX, p[0] * KY];
const km = (a, b) => Math.hypot((a[1] - b[1]) * KX, (a[0] - b[0]) * KY);
const lengthKm = (l) => l.reduce((n, p, i) => (i ? n + km(l[i - 1], p) : 0), 0);

/** Distance from p to the piece a-b, and how that piece runs. */
function toPiece(p, a, b) {
  const [px, py] = xy(p), [ax, ay] = xy(a), [bx, by] = xy(b);
  const dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy;
  const u = n ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / n)) : 0;
  return Math.hypot(px - ax - u * dx, py - ay - u * dy);
}

/** Douglas-Peucker: drops points that move the line less than tol km. Never reorders. */
function simplify(l, tol) {
  if (l.length < 3) return l;
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1;
  const todo = [[0, l.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop(); let far = 0, at = -1;
    for (let k = i + 1; k < j; k++) { const d = toPiece(l[k], l[i], l[j]); if (d > far) { far = d; at = k; } }
    if (far > tol) { keep[at] = 1; todo.push([i, at], [at, j]); }
  }
  return l.filter((_, i) => keep[i]);
}

/** Joins ways end to end where they share an end point, taking the straightest way on. */
function chain(ways) {
  const key = (p) => p[0].toFixed(6) + "," + p[1].toFixed(6);
  const ends = new Map(); const used = new Set();
  ways.forEach((w, i) => { for (const p of [w[0], w.at(-1)]) (ends.get(key(p)) ?? ends.set(key(p), []).get(key(p))).push(i); });
  const dir = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b), n = Math.hypot(bx - ax, by - ay) || 1; return [(bx - ax) / n, (by - ay) / n]; };
  const grow = (l) => {
    for (;;) {
      const end = l.at(-1), d = dir(l.at(-2), end); let best = null, bestCos = 0.3;
      for (const i of ends.get(key(end)) ?? []) {
        if (used.has(i)) continue;
        for (const w of [ways[i], [...ways[i]].reverse()]) {
          if (key(w[0]) !== key(end)) continue;
          const e = dir(w[0], w[1]), cos = d[0] * e[0] + d[1] * e[1];
          if (cos > bestCos) { bestCos = cos; best = [i, w]; }
        }
      }
      if (!best) return l;
      used.add(best[0]); l = l.concat(best[1].slice(1));
    }
  };
  const out = [];
  ways.map((w, i) => [lengthKm(w), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => {
    if (used.has(i)) return; used.add(i);
    out.push(grow(grow([...ways[i]]).reverse()));
  });
  return out.sort((a, b) => lengthKm(b) - lengthKm(a));
}

/** Two sides of one road become one line: a part running within `near` km of a line already kept is dropped. */
function oneSide(lines, near) {
  const cell = 0.25, grid = new Map(), kept = [];
  const put = (a, b) => {
    const n = Math.max(1, Math.ceil(km(a, b) / cell));
    const seen = new Set();
    for (let i = 0; i <= n; i++) { const [x, y] = xy([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); seen.add(Math.floor(x / cell) + "," + Math.floor(y / cell)); }
    for (const k of seen) (grid.get(k) ?? grid.set(k, []).get(k)).push([a, b]);
  };
  const covered = (p) => {
    const [x, y] = xy(p).map((v) => Math.floor(v / cell));
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of grid.get(x + i + "," + (y + j)) ?? []) if (toPiece(p, a, b) < near) return true;
    return false;
  };
  for (const line of lines) {
    // Even points, so a long straight is judged along its length and not only at its ends.
    const pts = [];
    line.forEach((p, i) => {
      if (i) { const a = line[i - 1], n = Math.ceil(km(a, p) / 0.04); for (let k = 1; k < n; k++) pts.push([a[0] + ((p[0] - a[0]) * k) / n, a[1] + ((p[1] - a[1]) * k) / n]); }
      pts.push(p);
    });
    const hid = pts.map(covered); const runs = []; let run = [];
    pts.forEach((p, i) => {
      if (!hid[i]) { if (!run.length && i) run.push(pts[i - 1]); run.push(p); }
      else if (run.length) { run.push(p); runs.push(run); run = []; }
    });
    if (run.length > 1) runs.push(run);
    for (const r of runs) if (lengthKm(r) > 0.05 || kept.length === 0) { kept.push(r); for (let i = 1; i < r.length; i++) put(r[i - 1], r[i]); }
  }
  return kept;
}

/** OC_BOUNDS in terrain.ts: the edge of the drawn land. */
const EDGE = { minLat: 33.38, maxLat: 33.95, minLng: -118.12, maxLng: -117.41 };
const inside = ([lat, lng]) => lat >= EDGE.minLat && lat <= EDGE.maxLat && lng >= EDGE.minLng && lng <= EDGE.maxLng;
const geo = (w) => w.geometry.map((p) => [p.lat, p.lon]);
/** The longest run of a line that is on the map. */
function onMap(line) {
  let best = [], run = [];
  for (const p of line) { if (inside(p)) run.push(p); else { if (run.length > best.length) best = run; run = []; } }
  return run.length > best.length ? run : best;
}
const SHORT = { Boulevard: "Blvd", Avenue: "Ave", Street: "St", Road: "Rd", Drive: "Dr", Parkway: "Pkwy", Highway: "Hwy", Lane: "Ln", Court: "Ct", Circle: "Cir", Place: "Pl", Terrace: "Ter", Freeway: "Fwy" };
const tidy = (n) => n.replace(/^(North|South|East|West) (?=\S+ )/, "").replace(/ (Boulevard|Avenue|Street|Road|Drive|Parkway|Highway|Lane|Court|Circle|Place|Terrace|Freeway)$/, (_, w) => " " + SHORT[w]);
const slug = (n) => n.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const round = (l, d) => l.map((p) => [+p[0].toFixed(d), +p[1].toFixed(d)]).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);

// ---- freeways, by route number ----
const FREEWAYS = [
  ["i-5", "Interstate 5", "I-5", "#f59e0b", "I 5"], ["i-405", "Interstate 405", "I-405", "#fbbf24", "I 405"], ["i-605", "Interstate 605", "I-605", "#fbbf24", "I 605"],
  ["sr-55", "Costa Mesa Fwy (SR-55)", "SR-55", "#f97316", "CA 55"], ["sr-57", "Orange Fwy (SR-57)", "SR-57", "#fcd34d", "CA 57"], ["sr-91", "Riverside Fwy (SR-91)", "SR-91", "#fb923c", "CA 91"],
  ["sr-22", "Garden Grove Fwy (SR-22)", "SR-22", "#fdba74", "CA 22"], ["sr-73", "San Joaquin Hills Toll Rd (SR-73)", "SR-73", "#eab308", "CA 73"],
  ["sr-241", "Foothill / Eastern Toll Rd (SR-241)", "SR-241", "#facc15", "CA 241"], ["sr-133", "Laguna Fwy (SR-133)", "SR-133", "#fdba74", "CA 133"],
  ["sr-261", "Eastern Toll Rd (SR-261)", "SR-261", "#fcd34d", "CA 261"], ["sr-74", "Ortega Highway (SR-74)", "SR-74", "#fb923c", "CA 74"], ["pch-sr1", "Pacific Coast Highway (SR-1)", "PCH", "#fde68a", "CA 1"],
];
const onFreeway = new Set();
const freeways = FREEWAYS.map(([id, name, label, color, ref]) => {
  const ways = major.filter((w) => (w.tags.ref ?? "").split(";").map((s) => s.trim().replace(/ (Toll|East|West)$/, "")).includes(ref));
  ways.forEach((w) => onFreeway.add(w.id));
  const segments = oneSide(chain(ways.map(geo)), 0.09).map(onMap).filter((l) => lengthKm(l) > 1).map((l) => round(simplify(l, 0.006), 5));
  return { id, name, label, tier: "freeway", color, segments };
});

// ---- a freeway that ends at another one reaches it along its real ramps ----
// SR-261 and PCH are not here: both cross the I-5 and end just past it.
const ENDS_AT = [
  ["i-405", "i-5"], ["sr-55", "sr-91"], ["sr-22", "sr-55"], ["sr-22", "i-405"], ["sr-57", "i-5"], ["sr-73", "i-405"], ["sr-73", "i-5"],
  ["sr-241", "sr-91"], ["sr-133", "pch-sr1"], ["sr-133", "sr-241"], ["sr-261", "sr-241"],
];
const nearestOn = (p, l) => {
  let best = null, bestKm = Infinity;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], [px, py] = xy(p), [ax, ay] = xy(a), [bx, by] = xy(b);
    const dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy, u = n ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / n)) : 0;
    const q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], d = km(p, q);
    if (d < bestKm) { bestKm = d; best = q; }
  }
  return { at: best, km: bestKm };
};
const nodeKey = (p) => p[0].toFixed(6) + "," + p[1].toFixed(6);
const rampNodes = new Map();
for (const w of JSON.parse(fs.readFileSync(process.argv[4], "utf8")).elements.map(geo)) w.forEach((p, i) => {
  const n = rampNodes.get(nodeKey(p)) ?? rampNodes.set(nodeKey(p), { p, next: [] }).get(nodeKey(p));
  if (i) { const o = rampNodes.get(nodeKey(w[i - 1])); n.next.push(o); o.next.push(n); }
});
/** The shortest way over ramps from a road's end to a line, or null. */
function rampWay(end, line, mostKm) {
  const open = [], cost = new Map(), from = new Map();
  for (const n of rampNodes.values()) { const d = km(n.p, end); if (d < 0.15) { cost.set(n, d * 2); open.push(n); } }
  while (open.length) {
    open.sort((a, b) => cost.get(b) - cost.get(a)); const n = open.pop();
    if (cost.get(n) > mostKm) return null;
    if (nearestOn(n.p, line).km < 0.02) { const way = []; for (let k = n; k; k = from.get(k)) way.unshift(k.p); return way; }
    for (const o of n.next) { const c = cost.get(n) + km(n.p, o.p); if (c < (cost.get(o) ?? Infinity)) { cost.set(o, c); from.set(o, n); if (!open.includes(o)) open.push(o); } }
  }
  return null;
}
for (const [id, to] of ENDS_AT) {
  const line = freeways.find((f) => f.id === id).segments[0], other = freeways.find((f) => f.id === to).segments[0];
  const first = nearestOn(line[0], other).km < nearestOn(line.at(-1), other).km;
  if (first) line.reverse();
  const gap = nearestOn(line.at(-1), other).km;
  const way = gap > 0.06 ? rampWay(line.at(-1), other, gap * 2 + 0.4) : [];
  if (!way) throw new Error(`no ramps from ${id} to ${to}`);
  // Never back over the road: points behind the way on are dropped, from the ramp or from the road's own last bend.
  const turnsBack = (a, b, c) => { const [ax, ay] = xy(a), [bx, by] = xy(b), [cx, cy] = xy(c); return (bx - ax) * (cx - bx) + (by - ay) * (cy - by) < 0; };
  while (way.length && turnsBack(line.at(-2), line.at(-1), way[0])) way.shift();
  line.push(...simplify(way, 0.006));
  // It merges at a slant: the nearest place on the other road that lies ahead, not one square to the side.
  const slant = () => {
    const [ax, ay] = xy(line.at(-2)), [bx, by] = xy(line.at(-1));
    let best = null, bestKm = 0.3;
    for (let i = 1; i < other.length; i++) for (let k = 0, n = Math.ceil(km(other[i - 1], other[i]) / 0.01); k < n; k++) {
      const q = [0, 1].map((c) => other[i - 1][c] + ((other[i][c] - other[i - 1][c]) * k) / n), [qx, qy] = xy(q);
      const d = Math.hypot(qx - bx, qy - by), cos = ((bx - ax) * (qx - bx) + (by - ay) * (qy - by)) / (d * Math.hypot(bx - ax, by - ay) || 1);
      if (d < bestKm && cos > 0.85) { bestKm = d; best = q; }
    }
    return best;
  };
  const near = nearestOn(line.at(-1), other);
  if (near.km < 0.02) line[line.length - 1] = near.at; // a last piece of a few metres would make the drawn curve wobble
  else line.push(slant() ?? near.at);
  if (first) line.reverse();
  console.log(`${id} to ${to}: ${(gap * 1000).toFixed(0)} m closed with ${way.length} ramp points`);
}

// ---- named main streets ----
const byName = new Map();
for (const w of major) {
  if (onFreeway.has(w.id) || !w.tags.name || /Freeway|Express Lanes|Tollway|Transportation Corridor/.test(w.tags.name)) continue;
  const n = tidy(w.tags.name);
  (byName.get(n) ?? byName.set(n, []).get(n)).push(w);
}
const streets = [];
for (const [name, ways] of byName) {
  const lines = oneSide(chain(ways.map(geo)), 0.045).map(onMap).filter((l) => l.length > 1);
  const totalKm = lines.reduce((n, l) => n + lengthKm(l), 0);
  if (totalKm < 0.8) continue;
  const primary = ways.filter((w) => w.tags.highway !== "secondary").length * 2 >= ways.length;
  streets.push({ id: slug(name), name, tier: primary ? "primary" : "secondary", totalKm: +totalKm.toFixed(1), segments: lines.map((l) => round(simplify(l, 0.006), 5)) });
}
// The two sides of a wide road meet the next street at slightly different spots: join ends left a junction's width apart.
const JUNCTION_KM = 0.09;
const pieces = streets.flatMap((s) => s.segments.map((l) => ({ s, l })));
for (const { s, l } of pieces) for (const first of [true, false]) {
  const end = first ? l[0] : l.at(-1);
  const [ex, ey] = xy(end), [ix, iy] = xy(first ? l[1] : l.at(-2));
  // Only onwards: a join that turns back would fold the street over itself.
  const ahead = (q) => { const [qx, qy] = xy(q); return (ex - ix) * (qx - ex) + (ey - iy) * (qy - ey) > 0; };
  let best = null, bestKm = JUNCTION_KM;
  for (const o of pieces) {
    if (o.l === l || o.s === s) continue;
    for (const q of [o.l[0], o.l.at(-1)]) { const d = km(end, q); if (d < bestKm && ahead(q)) { bestKm = d; best = q; } }
  }
  const crosses = pieces.some((o) => o.l !== l && o.l.some((q, i) => i && toPiece(end, o.l[i - 1], q) < 0.012));
  if (best && bestKm > 0.001 && !crosses) { if (first) l.unshift(best); else l.push(best); }
}
streets.sort((a, b) => b.totalKm - a.totalKm);
const ids = new Set(); for (const s of streets) { if (ids.has(s.id)) throw new Error("same id twice: " + s.id); ids.add(s.id); }

const row = (r) => "  { " + Object.entries(r).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ") + " },";
fs.writeFileSync(path.join(ROOT, "src/features/ocmap/data/streets.ts"), `/**
 * Orange County freeways and main streets, each line's points in order along the road.
 * Made by scripts/build-oc-streets.mjs: do not edit by hand. Map data © OpenStreetMap contributors (ODbL).
 */
export interface OcRoadCorridor {
  readonly id: string;
  readonly name: string;
  readonly label?: string;
  readonly tier: "freeway" | "primary" | "secondary";
  readonly color?: string;
  readonly totalKm?: number;
  /** Polylines as compact [lat, lng] pairs. */
  readonly segments: readonly (readonly (readonly [number, number])[])[];
}

export const OC_OSM_FREEWAYS: readonly OcRoadCorridor[] = [
${freeways.map(row).join("\n")}
];

export const OC_MAJOR_STREETS: readonly OcRoadCorridor[] = [
${streets.map(row).join("\n")}
];
`);

// ---- small streets: one file a square, whole numbers of 1/100000 degree, each point as a step from the last ----
const STEP = 0.05, dir = path.join(ROOT, "public/ocmap/streets");
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const small = new Map();
for (const w of minor) { const n = tidy(w.tags.name); (small.get(n) ?? small.set(n, []).get(n)).push(geo(w)); }
const tiles = new Map(); let count = 0;
for (const [name, ways] of small) for (const line of oneSide(chain(ways), 0.018)) {
  const l = simplify(onMap(line), 0.004); if (l.length < 2 || lengthKm(l) < 0.03) continue;
  const mid = l[l.length >> 1], k = Math.floor(mid[0] / STEP + 1e-9) + "_" + Math.floor(mid[1] / STEP + 1e-9);
  const t = tiles.get(k) ?? tiles.set(k, { names: [], lines: [] }).get(k);
  let n = t.names.indexOf(name); if (n < 0) n = t.names.push(name) - 1;
  let py = 0, px = 0; const nums = [n];
  for (const p of l) { const y = Math.round(p[0] * 1e5), x = Math.round(p[1] * 1e5); nums.push(y - py, x - px); py = y; px = x; }
  t.lines.push(nums); count++;
}
let bytes = 0; const index = [];
for (const [k, t] of tiles) { const s = JSON.stringify(t); bytes += s.length; index.push(k); fs.writeFileSync(path.join(dir, k + ".json"), s); }
fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ step: STEP, credit: "© OpenStreetMap contributors (ODbL)", tiles: index.sort() }));
console.log({ freewayKm: freeways.map((f) => `${f.label} ${f.segments.reduce((n, l) => n + lengthKm(l), 0).toFixed(1)}km/${f.segments.length}`).join("  "), streets: streets.length, streetPoints: streets.flatMap((s) => s.segments).reduce((n, l) => n + l.length, 0), smallLines: count, smallNames: small.size, tiles: index.length, smallMB: +(bytes / 1e6).toFixed(2), biggestKB: Math.round(Math.max(...[...tiles.values()].map((t) => JSON.stringify(t).length)) / 1e3) });
