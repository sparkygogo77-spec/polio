/**
 * 🐺 PACKHUNT (J, 8 Dec: "There are no circular boulders in the game!"; 9 Dec: every mob is a cube model with pixel
 * textures): the props inside J's own model files that are round or sculpted are drawn as the game would: a boulder as a
 * stack of stone blocks, the thrown wolf as the cube wolf. Only the shape changes: the clips still move the same nodes.
 */
import * as THREE from "three";
import { cube, skin, wolfBody } from "./prey";

/** Every prop of this name, wherever it is in the file. */
const BOULDER = /(^|_)boulder(_mesh)?$/i, WOLF = /(^|_)wolf(_mesh)?$/i;

/** A rock of whole and half blocks, as wide as `size` (centred on 0, sixteenths of a block inside). */
export function blockRock(size: number): THREE.Group {
  const g = new THREE.Group(), stone = skin("#7f7f7f", "#6b6b6b", 0.4, 2), cobble = skin("#8a8a88", "#5c5c5c", 0.5, 3), moss = skin("#6f7d5a", "#7f7f7f", 0.5, 2);
  cube(g, stone, 16, 12, 16, 0, -2, 0);
  cube(g, cobble, 12, 8, 12, -2, 8, 2);
  cube(g, cobble, 8, 8, 8, 8, -4, -6);
  cube(g, moss, 8, 4, 8, 0, 6, -4);
  g.scale.setScalar(size / 1.35);
  g.name = "block_rock";
  return g;
}

/**
 * Swaps a loaded model's round boulders and sculpted wolf for block ones. Safe to call twice. Returns how many.
 * `clips`: the file keeps these at a thousandth of their size until their clip, and its clips move them but never say
 * how big they are (the export left that out), so the fling had no rock at all: each such clip now draws them full size.
 */
export function blockProps(root: THREE.Object3D, clips: readonly THREE.AnimationClip[] = []): number {
  root.traverse((o) => {
    if (o.scale.x > 0.01 || !(BOULDER.test(o.name) || WOLF.test(o.name))) return;
    const n = THREE.PropertyBinding.sanitizeNodeName(o.name);
    for (const c of clips) if (c.tracks.some((t) => t.name === `${n}.position`) && !c.tracks.some((t) => t.name === `${n}.scale`)) c.tracks.push(new THREE.VectorKeyframeTrack(`${n}.scale`, [0], [1, 1, 1]));
  });
  const found: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.blocked && (BOULDER.test(m.name) || WOLF.test(m.name) || BOULDER.test(m.parent?.name ?? "") || WOLF.test(m.parent?.name ?? ""))) found.push(m); });
  for (const m of found) {
    m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const rock = BOULDER.test(m.name) || BOULDER.test(m.parent?.name ?? "");
    const look = rock ? blockRock(Math.max(size.x, size.y, size.z)) : wolfBody();
    if (rock) look.position.set(mid.x, box.min.y + look.scale.y / 2, mid.z); /* its lowest block where the round one touched the ground */ else { look.position.set(mid.x, box.min.y, mid.z); look.rotation.y = Math.PI; /* his wolf's nose is to -z */ }
    /* The old mesh stays as the holder its clips know, with nothing of its own to draw. */
    m.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    m.userData.blocked = true;
    m.add(look);
  }
  return found.length;
}
