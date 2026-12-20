export const yields = {
  Grenade: [3, 2], RPG: [5, 3], "Doom Beam": [7, 6], "Orbital Strike": [12, 8],
} as const;
export type Crater = { radius: number; depth: number; rim: boolean; layers: boolean; debris: number };
export type Cell = [number, number, number];

export function craterPlan([cx, cy, cz]: Cell, options: Crater) {
  const cells: Cell[] = [], floor: { at: Cell; kind: string; colour: string }[] = [];
  const r = options.radius;
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
    const d = Math.hypot(x,z);
    if (d > r) continue;
    const n = Math.ceil(options.depth * (1 - d*d/(r*r)));
    for (let i = 0; i < n; i++) cells.push([cx+x, cy-i, cz+z]);
    const char = options.rim && d > r-1;
    if (char || (n && options.layers)) floor.push({ at: [cx+x, cy-n, cz+z],
      kind: char ? "scorch" : n > 2 ? "stone" : "dirt",
      colour: char ? "#392620" : n > 2 ? "#807b77" : "#895b38" });
  }
  return {cells, floor};
}
