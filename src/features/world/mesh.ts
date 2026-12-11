/**
 * 🌍 ONEWORLD phase 1: the one mesher both world drawers share (`models/genWorld.ts` draws the seeded `World`,
 * `models/placeWorld.ts` draws a place `World`). The plant cross, the water top and the one water look were copied in
 * both files; they live here once, with the per-block tint and the instanced-block builder.
 */
import * as THREE from "three";
import { tuftMaterial } from "@/features/models/mcLook";

/** Two crossed planes, 1 block, standing on y 0: every plant (grass, flowers, kelp, seagrass). */
export const CROSS: THREE.BufferGeometry = (() => {
  const a = new THREE.PlaneGeometry(0.9, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a.attributes.position!.array, ...b.attributes.position!.array], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([...a.attributes.normal!.array, ...b.attributes.normal!.array], 3));
  /* 🌿 SHADELOOK: picture coordinates, so a plant can wear its cut-out tuft or flower */
  g.setAttribute("uv", new THREE.Float32BufferAttribute([...a.attributes.uv!.array, ...b.attributes.uv!.array], 2));
  const idx = Array.from(a.index!.array as ArrayLike<number>), n = a.attributes.position!.count;
  g.setIndex([...idx, ...idx.map((i) => i + n)]);
  return g;
})();

/** 🖼 SHOWCASE: a water top: one flat square at the water's surface (no sides, so neighbours never stack into a dark grid). */
export const WATER_TOP: THREE.BufferGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:45: "also the water isnt the same"): the one water look, the ocean sandbox's, used by every
 * world (the generated sea and land, and every Load place): see-through blue, smooth on top, seen from both sides.
 */
/* 🖼 SANDFRAME (🧫 SIMTEST bug 14: "a white glare blob near the middle of every lake view"): at roughness 0.15 the flat
   top mirrored the sky light (and the light that rides with the camera) as one hard white spot. Matte enough that the
   shine spreads into a soft sheen, and the sky's reflection kept faint, as the game's own water has no glare. */
export const WATER = { color: "#2f7fb0", opacity: 0.55, roughness: 0.6, sky: 0.3 } as const;
export const waterMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: WATER.color, transparent: true, opacity: WATER.opacity, roughness: WATER.roughness, envMapIntensity: WATER.sky, side: THREE.DoubleSide, depthWrite: false });
/** The plants' material (both sides, matte, tinted per instance). */
/* 🌿 SHADELOOK: a cut-out grass tuft that sways (flowers have their own, `mcLook.ts` flowerMaterial). */
export const plantMaterial = (): THREE.MeshStandardMaterial => tuftMaterial();

/** A block's small light wobble so a flat field does not read as one sheet (same x, y, z → same shade). */
export function wobble(x: number, y: number, z: number, step = 0.012): number { return ((((x * 7 + z * 13 + y * 5) % 5) + 5) % 5 - 2) * step; }

/** Frees every instanced mesh under an object and takes it out of the scene. */
export function dropChunk(o: THREE.Object3D) {
  o.removeFromParent();
  o.traverse((x) => { const im = x as THREE.InstancedMesh; if (im.isInstancedMesh) im.dispose(); });
}
