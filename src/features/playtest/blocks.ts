import * as THREE from "three";

/**
 * 🎮 PLAYFEEL (J, 30 Nov 2026: "gridded blocks have a visual glitch to them"). The cause: each block's border was a
 * 3-pixel line painted into a 64-pixel picture, read with nearest-pixel magnification and 4x anisotropy. Close up the
 * line's soft edge was blown up into stair steps; far off, and at a slant, the lines are thinner than a screen pixel,
 * so the picture's samples fell on and off them: the lines broke into dashes that crawl as you move.
 *
 * Now the line is worked out per pixel from the face's own coordinates, with its width measured in screen pixels
 * (`fwidth`): sharp up close, never thinner than a pixel, and where a block is so far that its lines would be under a
 * pixel they fade to their average colour instead of breaking up (the "pristine grid" way). The picture under it is
 * only the block's grain, so nothing in it can shimmer.
 */
export const BLOCK_LINE = 6 / 64;

/** A 16-pixel grain (the game's block size), nearest up close like the game, mipmapped far off. */
export function grainTexture(fill: string, seed = 11, spread = 0.06) {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  g.fillStyle = fill; g.fillRect(0, 0, 16, 16);
  /* The colour as painted (sRGB), not three's linear working copy, or the block comes out darker. */
  const base = new THREE.Color(fill).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
    const v = 1 - spread + rnd() * spread * 2;
    g.fillStyle = `rgb(${Math.round(Math.min(255, base.r * 255 * v))},${Math.round(Math.min(255, base.g * 255 * v))},${Math.round(Math.min(255, base.b * 255 * v))})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** A block's material: its grain plus border lines drawn per pixel (see above). `line` is the line's colour. */
export function blockMaterial(fill: string, line: string, seed = 11) {
  const mat = new THREE.MeshLambertMaterial({ map: grainTexture(fill, seed) });
  const lineColor = new THREE.Color(line);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.blockLine = { value: lineColor };
    sh.uniforms.blockLineWidth = { value: BLOCK_LINE };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 blockLine;\nuniform float blockLineWidth;")
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        /* Distance to the face's edge, 0 at the edge and 1 in the middle, and how much of it one pixel covers. */
        vec2 uv = vMapUv;
        vec2 d = fwidth(uv) * 2.0;
        vec2 g = 1.0 - abs(fract(uv) * 2.0 - 1.0);
        vec2 w = vec2(blockLineWidth);
        vec2 drawW = clamp(w, d, vec2(0.5));
        vec2 aa = d * 1.5;
        vec2 l = 1.0 - smoothstep(drawW - aa, drawW + aa, g); /* edges in order: reversed ones are undefined in GLSL */
        l *= clamp(w / drawW, 0.0, 1.0);
        l = mix(l, w, clamp(d * 2.0 - 1.0, 0.0, 1.0));
        float cover = mix(l.x, 1.0, l.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, blockLine, cover);
      }`);
  };
  /* One compiled program for every block material made here. */
  mat.customProgramCacheKey = () => "playfeel-block";
  mat.userData.blockLine = lineColor;
  return mat;
}
