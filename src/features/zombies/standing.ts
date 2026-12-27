/**
 * The ground with the blocks J placed and dug in Play, for mobs that walk on it. Only a block column he changed is read
 * block by block; every other one keeps the world's own height, so an untouched place plays as it always did.
 * No imports that draw, so Node runs it (tests/osw4-sandbox-truth.mjs).
 */
type Solid = (x: number, y: number, z: number) => boolean;
type Spot = { x: number; y: number; z: number };
/** The part of `BlockEdits` (play/blocks.ts) this reads: cells by "x,y,z". */
export type Edits<W> = {
  own: { keys(): Iterable<string> }; broken: Iterable<string>; models: Iterable<string>;
  world(base: W, feet: () => number): W;
};

const DEEP = 24, HIGH = 32;

/**
 * The floor of one column for a body whose feet are at `near`: what it would step on (up one, or down through open air),
 * two blocks clear above. A column filled at its height is a wall, and its top comes back. `base`: the untouched height.
 */
export function standingFloor(solid: Solid, x: number, z: number, near: number, base: number | null): number | null {
  const n = Math.floor(near + 1e-3);
  const clear = (y: number) => !solid(x, y + 0.5, z) && !solid(x, y + 1.5, z);
  /* a worn path or a slab is not a whole block high: keep the world's own height where it is that same floor */
  const exact = (y: number) => (base !== null && Math.abs(base - y) <= 0.5 ? base : y);
  for (let y = n + 1; y > n - DEEP; y--) {
    if (!solid(x, y - 0.5, z)) continue;
    if (clear(y)) return exact(y);
    break;
  }
  if (base === null || !Number.isFinite(base)) return base;
  let y = Math.floor(base + 0.5);
  if (!clear(y)) {
    const top = y + HIGH;
    while (y < top && !clear(y)) y++;
    return y;
  }
  const low = y - DEEP;
  while (y > low && !solid(x, y - 0.5, z)) y--;
  return exact(y);
}

/** Nothing solid on the line between two spots. */
export function clearLine(solid: Solid, from: Spot, to: Spot): boolean {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, n = Math.ceil(Math.hypot(dx, dy, dz) / 0.2);
  for (let i = 1; i < n; i++) if (solid(from.x + (dx * i) / n, from.y + (dy * i) / n, from.z + (dz * i) / n)) return false;
  return true;
}

/** Which columns J has changed, read again at each `look`, and the solid blocks with his changes counted. */
export class EditedGround {
  private columns = new Set<string>();
  solid: Solid | null = null;
  get any() { return this.columns.size > 0; }
  look<W extends { solid?: Solid }>(base: W | null | undefined, edits: Edits<W> | null | undefined) {
    this.columns.clear();
    this.solid = null;
    if (!base?.solid) return;
    const world = edits ? edits.world(base, () => 0) : base;
    this.solid = (x, y, z) => world.solid!(x, y, z);
    if (!edits) return;
    for (const cells of [edits.own.keys(), edits.broken, edits.models]) for (const k of cells) {
      const a = k.indexOf(","), b = k.lastIndexOf(",");
      this.columns.add(k.slice(0, a) + k.slice(b));
    }
  }
  has(x: number, z: number) { return this.columns.size > 0 && this.columns.has(`${Math.floor(x)},${Math.floor(z)}`); }
  floor(x: number, z: number, near: number, base: number | null) {
    return standingFloor(this.solid!, Math.floor(x) + 0.5, Math.floor(z) + 0.5, near, base);
  }
}
