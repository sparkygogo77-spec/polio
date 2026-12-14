/**
 * 🪶 LIGHTMOBS (measured 14 Dec with ten krakens in the sandbox): a creature's root is asked to work out where all its
 * parts are 6 to 8 times a frame (feet, boxes, senses, joints, the drawing), and three.js does hidden props too: 530 of
 * the kraken's 738 parts are a ship, boats, a shark and splashes that are not there. A hidden prop is left out here until
 * it shows; `getWorldPosition` on one of its parts still works that part out by itself.
 */
import * as THREE from "three";

const usual = THREE.Object3D.prototype.updateMatrixWorld;

function walk(o: THREE.Object3D) {
  const p = o.position, q = o.quaternion, s = o.scale, up = o.parent;
  /* one of a part's meshes, right where the part is (a file with several colours a part makes one for each) */
  if (up && o.matrixAutoUpdate && o.matrixWorldAutoUpdate && p.x === 0 && p.y === 0 && p.z === 0 && q.x === 0 && q.y === 0 && q.z === 0 && q.w === 1 && s.x === 1 && s.y === 1 && s.z === 1) {
    o.matrix.identity();
    o.matrixWorld.copy(up.matrixWorld);
  } else {
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.matrixWorldAutoUpdate) { if (up) o.matrixWorld.multiplyMatrices(up.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
  }
  o.matrixWorldNeedsUpdate = false;
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) { const c = kids[i]!; if (!c.visible) continue; if (c.updateMatrixWorld === usual) walk(c); else c.updateMatrixWorld(true); }
}

/** Leaves `root`'s hidden props out whenever its parts' places are worked out. */
export function quickPlaces(root: THREE.Object3D) { root.updateMatrixWorld = function (this: THREE.Object3D) { walk(this); }; }
