/**
 * 💎 LIGHTLAB: the sandbox's own materials, taught to take the traced light. Nothing is swapped: three.js's program for
 * each material gets a few lines, so colour, metal, bumps, leaves' holes and the wind all stay exactly as they are.
 *
 * Each does two jobs: in the first pass it writes where it is (`labPass` 1: its direction, distance and roughness); in the
 * picture it reads the light that was traced for that dot, on the side of the split that has it.
 */
import * as THREE from "three";

/** The layer the first pass draws: everything that takes the traced light. */
export const LAB_LAYER = 5;
/** One technique a lane: x light from all round, y reflections, z sun rays, w the workshop's light at all. */
export const LAB = {
  labPass: { value: 0 }, labSplit: { value: 0 }, labL: { value: new THREE.Vector4() }, labR: { value: new THREE.Vector4() },
  labBump: { value: new THREE.Vector2(1, 1) }, /** lamps and lava: left, right */ labLamp: { value: new THREE.Vector2() }, labLa: { value: null as THREE.Texture | null },
  labG: { value: null as THREE.Texture | null }, labGi: { value: null as THREE.Texture | null }, labSp: { value: null as THREE.Texture | null }, labSun: { value: null as THREE.Texture | null },
  labRes: { value: new THREE.Vector2(1, 1) }, labSmall: { value: new THREE.Vector2(1, 1) },
  labUp: { value: new THREE.Vector3() }, labDown: { value: new THREE.Vector3() }, labSunGain: { value: 1 },
};

const PARS = /* glsl */ `
uniform float labPass; uniform float labSplit; uniform vec4 labL; uniform vec4 labR; uniform vec2 labBump; uniform vec2 labLamp; uniform highp sampler2D labLa;
uniform highp sampler2D labG; uniform highp sampler2D labGi; uniform highp sampler2D labSp; uniform highp sampler2D labSun;
uniform vec2 labRes; uniform vec2 labSmall; uniform vec3 labUp; uniform vec3 labDown; uniform float labSunGain;
vec4 labF; float labAo = 1.0; float labSelf = 1.0;
vec2 labOct(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
vec3 labUnoct(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.xy -= t * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
/* the four traced dots round this one, by how much they are the same surface; alpha 0: none is */
vec4 labPick(highp sampler2D t, vec3 n, float z) {
  vec2 at = gl_FragCoord.xy / labRes * labSmall - 0.5, f = fract(at); ivec2 b = ivec2(floor(at)); vec3 sum = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 d = ivec2(i & 1, i >> 1), k = clamp(b + d, ivec2(0), ivec2(labSmall) - 1); vec2 m = mix(1.0 - f, f, vec2(d));
    vec4 g = texture2D(labG, (vec2(k) + 0.5) / labSmall); float e = (m.x * m.y + 0.002) * exp(-abs(g.z - z) / (0.02 + 0.02 * z)) * pow(max(dot(labUnoct(g.xy), n), 0.0), 12.0) * step(0.0001, g.z);
    sum += texelFetch(labSp == labSp ? t : t, k, 0).rgb * e; w += e;
  }
  return w > 1e-4 ? vec4(sum / w, 1.0) : vec4(0.0);
}`.replace("labSp == labSp ? t : t", "t");

