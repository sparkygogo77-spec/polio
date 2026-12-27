/** The OC map's water and cloud pictures, worked out as plain pixel data (no canvas). */
import * as THREE from "three";

export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** `pixel` is asked for each pixel with y counted from the TOP; the rows are stored bottom first, as WebGL reads them. */
function pixelTexture(
  size: number,
  pixel: (x: number, y: number) => readonly [number, number, number, number],
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = ((size - 1 - y) * size + x) * 4;
      const rgba = pixel(x, y);
      for (let c = 0; c < 4; c++) data[at + c] = Math.round(Math.min(255, Math.max(0, rgba[c]!)));
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  // A DataTexture starts out blocky and without mipmaps; these are the smooth settings an image texture has.
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createWaterNormalTexture(): THREE.DataTexture {
  const size = 256;
  const tex = pixelTexture(size, (x, y) => {
    const nx = (x / size) * Math.PI * 2;
    const ny = (y / size) * Math.PI * 2;
    const w1 = Math.sin(nx * 4 + ny * 2);
    const w2 = Math.cos(nx * 3 - ny * 5 + 1.2);
    const w3 = Math.sin(nx * 9 + ny * 7 + 0.4) * 0.45;
    const dx = Math.cos(nx * 4 + ny * 2) * 0.45 - Math.sin(nx * 3 - ny * 5 + 1.2) * 0.35;
    const dy = Math.cos(nx * 4 + ny * 2) * 0.25 + Math.sin(nx * 3 - ny * 5 + 1.2) * 0.42;
    const bump = (w1 + w2 + w3) * 0.14;
    return [128 + dx * 48 + bump * 18, 128 + dy * 48 + bump * 18, 255, 255];
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

export function createWaterAlbedoTexture(): THREE.DataTexture {
  const size = 256;
  const rgb = new Float32Array(size * size * 3);
  for (let i = 0; i < rgb.length; i += 3) rgb.set([8, 32, 54], i); // #082036
  const rng = seededRand(90210);
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 8 + rng() * 24;
    const h = 1.2 + rng() * 2.4;
    const [r, g, b, alpha] = rng() > 0.45 ? [56, 189, 248, 0.08] : [125, 211, 252, 0.045];
    // Soft-edged faint streak: a pixel the streak half covers takes half its tint.
    for (let py = Math.floor(y); py < Math.min(size, y + h); py++) {
      const coverY = Math.min(py + 1, y + h) - Math.max(py, y);
      for (let px = Math.floor(x); px < Math.min(size, x + w); px++) {
        const a = alpha! * coverY * (Math.min(px + 1, x + w) - Math.max(px, x));
        const at = (py * size + px) * 3;
        rgb[at] = rgb[at]! + (r! - rgb[at]!) * a;
        rgb[at + 1] = rgb[at + 1]! + (g! - rgb[at + 1]!) * a;
        rgb[at + 2] = rgb[at + 2]! + (b! - rgb[at + 2]!) * a;
      }
    }
  }
  const tex = pixelTexture(size, (x, y) => {
    const at = (y * size + x) * 3;
    return [rgb[at]!, rgb[at + 1]!, rgb[at + 2]!, 255];
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Distance through the puff (0 middle, 1 rim), then red, green, blue and alpha (0 to 1). */
const CLOUD_STOPS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0.0, 255, 255, 255, 0.92],
  [0.32, 242, 247, 255, 0.68],
  [0.68, 214, 226, 244, 0.24],
  [1.0, 200, 216, 240, 0.0],
];

export function createSoftCloudTexture(): THREE.DataTexture {
  const size = 128;
  const inner = size * 0.06;
  const outer = size * 0.5;
  const tex = pixelTexture(size, (x, y) => {
    const dist = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
    const t = Math.min(1, Math.max(0, (dist - inner) / (outer - inner)));
    const i = Math.max(1, CLOUD_STOPS.findIndex((s) => t <= s[0]));
    const a = CLOUD_STOPS[i - 1]!;
    const b = CLOUD_STOPS[i]!;
    const k = (t - a[0]) / (b[0] - a[0]);
    const mix = (c: 1 | 2 | 3 | 4) => a[c] + (b[c] - a[c]) * k;
    return [mix(1), mix(2), mix(3), mix(4) * 255];
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
