/**
 * ✨ LIVE VFX STUDIO: pure multi-pass render pipeline definitions, deterministic particle physics,
 * and dynamic GLSL fragment shader generator. Zero DOM/WebGL imports so Node tests run directly.
 */

export type VfxPassId = "base" | "emission" | "distortion" | "bloom" | "composite";
export type VfxPresetId = "plasma-shockwave" | "arc-beam" | "ember-haze" | "holo-glitch";

export interface VfxParams {
  preset: VfxPresetId;
  pass: VfxPassId;
  emission: number;       // 0.2 .. 3.0
  bloomRadius: number;    // 0 .. 40 px
  warpStrength: number;   // 0 .. 1.0
  chromaticSplit: number; // 0 .. 14 px
  turbulence: number;     // 0 .. 2.0
  particleRate: number;   // 10 .. 220 / sec
  timeScale: number;      // 0.1 .. 2.0
}

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  heat0: number; // initial spawn heat (0.75..1.0) preserved over life
  heat: number;  // 0..1
}

export interface VfxShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  strength: number;
}

export interface VfxPassLesson {
  id: VfxPassId;
  step: number;
  label: string;
  shortLabel: string;
  whatYouSee: string;
  whyEnginesDoThis: string;
  glslSnippet: string;
}

export const VFX_PASSES: readonly VfxPassLesson[] = [
  {
    id: "base",
    step: 1,
    label: "Pass 1 · Base Masks & SDF Geometry",
    shortLabel: "1. Base Mask",
    whatYouSee: "Pure monochrome radial signed-distance shapes (cores, spark dots, shockwave rings) before any color or glow.",
    whyEnginesDoThis: "Every real-time VFX effect starts with cheap, mathematically crisp grayscale masks (0.0 to 1.0) so artists control shape separately from color.",
    glslSnippet: `float d = length(uv - center);\nfloat coreMask = 1.0 - smoothstep(0.0, radius, d);\nfloat ringMask = exp(-pow((d - waveR) * 28.0, 2.0));`,
  },
  {
    id: "emission",
    step: 2,
    label: "Pass 2 · HDR Emission & Blackbody Color Ramp",
    shortLabel: "2. HDR Emission",
    whatYouSee: "Grayscale masks mapped through a temperature ramp (white-hot core > 1.0 HDR → mid plasma color → cool tail).",
    whyEnginesDoThis: "Pushing pixel intensity above 1.0 (High Dynamic Range) tells the later Bloom pass WHICH hot pixels should spill light across the screen.",
    glslSnippet: `vec3 hdr = mix(coolColor, hotColor, mask) * uEmission;\n// Core pixels exceed 1.0 so bloom catches only the hottest core\nhdr += vec3(1.0) * pow(mask, 3.0) * uEmission;`,
  },
  {
    id: "distortion",
    step: 3,
    label: "Pass 3 · Shockwave & Heat-Haze UV Warp",
    shortLabel: "3. UV Warp",
    whatYouSee: "The background grid bends radially around expanding shockwaves and shimmers upward in hot air plumes.",
    whyEnginesDoThis: "Instead of drawing opaque rings, VFX artists offset background screen UVs along a normal/noise map to sell real air pressure and heat refraction.",
    glslSnippet: `vec2 dir = normalize(uv - waveCenter);\nvec2 warpUv = uv - dir * ringMask * uWarpStrength * 0.045;\nvec3 refractedBg = texture(uSceneTex, warpUv).rgb;`,
  },
  {
    id: "bloom",
    step: 4,
    label: "Pass 4 · Threshold Bloom + Chromatic Aberration",
    shortLabel: "4. Bloom + RGB",
    whatYouSee: "Only HDR highlights (> threshold) blur outward into soft optical glow while R/G/B channels split slightly across the shockwave edge.",
    whyEnginesDoThis: "Real camera lenses scatter intense light and refract red/blue wavelengths at slightly different angles — tiny amounts make digital VFX feel cinematic.",
    glslSnippet: `vec3 bright = max(hdr - vec3(0.85), 0.0);\nvec3 glow = gaussianBlur(bright, uBloomRadius);\nfloat r = sampleCh(uv + dir * uChroma); float b = sampleCh(uv - dir * uChroma);`,
  },
  {
    id: "composite",
    step: 5,
    label: "Pass 5 · ACES Filmic Final Composite",
    shortLabel: "5. Final Composite",
    whatYouSee: "Refracted scene + HDR plasma + additive sparks + bloom + subtle chromatic split compressed smoothly into display color.",
    whyEnginesDoThis: "ACES filmic tone-mapping gently desaturates ultra-bright cores toward white instead of clipping harshly into ugly neon blocks.",
    glslSnippet: `vec3 col = refractedBg + hdr + glow * 1.15;\n// ACES Filmic tone map\ncol = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);`,
  },
];

