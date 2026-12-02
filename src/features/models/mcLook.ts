/**
 * 🖼 SHOWCASE (J, 2 Dec 22:55: "I want more realistic looking landscape like in the game"): the game's cube look for
 * every world (the generated land and sea, and every Load place). Each face of a block carries the game's fixed face
 * light (top full, bottom half, north/south 0.8, east/west 0.6) as a vertex colour, so cubes read as cubes in any light;
 * a grass block is dirt on its sides and bottom and green on top, as in the game.
 */
import * as THREE from "three";

/** The game's face light, in BoxGeometry's face order: +x, -x, +y, -y, +z, -z. */
export const FACE_LIGHT = [0.6, 0.6, 1, 0.5, 0.8, 0.8] as const;
/** Grass block colours (plains): its top, and the dirt of its sides. */
export const GRASS_TOP = "#79b545", GRASS_SIDE = "#8a6440", GRASS_FRINGE = "#6ea23f";

/** A unit cube with the face light (and, when given, a colour per face) baked into its vertex colours. */
export function shadedBox(faces?: readonly (string | null)[]): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3), c = new THREE.Color();
  const pos = g.attributes.position!;
  for (let v = 0; v < n; v++) {
    const f = Math.floor(v / 4);
    c.set(faces?.[f] ?? "#ffffff");
    /* a grass block's sides: dirt, with the green fringe along their top edge (the upper vertices) */
    if (faces && f !== 2 && f !== 3 && faces[f] === GRASS_SIDE && pos.getY(v) > 0) c.set(GRASS_FRINGE).lerp(new THREE.Color(GRASS_SIDE), 0.35);
    const l = FACE_LIGHT[f]!;
    col[v * 3] = c.r * l; col[v * 3 + 1] = c.g * l; col[v * 3 + 2] = c.b * l;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Any block: shaded per face, its colour from the instance. */
export const BLOCK_SHADED = shadedBox();
/** A grass block: green top, dirt sides with a green fringe, dirt bottom (its instance colour stays white). */
export const GRASS_BLOCK = shadedBox([GRASS_SIDE, GRASS_SIDE, GRASS_TOP, GRASS_SIDE, GRASS_SIDE, GRASS_SIDE]);
/** The cube material: plain, matte, lit by the sun, its face light in the vertex colours. */
export const blockMaterial = (extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true, ...extra });
