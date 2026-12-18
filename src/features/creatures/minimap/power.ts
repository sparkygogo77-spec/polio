/**
 * 🗺 MINIMAP (J, 3 Dec 00:21: "a power structure of who is dominating the area on a little minimap with the icons of the
 * figures size accurate on the minimap with status outlines on the icon"): who rules which ground of the sandbox, worked
 * out from every creature's size, health and mood. Import-free, so `tests/minimap.mjs` runs it in Node.
 *
 *   power     its bulk (radius cubed), times how whole it is (a quarter even at 1 hp), times its mood (an enraged one
 *             pushes harder than a calm one); a dead one has none
 *   ruler     each patch of ground goes to whoever pushes hardest there: power over (distance² + radius²), so a big one
 *             rules far and wide and a small one still holds the ground under its own feet
 */

export type Mood = "calm" | "hunting" | "enraged";
/** One creature on the map: where it stands (x, z), how big (radius, m), its status and which way it faces. */
export type Dot = { id: string; name: string; x: number; z: number; r: number; mood: Mood; hp: number; maxHp: number; dead: boolean; heading: number };
/** The square of ground the map shows: its middle and how many metres across. */
export type Frame = { cx: number; cz: number; span: number };

export const MOOD_PUSH: Record<Mood, number> = { calm: 1, hunting: 1.2, enraged: 1.45 };

export function powerOf(d: Dot): number {
  if (d.dead || d.hp <= 0) return 0;
  const whole = d.maxHp > 0 ? Math.max(0, Math.min(1, d.hp / d.maxHp)) : 1;
  return d.r ** 3 * (0.25 + 0.75 * whole) * (MOOD_PUSH[d.mood] ?? 1);
}

/** The square round every creature (their bodies too), a third again for room, never less than `minSpan` metres. */
export function frameOf(dots: readonly Dot[], minSpan = 24): Frame {
  if (!dots.length) return { cx: 0, cz: 0, span: minSpan };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const d of dots) { x0 = Math.min(x0, d.x - d.r); x1 = Math.max(x1, d.x + d.r); z0 = Math.min(z0, d.z - d.r); z1 = Math.max(z1, d.z + d.r); }
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, span: Math.max(minSpan, Math.max(x1 - x0, z1 - z0) * 1.35) };
}

/** Where a spot of ground lands on a map `size` pixels across (top is -z, as the sandbox opens looking along it). */
export function toMap(f: Frame, size: number, x: number, z: number): [number, number] {
  const k = size / f.span;
  return [size / 2 + (x - f.cx) * k, size / 2 + (z - f.cz) * k];
}
/** A creature's icon radius on the map: its own radius at the map's scale (true to size), never under `least` pixels. */
export function iconRadius(f: Frame, size: number, r: number, least = 3): number { return Math.max(least, (r * size) / f.span); }

/**
 * The ground split into `n` × `n` patches, each given to the creature that pushes hardest there (its index in `dots`, or
 * -1 when nobody living is near), and each creature's share of the whole map (0 to 1).
 */
export function rulers(dots: readonly Dot[], f: Frame, n = 24): { grid: number[]; share: Record<string, number> } {
  const grid: number[] = new Array(n * n).fill(-1);
  const share: Record<string, number> = {};
  for (const d of dots) share[d.id] = 0;
  const pw = dots.map(powerOf);
  const cell = f.span / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = f.cx - f.span / 2 + (i + 0.5) * cell, z = f.cz - f.span / 2 + (j + 0.5) * cell;
    let best = -1, top = 0;
    for (let k = 0; k < dots.length; k++) {
      if (!pw[k]) continue;
      const d = dots[k]!, push = pw[k]! / ((x - d.x) ** 2 + (z - d.z) ** 2 + d.r * d.r);
      if (push > top) { top = push; best = k; }
    }
    grid[j * n + i] = best;
    if (best >= 0) share[dots[best]!.id]! += 1 / (n * n);
  }
  return { grid, share };
}

/** Adjacent cells with one ruler form a strip. Keep each border once, even
 * when neighbouring rulers share a colour. Coordinates are in grid cells. */
export function territoryPaths(grid: readonly number[], n: number) {
  const areas = new Map<number, string>();
  let borders = "";
  for (let y = 0; y < n; y++) {
    let start = 0;
    for (let x = 0; x < n; x++) {
      const i = y * n + x, owner = grid[i]!;
      if (y + 1 < n && owner !== grid[i + n]) borders += `M${x} ${y + 1}h1`;
      if (x + 1 < n && owner === grid[i + 1]) continue;
      if (x + 1 < n) borders += `M${x + 1} ${y}v1`;
      if (owner >= 0) {
        const strip = `M${start} ${y}H${x + 1}v1H${start}Z`;
        areas.set(owner, (areas.get(owner) ?? "") + strip);
      }
      start = x + 1;
    }
  }
  return { areas, borders };
}

/** Who rules most, first: the living by their share of the map, the dead last. */
export function ranked(dots: readonly Dot[], share: Record<string, number>): { id: string; name: string; share: number; dead: boolean }[] {
  return dots.map((d) => ({ id: d.id, name: d.name, share: share[d.id] ?? 0, dead: d.dead }))
    .sort((a, b) => Number(a.dead) - Number(b.dead) || b.share - a.share);
}

/** A file's name as words ("spiderlegs_orb_weaver" → "spiderlegs orb weaver"). */
export const nameWords = (n: string) => n.replace(/\.(glb|blend)$/i, "").replace(/[_-]+/g, " ").trim();
