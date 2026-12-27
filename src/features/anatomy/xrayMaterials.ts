/**
 * Radiographic X-Ray shaders, per-system optical density profiles,
 * view-mode studio themes, and 3-axis CT/MRI slice plane indicator visuals.
 */
import * as THREE from "three";
import type {
  AnatomySliceState,
  AnatomySystem,
  AnatomyViewMode,
} from "./types.ts";

export interface XraySystemProfile {
  /** Base optical density in radiograph mode (higher = brighter interior attenuation like cortical bone). */
  xrayDensity: number;
  /** Fresnel exponent in radiograph mode (lower = broader bright edge glow; higher = thin glassy rim). */
  xrayRimPower: number;
  /** Base opacity in radiograph mode. */
  xrayOpacity: number;
  /** Blend factor from structure's anatomical color toward clinical radiograph blue-white core (0..1). */
  xrayCoreTintMix: number;
  /** Clinical radiograph core color to blend toward. */
  xrayCoreTintHex: number;
  /** Clinical radiograph Fresnel rim color. */
  xrayRimTintHex: number;
  /** Blend factor toward rim tint vs structure's own color (0..1). */
  xrayRimTintMix: number;
  /** Base opacity in Peel-Back anatomical dissection mode. */
  peelOpacity: number;
  /** Base opacity in Solid textbook mode. */
  solidOpacity: number;
  /** Base opacity in CT/MRI cross-section mode. */
  ctOpacity: number;
  /** Base emissive intensity in Solid/Peel mode. */
  baseEmissive: number;
  /** Base emissive intensity in CT/MRI contrast mode. */
  ctEmissive: number;
  /** Surface roughness in Solid/Peel PBR modes. */
  roughness: number;
  /** Surface metalness in Solid/Peel PBR modes. */
  metalness: number;
  /** Whether X-Ray mode should write depth (typically only opaque/high-density structures or false for glass X-ray). */
  xrayDepthWrite: boolean;
}

