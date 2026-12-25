/**
 * 🕷 MOBSET (J, crab5_spear_narwhal 19:58: "it should have breath bubbles before it starts drowning as well as swimming
 * animations"): a creature of the land under water holds its breath, as in the game: 15 s of air (10 bubbles), a stream
 * of bubbles from its head that thickens as the air runs out, then a point of drowning damage each second. Air comes
 * back quickly out of the water. A creature of the water (a shark, a kraken) never drowns.
 */
import * as THREE from "three";

const AIR = 15;
const POOL = 28;
/** A spot being worked out (never kept). */
const spot = new THREE.Vector3();
/** Every guest's breath by id (tests and the pane read it). */
export const breaths = new Map<string, Breath>();
if (typeof window !== "undefined") (window as unknown as { __breath?: Map<string, Breath> }).__breath = breaths;

export class Breath {
  air = AIR;
  drowned = 0;
  /** Going up for air (the swimmer rises to the surface until its air is back). */
  surfacing = false;
  puffs = 0;
  private puffIn = 0.5;
  private hurtIn = 1;
  private pts: THREE.Points | null = null;
  private pos = new Float32Array(POOL * 3);
  private vel = new Float32Array(POOL);
  private next = 0;
  /** Put away for good: a late frame draws nothing and hurts nobody. */
  private disposed = false;
  constructor(id: string) { breaths.set(id, this); }
  /** Bubbles left of 10 (the game's air bar). */
  get bubbles() { return Math.ceil((this.air / AIR) * 10); }
  /**
   * One frame: `under` when its head is under the surface `top`; `head` its head's world spot; `world` the group its
   * body stands in. Returns the drowning damage to take now (0 most frames).
   */
  step(dt: number, under: boolean, head: THREE.Vector3, top: number | null, world: THREE.Object3D | null, size: number): number {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) return 0;
    if (!Number.isFinite(size)) size = 1;
    let hurt = 0;
    if (under) {
      this.air = Math.max(0, this.air - dt);
      this.puffIn -= dt * (1 + 3 * (1 - this.air / AIR));
      if (this.puffIn <= 0) { this.puffIn = 0.9; this.puff(head, world, size); }
      if (this.air <= 0 && (this.hurtIn -= dt) <= 0) { this.hurtIn = 1; hurt = 1; this.drowned++; }
    } else { this.air = Math.min(AIR, this.air + dt * 5); this.hurtIn = 1; }
    this.rise(dt, top, size);
    return hurt;
  }
  private puff(head: THREE.Vector3, world: THREE.Object3D | null, size: number) {
    if (!world || !Number.isFinite(head.x + head.y + head.z)) return;
    if (!this.pts || this.pts.parent !== world) {
      /* ♊ NEONSAND (🌋 GODWALK): the old world's bubbles are given back, not left on the card */
      if (this.pts) { this.pts.removeFromParent(); this.pts.geometry.dispose(); (this.pts.material as THREE.Material).dispose(); }
      const g = new THREE.BufferGeometry();
      this.pos.fill(0); this.vel.fill(0);
      for (let i = 0; i < POOL; i++) this.pos[i * 3 + 1] = -1e4;
      g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
      this.pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8f4ff, size: 0.35, transparent: true, opacity: 0.85, depthWrite: false }));
      this.pts.frustumCulled = false;
      this.pts.name = "breath_bubbles";
      world.add(this.pts);
    }
    const at = world.worldToLocal(spot.copy(head));
    const n = 2 + Math.round(2 * (1 - this.air / AIR));
    for (let k = 0; k < n; k++) {
      const i = this.next++ % POOL;
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * 0.4 * size;
      this.pos[i * 3 + 1] = at.y + k * 0.25;
      this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * 0.4 * size;
      this.vel[i] = 1.6 + Math.random() * 0.8;
    }
    this.sent();
    this.puffs++;
  }
  private rise(dt: number, top: number | null, size: number) {
    if (!this.pts) return;
    const lim = top === null ? Infinity : (this.pts.parent ? this.pts.parent.worldToLocal(spot.set(0, top, 0)).y : top);
    let moved = false;
    for (let i = 0; i < POOL; i++) {
      if (this.pos[i * 3 + 1]! < -1e3) continue;
      moved = true;
      this.pos[i * 3 + 1] = this.pos[i * 3 + 1]! + this.vel[i]! * dt;
      this.pos[i * 3] = this.pos[i * 3]! + Math.sin(this.pos[i * 3 + 1]! * 3 + i) * 0.01 * size;
      if (this.pos[i * 3 + 1]! > lim) this.pos[i * 3 + 1] = -1e4;
    }
    if (moved) this.sent();
  }
  /** The bubbles changed: the card takes them again (not on a frame with none, which would send the same ones). */
  private sent() { (this.pts!.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true; }
  dispose(id: string) {
    this.disposed = true;
    this.pts?.removeFromParent(); this.pts?.geometry.dispose(); (this.pts?.material as THREE.Material | undefined)?.dispose();
    this.pts = null;
    breaths.delete(id);
  }
}
