/**
 * 🔨 ANVILFORGE: a torch's light in the world with its beam, and a laser's line.
 */
import * as THREE from "three";
import { settingsFor, type Values } from "./forgeRules";

type Own = { r: number; m: number; c: THREE.Color };
/** Puts the look numbers on every mesh under `root` (what is in the hand and is no gun; a gun wears its own in `shape.ts`): `tint` which colour, `much` how much; `into` says which children to go into (a gun leaves its parts alone). */
export function applyLook(root: THREE.Object3D, v: Values, into: (o: THREE.Object3D) => boolean = () => true) {
  const shine = v.shine ?? 1, metal = v.metal ?? 1, shade = v.shade ?? 1, tint = v.tint === undefined ? 0 : Math.max(0, Math.min(1, v.much ?? 1)), to = new THREE.Color(v.tint ?? 0xffffff), plain = shine === 1 && metal === 1 && shade === 1 && !tint;
  const go = (o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !m.name.startsWith("__") && !(plain && !m.userData.forgeLook)) {
      /* its own copy of the material, once: the same one may be on other parts */
      if (!m.userData.forgeLook) { m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone(); m.userData.forgeLook = true; }
      for (const x of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
        if (!x.isMeshStandardMaterial) continue;
        const own = (x.userData.forgeOwn ??= { r: x.roughness, m: x.metalness, c: x.color.clone() }) as Own;
        const c = (own.c as THREE.Color).isColor ? own.c : new THREE.Color(0xffffff);
        x.roughness = Math.max(0.02, Math.min(1, own.r / Math.max(0.2, shine)));
        x.metalness = Math.max(0, Math.min(1, own.m * metal));
        x.color.copy(c).lerp(to, tint).multiplyScalar(shade);
      }
    }
    for (const c of o.children) if (into(c)) go(c);
  };
  go(root);
}

/** Warm (a lamp) to cold (a white LED): 0 → cold, 1 → warm. */
export const lampColour = (warm: number) => new THREE.Color("#eaf2ff").lerp(new THREE.Color("#ffc37a"), Math.max(0, Math.min(1, warm)));
export function lampNumbers(v: Values, words: string) { const s = settingsFor("Light", null, words), g = (id: string) => v[id] ?? s.find((x) => x.id === id)!.value; return { reach: g("reach"), power: g("power"), width: g("width"), soft: g("soft"), warm: g("warm") }; }
/** A spot light and its beam, set from the numbers. The light's full strength waits on `userData.full`. */
export function lampFor(l: THREE.SpotLight, beam: THREE.Mesh | null, v: Values, words: string) {
  const n = lampNumbers(v, words);
  l.distance = n.reach; l.angle = THREE.MathUtils.degToRad(Math.min(88, n.width / 2)); l.penumbra = n.soft;
  l.color.copy(lampColour(n.warm)); l.decay = 1.4; l.userData.full = 26 * n.power;
  if (!beam) return;
  const long = Math.min(2.2, n.reach * 0.12), r = Math.tan(l.angle) * long, key = `${long.toFixed(2)}|${r.toFixed(3)}`;
  if (beam.userData.key !== key) {
    beam.userData.key = key;
    beam.geometry?.dispose();
    const g = new THREE.ConeGeometry(r, long, 24, 1, true); g.translate(0, -long / 2, 0); g.rotateZ(Math.PI / 2);
    beam.geometry = g;
  }
  if (!(beam.material as THREE.ShaderMaterial).isShaderMaterial) beam.material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color() }, a: { value: 0 }, far: { value: 1 } },
    vertexShader: "varying float d;uniform float far;void main(){d=clamp(position.x/far,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 c;uniform float a;varying float d;void main(){float k=(1.-d);gl_FragColor=vec4(c*a*k*k,a*k*k);}",
  });
  const u = (beam.material as THREE.ShaderMaterial).uniforms;
  (u.c!.value as THREE.Color).copy(l.color); u.a!.value = 0.16 * Math.min(2, n.power); u.far!.value = long;
}
/** A laser's line: as long and as bright as set. */
export function beamFor(root: THREE.Object3D, v: Values) {
  const base = settingsFor("Laser").find((s) => s.id === "reach")!.value;
  root.traverse((o) => {
    if (!/^a_beam/i.test(o.name)) return;
    const own = (o.userData.forgeScale ??= o.scale.clone()) as THREE.Vector3, k = (v.reach ?? base) / base, p = v.power ?? 1;
    o.scale.set(own.x * k, own.y, own.z);
    o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; for (const x of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) if ("emissiveIntensity" in x) { x.userData.forgeGlow ??= x.emissiveIntensity; x.emissiveIntensity = (x.userData.forgeGlow as number) * p; } });
  });
}
