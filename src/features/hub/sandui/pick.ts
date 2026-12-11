"use client";
/**
 * 🧭 SANDUI: what is under a point of the sandbox, smallest first (the same ladder 🎯 SANDSELECT's Select tool climbs:
 * a block < the trunk < the tree < the wood; a creature's part < the whole creature). The right-click menu, "Pick
 * something to mention" and the recolour use it.
 */
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import { bodies, boxOfObj, objectRungs, shown, thingRung, type Rung } from "@/features/models/select/SelectTool";
import { cellsOf, ladder, march, type Cells } from "@/features/models/select/things";

export type { Rung };
export type Found = { rungs: Rung[]; key: string; /** the creature it is part of: "main" or a guest's id */ member?: string };

const cellsCache = new WeakMap<object, Cells>();
function cellsNow(st: ModelStage): Cells | null {
  const gen = st.gen as unknown as ({ world?: Parameters<typeof cellsOf>[0]; ground?: string; seed?: number } & object) | null;
  if (!gen?.world) return null;
  let c = cellsCache.get(gen);
  if (!c) { c = cellsOf(gen.world, gen.ground === "sea" || gen.ground === "land" ? { ground: gen.ground, seed: gen.seed ?? 5 } : null); cellsCache.set(gen, c); }
  return c;
}

/** Which sandbox member a scene object belongs to. */
export function memberOf(st: ModelStage, o: THREE.Object3D): string | undefined {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === st.root) return "main";
    const g = st.guests.find((x) => x.root === p);
    if (g) return g.id;
  }
  return undefined;
}

export function findAt(st: ModelStage, model: string, x: number, y: number): Found | null {
  const ray = st.rayAt(x, y);
  const rc = new THREE.Raycaster(ray.origin, ray.direction, 0, 400);
  const bs = bodies(st, model);
  const meshHit = rc.intersectObjects(bs.map((b) => b.root), true).find((h) => {
    const o = h.object as THREE.Mesh;
    return o.isMesh && !(o as unknown as THREE.InstancedMesh).isInstancedMesh && shown(o);
  });
  const c = cellsNow(st);
  const block = c ? march(c, ray.origin.toArray(), ray.direction.toArray(), 220) : null;
  const blockDist = block ? (block.through?.dist ?? block.dist) : Infinity;
  if (meshHit && meshHit.distance <= blockDist + 0.5) {
    const body = bs.find((b) => { for (let o: THREE.Object3D | null = meshHit.object; o; o = o.parent) if (o === b.root) return true; return false; })!;
    const rungs = objectRungs(meshHit.object, body);
    const member = memberOf(st, meshHit.object);
    if (rungs.length) return { rungs, key: `o:${meshHit.object.uuid}`, ...(member ? { member } : {}) };
  }
  if (block && c) return { rungs: ladder(c, block).map(thingRung), key: `b:${block.cell.join(",")}:${block.through?.cell.join(",") ?? ""}` };
  return null;
}

/** The box of a rung now (a creature walks: its box is read again). */
export const boxNow = (r: Rung) => (r.obj ? boxOfObj(r.obj) : r.box);

/** "12, 64, -3": where a thing is, in whole blocks (its box's middle, its feet for a creature). */
export function whereWords(r: Rung): string {
  const b = boxNow(r), c = b.getCenter(new THREE.Vector3());
  return `${Math.round(c.x)}, ${Math.round(r.obj ? b.min.y : c.y)}, ${Math.round(c.z)}`;
}
