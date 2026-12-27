/** Contour lines drawn per screen pixel in the land's own shader, so they stay thin and whole at any zoom. */
import type * as THREE from "three";
import { CONTOUR_GLSL } from "./relief.ts";

type LandShader = Pick<THREE.WebGLProgramParametersWithUniforms, "uniforms" | "vertexShader" | "fragmentShader">;

/** Puts the lines into the land's shader. If Three.js ever renames the places they hook into, the shader is left as it was. */
export function patchLandShader(shader: LandShader, on: { value: number }): boolean {
  const spots = [shader.vertexShader, shader.fragmentShader].every((s) => s.includes("#include <common>"));
  if (!spots || !shader.vertexShader.includes("#include <begin_vertex>") || !shader.fragmentShader.includes("#include <color_fragment>")) {
    return false;
  }
  shader.uniforms.contoursOn = on;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float heightFt;\nattribute float lineShade;\nvarying float vHeightFt;\nvarying float vLineShade;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHeightFt = heightFt;\nvLineShade = lineShade;");
  // Mixed in screen colours (the 2.2 power), as the land's own colours are.
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nuniform float contoursOn;\nvarying float vHeightFt;\nvarying float vLineShade;\n${CONTOUR_GLSL}`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  float strength = contoursOn * contourStrength(vHeightFt, fwidth(vHeightFt));
  bool strong = mod(floor(vHeightFt / 400.0 + 0.5) * 400.0, 1200.0) < 1.0;
  vec3 ink = min(vec3(1.0), (strong ? vec3(0.97, 0.98, 1.0) : vec3(0.09, 0.13, 0.19)) * vLineShade);
  vec3 land = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  if (strength > 0.0) diffuseColor.rgb = pow(mix(land, ink, strength), vec3(2.2));
}`,
    );
  return true;
}

export function addContourLines(material: THREE.MeshStandardMaterial, on: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    patchLandShader(shader, on);
  };
  material.customProgramCacheKey = () => "oc-land-contours";
}
