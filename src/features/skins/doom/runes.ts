/**
 * 🎭 DOOMTEN: the rune circles that turn at the hands while a power is held, and the lightning that jumps from them.
 * ☄️ C131DOOMBEAM (J, 16 Dec 2026, over his own drawing: "make this the rune with some smaller crosses placed neatly
 * within"): the default is his: a ring, a big cross running right to it, a smaller cross turned on the slant in each
 * quarter. The game's pictures are drawn from the same numbers (mod: tools/doom_cross_rune.py). The ten plain ring styles
 * stay (the Doom panel's rune button). Never a star of any kind (J, 16 Dec: "stop using this symbol").
 */
import * as THREE from "three";
import type { Look } from "./crackle";

const SIGIL_KEY = "polio.doom.sigil";
/** Every rune style: J's cross first, then the plain rings, by the number kept in this browser. */
export const RUNE_STYLES = ["Cross", "Iris", "Arc dial", "Gauge", "Hexagon", "Orbit", "Blocks", "Octagon", "Ripples", "Turbine", "Lock"] as const;
let picked: number | null = null, version = 0;
const listeners = new Set<() => void>();
export function runeStyle(): number {
  if (picked !== null) return picked;
  try { const v = typeof localStorage === "undefined" ? 0 : Number(localStorage.getItem(SIGIL_KEY) ?? 0); picked = Number.isInteger(v) && v >= 0 && v < RUNE_STYLES.length ? v : 0; } catch { picked = 0; }
  return picked;
}
/** Shows at once on every hand, and is kept. */
export function setRuneStyle(v: number) {
  picked = ((Math.round(v) % RUNE_STYLES.length) + RUNE_STYLES.length) % RUNE_STYLES.length; version++;
  try { localStorage.setItem(SIGIL_KEY, String(picked)); } catch { /* this visit */ }
  for (const l of listeners) l();
}
export function onRuneStyle(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** J's rune, in shares of its size (the mod's tools/doom_cross_rune.py has the same numbers). `signs` small crosses round its band. */
function crossRune(g: CanvasRenderingContext2D, S: number, signs: number) {
  const line = (x0: number, y0: number, x1: number, y1: number, w: number) => { g.lineWidth = w * S; g.beginPath(); g.moveTo(x0 * S, y0 * S); g.lineTo(x1 * S, y1 * S); g.stroke(); };
  const ring = (r: number, w: number) => { g.lineWidth = w * S; g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); g.stroke(); };
  g.lineCap = "butt"; ring(0.473, 0.014); ring(0.35, 0.012);
  /* small crosses round the band, a tick between each two */
  for (let i = 0; i < signs; i++) {
    const a = (i / signs) * Math.PI * 2, sx = Math.sin(a), sy = -Math.cos(a), tx = Math.cos(a), ty = Math.sin(a), b = a + Math.PI / signs;
    line(sx * 0.387, sy * 0.387, sx * 0.439, sy * 0.439, 0.012);
    line(sx * 0.413 - tx * 0.026, sy * 0.413 - ty * 0.026, sx * 0.413 + tx * 0.026, sy * 0.413 + ty * 0.026, 0.012);
    line(Math.sin(b) * 0.455, -Math.cos(b) * 0.455, Math.sin(b) * 0.37, -Math.cos(b) * 0.37, 0.007);
  }
  /* the small circle ahead of the palm is the band alone: two crosses turning against each other read as a star */
  if (signs < 12) return;
  /* the big cross, right to the ring, a short bar near each end */
  line(-0.35, 0, 0.35, 0, 0.026); line(0, -0.35, 0, 0.35, 0.026);
  for (const s of [-1, 1]) { line(s * 0.27, -0.038, s * 0.27, 0.038, 0.016); line(-0.038, s * 0.27, 0.038, s * 0.27, 0.016); }
  /* a smaller cross on the slant in each quarter */
  for (const x of [-0.15, 0.15]) for (const y of [-0.15, 0.15]) { line(x - 0.06, y - 0.06, x + 0.06, y + 0.06, 0.016); line(x - 0.06, y + 0.06, x + 0.06, y - 0.06, 0.016); }
}

