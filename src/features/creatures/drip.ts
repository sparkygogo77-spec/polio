/**
 * 🦖 BEHAVE (J, 8 Dec 02:00 on a crab coming out of the sea: "can we get water being carried up over it as it comes
 * out the water?"): water runs off a creature as it rises out of the water. Each part of its body that was under the
 * surface stays wet for a few seconds once it is out; while wet it sheds drops from its sides and top (more from a big
 * part, fewer as it dries), which fall under gravity and vanish back into the water (or on the ground).
 * One `THREE.Points` per creature; nothing is drawn while it is dry.
 */
import * as THREE from "three";

type Height = (x: number, z: number) => number | null;
const N = 600;
/** Seconds a part stays wet once out of the water. */
export const DRY_AFTER = 3.5;
/* Scratch for step(): filled and read within one part, never kept. */
const centre = new THREE.Vector3(), size3 = new THREE.Vector3();

export class Drips {
  readonly points: THREE.Points;
  private pos = new Float32Array(N * 3);
  private vel = new Float32Array(N * 3);
  private live = new Uint8Array(N);
  /** How many of `live` are set. */
  private liveCount = 0;
  private wet: number[] = [];
  private next = 0;
  private owed = 0;
  /** Drops shed since it was made (tests). */
  shed = 0;
  constructor(size: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd6ecff, size: Math.max(0.05, Math.min(0.35, size)), transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.name = "sim_drips";
    this.points.frustumCulled = false;
    this.pos.fill(-1e5);
  }
  /** Drops in the air now. */
  get count(): number { return this.liveCount; }
  /** How wet it still is (0 dry .. 1 just out). */
  get wetness(): number { let most = 0; for (const w of this.wet) if (w > most) most = w; return most; }

  /** One frame, with its parts' boxes now (world) and the water's top and the ground. */
  step(dt: number, boxes: readonly THREE.Box3[], water: Height, ground: Height, r: () => number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const stepDt = Math.min(dt, 0.1);
    /* New drops this frame may have: past N they would only overwrite each other. */
    let room = N;
    boxes.forEach((b, i) => {
      b.getCenter(centre);
      const top = water(centre.x, centre.z);
      const was = this.wet[i] ?? 0;
      if (top !== null && b.max.y < top) { this.wet[i] = 1; return; }
      const now = Math.max(0, was - stepDt / DRY_AFTER);
      this.wet[i] = now;
      if (now <= 0) return;
      /* Drops come off in proportion to its wet skin out of the water. */
      const s = b.getSize(size3), out = top === null ? s.y : Math.max(0, Math.min(s.y, b.max.y - top));
      if (out <= 0) return;
      const more = now * (s.x * s.z + 2 * out * (s.x + s.z)) * 6 * stepDt;
      if (!Number.isFinite(more)) return; // a broken box would stop every later drop
      this.owed = Math.min(N, this.owed + more);
      while (this.owed >= 1 && room > 0) {
        this.owed -= 1; room--;
        const k = this.next; this.next = (this.next + 1) % N;
        const side = r();
        let x = b.min.x + r() * s.x, z = b.min.z + r() * s.z;
        const y = b.max.y - r() * out;
        /* From a side: on the edge, moving outward a little; from the top: running over it. */
        let ox = 0, oz = 0;
        if (side < 0.7) { if (r() < 0.5) { x = r() < 0.5 ? b.min.x : b.max.x; ox = x === b.min.x ? -1 : 1; } else { z = r() < 0.5 ? b.min.z : b.max.z; oz = z === b.min.z ? -1 : 1; } }
        this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
        this.vel[k * 3] = ox * 0.4 + (r() - 0.5) * 0.3; this.vel[k * 3 + 1] = -0.3 * r(); this.vel[k * 3 + 2] = oz * 0.4 + (r() - 0.5) * 0.3;
        if (!this.live[k]) { this.live[k] = 1; this.liveCount++; }
        this.shed++;
      }
    });
    this.owed %= 1; // what found no room is let go, not saved up for the next frame
    this.wet.length = boxes.length;
    for (let k = 0; k < N; k++) {
      if (!this.live[k]) continue;
      const P = this.pos, V = this.vel;
      V[k * 3 + 1] = V[k * 3 + 1]! - 9.8 * stepDt;
      P[k * 3] = P[k * 3]! + V[k * 3]! * stepDt; P[k * 3 + 1] = P[k * 3 + 1]! + V[k * 3 + 1]! * stepDt; P[k * 3 + 2] = P[k * 3 + 2]! + V[k * 3 + 2]! * stepDt;
      const x = this.pos[k * 3]!, z = this.pos[k * 3 + 2]!, top = water(x, z), g = ground(x, z);
      const floor = Math.max(top ?? -Infinity, g ?? -Infinity);
      if (this.pos[k * 3 + 1]! <= floor) { this.live[k] = 0; this.liveCount--; this.pos[k * 3 + 1] = -1e5; }
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    this.points.visible = this.liveCount > 0;
  }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); }
}
