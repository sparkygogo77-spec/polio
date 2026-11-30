import * as THREE from "three";
import { SUN_DIR } from "@/features/models/engine/sun";

/**
 * 🎮 PLAYFEEL (J, 30 Nov 2026: "can you make my environment more realistic i feel like im missing a lot of the
 * feeling"). Play stood in the Builder's black: no sky, and fog greyed the far ground into a hard edge against it.
 * His pack (Complementary Unbound + Lantern Ring) draws a deep blue sky that pales to a bright horizon, a warm glow
 * round the sun, distance melting into that horizon, and clouds. A world look is that sky, the fog matched to its
 * horizon, the light's time of day, and (or not) the game's blocky clouds. J picks the looks in a round; the menu keeps
 * them all to try.
 */
export type WorldLookId = "clear" | "golden" | "clouds" | "soft" | "builder";
export type WorldLook = {
  id: WorldLookId; label: string;
  /** Sky straight up, at the horizon, and below it (the far ground's haze). sRGB hex. */
  zenith: string; horizon: string; below: string;
  /** The glow round the sun: colour and strength (0 none). */
  glow: string; glowI: number;
  /** The light's time of day for the shader pack's colours: 0 morning/evening, 1 noon. */
  time: number;
  /** The game's blocky clouds at 192 up. */
  clouds: boolean;
  /** Fog distance as a part of the render distance (1 = the pack's). */
  fogFar: number;
};

export const WORLD_LOOKS: WorldLook[] = [
  { id: "clear", label: "Clear day", zenith: "#3f6fd8", horizon: "#b9d3f2", below: "#8fa9c8", glow: "#fff3d6", glowI: 0.55, time: 1, clouds: false, fogFar: 1 },
  { id: "golden", label: "Golden hour", zenith: "#41509a", horizon: "#f2b483", below: "#a07c6c", glow: "#ffb46a", glowI: 1.1, time: 0, clouds: false, fogFar: 0.9 },
  { id: "clouds", label: "Day with clouds", zenith: "#3b69d2", horizon: "#c3d8f0", below: "#90a8c4", glow: "#fff3d6", glowI: 0.5, time: 1, clouds: true, fogFar: 1 },
  { id: "soft", label: "Soft overcast", zenith: "#7d8da6", horizon: "#c9d0da", below: "#a3abb8", glow: "#ffffff", glowI: 0.15, time: 1, clouds: true, fogFar: 0.7 },
  { id: "builder", label: "Builder (no sky)", zenith: "#000000", horizon: "#000000", below: "#000000", glow: "#000000", glowI: 0, time: 1, clouds: false, fogFar: 1 },
];
export const DEFAULT_LOOK: WorldLookId = "clouds";
const KEEP = "polio.playtest.world.v1";

export function keptLook(): WorldLookId {
  try { const k = localStorage.getItem(KEEP) as WorldLookId | null; if (k && WORLD_LOOKS.some((l) => l.id === k)) return k; } catch { /* private window */ }
  return DEFAULT_LOOK;
}
export function keepLook(id: WorldLookId) {
  try { localStorage.setItem(KEEP, id); } catch { /* private window */ }
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; /* on the far plane: behind everything */
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 below; uniform vec3 glow; uniform float glowI;
uniform vec3 sunDir; uniform float night;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  /* Above: horizon to zenith on a curve that keeps the bright band low; below: into the haze. */
  vec3 c = h >= 0.0 ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.45)) : mix(horizon, below, clamp(-h * 4.0, 0.0, 1.0));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  c += glow * glowI * (pow(s, 8.0) * 0.6 + pow(s, 64.0) * 0.8);
  c = mix(c, vec3(0.0), night);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** A 32×32 field of cloud cells (the game's clouds are 12-block cells): white where a smoothed noise is high. */
function cloudTexture() {
  const n = 32, c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  let s = 91;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const raw = Array.from({ length: n * n }, () => rnd());
  const at = (x: number, y: number) => raw[((y + n) % n) * n + ((x + n) % n)]!;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += at(x + dx, y + dy);
    g.fillStyle = v / 9 > 0.53 ? "#fff" : "#000";
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

const CLOUD_FRAG = /* glsl */ `
uniform sampler2D cells; uniform vec2 drift; uniform vec3 camPos; uniform vec3 tint; uniform float night;
varying vec3 vWorld;
void main() {
  vec2 uv = (vWorld.xz + drift) / (12.0 * 32.0);
  float on = texture2D(cells, uv).r;
  float dist = length(vWorld.xz - camPos.xz);
  float a = on * 0.82 * (1.0 - smoothstep(380.0, 900.0, dist)) * (1.0 - night);
  if (a < 0.01) discard;
  gl_FragColor = vec4(tint, a);
  #include <colorspace_fragment>
}`;
const CLOUD_VERT = /* glsl */ `
varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** The sky dome and the cloud layer; `update` each frame. */
export class WorldSky {
  readonly group = new THREE.Group();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private clouds: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private cellTex = cloudTexture();
  look: WorldLook;

  constructor(id: WorldLookId) {
    this.look = WORLD_LOOKS.find((l) => l.id === id) ?? WORLD_LOOKS[0]!;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, below: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, glowI: { value: 0 }, sunDir: { value: SUN_DIR.clone() }, night: { value: 0 } },
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.sky.name = "playfeel-sky";
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { cells: { value: this.cellTex }, drift: { value: new THREE.Vector2() }, camPos: { value: new THREE.Vector3() }, tint: { value: new THREE.Color(0xffffff) }, night: { value: 0 } },
    }));
    this.clouds.rotation.x = -Math.PI / 2;
    this.clouds.frustumCulled = false;
    this.clouds.name = "playfeel-clouds";
    this.group.add(this.sky, this.clouds);
    this.set(this.look.id);
  }

  set(id: WorldLookId) {
    this.look = WORLD_LOOKS.find((l) => l.id === id) ?? WORLD_LOOKS[0]!;
    const u = this.sky.material.uniforms;
    (u.zenith!.value as THREE.Color).set(this.look.zenith);
    (u.horizon!.value as THREE.Color).set(this.look.horizon);
    (u.below!.value as THREE.Color).set(this.look.below);
    (u.glow!.value as THREE.Color).set(this.look.glow);
    u.glowI!.value = this.look.glowI;
    this.sky.visible = this.look.id !== "builder";
    this.clouds.visible = this.look.clouds;
    (this.clouds.material.uniforms.tint!.value as THREE.Color).set(this.look.id === "soft" ? "#e4e7ec" : this.look.id === "golden" ? "#ffe2c8" : "#ffffff");
  }

  /** The horizon colour (the fog's), in three's working colours. */
  horizon(out: THREE.Color) { return out.copy(this.sky.material.uniforms.horizon!.value as THREE.Color); }

  /** Each frame: the dome on the eye, the clouds drifting (the game's: about 0.6 blocks/s along x), `night` 0..1 fades both. */
  update(camera: THREE.Camera, seconds: number, night: number) {
    this.group.position.set(0, 0, 0);
    this.sky.position.copy(camera.position);
    this.sky.material.uniforms.night!.value = night;
    const cu = this.clouds.material.uniforms;
    (cu.drift!.value as THREE.Vector2).set(seconds * 0.6, 0);
    (cu.camPos!.value as THREE.Vector3).copy(camera.position);
    cu.night!.value = night;
    this.clouds.position.set(camera.position.x, 192, camera.position.z);
  }

  dispose() {
    this.sky.geometry.dispose(); this.sky.material.dispose();
    this.clouds.geometry.dispose(); this.clouds.material.dispose(); this.cellTex.dispose();
  }
}
