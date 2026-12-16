/**
 * 🎭 DOOMTEN (J's comic pictures, 12 Dec 2026): circles of runes that turn round his hands while he holds a power, and
 * lightning that jumps from them. The signs are our own, drawn here from a few strokes each. Sizes are the caller's units.
 */
import * as THREE from "three";
import type { Look } from "./crackle";

/** Rings, ticks and signs, white on nothing; the shader gives them their colour. */
function circle(signs: number, seed: number): THREE.CanvasTexture {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d")!; let n = seed; const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  g.translate(S / 2, S / 2); g.strokeStyle = "#fff"; g.lineCap = "square";
  for (const [r, w] of [[246, 7], [182, 5], [172, 2]] as const) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < signs; i++) {
    /* a staff, with arms that no two share */
    g.save(); g.rotate((i / signs) * Math.PI * 2); g.translate(0, -214); g.lineWidth = 6; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 20);
    for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) { const y = -18 + Math.floor(rnd() * 4) * 11, side = rnd() > 0.5 ? 1 : -1, up = rnd() > 0.5 ? 11 : -11; g.moveTo(0, y); g.lineTo(side * 13, y + up); if (rnd() > 0.6) g.lineTo(side * 13, y + up * 2); }
    g.stroke(); g.restore();
    g.save(); g.rotate(((i + 0.5) / signs) * Math.PI * 2); g.lineWidth = 4; g.beginPath(); g.moveTo(0, -236); g.lineTo(0, -192); g.stroke(); g.restore();
  }
  /* 🎭 DOOMGAME (J, 16 Dec: "stop using this symbol for runes or at all in my mods"; "make this the rune with some smaller
     crosses placed neatly within"): no star of any kind. J's rune: a big cross with barred ends, a small cross in each
     quarter and a ring of tiny ones between, a small ring at the heart. The mod draws the same (tools/doom_textures.py). */
  const cross = (x: number, y: number, arm: number, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(x - arm, y); g.lineTo(x + arm, y); g.moveTo(x, y - arm); g.lineTo(x, y + arm); g.stroke(); };
  cross(0, 0, 154, 9);
  g.lineWidth = 6; g.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = dx * 154, y = dy * 154; if (dx) { g.moveTo(x, y - 18); g.lineTo(x, y + 18); } else { g.moveTo(x - 18, y); g.lineTo(x + 18, y); } }
  g.stroke();
  for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) cross(dx * 77, dy * 77, 28, 6);
  if (signs > 8) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; cross(Math.sin(a) * 130, -Math.cos(a) * 130, 11, 4); }
  g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, side: THREE.DoubleSide } as const;

/** Two circles on one axis, turning against each other: the big one at the wrist, a small one ahead of the palm. */
export class Runes {
  readonly group = new THREE.Group();
  private rings: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private open = 0;
  private static Z = new THREE.Vector3(0, 0, 1);
  constructor(look: Look, /** drawn over a hand that is itself drawn over the world */ over = false) {
    for (const [i, n] of [12, 8].entries()) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, depthTest: !over, uniforms: { uMap: { value: circle(n, 11 + i * 31) }, uA: { value: look.a }, uB: { value: look.b }, uPower: { value: 0 } },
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
    this.group.position.copy(at); this.group.quaternion.setFromUnitVectors(Runes.Z, way);
    const a = this.rings[0]!, b = this.rings[1]!;
    a.scale.setScalar(size * (0.3 + 0.7 * this.open)); b.scale.setScalar(size * 0.56 * (0.2 + 0.8 * this.open));
    a.rotation.z = time * 0.9 + (1 - this.open) * 2.5; b.rotation.z = -time * 1.7; b.position.z = size * 0.42 * this.open;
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
