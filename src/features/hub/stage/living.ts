/**
 * 🎛 SANDGUN3 (J, 16 Dec 2026, note 231, on a T-rex round on the dark grid: "cant feel its weight or anything here i need the most
 * dynamic environment you can create where is it"; note 208: "the environment doesnt feel … reflective with water … or the sun
 * even"): a round's model stands in a living place instead of the empty grid. Block grass under it, tufts round it, a pond that
 * shines, the sun with its shadow, and the ground answers the feet: a print where a foot comes down, a puff of dust with it.
 * The grid stays one press away (the view's Grid key).
 */
import * as THREE from "three";
import type { Body } from "./body";

const SKY = 0x9cc7f2;
const FOOT = /foot|toe|paw|claw|heel|ankle|_l_leg_?3|_r_leg_?3/i;

function grassTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = 0.8 + r() * 0.36; g.fillStyle = `rgb(${(92 * k) | 0},${(146 * k) | 0},${(60 * k) | 0})`; g.fillRect(x, y, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function tuftTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d")!;
  for (const [x, h, col] of [[2, 9, "#5f9e3c"], [5, 13, "#6fae46"], [8, 7, "#4f8a30"], [10, 12, "#68a842"], [13, 9, "#5a9638"]] as const) { g.fillStyle = col; g.fillRect(x, 16 - h, 2, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
function puffTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!, r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, "rgba(214,196,160,.9)"); r.addColorStop(1, "rgba(214,196,160,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Living {
  readonly group = new THREE.Group();
  private feet: THREE.Object3D[] = [];
  private down = new Map<THREE.Object3D, boolean>();
  private prints: { m: THREE.Mesh; age: number }[] = [];
  private puffs: { s: THREE.Sprite; age: number; v: THREE.Vector3 }[] = [];
  private printGeo: THREE.PlaneGeometry;
  private printMat = new THREE.MeshBasicMaterial({ color: 0x3b2a18, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  private puffMat = new THREE.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false });
  private size: number;
  private floor: number;
  private v = new THREE.Vector3();
  stamps = 0;

  constructor(private b: Body) {
    const R = Math.max(6, b.radius * 7), floor = b.floor; this.size = b.radius; this.floor = floor;
    const g = this.group; g.name = "living";
    /* the grass: one block a block (the grid's step), sixteen pixels a block */
    const tex = grassTex(); tex.repeat.set((R * 2) / (b.step * 4), (R * 2) / (b.step * 4));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = floor - 0.001; ground.receiveShadow = true; g.add(ground);
    /* the pond: off to one side, shining */
    const pond = new THREE.Mesh(new THREE.CircleGeometry(Math.max(1, b.radius * 1.3), 24), new THREE.MeshStandardMaterial({ color: 0x3a7fe0, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.85 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(-b.front[1] * b.radius * 3.2, floor + 0.002, b.front[0] * b.radius * 3.2 + b.radius * 1.5); pond.receiveShadow = true; pond.name = "living_pond"; g.add(pond);
    /* tufts, never under the body */
    const tm = new THREE.MeshStandardMaterial({ map: tuftTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), tg = new THREE.PlaneGeometry(1, 1);
    let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = b.radius * 1.4 + r() * (R * 0.8 - b.radius * 1.4), h = b.step * (0.5 + r() * 0.6);
      const t = new THREE.Group(); for (const k of [0, Math.PI / 2]) { const m = new THREE.Mesh(tg, tm); m.rotation.y = k; m.scale.set(h, h, 1); m.position.y = h / 2; t.add(m); }
      t.position.set(Math.cos(a) * d, floor, Math.sin(a) * d); g.add(t);
    }
    /* the sun, with its shadow over the body's reach */
    const sun = new THREE.DirectionalLight(0xfff2da, 2.4); sun.position.set(b.radius * 3, b.radius * 6 + floor, b.radius * 2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -b.radius * 3; sc.right = sc.top = b.radius * 3; sc.near = 0.01; sc.far = b.radius * 20; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    sun.target.position.set(0, floor, 0); g.add(sun, sun.target, new THREE.HemisphereLight(0xdcebff, 0x6d7a52, 0.9));
    b.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; if (FOOT.test(o.name) && !/(_end|nub)$/i.test(o.name)) this.feet.push(o); });
    /* only the lowest joints of each foot chain */
    this.feet = this.feet.filter((f) => !this.feet.some((x) => x !== f && x.parent === f));
    this.printGeo = new THREE.PlaneGeometry(b.radius * 0.22, b.radius * 0.3);
  }
  /** On or off: the grid and the dark sky back when off. */
  show(on: boolean) {
    const sc = this.b.scene;
    if (on && !this.group.parent) sc.add(this.group); else if (!on) this.group.removeFromParent();
    this.b.grid.visible = !on; sc.background = on ? new THREE.Color(SKY) : null; sc.fog = on ? new THREE.Fog(SKY, this.size * 8, this.size * 22) : null;
  }
  /** Feet that come down leave a print and a puff of dust; old prints fade. */
  step(dt: number) {
    const near = this.size * 0.07;
    for (const f of this.feet) {
      f.getWorldPosition(this.v); const low = this.v.y - this.floor < near, was = this.down.get(f) ?? true;
      if (low && !was) this.stamp(this.v);
      this.down.set(f, low);
    }
    for (const p of this.prints) { p.age += dt; (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.5 * (1 - p.age / 10)); }
    while (this.prints.length && this.prints[0]!.age > 10) { const p = this.prints.shift()!; (p.m.material as THREE.Material).dispose(); p.m.removeFromParent(); }
    for (const p of this.puffs) { p.age += dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.multiplyScalar(1 + dt * 1.2); p.s.material.opacity = Math.max(0, 0.7 * (1 - p.age / 0.9)); }
    while (this.puffs.length && this.puffs[0]!.age > 0.9) { const p = this.puffs.shift()!; p.s.material.dispose(); p.s.removeFromParent(); }
  }
  private stamp(at: THREE.Vector3) {
    const m = new THREE.Mesh(this.printGeo, this.printMat.clone()); m.rotation.x = -Math.PI / 2; m.position.set(at.x, this.floor + 0.003, at.z); this.group.add(m); this.prints.push({ m, age: 0 }); this.stamps++;
    if (this.prints.length > 40) { const p = this.prints.shift()!; (p.m.material as THREE.Material).dispose(); p.m.removeFromParent(); }
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(this.puffMat.clone()), a = (i / 6) * Math.PI * 2; s.scale.setScalar(this.size * 0.12); s.position.set(at.x, this.floor + this.size * 0.04, at.z);
      this.group.add(s); this.puffs.push({ s, age: 0, v: new THREE.Vector3(Math.cos(a) * this.size * 0.4, this.size * 0.25, Math.sin(a) * this.size * 0.4) });
    }
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { x?.map?.dispose(); x?.dispose(); } }); this.printMat.dispose(); this.puffMat.map?.dispose(); this.puffMat.dispose(); }
}
