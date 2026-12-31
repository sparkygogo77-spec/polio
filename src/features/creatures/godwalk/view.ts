/** 🌋 GODWALK: what is drawn round him: the heat haze he leaves along his path, embers, ash on the ground, flying blocks. */
import * as THREE from "three";
import { BLOCK_SHADED, blockMaterial } from "@/features/models/mcLook";
import { MOST, type Debris } from "./debris";

const HAZE = 56, EMBERS = 260, ASH = 3000, LASTS = 9;
export class GodView {
  readonly group = new THREE.Group();
  private blocks: THREE.InstancedMesh; private ash: THREE.InstancedMesh; private haze: THREE.InstancedMesh; private embers: THREE.Points;
  private born = new Float32Array(HAZE).fill(-99); private nextHaze = 0; private nextAsh = 0; private clock = 0;
  private ep = new Float32Array(EMBERS * 3).fill(-999); private ev = new Float32Array(EMBERS * 4); private nextEmber = 0;
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(); private P = new THREE.Vector3(); private S = new THREE.Vector3(); private C = new THREE.Color();
  constructor(scene: THREE.Object3D) {
    this.group.name = "godwalk";
    this.blocks = new THREE.InstancedMesh(BLOCK_SHADED, blockMaterial(), MOST);
    for (let i = 0; i < MOST; i++) this.blocks.setColorAt(i, this.C.set(0xffffff));
    this.blocks.count = 0; this.blocks.castShadow = this.blocks.receiveShadow = true;
    this.ash = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), ASH);
    for (let i = 0; i < ASH; i++) this.ash.setColorAt(i, this.C.set(0x444444));
    this.ash.count = 0; this.ash.receiveShadow = true;
    /* Hot air: upright sheets of square, rising bands that waver; they thin out where he passed a while ago. */
    const plane = new THREE.PlaneGeometry(1, 1, 1, 8); plane.translate(0, 0.5, 0);
    plane.setAttribute("born", new THREE.InstancedBufferAttribute(this.born, 1));
    this.haze = new THREE.InstancedMesh(plane, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: `attribute float born; uniform float t; varying vec2 u; varying float life; void main(){ u = uv; life = clamp(1.0 - (t - born) / ${LASTS.toFixed(1)}, 0.0, 1.0); vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz); vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); c.xyz += vec3(1.0, 0.0, 0.0) * (position.x + sin(t * 3.0 + position.y * 9.0 + born * 5.0) * 0.05 * position.y) * w + up * position.y * h; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform float t; varying vec2 u; varying float life; void main(){ vec2 q = floor(u * vec2(28.0, 40.0)) / vec2(28.0, 40.0); float a = sin(q.x * 31.0 + sin(q.y * 11.0 - t * 4.0) * 2.2) * 0.5 + 0.5; float b = sin(q.y * 23.0 - t * 6.5 + q.x * 9.0) * 0.5 + 0.5; float edge = smoothstep(0.0, 0.3, u.x) * smoothstep(1.0, 0.7, u.x) * smoothstep(1.0, 0.25, u.y); float v = pow(a * b, 1.6) * edge * life; gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.86, 0.6), q.y), v * 0.34); }`,
    }), HAZE);
    this.M.makeScale(0, 0, 0); for (let i = 0; i < HAZE; i++) this.haze.setMatrixAt(i, this.M);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.ep, 3));
    this.embers = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xff8a2a, size: 0.28, transparent: true, opacity: 0.9, depthWrite: false }));
    this.blocks.name = "godwalk_blocks"; this.ash.name = "godwalk_ash"; this.haze.name = "godwalk_haze"; this.embers.name = "godwalk_embers";
    for (const o of [this.blocks, this.ash, this.haze, this.embers]) { o.frustumCulled = false; this.group.add(o); }
    scene.add(this.group);
  }
  /** One more sheet of hot air where he is. */
  warm(x: number, y: number, z: number, r: number) {
    const i = this.nextHaze++ % HAZE;
    this.born[i] = this.clock; (this.haze.geometry.getAttribute("born") as THREE.BufferAttribute).needsUpdate = true;
    this.haze.setMatrixAt(i, this.M.compose(this.P.set(x + (Math.random() - 0.5) * r, y - 0.2, z + (Math.random() - 0.5) * r), this.Q.identity(), this.S.set(r * 2.2, r * 1.5, 1))); this.haze.instanceMatrix.needsUpdate = true;
  }
  spark(x: number, y: number, z: number, r: number) { const i = this.nextEmber++ % EMBERS; this.ep[i * 3] = x + (Math.random() - 0.5) * r * 2; this.ep[i * 3 + 1] = y + Math.random() * r * 0.5; this.ep[i * 3 + 2] = z + (Math.random() - 0.5) * r * 2; this.ev[i * 4] = (Math.random() - 0.5) * 1.5; this.ev[i * 4 + 1] = 1.5 + Math.random() * 3; this.ev[i * 4 + 2] = (Math.random() - 0.5) * 1.5; this.ev[i * 4 + 3] = 1 + Math.random() * 2; }
  ashAt(x: number, y: number, z: number) {
    const i = this.nextAsh++ % ASH, s = 0.45 + Math.random() * 0.6; this.ash.count = Math.max(this.ash.count, Math.min(ASH, this.nextAsh));
    this.ash.setMatrixAt(i, this.M.compose(this.P.set(x + (Math.random() - 0.5) * 0.5, y + 0.03 + Math.random() * 0.04, z + (Math.random() - 0.5) * 0.5), this.Q.identity(), this.S.set(s, 0.6 + Math.random(), s)));
    this.ash.setColorAt(i, this.C.setScalar(0.06 + Math.random() * 0.22)); this.ash.instanceMatrix.needsUpdate = true; this.ash.instanceColor!.needsUpdate = true;
  }
  step(dt: number, d: Debris) {
    /* A bad frame time holds the haze and embers still; the blocks are still drawn where they are. */
    if (Number.isFinite(dt) && dt >= 0) {
      this.clock += dt; (this.haze.material as THREE.ShaderMaterial).uniforms.t!.value = this.clock;
      let movedEmbers = false;
      for (let i = 0; i < EMBERS; i++) { if (this.ev[i * 4 + 3]! <= 0) continue; movedEmbers = true; this.ev[i * 4 + 3]! -= dt; if (this.ev[i * 4 + 3]! <= 0) { this.ep[i * 3 + 1] = -999; continue; } for (let k = 0; k < 3; k++) this.ep[i * 3 + k]! += this.ev[i * 4 + k]! * dt; }
      if (movedEmbers) this.embers.geometry.getAttribute("position").needsUpdate = true;
    }
    const n = Number.isFinite(d.n) ? Math.max(0, Math.min(MOST, Math.floor(d.n))) : 0;
    if (d.moving || this.blocks.count !== n) {
      for (let i = 0; i < n; i++) { const s = d.size[i]!; this.blocks.setMatrixAt(i, this.M.compose(this.P.set(d.x[i]!, d.y[i]! + s / 2, d.z[i]!), this.Q.setFromEuler(this.E.set(d.turn[i]!, i, d.turn[i]! * 0.6)), this.S.setScalar(s))); this.blocks.setColorAt(i, this.C.setHex(d.colour[i]!)); }
      this.blocks.count = n; this.blocks.instanceMatrix.needsUpdate = true; this.blocks.instanceColor!.needsUpdate = true;
    }
  }
  clear() {
    this.ash.count = 0; this.nextAsh = 0; this.blocks.count = 0;
    this.clock = 0; (this.haze.material as THREE.ShaderMaterial).uniforms.t!.value = 0;
    this.born.fill(-99); this.nextHaze = 0; (this.haze.geometry.getAttribute("born") as THREE.BufferAttribute).needsUpdate = true;
    this.M.makeScale(0, 0, 0); for (let i = 0; i < HAZE; i++) this.haze.setMatrixAt(i, this.M); this.haze.instanceMatrix.needsUpdate = true;
    this.ep.fill(-999); this.ev.fill(0); this.nextEmber = 0; this.embers.geometry.getAttribute("position").needsUpdate = true;
  }
  dispose() { for (const o of [this.blocks, this.ash, this.haze, this.embers]) { if (o !== this.blocks) o.geometry.dispose(); (o.material as THREE.Material).dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); } this.group.removeFromParent(); }
}
