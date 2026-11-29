/**
 * 🔧 WORKBENCH (J, 29 Nov 2026: "no crater formed on my landing in the play area"): a hard landing digs a bowl.
 *
 * The physics already sized the crater (`landing.crater`, from the Landings row's `crater` slider times the drop); this
 * says which blocks it takes out: every solid block under the landing spot inside a bowl of that radius, deepest in the
 * middle (half the radius, at least one block) and shallow at the rim. It works on the grass ground and on blocks alike
 * (it only asks the world what is solid), so a landing on a tower top dents the tower too.
 */
import type { World } from "./physics";

/** How deep the bowl goes at its middle, in blocks. */
export function craterDepth(radius: number) { return Math.max(1, Math.round(radius * 0.5)); }

/** The blocks a landing at `at` with crater `radius` digs out, as "x,y,z" keys (only blocks that were solid). */
export function craterCells(world: Pick<World, "solid">, at: readonly [number, number, number], radius: number): string[] {
  if (!(radius > 0.4)) return [];
  const cx = Math.floor(at[0]), cz = Math.floor(at[2]), top = Math.round(at[1]) - 1, deep = craterDepth(radius);
  const r = Math.ceil(radius), out: string[] = [];
  for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
    const d = Math.hypot(x + 0.5 - at[0], z + 0.5 - at[2]);
    if (d > radius) continue;
    /* A bowl: 1 - (d/r)² of the full depth, never less than one block inside the rim. */
    const down = Math.max(1, Math.round(deep * (1 - (d / radius) ** 2)));
    for (let y = top; y > top - down; y--) if (world.solid(x, y, z)) out.push(`${x},${y},${z}`);
  }
  return out;
}

/** The faces left showing round a dug hole: the solid blocks next to a dug one (the bowl's walls and floor). */
export function craterWalls(dug: ReadonlySet<string>, solid: (x: number, y: number, z: number) => boolean): [number, number, number][] {
  const seen = new Set<string>(), out: [number, number, number][] = [];
  for (const key of dug) {
    const [x, y, z] = key.split(",").map(Number) as [number, number, number];
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]] as const) {
      const nx = x + dx, ny = y + dy, nz = z + dz, k = `${nx},${ny},${nz}`;
      if (ny >= 0 || seen.has(k) || dug.has(k) || !solid(nx, ny, nz)) continue;
      seen.add(k);
      out.push([nx, ny, nz]);
    }
  }
  return out;
}
