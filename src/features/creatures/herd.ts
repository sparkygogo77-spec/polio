/**
 * 🌊 SIMVIEW2 step 0 (J, 2 Dec ~01:00: "each round just put all of the models into the same sandbox and make me pick and
 * attach prompts to them in the simulation there"; "EVERY MODEL NEEDS A BEHAVIOUR PANE AND I CAN PUT ANY MODEL"): where
 * the models of one sandbox stand and how they keep apart. Import-free, so `tests/simview2.mjs` runs it in Node.
 *
 *   spots      the first model stands at the middle; the others in a row each side of it, every one its own width
 *              plus a gap from the next, so a giant and a small one never start inside each other
 *   separate   each frame: any two closer than their two radii are pushed apart along the line between them, half
 *              each (a model held still by J, `fixed`, does not move; the other takes the whole push)
 *   memberId   a sandbox member's id from its file, stable across reloads
 */

export type Spot = { x: number; z: number };
export type Body = { x: number; z: number; r: number; fixed?: boolean };

/** Where each of `radii` stands: [0] at `at`, then right, left, right … each `gap` blocks from its neighbour's edge. */
export function spots(radii: readonly number[], gap = 2, at: Spot = { x: 0, z: 0 }): Spot[] {
  const out: Spot[] = [];
  let right = at.x + (radii[0] ?? 0), left = at.x - (radii[0] ?? 0);
  radii.forEach((r, i) => {
    if (i === 0) { out.push({ x: at.x, z: at.z }); return; }
    if (i % 2 === 1) { out.push({ x: right + gap + r, z: at.z }); right += gap + 2 * r; }
    else { out.push({ x: left - gap - r, z: at.z }); left -= gap + 2 * r; }
  });
  return out;
}

/** Pushes overlapping bodies apart (in place). Returns how many pairs overlapped. */
export function separate(bodies: Body[], passes = 2): number {
  let hits = 0;
  for (let k = 0; k < passes; k++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!, b = bodies[j]!;
        let dx = b.x - a.x, dz = b.z - a.z;
        let d = Math.hypot(dx, dz);
        const need = a.r + b.r;
        if (d >= need) continue;
        if (k === 0) hits++;
        /* The very same spot: apart along x (any way will do, as long as it is a unit). */
        if (d < 1e-6) { dx = 1; dz = 0; d = 0; }
        const push = need - d, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        const sa = a.fixed && b.fixed ? 0 : a.fixed ? 0 : b.fixed ? 1 : 0.5;
        const sb = a.fixed && b.fixed ? 0 : 1 - sa;
        a.x -= ux * push * sa; a.z -= uz * push * sa;
        b.x += ux * push * sb; b.z += uz * push * sb;
      }
    }
  }
  return hits;
}

/** A member's id from its file's address: the path when it has one, else the whole address. */
export function memberId(url: string): string {
  const m = /[?&]path=([^&]+)/.exec(url);
  const s = m ? decodeURIComponent(m[1]!) : url;
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "model";
}

/** The words a sandbox prompt sends: which model, which file, then J's words. */
export function promptText(name: string, path: string, words: string, others: readonly string[] = []): string {
  const head = `[Sandbox] ${name}${path ? ` (${path})` : ""}`;
  const with_ = others.length ? `\nIn the same sandbox: ${others.join(", ")}` : "";
  return `${head}: ${words.trim()}${with_}`;
}