export const SYSTEM_XRAY_PROFILES: Record<AnatomySystem, XraySystemProfile> = {
  integumentary: {
    xrayDensity: 0.06,
    xrayRimPower: 2.55,
    xrayOpacity: 0.14,
    xrayCoreTintMix: 0.85,
    xrayCoreTintHex: 0x0e2540,
    xrayRimTintHex: 0x67d4f7,
    xrayRimTintMix: 0.86,
    peelOpacity: 0.86,
    solidOpacity: 0.28,
    ctOpacity: 0.14,
    baseEmissive: 0.05,
    ctEmissive: 0.07,
    roughness: 0.64,
    metalness: 0.04,
    xrayDepthWrite: false,
  },
  muscular: {
    xrayDensity: 0.10,
    xrayRimPower: 2.35,
    xrayOpacity: 0.22,
    xrayCoreTintMix: 0.78,
    xrayCoreTintHex: 0x163452,
    xrayRimTintHex: 0x67d4ff,
    xrayRimTintMix: 0.74,
    peelOpacity: 0.94,
    solidOpacity: 0.78,
    ctOpacity: 0.62,
    baseEmissive: 0.08,
    ctEmissive: 0.16,
    roughness: 0.56,
    metalness: 0.06,
    xrayDepthWrite: false,
  },
  skeletal: {
    xrayDensity: 0.58,
    xrayRimPower: 1.46,
    xrayOpacity: 0.90,
    xrayCoreTintMix: 0.80,
    xrayCoreTintHex: 0x94d2f9,
    xrayRimTintHex: 0xf4fcff,
    xrayRimTintMix: 0.92,
    peelOpacity: 1.0,
    solidOpacity: 0.96,
    ctOpacity: 0.98,
    baseEmissive: 0.11,
    ctEmissive: 0.36,
    roughness: 0.42,
    metalness: 0.08,
    xrayDepthWrite: true,
  },
  organ: {
    xrayDensity: 0.24,
    xrayRimPower: 1.95,
    xrayOpacity: 0.50,
    xrayCoreTintMix: 0.35,
    xrayCoreTintHex: 0x1a385a,
    xrayRimTintHex: 0xbde8ff,
    xrayRimTintMix: 0.42,
    peelOpacity: 0.92,
    solidOpacity: 0.78,
    ctOpacity: 0.86,
    baseEmissive: 0.15,
    ctEmissive: 0.24,
    roughness: 0.42,
    metalness: 0.08,
    xrayDepthWrite: false,
  },
  pulmonary: {
    xrayDensity: 0.34,
    xrayRimPower: 1.78,
    xrayOpacity: 0.76,
    xrayCoreTintMix: 0.28,
    xrayCoreTintHex: 0x1f3c66,
    xrayRimTintHex: 0xd8f3ff,
    xrayRimTintMix: 0.42,
    peelOpacity: 0.88,
    solidOpacity: 0.82,
    ctOpacity: 0.88,
    baseEmissive: 0.28,
    ctEmissive: 0.42,
    roughness: 0.36,
    metalness: 0.10,
    xrayDepthWrite: false,
  },
  arterial: {
    xrayDensity: 0.58,
    xrayRimPower: 1.45,
    xrayOpacity: 0.95,
    xrayCoreTintMix: 0.10,
    xrayCoreTintHex: 0xff4d6d,
    xrayRimTintHex: 0xffb3c1,
    xrayRimTintMix: 0.52,
    peelOpacity: 0.98,
    solidOpacity: 0.96,
    ctOpacity: 0.98,
    baseEmissive: 0.38,
    ctEmissive: 0.62,
    roughness: 0.26,
    metalness: 0.18,
    xrayDepthWrite: true,
  },
  venous: {
    xrayDensity: 0.52,
    xrayRimPower: 1.52,
    xrayOpacity: 0.92,
    xrayCoreTintMix: 0.14,
    xrayCoreTintHex: 0x38bdf8,
    xrayRimTintHex: 0xbae6fd,
    xrayRimTintMix: 0.54,
    peelOpacity: 0.96,
    solidOpacity: 0.94,
    ctOpacity: 0.96,
    baseEmissive: 0.34,
    ctEmissive: 0.56,
    roughness: 0.28,
    metalness: 0.16,
    xrayDepthWrite: true,
  },
  lymphatic: {
    xrayDensity: 0.52,
    xrayRimPower: 1.52,
    xrayOpacity: 0.90,
    xrayCoreTintMix: 0.12,
    xrayCoreTintHex: 0x4ade80,
    xrayRimTintHex: 0xd9f99d,
    xrayRimTintMix: 0.58,
    peelOpacity: 0.94,
    solidOpacity: 0.92,
    ctOpacity: 0.95,
    baseEmissive: 0.44,
    ctEmissive: 0.60,
    roughness: 0.28,
    metalness: 0.12,
    xrayDepthWrite: false,
  },
  cns: {
    xrayDensity: 0.52,
    xrayRimPower: 1.50,
    xrayOpacity: 0.94,
    xrayCoreTintMix: 0.10,
    xrayCoreTintHex: 0xf59e0b,
    xrayRimTintHex: 0xfef08a,
    xrayRimTintMix: 0.58,
    peelOpacity: 0.98,
    solidOpacity: 0.96,
    ctOpacity: 0.98,
    baseEmissive: 0.46,
    ctEmissive: 0.68,
    roughness: 0.30,
    metalness: 0.14,
    xrayDepthWrite: true,
  },
  peripheral: {
    xrayDensity: 0.54,
    xrayRimPower: 1.48,
    xrayOpacity: 0.94,
    xrayCoreTintMix: 0.10,
    xrayCoreTintHex: 0xeab308,
    xrayRimTintHex: 0xfef9c3,
    xrayRimTintMix: 0.58,
    peelOpacity: 0.96,
    solidOpacity: 0.94,
    ctOpacity: 0.96,
    baseEmissive: 0.48,
    ctEmissive: 0.64,
    roughness: 0.28,
    metalness: 0.16,
    xrayDepthWrite: true,
  },
  autonomic: {
    xrayDensity: 0.54,
    xrayRimPower: 1.50,
    xrayOpacity: 0.92,
    xrayCoreTintMix: 0.12,
    xrayCoreTintHex: 0x10b981,
    xrayRimTintHex: 0xa7f3d0,
    xrayRimTintMix: 0.56,
    peelOpacity: 0.95,
    solidOpacity: 0.93,
    ctOpacity: 0.95,
    baseEmissive: 0.48,
    ctEmissive: 0.64,
    roughness: 0.28,
    metalness: 0.16,
    xrayDepthWrite: true,
  },
};

