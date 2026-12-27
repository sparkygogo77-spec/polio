/** Breaks up the sea's repeating wave picture: two sizes of it, turned so they never line up, and calmer far away. */
import type * as THREE from "three";

type SeaShader = Pick<THREE.WebGLProgramParametersWithUniforms, "fragmentShader">;

/** The second copy is this much larger and turned by about 37 degrees: together they do not repeat on the map. */
export const SECOND_WAVE = { scale: 0.618, cos: 0.8, sin: 0.6 } as const;

/** Where the second copy reads the picture, for a place the first copy reads at u, v. */
export function secondWaveUv(u: number, v: number): [number, number] {
  const { scale, cos, sin } = SECOND_WAVE;
  return [(cos * u - sin * v) * scale + 0.37, (sin * u + cos * v) * scale + 0.19];
}

/** How much of the wave bumps is left at a distance from the camera: whole close up, a fifth in the wide view. */
export function waveFade(distance: number): number {
  const t = Math.min(1, Math.max(0, (distance - 30) / 110));
  return 1 - 0.8 * t * t * (3 - 2 * t);
}

const { scale, cos, sin } = SECOND_WAVE;
export const SEA_GLSL = `
vec2 secondWaveUv(vec2 at) {
  return vec2(${cos} * at.x - ${sin} * at.y, ${sin} * at.x + ${cos} * at.y) * ${scale} + vec2(0.37, 0.19);
}
float waveFade(float distance) {
  return 1.0 - 0.8 * smoothstep(30.0, 140.0, distance);
}
`;

const COLOR = "vec4 sampledDiffuseColor = texture2D( map, vMapUv );";
const BUMPS = "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;";

/** `chunks` are Three.js's own shader pieces. If they ever change, the sea is drawn as it was. */
export function patchSeaShader(shader: SeaShader, chunks: { map_fragment: string; normal_fragment_maps: string }): boolean {
  const spots = ["common", "map_fragment", "normal_fragment_maps"].every((name) => shader.fragmentShader.includes(`#include <${name}>`));
  if (!spots || !chunks.map_fragment.includes(COLOR) || !chunks.normal_fragment_maps.includes(BUMPS)) return false;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${SEA_GLSL}`)
    .replace("#include <map_fragment>", chunks.map_fragment.replace(COLOR, "vec4 sampledDiffuseColor = mix(texture2D( map, vMapUv ), texture2D( map, secondWaveUv(vMapUv) ), 0.5);"))
    .replace(
      "#include <normal_fragment_maps>",
      chunks.normal_fragment_maps.replace(
        BUMPS,
        `vec3 mapN = (texture2D( normalMap, vNormalMapUv ).xyz + texture2D( normalMap, secondWaveUv(vNormalMapUv) ).xyz) - 1.0;
	mapN.xy *= waveFade(length(vViewPosition));`,
      ),
    );
  return true;
}
