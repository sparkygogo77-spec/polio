/**
 * 🔨 ANVIL: cube models with pixel textures, the way the game draws a block or a mob (J, 9 Dec: every mob is a cube model
 * with pixel textures): the anvil itself and the villager who stands by it. Every face is drawn 16 pixels to the block.
 */
import * as THREE from "three";

type Paint = (c: CanvasRenderingContext2D, w: number, h: number, face: Face) => void;
export type Face = "right" | "left" | "top" | "bottom" | "front" | "back";
const FACES: Face[] = ["right", "left", "top", "bottom", "front", "back"];

/** A steady speckle (the same on every load). */
const speck = (x: number, y: number, s: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); const f = (v: number) => Math.round(Math.max(0, Math.min(1, v * k)) * 255); const s = c.clone().convertLinearToSRGB(); return `rgb(${f(s.r)},${f(s.g)},${f(s.b)})`; };
/** A face filled with one colour, each pixel a touch lighter or darker. */
export const noisy = (hex: string, amount = 0.16, seed = 1): Paint => (c, w, h, face) => {
  const fs = seed + FACES.indexOf(face) * 13;
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { c.fillStyle = shade(hex, 1 + (speck(x, y, fs) - 0.5) * 2 * amount); c.fillRect(x, y, 1, 1); }
};

/** A box `w × h × d` pixels (16 to a block) with its lowest corner's middle at `at` (pixels), each face painted. */
export function pixelBox(w: number, h: number, d: number, at: [number, number, number], paint: Paint, grow = 0): THREE.Mesh {
  const size: Record<Face, [number, number]> = { right: [d, h], left: [d, h], top: [w, d], bottom: [w, d], front: [w, h], back: [w, h] };
  const mats = FACES.map((f) => {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = size[f];
    paint(cv.getContext("2d")!, cv.width, cv.height, f);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0 });
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry((w + grow * 2) / 16, (h + grow * 2) / 16, (d + grow * 2) / 16), mats);
  m.position.set(at[0] / 16, (at[1] + h / 2) / 16, at[2] / 16);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** The game's anvil, pixel for pixel in shape: foot, step, waist and the top (10 × 16 pixels, one block up). */
export function makeAnvil(): THREE.Group {
  const g = new THREE.Group();
  g.name = "anvil";
  const iron = noisy("#4b4b4b", 0.14, 3);
  const top: Paint = (c, w, h, face) => {
    noisy(face === "top" ? "#5a5a5a" : "#444444", 0.12, 9)(c, w, h, face);
    if (face === "top") { c.fillStyle = "#6f6f6f"; c.fillRect(0, 0, w, 1); c.fillRect(0, h - 1, w, 1); c.fillRect(0, 0, 1, h); c.fillRect(w - 1, 0, 1, h); c.fillStyle = "#3c3c3c"; for (const [x, y] of [[3, 4], [6, 10], [2, 12], [7, 6]]) c.fillRect(x!, y!, 1, 1); }
    else { c.fillStyle = "#5e5e5e"; c.fillRect(0, 0, w, 1); c.fillStyle = "#343434"; c.fillRect(0, h - 1, w, 1); }
  };
  const part = (name: string, m: THREE.Mesh) => { m.name = name; g.add(m); };
  part("anvil foot", pixelBox(12, 4, 12, [0, 0, 0], iron));
  part("anvil step", pixelBox(8, 1, 10, [0, 4, 0], iron));
  part("anvil waist", pixelBox(4, 5, 8, [0, 5, 0], iron));
  part("anvil top", pixelBox(10, 6, 16, [0, 10, 0], top));
  return g;
}

/** The villager: the game's shape (big head, long nose, robe, folded arms), painted in pixels. `userData.head` turns. */
export function makeVillager(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.Group();
  const SKIN = "#bd8b6d", ROBE = "#6b4a33", TRIM = "#4f3524", LEG = "#5a4a3c";
  const face: Paint = (c, w, h, f) => {
    noisy(SKIN, 0.06, 21)(c, w, h, f);
    if (f !== "front") return;
    c.fillStyle = "#4a2f20"; c.fillRect(1, 3, 6, 1); // one long brow
    c.fillStyle = "#f4f4f4"; c.fillRect(1, 4, 1, 1); c.fillRect(6, 4, 1, 1);
    c.fillStyle = "#2f7d3a"; c.fillRect(2, 4, 1, 1); c.fillRect(5, 4, 1, 1);
    c.fillStyle = "#8f5f48"; c.fillRect(2, 8, 4, 1);
  };
  const robe: Paint = (c, w, h, f) => {
    noisy(ROBE, 0.1, 31)(c, w, h, f);
    if (f === "top" || f === "bottom") return;
    c.fillStyle = TRIM; c.fillRect(0, h - 1, w, 1);
    if (f === "front") { c.fillStyle = TRIM; c.fillRect(Math.floor(w / 2) - 1, 0, 2, h); c.fillStyle = "#8b6a4c"; c.fillRect(Math.floor(w / 2) - 1, 2, 1, 1); c.fillRect(Math.floor(w / 2) - 1, 6, 1, 1); }
  };
  const sleeve: Paint = (c, w, h, f) => { noisy(ROBE, 0.1, 41)(c, w, h, f); };
  body.add(pixelBox(4, 12, 4, [-2, 0, 0], noisy(LEG, 0.1, 5)), pixelBox(4, 12, 4, [2, 0, 0], noisy(LEG, 0.1, 6)));
  body.add(pixelBox(8, 18, 6, [0, 6, 0], robe, 0.4));
  /* the folded arms: two sleeves down the sides, one across the front, tipped forward as in the game */
  const arms = new THREE.Group();
  arms.position.set(0, 22 / 16, 1 / 16); arms.rotation.x = -0.75;
  arms.add(pixelBox(4, 8, 4, [-6, -7, 0], sleeve), pixelBox(4, 8, 4, [6, -7, 0], sleeve), pixelBox(8, 4, 4, [0, -7, 0], noisy(SKIN, 0.06, 22)));
  body.add(arms);
  const head = new THREE.Group();
  head.position.y = 24 / 16;
  head.add(pixelBox(8, 10, 8, [0, 0, 0], face), pixelBox(2, 4, 2, [0, -1, 5], noisy("#a87658", 0.05, 8)));
  body.add(head);
  body.scale.setScalar(0.9375);
  g.add(body);
  g.userData.head = head; g.userData.arms = arms;
  return g;
}