export interface SoloSystemTuning {
  /** Multiplier on base opacity when this system is viewed alone. */
  opacityMult: number;
  /** Minimum opacity floor so thin isolated vessels/nerves stay clearly visible. */
  minOpacity: number;
  /** Extra emissive glow added when this system is isolated. */
  emissiveAdd: number;
  /** Multiplier on X-Ray optical density when this system is isolated. */
  densityMult: number;
  /** Multiplier on X-Ray Fresnel rim exponent (< 1 broadens glowing rim for delicate trees). */
  rimPowerMult: number;
  /** Multiplier on the faint outer silhouette shell opacity when soloed. */
  shellOpacityMult: number;
  /** Light added to the front of the part in X-Ray, not only its rim: thin tubes show little rim. */
  bodyLift: number;
}

export const SOLO_SYSTEM_TUNING: Record<AnatomySystem, SoloSystemTuning> = {
  integumentary: {
    opacityMult: 1.55,
    minOpacity: 0.34,
    emissiveAdd: 0.14,
    densityMult: 1.9,
    rimPowerMult: 0.84,
    shellOpacityMult: 0.25,
    bodyLift: 0.12,
  },
  muscular: {
    opacityMult: 1.38,
    minOpacity: 0.52,
    emissiveAdd: 0.20,
    densityMult: 2.1,
    rimPowerMult: 0.82,
    shellOpacityMult: 0.38,
    bodyLift: 0.35,
  },
  skeletal: {
    opacityMult: 1.08,
    minOpacity: 0.90,
    emissiveAdd: 0.16,
    densityMult: 1.18,
    rimPowerMult: 0.88,
    shellOpacityMult: 0.42,
    bodyLift: 0.3,
  },
  arterial: {
    opacityMult: 1.06,
    minOpacity: 0.94,
    emissiveAdd: 0.24,
    densityMult: 1.16,
    rimPowerMult: 0.86,
    shellOpacityMult: 0.46,
    bodyLift: 0.5,
  },
  venous: {
    opacityMult: 1.08,
    minOpacity: 0.92,
    emissiveAdd: 0.26,
    densityMult: 1.22,
    rimPowerMult: 0.85,
    shellOpacityMult: 0.46,
    bodyLift: 0.5,
  },
  pulmonary: {
    opacityMult: 1.18,
    minOpacity: 0.82,
    emissiveAdd: 0.24,
    densityMult: 1.28,
    rimPowerMult: 0.86,
    shellOpacityMult: 0.44,
    bodyLift: 0.35,
  },
  organ: {
    opacityMult: 1.32,
    minOpacity: 0.72,
    emissiveAdd: 0.22,
    densityMult: 1.48,
    rimPowerMult: 0.85,
    shellOpacityMult: 0.42,
    bodyLift: 0.35,
  },
  lymphatic: {
    opacityMult: 1.16,
    minOpacity: 0.92,
    emissiveAdd: 0.34,
    densityMult: 1.38,
    rimPowerMult: 0.80,
    shellOpacityMult: 0.48,
    bodyLift: 0.5,
  },
  cns: {
    opacityMult: 1.08,
    minOpacity: 0.96,
    emissiveAdd: 0.30,
    densityMult: 1.26,
    rimPowerMult: 0.82,
    shellOpacityMult: 0.44,
    bodyLift: 0.45,
  },
  peripheral: {
    opacityMult: 1.10,
    minOpacity: 0.94,
    emissiveAdd: 0.34,
    densityMult: 1.32,
    rimPowerMult: 0.78,
    shellOpacityMult: 0.48,
    bodyLift: 0.5,
  },
  autonomic: {
    opacityMult: 1.12,
    minOpacity: 0.95,
    emissiveAdd: 0.36,
    densityMult: 1.38,
    rimPowerMult: 0.76,
    shellOpacityMult: 0.48,
    bodyLift: 0.5,
  },
};

