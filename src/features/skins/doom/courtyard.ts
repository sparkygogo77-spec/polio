import * as THREE from "three";

const side = 111, radius = (side - 1) / 2, unit = 16, base = -44 * unit;
const cell = (v: number) => Math.round(v / unit);
const id = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) > radius ? -1 : (z + radius) * side + x + radius;

/** A solid column under each paving stone. The same heights drive picking, walking and debris. */
export class Courtyard {
  private tops = new Int16Array(side * side);
  private matrix = new THREE.Matrix4();
  private tint = new THREE.Color();
  private last: THREE.Vector3 | null = null;
  mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  removed = 0;
  deepest = 0;

  constructor(map: THREE.Texture) {
    const geometry = new THREE.BoxGeometry(unit, 1, unit);
    const uv = geometry.attributes.uv!;
    for (let i = 0; i < uv.count; i++) if (Math.abs(geometry.attributes.normal!.getY(i)) < 0.1) uv.setY(i, uv.getY(i) * 44);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ map }), this.tops.length);
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let z = -radius; z <= radius; z++) for (let x = -radius; x <= radius; x++) this.set(x, z, 0);
  }

  private set(x: number, z: number, depth: number) {
    const i = id(x, z), top = -unit * Math.min(41, Math.round(depth));
    if (i < 0 || (top && top >= this.tops[i]!)) return;
    this.removed += (this.tops[i]! - top) / unit;
    this.deepest = Math.max(this.deepest, -top / unit);
    this.tops[i] = top;
    this.mesh.setMatrixAt(i, this.matrix.makeScale(1, top - base, 1).setPosition(x * unit, (top + base) / 2, z * unit));
    this.mesh.setColorAt(i, this.tint.set(top ? 0x826356 : x % 6 === 0 || z % 6 === 0 ? 0xc6ccdc : 0xffffff));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  height(x: number, z: number) { return this.tops[id(cell(x), cell(z))] ?? 0; }

  trace(o: THREE.Vector3, d: THREE.Vector3, far: number) {
    if (o.y > 0 && d.y >= 0) return far;
    const start = o.y <= 0 ? 0 : -o.y / d.y;
    for (let t = start; t < far; t += 3) {
      if (o.y + d.y * t <= this.height(o.x + d.x * t, o.z + d.z * t) + 0.001) return t;
    }
    return far;
  }

  stop() { this.last = null; }
  split(at: THREE.Vector3, dir: THREE.Vector3, twin: boolean) {
    const previous = this.last ?? at;
    const steps = Math.ceil(Math.hypot(previous.x - at.x, previous.z - at.z) / 8);
    const dx = Math.abs(dir.z) > Math.abs(dir.x) ? 1 : 0;
    const width = twin ? 2 : 1;
    // Bridge short sweeps only. A jump between separate walls leaves the space between them intact.
    for (let i = steps <= 12 ? steps : 0; i >= 0; i--) {
      const f = i / (steps || 1);
      const x = cell(at.x + (previous.x - at.x) * f), z = cell(at.z + (previous.z - at.z) * f);
      for (let j = -width; j <= width; j++) this.set(x + dx * j, z + (1 - dx) * j, twin ? 41 : 34);
    }
    this.last = at.clone();
  }

  crater(at: THREE.Vector3, size: number) {
    const n = Math.ceil(size / unit);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = cell(at.x) + i, z = cell(at.z) + j;
      const h = size ** 2 - (x * unit - at.x) ** 2 - (z * unit - at.z) ** 2;
      if (h <= 0 || at.y > Math.sqrt(h)) continue;
      const depth = (Math.sqrt(h) - at.y) * 0.54 / unit;
      if (depth > 0) this.set(x, z, Math.max(1, depth));
    }
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