/** Clean concentric geometric energy rings & aperture ticks, white on transparent; shader tints them. */
export function runeCanvas(segments: number, style = runeStyle(), S = 512): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.translate(S / 2, S / 2); if (style) g.scale(S / 512, S / 512); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineCap = "round";

  const ring = (r: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  const poly = (sides: number, r: number, w: number, rot = 0) => {
    g.lineWidth = w; g.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  };

  if (style === 0) crossRune(g, S, segments);
  else if (style === 2) {
    // Segmented Arc Dial
    ring(168, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 232, a + 0.14, a + (Math.PI * 2) / 6 - 0.14); g.stroke();
      g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 194, a + 0.22, a + (Math.PI * 2) / 6 - 0.22); g.stroke();
    }
  } else if (style === 3) {
    // Radial Tech Gauge
    ring(236, 6); ring(176, 4); ring(118, 3);
    const ticks = Math.max(16, segments * 2);
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2, major = i % 4 === 0;
      g.lineWidth = major ? 6 : 3; g.beginPath();
      g.moveTo(Math.cos(a) * (major ? 176 : 196), Math.sin(a) * (major ? 176 : 196));
      g.lineTo(Math.cos(a) * 232, Math.sin(a) * 232); g.stroke();
    }
  } else if (style === 4) {
    // Hexagonal Shield Grid (single clean hexagons, zero stars)
    poly(6, 232, 7, -Math.PI / 2); poly(6, 192, 3, -Math.PI / 2); poly(6, 134, 5, -Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      g.lineWidth = 4; g.beginPath(); g.moveTo(Math.cos(a) * 134, Math.sin(a) * 134); g.lineTo(Math.cos(a) * 232, Math.sin(a) * 232); g.stroke();
    }
  } else if (style === 5) {
    // Orbital Plasma Rings
    ring(236, 7); ring(188, 3); ring(132, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      g.beginPath(); g.arc(Math.cos(a) * 188, Math.sin(a) * 188, 12, 0, Math.PI * 2); g.fill();
    }
  } else if (style === 6) {
    // Pixel Block Halo
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.save(); g.rotate(a); g.fillRect(-10, -236, 20, 18); if (i % 2 === 0) g.fillRect(-6, -184, 12, 24); g.restore();
    }
    ring(142, 6);
  } else if (style === 7) {
    // Octagonal Tech Frame
    poly(8, 236, 8, Math.PI / 8); poly(8, 194, 3, Math.PI / 8); poly(8, 140, 5, Math.PI / 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(a) * 150, Math.sin(a) * 150); g.lineTo(Math.cos(a) * 224, Math.sin(a) * 224); g.stroke();
    }
  } else if (style === 8) {
    // Pulse Wave Ripples
    for (const [r, w] of [[240, 7], [202, 5], [164, 4], [126, 3], [88, 3]] as const) ring(r, w);
  } else if (style === 9) {
    // Kinetic Turbine Blades
    ring(238, 6); ring(126, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.lineWidth = 7; g.beginPath(); g.arc(Math.cos(a) * 104, Math.sin(a) * 104, 124, a - 0.35, a + 0.52); g.stroke();
    }
  } else if (style === 10) {
    // Minimal Emitter Lock
    ring(236, 7); ring(206, 2); ring(84, 4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 220, a - 0.24, a + 0.24); g.stroke();
    }
  } else {
    // Style 1: Concentric Aperture Iris (clean camera-blade geometry, zero stars/runes)
    ring(240, 7); ring(188, 3); ring(114, 5);
    const blades = Math.max(8, Math.min(12, segments));
    for (let i = 0; i < blades; i++) {
      const a1 = (i / blades) * Math.PI * 2, a2 = a1 + 0.62;
      g.lineWidth = 5; g.beginPath();
      g.moveTo(Math.cos(a1) * 114, Math.sin(a1) * 114);
      g.lineTo(Math.cos(a2) * 228, Math.sin(a2) * 228);
      g.stroke();
    }
  }

  return c;
}
const circle = (segments: number) => { const t = new THREE.CanvasTexture(runeCanvas(segments)); t.anisotropy = 4; return t; };
const RUNES = [12, 8];
const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, side: THREE.DoubleSide } as const;

/** Two circles on one axis, turning against each other: the big one at the wrist, a small one ahead of the palm. */
export class Runes {
  readonly group = new THREE.Group();
  private rings: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private open = 0; private drawn = version;
  private static Z = new THREE.Vector3(0, 0, 1);
  constructor(look: Look, /** drawn over a hand that is itself drawn over the world */ over = false) {
    for (const n of RUNES) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, depthTest: !over, uniforms: { uMap: { value: circle(n) }, uA: { value: look.a }, uB: { value: look.b }, uPower: { value: 0 } },
        vertexShader: "varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: "varying vec2 vU; uniform sampler2D uMap; uniform vec3 uA,uB; uniform float uPower; void main(){ float l=texture2D(uMap,vU).a; float r=length(vU-.5)*2.; float haze=smoothstep(.55,.9,r)*(1.-smoothstep(.94,1.,r))*.16; gl_FragColor=vec4((mix(uA,uB,l*.55)*l+uA*haze)*uPower,1.);\n#include <colorspace_fragment>\n}" }));
      m.frustumCulled = false; m.renderOrder = over ? 1002 : 8; this.rings.push(m); this.group.add(m);
    }
    this.group.visible = false;
  }
  /** `way` is where the palm points. They unfold as the power comes and shut when it goes. */
  set(at: THREE.Vector3, way: THREE.Vector3, size: number, power: number, time: number, dt: number) {
    this.open += ((power > 0.04 ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 11));
    this.group.visible = this.open > 0.01; if (!this.group.visible) return;
    /* another style was picked: drawn anew, now */
    if (this.drawn !== version) { this.drawn = version; this.rings.forEach((m, i) => { const u = m.material.uniforms.uMap!; (u.value as THREE.Texture).dispose(); u.value = circle(RUNES[i]!); }); }
    this.group.position.copy(at); this.group.quaternion.setFromUnitVectors(Runes.Z, way);
    const a = this.rings[0]!, b = this.rings[1]!;
    a.scale.setScalar(size * (0.3 + 0.7 * this.open)); b.scale.setScalar(size * 0.56 * (0.2 + 0.8 * this.open));
    const pace = runeStyle() === 0 ? 0.35 : 1; // his cross turns slowly enough to be read
    a.rotation.z = time * 0.9 * pace + (1 - this.open) * 2.5; b.rotation.z = -time * 1.7 * pace; b.position.z = size * 0.42 * this.open;
    for (const m of this.rings) m.material.uniforms.uPower!.value = this.open * (0.85 + Math.sin(time * 13) * 0.1);
  }
  dispose() { for (const m of this.rings) { (m.material.uniforms.uMap!.value as THREE.Texture).dispose(); m.material.dispose(); m.geometry.dispose(); } this.group.removeFromParent(); }
}