/** A block's height picture (the bumps picture's alpha), walked dot by dot: pixels stand out as little steps. */
const PARALLAX_PARS = /* glsl */ `
vec2 labUv; vec2 labDx; vec2 labDy; vec3 labSide = vec3(0.0); float labTop = 1.0; mat3 labTbn;
float labH(ivec2 c, ivec2 n) { return texelFetch(normalMap, ((c % n) + n) % n, 0).a; }
void labWalk(float deep) {
  labUv = vNormalMapUv; labDx = dFdx(vNormalMapUv); labDy = dFdy(vNormalMapUv);
  labTbn = getTangentFrame(-vViewPosition, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), vNormalMapUv);
  if (deep <= 0.0) return;
  vec3 d = normalize(-vViewPosition) * labTbn; d.x /= dot(labTbn[0], labTbn[0]); d.y /= dot(labTbn[1], labTbn[1]);
  d = vec3(dot(normalize(-vViewPosition), normalize(labTbn[0])), dot(normalize(-vViewPosition), normalize(labTbn[1])), dot(normalize(-vViewPosition), labTbn[2]));
  if (d.z > -0.08) return;
  ivec2 n = textureSize(normalMap, 0); vec2 fn = vec2(n), dir = d.xy / -d.z * deep * fn, p = labUv * fn, inv = 1.0 / (abs(dir) + 1e-6); ivec2 c = ivec2(floor(p)), s = ivec2(sign(dir));
  vec2 t = mix(fract(p), 1.0 - fract(p), step(0.0, dir)) * inv; float z = 0.0; bool x = false;
  for (int i = 0; i < 40; i++) {
    float h = 1.0 - labH(c, n); if (z > h && i > 0) { labSide = x ? vec3(-float(s.x), 0.0, 0.0) : vec3(0.0, -float(s.y), 0.0); break; }
    float e = min(min(t.x, t.y), 1.0); if (e >= h) { z = max(z, h); labSide = vec3(0.0); break; }
    z = e; if (t.x < t.y) { c.x += s.x; t.x += inv.x; x = true; } else { c.y += s.y; t.y += inv.y; x = false; }
  }
  vec2 at = clamp(p + dir * z, vec2(c) + 0.02, vec2(c) + 0.98); labUv = at / fn; labTop = 1.0 - z; labAo = mix(0.5, 1.0, labH(c, n));
}
/* the little steps' own shadow from the sun (l: toward it, as the eye sees it) */
float labShade(vec3 l, float deep) {
  vec3 d = vec3(dot(l, normalize(labTbn[0])), dot(l, normalize(labTbn[1])), dot(l, labTbn[2])); if (d.z < 0.05 || deep <= 0.0) return 1.0;
  ivec2 n = textureSize(normalMap, 0); vec2 fn = vec2(n), dir = d.xy / d.z * deep * fn, p = labUv * fn, inv = 1.0 / (abs(dir) + 1e-6); ivec2 c = ivec2(floor(p)), s = ivec2(sign(dir)); vec2 t = mix(fract(p), 1.0 - fract(p), step(0.0, dir)) * inv;
  for (int i = 0; i < 14; i++) { float e = min(t.x, t.y); if (labTop + e >= 1.0) return 1.0; if (t.x < t.y) { c.x += s.x; t.x += inv.x; } else { c.y += s.y; t.y += inv.y; } if (labH(c, n) > labTop + e + 0.02) return 0.0; }
  return 1.0;
}`;

const done = new WeakSet<THREE.Material>();
const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
/** Can this material take the traced light? (three's own lit ones; drawn solid or cut out, or the water.) */
export function takes(m: THREE.Material, name: string): boolean {
  const s = m as THREE.MeshStandardMaterial & { isMeshLambertMaterial?: boolean };
  if (!s.isMeshStandardMaterial && !s.isMeshLambertMaterial) return false;
  return !m.transparent || /water/i.test(name);
}

