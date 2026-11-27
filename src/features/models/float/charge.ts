/**
 * 💡 LIGHTLOOP: a light timeline baked from Blender, played by a floating model on a seamless loop.
 *
 * The Dark Lantern's G3 charge is driven in Blender by keyframed scene properties (`charge`, `spin`, `release` on
 * the charge control) and drivers inside its materials, which glTF cannot carry. `handovers/open/lightloop/bake/
 * bake_charge.py` steps through the .blend frame by frame and writes what those make: how strongly the glass and
 * the inner light glow, and how far the flare has turned, at every frame. `inject.mjs` puts that in the .glb's own
 * `extras.polioCharge` (so a dropped file carries it too), and this file plays it: the emissive materials named
 * in it are scaled by their curve, a point light in the middle follows the inner light, and a swirl's picture turns
 * with the spin (one way only: the spin only grows). The loop's last frame is its first, so it never jumps.
 */
import * as THREE from "three";

export type ChargeTimeline = {
  version: 1;
  /** Frames a second, and how many frames one loop has (the loop is `frames / fps` seconds). */
  fps: number;
  frames: number;
  source: string;
  /** Moments of the charge, in seconds from the loop's start (for the checks and the pictures). */
  marks: Record<string, number>;
  /** Per frame: emission strength (Blender's numbers) for each named curve, the inner light's power, the flare's turn. */
  curves: Record<string, number[]>;
  /** Which material follows which curve: `{ glow: "glass", swirl: "glass" }`. */
  materials: Record<string, string>;
  /** The swirl's turn per unit of `spin` (UV units), for materials listed here. */
  swirl?: Record<string, number>;
  /** The inner light: curve name, and its place as a share of the model's box (0..1 on each axis). */
  light?: { curve: string; at: [number, number, number]; color: [number, number, number]; scale: number; size: number };
};

/** The timeline in a glTF's JSON (`extras.polioCharge` on the asset or the first scene), or null. */
export function chargeOf(json: unknown): ChargeTimeline | null {
  const j = json as { asset?: { extras?: { polioCharge?: ChargeTimeline } }; scenes?: { extras?: { polioCharge?: ChargeTimeline } }[] } | undefined;
  const t = j?.asset?.extras?.polioCharge ?? j?.scenes?.[0]?.extras?.polioCharge;
  return t && t.version === 1 && t.frames > 1 && t.fps > 0 ? t : null;
}

type Target = { mat: THREE.MeshStandardMaterial; curve: string; base: number; swirl: number; offset: THREE.Vector2 };

export class ChargePlayer {
  readonly timeline: ChargeTimeline;
  time = 0;
  /** Held still (for a picture of one moment): `tick` does not move it. */
  held = false;
  private targets: Target[] = [];
  private lamp: THREE.PointLight | null = null;
  /** Blender's light power to three's (W to candela-like units, and the model's size against the .blend's). */
  private lampK = 0;

  constructor(t: ChargeTimeline, root: THREE.Object3D) {
    this.timeline = t;
    const seen = new Set<THREE.Material>();
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of (Array.isArray(m) ? m : m ? [m] : []) as THREE.MeshStandardMaterial[]) {
        if (seen.has(mat)) continue;
        seen.add(mat);
        const curve = t.materials[mat.name];
        if (!curve || !t.curves[curve] || !("emissiveIntensity" in mat)) continue;
        const map = mat.emissiveMap;
        if (map && t.swirl?.[mat.name]) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true; }
        this.targets.push({ mat, curve, base: mat.emissiveIntensity || 1, swirl: t.swirl?.[mat.name] ?? 0, offset: map ? map.offset.clone() : new THREE.Vector2() });
      }
    });
    if (t.light && t.curves[t.light.curve]) {
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
      this.lamp = new THREE.PointLight(new THREE.Color(...t.light.color), 0, 0, 2);
      this.lampK = t.light.scale * (size.length() / Math.max(1e-6, t.light.size)) ** 2;
      this.lamp.position.set(box.min.x + size.x * t.light.at[0], box.min.y + size.y * t.light.at[1], box.min.z + size.z * t.light.at[2]);
      this.lamp.name = "__charge-light";
      root.add(this.lamp);
    }
    this.apply();
  }

  get duration() { return this.timeline.frames / this.timeline.fps; }

  /** A curve's value at a time (seconds, wrapped round the loop), between frames. */
  at(curve: string, seconds: number): number {
    const c = this.timeline.curves[curve];
    if (!c?.length) return 0;
    const n = this.timeline.frames;
    const f = ((((seconds * this.timeline.fps) % n) + n) % n);
    const i = Math.floor(f), k = f - i;
    const a = c[i % c.length]!;
    /* `spin` only grows: across the loop's seam it keeps going (a whole number of turns, so the picture is the same). */
    const b = i + 1 >= c.length && curve === "spin" && c.length > 1 ? a + (c[c.length - 1]! - c[c.length - 2]!) : c[(i + 1) % c.length]!;
    return a * (1 - k) + b * k;
  }

  /** When the time last moved (performance.now), for the checks: the time and the clock read together. */
  stamp = 0;

  tick(dt: number) {
    if (this.held) return;
    this.stamp = performance.now();
    this.time = (this.time + dt) % this.duration;
    this.apply();
  }

  /** Puts the loop at a time (seconds), for the checks and the pictures. */
  seek(seconds: number) {
    this.time = ((seconds % this.duration) + this.duration) % this.duration;
    this.apply();
  }

  private apply() {
    for (const t of this.targets) {
      t.mat.emissiveIntensity = t.base * this.at(t.curve, this.time);
      if (t.swirl && t.mat.emissiveMap) t.mat.emissiveMap.offset.set(t.offset.x + this.at("spin", this.time) * t.swirl, t.offset.y);
    }
    if (this.lamp && this.timeline.light) this.lamp.intensity = this.at(this.timeline.light.curve, this.time) * this.lampK;
  }

  state() {
    const out: Record<string, number> = { time: Number(this.time.toFixed(4)), stamp: this.stamp, duration: Number(this.duration.toFixed(3)) };
    for (const k of Object.keys(this.timeline.curves)) out[k] = Number(this.at(k, this.time).toFixed(4));
    return { ...out, materials: this.targets.length, marks: this.timeline.marks };
  }
}