export const VFX_PRESETS: Record<VfxPresetId, { label: string; palette: [string, string, string]; defaults: Partial<VfxParams> }> = {
  "plasma-shockwave": {
    label: "Plasma Shockwave",
    palette: ["#ffffff", "#38bdf8", "#a855f7"],
    defaults: { emission: 1.9, bloomRadius: 24, warpStrength: 0.72, chromaticSplit: 7, turbulence: 0.75, particleRate: 95 },
  },
  "arc-beam": {
    label: "Energy Core & Arc",
    palette: ["#ffffff", "#67e8f9", "#2563eb"],
    defaults: { emission: 2.3, bloomRadius: 28, warpStrength: 0.45, chromaticSplit: 5, turbulence: 1.25, particleRate: 130 },
  },
  "ember-haze": {
    label: "Ember Fire & Heat Haze",
    palette: ["#fef08a", "#fb923c", "#dc2626"],
    defaults: { emission: 1.7, bloomRadius: 20, warpStrength: 0.65, chromaticSplit: 3, turbulence: 1.5, particleRate: 140 },
  },
  "holo-glitch": {
    label: "Hologram Glitch Scan",
    palette: ["#f0fdf4", "#34d399", "#ec4899"],
    defaults: { emission: 1.5, bloomRadius: 16, warpStrength: 0.55, chromaticSplit: 11, turbulence: 0.6, particleRate: 70 },
  },
};

export const DEFAULT_VFX_PARAMS: VfxParams = {
  preset: "plasma-shockwave",
  pass: "composite",
  emission: 1.9,
  bloomRadius: 24,
  warpStrength: 0.72,
  chromaticSplit: 7,
  turbulence: 0.75,
  particleRate: 95,
  timeScale: 1.0,
};

/** ACES Filmic scalar tone-mapper (Narkowicz approximation) for predictable HDR compression. */
export function acesToneMap(x: number): number {
  const v = Math.max(0, Number.isFinite(x) ? x : 0);
  return Math.max(0, Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)));
}

/** Deterministic PRNG step so particle simulation is unit-testable and smooth. */
export function nextRand(seed: { v: number }): number {
  seed.v = (seed.v * 1664525 + 1013904223) >>> 0;
  return seed.v / 4294967296;
}

export function limitEffects(particles: VfxParticle[], waves: VfxShockwave[]) {
  if (particles.length > 520) particles.splice(0, particles.length - 520);
  if (waves.length > 32) waves.splice(0, waves.length - 32);
}

export function spawnBurst(
  cx: number,
  cy: number,
  count: number,
  seed: { v: number },
  speedScale = 1,
): VfxParticle[] {
  const out: VfxParticle[] = [];
  if (![cx, cy, count, speedScale].every(Number.isFinite)) return out;
  for (let i = 0; i < count; i++) {
    const angle = nextRand(seed) * Math.PI * 2;
    const speed = (60 + nextRand(seed) * 210) * speedScale;
    const h0 = 0.75 + nextRand(seed) * 0.25;
    out.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: 0.55 + nextRand(seed) * 0.95,
      size: 2 + nextRand(seed) * 4.5,
      heat0: h0,
      heat: h0,
    });
  }
  return out;
}

/** Advances active particles and shockwaves by dt seconds with buoyancy/curl turbulence. */
export function stepVfxWorld(
  particles: VfxParticle[],
  waves: VfxShockwave[],
  dtRaw: number,
  params: VfxParams,
  timeSec: number,
): { particles: VfxParticle[]; waves: VfxShockwave[] } {
  if (!Number.isFinite(dtRaw) || dtRaw <= 0 || params?.timeScale === 0) return { particles, waves };
  params ??= DEFAULT_VFX_PARAMS;
  if (!Number.isFinite(timeSec)) timeSec = 0;
  const turbulence = Number.isFinite(params.turbulence) ? params.turbulence : DEFAULT_VFX_PARAMS.turbulence;
  const scale = Number.isFinite(params.timeScale) ? params.timeScale : 1;
  const dt = Math.min(0.05, dtRaw) * Math.max(0.05, Math.min(2.5, scale));
  const drag = Math.exp(-dt * 1.4);
  const buoyant = params.preset === "ember-haze" ? -120 : 0;

  const nextParticles: VfxParticle[] = [];
  for (const p of particles) {
    const age = p.age + dt;
    if (age >= p.life) continue;
    const curlX = Math.sin(p.y * 0.025 + timeSec * 3.1) * 90 * turbulence;
    const curlY = Math.cos(p.x * 0.025 - timeSec * 2.7) * 90 * turbulence + buoyant;
    const vx = (p.vx + curlX * dt) * drag;
    const vy = (p.vy + curlY * dt) * drag;
    nextParticles.push({
      x: p.x + vx * dt,
      y: p.y + vy * dt,
      vx,
      vy,
      age,
      life: p.life,
      size: p.size,
      heat0: p.heat0 ?? 1,
      heat: Math.max(0, (p.heat0 ?? 1) * (1 - age / p.life)),
    });
  }

  const nextWaves: VfxShockwave[] = [];
  for (const w of waves) {
    const radius = w.radius + 310 * dt;
    if (radius < w.maxRadius) {
      nextWaves.push({ ...w, radius, strength: Math.max(0, 1 - radius / w.maxRadius) });
    }
  }

  return { particles: nextParticles, waves: nextWaves };
}
