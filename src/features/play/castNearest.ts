/**
 * ⚡ ROWSONLY: the nearest mesh a ray meets, the same answer as `intersectObject(root, true)` sorted and filtered, for less:
 * meshes that do not count are never tested, the rest go nearest first, and it stops once no mesh left can be nearer
 * than the hit it has. A shotgun shell asked every block of the world nine times over.
 */
import * as THREE from "three";

const ball = new THREE.Sphere(), to = new THREE.Vector3();
type Near = { o: THREE.Mesh; near: number };

/** How far along the ray this mesh can first be met (0 when that is not known), or null when the ray misses the ball round it. */
function nearest(o: THREE.Mesh, ray: THREE.Ray): number | null {
  if (Object.prototype.hasOwnProperty.call(o, "raycast") || (o as unknown as { isBatchedMesh?: boolean }).isBatchedMesh) return 0;
  const own = o as unknown as { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; boundingSphere: THREE.Sphere | null; computeBoundingSphere(): void };
  let s: THREE.Sphere | null;
  if (own.isInstancedMesh || own.isSkinnedMesh) { if (!own.boundingSphere) own.computeBoundingSphere(); s = own.boundingSphere; }
  else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); s = o.geometry.boundingSphere; }
  if (!s || !Number.isFinite(s.radius)) return 0;
  ball.copy(s).applyMatrix4(o.matrixWorld);
  if (!ray.intersectsSphere(ball)) return null;
  return Math.max(0, to.subVectors(ball.center, ray.origin).dot(ray.direction) - ball.radius - 1e-4 * (1 + ball.radius));
}

const back = new THREE.Matrix4(), own = new THREE.Matrix4(), line = new THREE.Ray(), one = new THREE.Mesh(), found: THREE.Intersection[] = [];
/** Every hit on an instanced mesh, as three.js finds them, with the copies the ray passes by left out before their faces are asked. */
function instances(m: THREE.InstancedMesh, caster: THREE.Raycaster): THREE.Intersection[] {
  const g = m.geometry, all = m.instanceMatrix.array;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const s = g.boundingSphere!, c = s.center, out: THREE.Intersection[] = [];
  line.copy(caster.ray).applyMatrix4(back.copy(m.matrixWorld).invert());
  const { x: ox, y: oy, z: oz } = line.origin, { x: dx, y: dy, z: dz } = line.direction, dd = dx * dx + dy * dy + dz * dz;
  one.geometry = g; one.material = m.material;
  for (let i = 0, k = 0; i < m.count; i++, k += 16) {
    const a = all[k]!, b = all[k + 1]!, d = all[k + 2]!, e = all[k + 4]!, f = all[k + 5]!, h = all[k + 6]!, p = all[k + 8]!, q = all[k + 9]!, r = all[k + 10]!;
    const x = a * c.x + e * c.y + p * c.z + all[k + 12]! - ox, y = b * c.x + f * c.y + q * c.z + all[k + 13]! - oy, z = d * c.x + h * c.y + r * c.z + all[k + 14]! - oz;
    /* the sum of the three axes: never less than the copy's true stretch, whatever its shear */
    const size = s.radius * s.radius * (a * a + b * b + d * d + e * e + f * f + h * h + p * p + q * q + r * r) * 1.0001 + 1e-9;
    const u = y * dz - z * dy, v = z * dx - x * dz, w = x * dy - y * dx;
    if (u * u + v * v + w * w > size * dd) continue;
    one.matrixWorld.multiplyMatrices(m.matrixWorld, own.fromArray(all, k));
    one.raycast(caster, found);
    for (const hit of found) { hit.instanceId = i; hit.object = m; out.push(hit); }
    found.length = 0;
  }
  return out;
}

/** The nearest hit under `roots` on a mesh that `counts`, between `caster.near` and `caster.far` (left as they were). */
export function castNearest(caster: THREE.Raycaster, roots: readonly THREE.Object3D[], counts: (o: THREE.Object3D) => boolean): THREE.Intersection | null {
  const list: Near[] = [];
  const visit = (o: THREE.Object3D) => {
    if (!(o as THREE.Mesh).isMesh || !o.layers.test(caster.layers) || !counts(o)) return;
    const near = nearest(o as THREE.Mesh, caster.ray);
    if (near !== null && near <= caster.far) list.push({ o: o as THREE.Mesh, near });
  };
  for (const r of roots) r.traverse(visit);
  list.sort((a, b) => a.near - b.near);
  const far = caster.far;
  let best: THREE.Intersection | null = null;
  for (const { o, near } of list) {
    if (best && near > best.distance) break;
    const plain = (o as THREE.InstancedMesh).isInstancedMesh && !Object.prototype.hasOwnProperty.call(o, "raycast");
    for (const h of plain ? instances(o as THREE.InstancedMesh, caster) : caster.intersectObject(o, false)) if (!best || h.distance < best.distance) best = h;
    if (best) caster.far = Math.min(far, best.distance);
  }
  caster.far = far;
  return best;
}