const STEPS = 11;
const crook = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
/** Lightning: crooked ribbons that always face you, drawn anew many times a second, each with a side branch. */
export class Bolts {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private live: { from: THREE.Vector3; to: THREE.Vector3; wide: number; life: number; full: number; seed: number }[] = [];
  private at: Float32Array; private edge: Float32Array; private lit: Float32Array; private eye = new THREE.Vector3();
  constructor(look: Look, private n = 10) {
    const pts = n * 2 * STEPS * 2, idx: number[] = [];
    this.at = new Float32Array(pts * 3); this.edge = new Float32Array(pts); this.lit = new Float32Array(pts);
    for (let b = 0; b < n * 2; b++) for (let i = 0; i < STEPS; i++) { const o = (b * STEPS + i) * 2; this.edge[o] = -1; this.edge[o + 1] = 1; if (i < STEPS - 1) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("edge", new THREE.BufferAttribute(this.edge, 1)); g.setAttribute("lit", new THREE.BufferAttribute(this.lit, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, uniforms: { uA: { value: look.a }, uB: { value: look.b } },
      vertexShader: "attribute float edge,lit; varying float vE,vL; void main(){ vE=edge; vL=lit; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
      fragmentShader: "varying float vE,vL; uniform vec3 uA,uB; void main(){ float d=abs(vE); float core=1.-smoothstep(.1,.24,d); float glow=exp(-d*4.5)*(1.-smoothstep(.7,1.,d)); gl_FragColor=vec4((uB*core+uA*glow*.9)*vL,1.);\n#include <colorspace_fragment>\n}" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  strike(from: THREE.Vector3, to: THREE.Vector3, wide: number, life = 0.16) { if (this.live.length >= this.n) this.live.shift(); this.live.push({ from: from.clone(), to: to.clone(), wide, life, full: life, seed: Math.random() * 999 }); }
  get count() { return this.live.length; }
  step(dt: number, time: number, cam: THREE.Camera) {
    for (const b of this.live) b.life -= dt;
    this.live = this.live.filter((b) => b.life > 0); this.mesh.visible = this.live.length > 0; if (!this.mesh.visible) return;
    this.lit.fill(0); this.eye.setFromMatrixPosition(cam.matrixWorld);
    const side = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
    this.live.forEach((b, i) => {
      const beat = Math.floor(time * 22) + b.seed, way = b.to.clone().sub(b.from), l = way.length() || 1, lit = Math.min(1, (b.life / b.full) * 1.8) * (0.7 + crook(beat, 5) * 0.6);
      const spot = (k: number, out: THREE.Vector3, s: number, bend: number) => { const loose = Math.sin((Math.PI * k) / (STEPS - 1)) * l * bend; return out.set(crook(beat + s, k) * loose, crook(beat + s, k + 40) * loose, crook(beat + s, k + 80) * loose); };
      for (let arm = 0; arm < 2; arm++) { // the bolt, and a branch off its middle
        const root = b.from.clone().lerp(b.to, 0.5).add(spot(5, new THREE.Vector3(), 0, 0.34)), tip = root.clone().addScaledVector(way, 0.3).add(new THREE.Vector3(crook(beat, 1), crook(beat, 2), crook(beat, 3)).multiplyScalar(l * 0.6));
        const A = arm ? root : b.from, B = arm ? tip : b.to, w = b.wide * (arm ? 0.55 : 1), dir = B.clone().sub(A).normalize();
        for (let k = 0; k < STEPS; k++) {
          const u = k / (STEPS - 1), o = ((i * 2 + arm) * STEPS + k) * 2;
          p.copy(A).lerp(B, u).add(spot(k, q, arm * 7, arm ? 0.16 : 0.34)); side.copy(p).sub(this.eye).cross(dir).normalize().multiplyScalar(w * (arm ? 1 - u * 0.7 : 1));
          this.at.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], o * 3); this.lit[o] = this.lit[o + 1] = lit * (arm ? 0.7 : 1);
        }
      }
    });
    this.mesh.geometry.attributes.position!.needsUpdate = true; this.mesh.geometry.attributes.lit!.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