export function getSoloSystemTuning(system: AnatomySystem): SoloSystemTuning {
  return SOLO_SYSTEM_TUNING[system] ?? SOLO_SYSTEM_TUNING.organ;
}

export interface ViewModeTheme {
  background: number;
  fog: number;
  exposure: number;
  hemiIntensity: number;
  keyIntensity: number;
  fillIntensity: number;
  rimCyanIntensity: number;
  rimRoseIntensity: number;
  floorAccentColor: number;
  floorBaseOpacity: number;
}

export const VIEW_MODE_THEMES: Record<AnatomyViewMode, ViewModeTheme> = {
  xray: {
    background: 0x040914,
    fog: 0x040914,
    exposure: 1.18,
    hemiIntensity: 0.72,
    keyIntensity: 1.25,
    fillIntensity: 0.48,
    rimCyanIntensity: 1.65,
    rimRoseIntensity: 0.72,
    floorAccentColor: 0x38bdf8,
    floorBaseOpacity: 0.76,
  },
  ct_slice: {
    background: 0x05070e,
    fog: 0x05070e,
    exposure: 1.20,
    hemiIntensity: 0.95,
    keyIntensity: 1.48,
    fillIntensity: 0.68,
    rimCyanIntensity: 1.45,
    rimRoseIntensity: 0.85,
    floorAccentColor: 0x22d3ee,
    floorBaseOpacity: 0.82,
  },
  peel: {
    background: 0x0b1220,
    fog: 0x0b1220,
    exposure: 1.16,
    hemiIntensity: 1.05,
    keyIntensity: 1.72,
    fillIntensity: 0.78,
    rimCyanIntensity: 0.92,
    rimRoseIntensity: 0.74,
    floorAccentColor: 0x60a5fa,
    floorBaseOpacity: 0.74,
  },
  solid: {
    background: 0x09101d,
    fog: 0x09101d,
    exposure: 1.18,
    hemiIntensity: 1.02,
    keyIntensity: 1.68,
    fillIntensity: 0.74,
    rimCyanIntensity: 1.18,
    rimRoseIntensity: 0.86,
    floorAccentColor: 0x38bdf8,
    floorBaseOpacity: 0.76,
  },
  wireframe: {
    background: 0x040812,
    fog: 0x040812,
    exposure: 1.22,
    hemiIntensity: 0.65,
    keyIntensity: 1.10,
    fillIntensity: 0.55,
    rimCyanIntensity: 1.55,
    rimRoseIntensity: 0.95,
    floorAccentColor: 0x38bdf8,
    floorBaseOpacity: 0.72,
  },
};

const RADIOGRAPH_VERTEX_SHADER = /* glsl */ `
  #include <common>
  #include <clipping_planes_pars_vertex>
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }
`;

