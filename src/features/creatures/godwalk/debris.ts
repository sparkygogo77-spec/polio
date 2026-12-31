/**
 * 🌋 GODWALK (J, 13 Dec 2026: "make it physics ofcourse … send blocksflying depending on the momentum they hit things"):
 * the flying blocks. A block that is hit leaves with the speed a heavy body gives a light one, falls, bounces, slides and
 * lies there. At most MOST at once: the ones longest at rest go first, so a whole village costs no more than one house.
 * The sums are plain numbers (node tests run them); `view.ts` draws them.
 */
export const MOST = 420, GRAVITY = 26, BLOCK_MASS = 1.5;
/** Speed a block leaves with, hit at `speed` by `mass`: a heavy hitter gives nearly twice its own (an elastic hit), the rest is lost. */
export const launch = (speed: number, mass: number) => ((2 * mass) / (mass + BLOCK_MASS)) * speed * 0.75;

export class Debris {
  n = 0;
  readonly x = new Float32Array(MOST); readonly y = new Float32Array(MOST); readonly z = new Float32Array(MOST);
  readonly vx = new Float32Array(MOST); readonly vy = new Float32Array(MOST); readonly vz = new Float32Array(MOST);
  readonly turn = new Float32Array(MOST); readonly spin = new Float32Array(MOST); readonly size = new Float32Array(MOST); readonly still = new Float32Array(MOST); readonly colour = new Uint32Array(MOST);
  moving = 0;
  /** One more block, or the one longest at rest used again; -1 when every one is in the air, or a place or speed is not a real number. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, colour: number, size = 0.96): number {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) return -1;
    let i = this.n;
    if (i >= MOST) { let best = 0; i = -1; for (let q = 0; q < MOST; q++) if (this.still[q]! > best) { best = this.still[q]!; i = q; } if (i < 0) return -1; } else this.n++;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.turn[i] = 0; this.spin[i] = (Math.abs(vx) + Math.abs(vz)) * 0.5 * (i % 2 ? 1 : -1); this.size[i] = size; this.still[i] = 0; this.colour[i] = colour;
    return i;
  }
  step(dt: number, ground: (x: number, z: number) => number | null) {
    if (!Number.isFinite(dt) || dt <= 0) { this.moving = 0; return; }
    this.moving = 0;
    const t = Math.min(dt, 0.05), stepDt = Math.min(dt, 0.5);
    for (let i = 0; i < this.n; i++) {
      if (this.still[i]! > 0) { this.still[i] = this.still[i]! + stepDt; continue; }
      this.moving++;
      this.vy[i] = this.vy[i]! - GRAVITY * t;
      const x = this.x[i]! + this.vx[i]! * t, z = this.z[i]! + this.vz[i]! * t, g = ground(x, z);
      let y = this.y[i]! + this.vy[i]! * t;
      if (g === null || !Number.isFinite(g)) { if (y < -80) { this.still[i] = 1e-3; this.size[i] = 0; } }
      else if (y <= g) {
        /* a wall higher than a block stops it; the ground bounces it */
        if (g - this.y[i]! > 1.2) { this.vx[i] = -this.vx[i]! * 0.25; this.vz[i] = -this.vz[i]! * 0.25; const own = ground(this.x[i]!, this.z[i]!); this.y[i] = own !== null && Number.isFinite(own) ? Math.max(y, own) : y; continue; }
        y = g;
        this.vy[i] = -this.vy[i]! * 0.32; this.vx[i] = this.vx[i]! * 0.62; this.vz[i] = this.vz[i]! * 0.62; this.spin[i] = this.spin[i]! * 0.5;
        if (Math.abs(this.vy[i]!) < 1.2 && Math.hypot(this.vx[i]!, this.vz[i]!) < 0.7) { this.vy[i] = 0; this.turn[i] = Math.round(this.turn[i]! / (Math.PI / 2)) * (Math.PI / 2); this.still[i] = 1e-3; }
      }
      this.x[i] = x; this.y[i] = y; this.z[i] = z; this.turn[i] = this.turn[i]! + this.spin[i]! * t;
    }
  }
  clear() { this.n = 0; this.moving = 0; }
}
