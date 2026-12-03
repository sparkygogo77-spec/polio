/**
 * 🖼 SHOWCASE (J, 2 Dec 22:55: "I want more realistic looking landscape like in the game"): the game's cube look for
 * every world (the generated land and sea, and every Load place). Each face of a block carries the game's fixed face
 * light (top full, bottom half, north/south 0.8, east/west 0.6) as a vertex colour, so cubes read as cubes in any light;
 * a grass block is dirt on its sides and bottom and green on top, as in the game.
 */
import * as THREE from "three";
import { TILE, atlasUv, blockAtlas, flowerTexture, leafTexture, sway, tuftTexture } from "./gameLook";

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

/** Any block: shaded per face, its colour from the instance, the speckled tile (🌿 SHADELOOK) on every face. */
export const BLOCK_SHADED = atlasUv(shadedBox(), [0, 0, 0, 0, 0, 0].map(() => TILE.speckle));
/**
 * A grass block: green top, dirt sides with a ragged green fringe, dirt bottom (its instance colour stays white).
 * 🌿 SHADELOOK: the sides and bottom take their colours from the picture (its fringe is pixel-ragged like the game's).
 */
export const GRASS_BLOCK = atlasUv(shadedBox(["#ffffff", "#ffffff", GRASS_TOP, "#ffffff", "#ffffff", "#ffffff"]), [TILE.grassSide, TILE.grassSide, TILE.grassTop, TILE.dirt, TILE.grassSide, TILE.grassSide]);
/** 🌿 SHADELOOK: a log: bark round the sides, rings on the ends (its colour from the instance: oak brown, birch white). */
export const LOG_BOX = atlasUv(shadedBox(), [TILE.bark, TILE.bark, TILE.rings, TILE.rings, TILE.bark, TILE.bark]);
/** The cube material: matte, lit by the sun, its face light in the vertex colours, the block pictures (🌿 SHADELOOK) as its map. */
export const blockMaterial = (extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true, map: blockAtlas(), ...extra });
/**
 * 🌿 SHADELOOK (J, 3 Dec: "I need the foliage to not looke like this"): leaves as in his game: a cut-out picture (you see
 * through the holes to the leaves behind), both sides drawn, a gentle drift in the wind; their shadows are leafy (three
 * draws the shadow through the same picture and cut-out).
 */
export const leafMaterial = (): THREE.MeshStandardMaterial =>
  sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, vertexColors: true, map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), "leaf");
/** 🌿 SHADELOOK: grass tufts and tall grass: cut-out blades that sway, the base still. */
export const tuftMaterial = (): THREE.MeshStandardMaterial =>
  sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: tuftTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), "plant");
/** 🌿 SHADELOOK: flowers: a green stem and leaves under a head in the flower's colour, swaying. */
export const flowerMaterial = (): THREE.MeshStandardMaterial =>
  sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: flowerTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), "plant", true);
/** Plant kinds drawn as flowers (the rest are tufts). */
export const FLOWERS = new Set(["poppy", "dandelion", "cornflower", "oxeye"]);
