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

const still = /^wound/;
/** What a body's place and shape hang on: every node's own transform, whether it shows, what it is made of and how far each of its shape keys is pushed. Wounds are left out, as no round hits them. */
function poseOf(root: THREE.Object3D, out: number[] = []): number[] {
  const g = (root as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, morphs = (root as THREE.Mesh).morphTargetInfluences;
  out.push(root.id, root.visible ? 1 : 0, g ? g.id : -1);
  if (root.matrixAutoUpdate) {
    const { position: p, quaternion: q, scale: s } = root;
    out.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z);
  } else for (const e of root.matrix.elements) out.push(e);
  out.push(morphs ? morphs.length : 0);
  if (morphs) for (const v of morphs) out.push(v);
  for (const c of root.children) if (!still.test(c.name)) poseOf(c, out);
  return out;
}

type Posed = { key: number[]; at: Float64Array };
/** All a skin's points hang on: its shape's own numbers, its shape keys, and where each bone is. */
function skinKey(m: THREE.SkinnedMesh): number[] {
  const g = m.geometry, out: number[] = [g.id];
  const of = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined) => { out.push(a ? a.count : -1, a ? ("data" in a ? a.data.version : a.version) : -1); };
  of(g.attributes.position); of(g.attributes.skinIndex); of(g.attributes.skinWeight);
  for (const a of g.morphAttributes.position ?? []) of(a);
  if (m.morphTargetInfluences) out.push(...m.morphTargetInfluences);
  out.push(g.morphTargetsRelative ? 1 : 0, ...m.bindMatrix.elements, ...m.bindMatrixInverse.elements);
  m.skeleton?.bones.forEach((b, i) => { if (b) out.push(...b.matrixWorld.elements); const inv = m.skeleton.boneInverses[i]; if (inv) out.push(...inv.elements); });
  return out;
}

/**
 * ⚡ PERF-03: the bodies one shot can meet, each measured once. Every pellet leaves in the same instant, so the pose, the skins'
 * bounds and the box round a creature hold for the whole shell. `touched()` after a round lands: a body is then looked over
 * before it is used again, and measured anew only if the hit really moved it or took a part off.
 */
export class ShotBodies {
  private posed = new Map<THREE.SkinnedMesh, Posed>();
  /** Runs `read` with every skin under `root` answering from its posed copy. */
  private withPosed<T>(root: THREE.Object3D, read: () => T): T {
    const worn: THREE.SkinnedMesh[] = [];
    try {
      root.traverseVisible((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh || !m.geometry?.attributes.position || Object.prototype.hasOwnProperty.call(m, "getVertexPosition")) return;
        const key = skinKey(m); let p = this.posed.get(m);
        if (!p || p.key.length !== key.length || !p.key.every((v, i) => v === key[i])) this.posed.set(m, p = { key, at: new Float64Array(m.geometry.attributes.position.count * 3).fill(NaN) });
        const at = p.at, plain = m.getVertexPosition;
        m.getVertexPosition = (i, v) => {
          const k = i * 3;
          if (at[k] === at[k]) return v.set(at[k]!, at[k + 1]!, at[k + 2]!);
          plain.call(m, i, v); at[k] = v.x; at[k + 1] = v.y; at[k + 2] = v.z;
          return v;
        };
        worn.push(m);
      });
      return read();
    } finally { for (const m of worn) delete (m as Partial<THREE.SkinnedMesh>).getVertexPosition; }
  }
  /** `castNearest` on one body: the same answer, its skin posed once for the shell and not once a pellet. */
  cast(caster: THREE.Raycaster, root: THREE.Object3D, counts: (o: THREE.Object3D) => boolean) {
    return this.withPosed(root, () => castNearest(caster, [root], counts));
  }
  private seen = new Map<THREE.Object3D, { box: THREE.Box3; pose: number[]; turn: number }>();
  private turn = 0;
  touched() { this.turn++; }
  /** The world box round a body, its matrices and its skins' bounds up to date. */
  box(root: THREE.Object3D): THREE.Box3 {
    let b = this.seen.get(root);
    if (b?.turn === this.turn) return b.box;
    const pose = poseOf(root);
    if (b && b.pose.length === pose.length && b.pose.every((v, i) => v === pose[i])) { b.turn = this.turn; return b.box; }
    root.updateMatrixWorld(true);
    const box = this.withPosed(root, () => {
      root.traverseVisible((o) => { const s = o as THREE.SkinnedMesh; if (s.isSkinnedMesh) { s.computeBoundingBox(); s.computeBoundingSphere(); } });
      return new THREE.Box3().setFromObject(root);
    });
    b = { box, pose, turn: this.turn };
    this.seen.set(root, b);
    return b.box;
  }
}