export function patchMaterial(m: THREE.Material): void {
  if (done.has(m)) return;
  done.add(m);
  const s = m as THREE.MeshStandardMaterial, before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  /* the block world's fixed face light (top full, sides less) is a stand-in for real light: taken out under real light */
  const face = !!s.vertexColors, deep = /^lab_/.test(m.name) && s.normalMap ? (m.userData.labDeep as number | undefined) ?? 0.12 : 0;
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, LAB);
    let f = sh.fragmentShader;
    const put = (at: string, text: string) => { f = f.replace(`#include <${at}>`, text); };
    put("clipping_planes_pars_fragment", `#include <clipping_planes_pars_fragment>\n${PARS}${deep ? PARALLAX_PARS : ""}`);
    const side = `labF = gl_FragCoord.x > labSplit ? labR : labL;`;
    if (deep) {
      const again = (n: string) => (chunk[n] ?? "").replace(/texture2D\(\s*(\w+)\s*,\s*v\w+Uv\s*\)/g, "textureGrad( $1, labUv, labDx, labDy )");
      put("map_fragment", `${side} { float labK = labPass > 0.5 ? labBump.y : (gl_FragCoord.x > labSplit ? labBump.y : labBump.x); labWalk(labK * ${deep.toFixed(4)}); }\n${again("map_fragment")}`);
      for (const n of ["roughnessmap_fragment", "metalnessmap_fragment", "emissivemap_fragment"]) if (n !== "emissivemap_fragment") put(n, again(n));
      put("normal_fragment_maps", `${again("normal_fragment_maps")}\n if (dot(labSide, labSide) > 0.0) normal = normalize(labTbn * labSide + labTbn[2] * 0.15);`);
      put("emissivemap_fragment", `${again("emissivemap_fragment")}\n#include <lab_where>`);
    } else {
      put("map_fragment", `${side}\n#include <map_fragment>`);
      put("emissivemap_fragment", `#include <emissivemap_fragment>\n#include <lab_where>`);
    }
    if (face) put("color_fragment", `#include <color_fragment>
      #ifndef FLAT_SHADED
      if (labF.w > 0.5) { vec3 labA = abs(inverseTransformDirection(normalize(vNormal), viewMatrix)); float labY = inverseTransformDirection(normalize(vNormal), viewMatrix).y; diffuseColor.rgb /= labA.y > 0.6 ? (labY > 0.0 ? 1.0 : 0.5) : labA.x > labA.z ? 0.6 : 0.8; }
      #endif`);
    const rough = s.isMeshStandardMaterial ? "roughnessFactor" : "1.0";
    f = f.replace("#include <lab_where>", `vec3 labN = inverseTransformDirection(normal, viewMatrix); float labZ = vViewPosition.z;
      if (labPass > 0.5) { gl_FragColor = vec4(labOct(labN), labZ, ${rough}); return; }
      float labLit = labF.w > 0.5 && labF.z > 0.5 ? labPick(labSun, labN, labZ).r + (1.0 - labPick(labSun, labN, labZ).a) : 1.0;`);
    const begin = (chunk.lights_fragment_begin ?? "").replace("getDirectionalLightInfo( directionalLight, directLight );", `getDirectionalLightInfo( directionalLight, directLight );
        if ( labF.w > 0.5 ) { if ( UNROLLED_LOOP_INDEX == 0 ) { directLight.color *= labSunGain * labLit; ${deep ? `if (labBump.y > 0.0) directLight.color *= labShade(directLight.direction, labBump.y * ${deep.toFixed(4)});` : ""} } else directLight.color *= 0.0; }`);
    put("lights_fragment_begin", begin);
    put("lights_fragment_maps", `#include <lights_fragment_maps>
      if (labF.w > 0.5) {
        vec3 labSky = mix(labDown, labUp, labN.y * 0.5 + 0.5);
        #if defined( RE_IndirectDiffuse )
        { vec3 e = labSky; if (labF.x > 0.5) { vec4 g = labPick(labGi, labN, labZ); if (g.a > 0.0) e = g.rgb; } if ((gl_FragCoord.x > labSplit ? labLamp.y : labLamp.x) > 0.5) e += labPick(labLa, labN, labZ).rgb; e *= labAo;
          #ifdef STANDARD
            irradiance = vec3(0.0); iblIrradiance = PI * e;
          #else
            irradiance = PI * e; iblIrradiance = vec3(0.0);
          #endif
        #if defined( RE_IndirectSpecular ) && defined( STANDARD )
          if (labF.y > 0.5) { vec4 r = material.roughness < 0.72 ? labPick(labSp, labN, labZ) : vec4(0.0); vec3 soft = e; radiance = (r.a > 0.0 ? mix(r.rgb, soft, smoothstep(0.5, 0.7, material.roughness)) : material.roughness < 0.5 ? radiance : soft) * mix(1.0, labAo, 0.6); }
        #endif
        }
        #endif
      }`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `${key()}|lab${face ? "f" : ""}${deep ? deep.toFixed(4) : ""}`;
  m.needsUpdate = true;
}
