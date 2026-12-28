/** Contour lines, sand, surf and the county line, drawn per screen pixel in the land's own shader: whole and even at any zoom. */
import type * as THREE from "three";
import { BEACH, DARK_MAP, depthColor, hexRgb, srgbToLinear, type Rgb } from "./palette.ts";
import { DETAIL_GLSL } from "./landDetail.ts";
import { CONTOUR_GLSL } from "./relief.ts";
import { SHORE_GLSL } from "./shore.ts";

type LandShader = Pick<THREE.WebGLProgramParametersWithUniforms, "uniforms" | "vertexShader" | "fragmentShader">;

export interface LandLineSwitches {
  /** 1 draws the contour lines, 0 leaves them out. */
  contours: { value: number };
  /** The same for the county line. */
  county: { value: number };
  /** How much of the close-up light and shade shows, 0 to 1. */
  detail?: { value: number };
  /** 1 for the dark map: a clean shore line, no sand or surf, and quiet lines. */
  dark?: { value: number };
}

const BORDER: Rgb = { r: 0.55, g: 0.9, b: 1 };
const SURF: Rgb = { r: 0.97, g: 1, b: 1 };
/** The sea bed's own colour at the depth it has just past the surf. */
const SHALLOW: Rgb = { r: 0, g: 0, b: 0 };
depthColor(22, SHALLOW);

const vec3 = (c: Rgb) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
/** The dark map mixes in linear light: its colours are too dark for the 2.2 power to be close enough. */
const linear = (hex: string) => {
  const c = hexRgb(hex);
  return `vec3(${[c.r, c.g, c.b].map((v) => srgbToLinear(v).toFixed(6)).join(", ")})`;
};
const PASSED = ["heightFt", "lineShade", "coastKm", "countyKm", "grade"].map((name) => ({ name, varying: `v${name[0]!.toUpperCase()}${name.slice(1)}` }));

/** Puts the lines into the land's shader. If Three.js ever renames the places they hook into, the shader is left as it was. */
export function patchLandShader(shader: LandShader, on: LandLineSwitches): boolean {
  const spots = [shader.vertexShader, shader.fragmentShader].every((s) => s.includes("#include <common>"));
  if (!spots || !shader.vertexShader.includes("#include <begin_vertex>") || !shader.fragmentShader.includes("#include <color_fragment>")) {
    return false;
  }
  shader.uniforms.contoursOn = on.contours;
  shader.uniforms.countyOn = on.county;
  shader.uniforms.detailOn = on.detail ?? { value: 0 };
  shader.uniforms.darkOn = on.dark ?? { value: 0 };
  const varyings = PASSED.map((p) => `varying float ${p.varying};`).join("\n") + "\nvarying vec2 vLandAt;";
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${PASSED.map((p) => `attribute float ${p.name};`).join("\n")}\n${varyings}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${PASSED.map((p) => `${p.varying} = ${p.name};`).join("\n")}\nvLandAt = position.xz;`);
  // Mixed in screen colours (the 2.2 power), as the land's own colours are.
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nuniform float contoursOn;\nuniform float countyOn;\nuniform float detailOn;\nuniform float darkOn;\n${varyings}\n${CONTOUR_GLSL}${SHORE_GLSL}${DETAIL_GLSL}`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  float strength = contoursOn * contourStrength(vHeightFt, fwidth(vHeightFt));
  bool strong = mod(floor(vHeightFt / 400.0 + 0.5) * 400.0, 1200.0) < 1.0;
  vec3 ink = min(vec3(1.0), (strong ? vec3(0.97, 0.98, 1.0) : vec3(0.09, 0.13, 0.19)) * vLineShade);
  float coastPx = length(vec2(dFdx(vCoastKm), dFdy(vCoastKm)));
  float countyPx = length(vec2(dFdx(vCountyKm), dFdy(vCountyKm)));
  float sand = 0.85 * sandStrength(vCoastKm);
  float shallow = shallowStrength(vCoastKm);
  float dim = countyDim(vCountyKm, vCoastKm, countyPx);
  float surf = vCountyKm > 0.0 ? surfStrength(vCoastKm, coastPx) : 0.0;
  float county = countyOn * (vHeightFt > 2500.0 ? 0.3 : 0.6) * countyLineStrength(vCountyKm, vCoastKm, countyPx);
  if (darkOn > 0.5) {
    vec3 night = mix(diffuseColor.rgb, ${linear(DARK_MAP.border)}, 0.4 * strength) * mix(1.0, dim, 0.4);
    night = mix(night, ${linear(DARK_MAP.border)}, 0.6 * county);
    diffuseColor.rgb = mix(${linear(DARK_MAP.sea)}, night, clamp(vCoastKm / max(coastPx, 0.00001) + 0.5, 0.0, 1.0));
  } else if (strength + sand + shallow + surf + county > 0.0 || dim < 1.0) {
    vec3 land = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    land = mix(land, min(vec3(1.0), ${vec3(BEACH)} * mix(1.0, vLineShade, 0.6)), sand);
    land = mix(land, ${vec3(SHALLOW)}, shallow);
    land = mix(land, ink, strength) * dim;
    land = mix(land, ${vec3(BORDER)}, county);
    land = mix(land, ${vec3(SURF)}, surf);
    diffuseColor.rgb = pow(land, vec3(2.2));
  }
  float unitsPerPx = max(length(dFdx(vLandAt)), length(dFdy(vLandAt)));
  if (detailOn > 0.0) diffuseColor.rgb *= landDetail(vLandAt.x, vLandAt.y, vGrade, unitsPerPx, detailOn * clamp(vCoastKm * 10.0, 0.0, 1.0));
}`,
    );
  return true;
}

export function addLandLines(material: THREE.Material, on: LandLineSwitches): void {
  material.onBeforeCompile = (shader) => {
    patchLandShader(shader, on);
  };
  material.customProgramCacheKey = () => "oc-land-lines";
}