const RADIOGRAPH_FRAGMENT_SHADER = /* glsl */ `
  #include <clipping_planes_pars_fragment>
  uniform vec3 uColorCore;
  uniform vec3 uColorRim;
  uniform vec3 uHighlightColor;
  uniform float uHighlightMix;
  uniform float uOpacity;
  uniform float uRimPower;
  uniform float uDensity;
  uniform float uEmissiveBoost;
  uniform float uBodyLift;
  uniform float uSliceEnabled;
  uniform vec3 uSlicePlanes;
  uniform vec3 uSliceActiveMask;
  uniform vec3 uSliceEdgeColor;

  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  void main() {
    #include <clipping_planes_fragment>

    vec3 n = normalize(vNormalView);
    if (!gl_FrontFacing) {
      n = -n;
    }
    float ndv = abs(dot(n, normalize(vViewDir)));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), uRimPower);

    /* Radiograph absorption: dense cortical bone holds crisp bright fill + glowing edge;
       low-density soft tissues stay translucent glass veils with delicate rim contours. */
    float atten = clamp(uDensity * (0.55 + 0.45 * ndv) + fresnel * (0.85 + 0.35 * uDensity), 0.0, 1.35);
    vec3 baseCol = mix(uColorCore, uColorRim, clamp(fresnel * 0.92 + uDensity * 0.22, 0.0, 1.0));
    vec3 col = mix(baseCol, uHighlightColor, clamp(uHighlightMix, 0.0, 1.0));
    col *= (0.78 + atten * 0.42 + uEmissiveBoost * 0.65 + uBodyLift * 0.6);

    /* Subtle cross-section contour glow right along active CT/MRI cut planes. */
    float sliceEdge = 0.0;
    if (uSliceEnabled > 0.5) {
      if (uSliceActiveMask.y > 0.5) {
        float dy = abs(uSlicePlanes.y - vWorldPos.y);
        sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.010, dy));
      }
      if (uSliceActiveMask.x > 0.5) {
        float dx = abs(uSlicePlanes.x - vWorldPos.x);
        sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.010, dx));
      }
      if (uSliceActiveMask.z > 0.5) {
        float dz = abs(uSlicePlanes.z - vWorldPos.z);
        sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.010, dz));
      }
      col = mix(col, uSliceEdgeColor * 1.45, sliceEdge * 0.82);
    }

    float alpha = clamp((uDensity * 0.52 + uBodyLift + fresnel * 0.94 + sliceEdge * 0.55) * uOpacity, 0.0, 0.98);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createRadiographStructureMaterial(
  baseColor: THREE.Color,
  profile: XraySystemProfile,
  opts?: { isBoneLandmark?: boolean }
): THREE.ShaderMaterial {
  const effectiveProfile = opts?.isBoneLandmark
    ? SYSTEM_XRAY_PROFILES.skeletal
    : profile;

  const coreColor = baseColor
    .clone()
    .lerp(
      new THREE.Color(effectiveProfile.xrayCoreTintHex),
      effectiveProfile.xrayCoreTintMix
    );
  const rimColor = baseColor
    .clone()
    .lerp(
      new THREE.Color(effectiveProfile.xrayRimTintHex),
      effectiveProfile.xrayRimTintMix
    );

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: effectiveProfile.xrayDepthWrite,
    side: THREE.FrontSide,
    clipping: true,
    uniforms: {
      uColorCore: { value: coreColor },
      uColorRim: { value: rimColor },
      uHighlightColor: { value: new THREE.Color(0xffffff) },
      uHighlightMix: { value: 0.0 },
      uOpacity: { value: effectiveProfile.xrayOpacity },
      uRimPower: { value: effectiveProfile.xrayRimPower },
      uDensity: { value: effectiveProfile.xrayDensity },
      uEmissiveBoost: { value: 0.0 },
      uBodyLift: { value: 0.0 },
      uSliceEnabled: { value: 0.0 },
      uSlicePlanes: { value: new THREE.Vector3(0.45, 1.80, 0.22) },
      uSliceActiveMask: { value: new THREE.Vector3(0, 0, 0) },
      uSliceEdgeColor: { value: new THREE.Color(0x7dd3fc) },
    },
    vertexShader: RADIOGRAPH_VERTEX_SHADER,
    fragmentShader: RADIOGRAPH_FRAGMENT_SHADER,
  });
}

/**
 * Translucent Fresnel X-Ray body shell material with full Three.js local clipping support.
 */
export function createXrayBodyShellMaterial(opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    clipping: true,
    uniforms: {
      uColorCore: { value: new THREE.Color(0x0c223d) },
      uColorRim: { value: new THREE.Color(0x67d2ff) },
      uOpacity: { value: opacity },
      uSliceEnabled: { value: 0.0 },
      uSlicePlanes: { value: new THREE.Vector3(0.45, 1.80, 0.22) },
      uSliceActiveMask: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: RADIOGRAPH_VERTEX_SHADER,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform vec3 uColorCore;
      uniform vec3 uColorRim;
      uniform float uOpacity;
      uniform float uSliceEnabled;
      uniform vec3 uSlicePlanes;
      uniform vec3 uSliceActiveMask;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        #include <clipping_planes_fragment>
        vec3 n = normalize(vNormalView);
        if (!gl_FrontFacing) n = -n;
        float ndv = abs(dot(n, normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.35);
        vec3 color = mix(uColorCore, uColorRim, fresnel);
        float sliceEdge = 0.0;
        if (uSliceEnabled > 0.5) {
          if (uSliceActiveMask.y > 0.5) {
            sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.008, abs(uSlicePlanes.y - vWorldPos.y)));
          }
          if (uSliceActiveMask.x > 0.5) {
            sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.008, abs(uSlicePlanes.x - vWorldPos.x)));
          }
          if (uSliceActiveMask.z > 0.5) {
            sliceEdge = max(sliceEdge, 1.0 - smoothstep(0.0, 0.008, abs(uSlicePlanes.z - vWorldPos.z)));
          }
          color = mix(color, vec3(0.49, 0.88, 1.0), sliceEdge * 0.85);
        }
        float alpha = clamp((0.10 + fresnel * 0.90) * (uOpacity * 2.05) + sliceEdge * 0.32, 0.0, 0.72);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

interface AxisIndicator {
  group: THREE.Group;
  fillMat: THREE.MeshBasicMaterial;
  borderMat: THREE.LineBasicMaterial;
  gridMat: THREE.LineBasicMaterial;
  ringMat?: THREE.MeshBasicMaterial;
}

function buildAxisIndicator(opts: {
  width: number;
  height: number;
  color: number;
  gridDivisionsX: number;
  gridDivisionsY: number;
  withCenterRing?: boolean;
}): AxisIndicator {
  const group = new THREE.Group();
  const hw = opts.width * 0.5;
  const hh = opts.height * 0.5;

  /* Translucent slice fill sheet. */
  const fillGeo = new THREE.PlaneGeometry(opts.width, opts.height);
  const fillMat = new THREE.MeshBasicMaterial({
    color: opts.color,
    transparent: true,
    opacity: 0.065,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.renderOrder = 7;
  group.add(fillMesh);

  /* Crisp outer glowing frame + corner bracket ticks. */
  const b = Math.min(opts.width, opts.height) * 0.12;
  const borderVerts = new Float32Array([
    -hw, -hh, 0, hw, -hh, 0,
    hw, -hh, 0, hw, hh, 0,
    hw, hh, 0, -hw, hh, 0,
    -hw, hh, 0, -hw, -hh, 0,
    /* Corner tick accents slightly proud of frame. */
    -hw - 0.015, -hh, 0, -hw + b, -hh, 0,
    hw + 0.015, -hh, 0, hw - b, -hh, 0,
    -hw - 0.015, hh, 0, -hw + b, hh, 0,
    hw + 0.015, hh, 0, hw - b, hh, 0,
  ]);
  const borderGeo = new THREE.BufferGeometry();
  borderGeo.setAttribute("position", new THREE.BufferAttribute(borderVerts, 3));
  const borderMat = new THREE.LineBasicMaterial({
    color: opts.color,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const borderLines = new THREE.LineSegments(borderGeo, borderMat);
  borderLines.renderOrder = 8;
  group.add(borderLines);

  /* Subtle internal medical scan grid lines. */
  const gridCoords: number[] = [];
  for (let i = 1; i < opts.gridDivisionsX; i++) {
    const x = -hw + (opts.width * i) / opts.gridDivisionsX;
    gridCoords.push(x, -hh, 0, x, hh, 0);
  }
  for (let j = 1; j < opts.gridDivisionsY; j++) {
    const y = -hh + (opts.height * j) / opts.gridDivisionsY;
    gridCoords.push(-hw, y, 0, hw, y, 0);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(gridCoords), 3)
  );
  const gridMat = new THREE.LineBasicMaterial({
    color: opts.color,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const gridLines = new THREE.LineSegments(gridGeo, gridMat);
  gridLines.renderOrder = 7;
  group.add(gridLines);

  let ringMat: THREE.MeshBasicMaterial | undefined;
  if (opts.withCenterRing) {
    /* Subtle anatomical cross-section elliptical reticle ring for Axial CT slices. */
    const ringGeo = new THREE.RingGeometry(0.195, 0.204, 64);
    ringGeo.scale(1.18, 0.72, 1);
    ringMat = new THREE.MeshBasicMaterial({
      color: opts.color,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.renderOrder = 8;
    group.add(ringMesh);
  }

  return { group, fillMat, borderMat, gridMat, ringMat };
}

/**
 * Visual overlay rig showing glowing Axial (Y), Sagittal (X), and Coronal (Z)
 * CT/MRI cross-section planes in real anatomical coordinates.
 */
export class SliceIndicatorRig {
  public readonly root = new THREE.Group();
  private readonly axial: AxisIndicator;
  private readonly sagittal: AxisIndicator;
  private readonly coronal: AxisIndicator;

  constructor() {
    this.root.name = "ct_slice_indicators";
    this.root.visible = false;

    /* Axial plane (XZ horizontal slice at y = axialY) — diagnostic cyan. */
    this.axial = buildAxisIndicator({
      width: 0.92,
      height: 0.44,
      color: 0x38bdf8,
      gridDivisionsX: 8,
      gridDivisionsY: 4,
      withCenterRing: true,
    });
    this.axial.group.rotation.x = -Math.PI / 2;
    this.root.add(this.axial.group);

    /* Sagittal plane (YZ vertical slice at x = sagittalX) — diagnostic amber. */
    this.sagittal = buildAxisIndicator({
      width: 0.44,
      height: 1.82,
      color: 0xf59e0b,
      gridDivisionsX: 4,
      gridDivisionsY: 12,
    });
    this.sagittal.group.rotation.y = Math.PI / 2;
    this.sagittal.group.position.y = 0.89;
    this.root.add(this.sagittal.group);

    /* Coronal plane (XY frontal slice at z = coronalZ) — clinical teal-violet. */
    this.coronal = buildAxisIndicator({
      width: 0.92,
      height: 1.82,
      color: 0x2dd4bf,
      gridDivisionsX: 8,
      gridDivisionsY: 12,
    });
    this.coronal.group.position.y = 0.89;
    this.root.add(this.coronal.group);
  }

  public update(
    slice: AnatomySliceState,
    viewMode: AnatomyViewMode,
    elapsedSec: number
  ): { axialActive: boolean; sagittalActive: boolean; coronalActive: boolean } {
    if (!slice.enabled) {
      this.root.visible = false;
      return { axialActive: false, sagittalActive: false, coronalActive: false };
    }

    this.root.visible = true;
    const isCtMode = viewMode === "ct_slice";
    const pulse = 0.88 + 0.12 * Math.sin(elapsedSec * 3.4);
    const emphasis = isCtMode ? 1.25 : 0.92;

    const axialActive = slice.axialY <= 1.765 && slice.axialY >= -0.02;
    const sagittalActive = slice.sagittalX <= 0.415 && slice.sagittalX >= -0.42;
    const coronalActive = slice.coronalZ <= 0.195 && slice.coronalZ >= -0.20;
    const anyCutting = axialActive || sagittalActive || coronalActive;

    /* Position each plane indicator at its exact world-space cut coordinate. */
    this.axial.group.position.set(0, slice.axialY, 0);
    this.sagittal.group.position.set(slice.sagittalX, 0.89, 0);
    this.coronal.group.position.set(0, 0.89, slice.coronalZ);

    /* Show each indicator when actively cutting through the body, or show Axial reference when CT mode is enabled. */
    this.axial.group.visible = axialActive || (isCtMode && !anyCutting);
    this.sagittal.group.visible = sagittalActive;
    this.coronal.group.visible = coronalActive;

    const applyOpacity = (ind: AxisIndicator, mult: number): void => {
      ind.fillMat.opacity = 0.055 * mult * emphasis;
      ind.borderMat.opacity = Math.min(0.95, 0.72 * mult * emphasis * pulse);
      ind.gridMat.opacity = 0.20 * mult * emphasis;
      if (ind.ringMat) {
        ind.ringMat.opacity = Math.min(0.88, 0.56 * mult * emphasis * pulse);
      }
    };

    applyOpacity(this.axial, 1.0);
    applyOpacity(this.sagittal, 0.94);
    applyOpacity(this.coronal, 0.92);

    return { axialActive, sagittalActive, coronalActive };
  }

  public dispose(): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (obj.geometry && !geos.has(obj.geometry)) {
          geos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const arr = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of arr) {
          if (m && !mats.has(m)) {
            mats.add(m);
            m.dispose();
          }
        }
      }
    });
  }
}
