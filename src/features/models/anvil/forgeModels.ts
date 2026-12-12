/**
 * 🔨 ANVILFORGE: the forge's own things as cube models with pixel textures (J, 9 Dec: every mob and block is): an anvil
 * hollowed out and full of lava, the smith's tongs ("those metal pincer looking things"), his hammer, his apron, the
 * sparks, and the glow on a piece that is still hot.
 */
import * as THREE from "three";
import { PersonBody } from "@/features/creatures/companion/body";
import { noisy, pixelBox } from "./pixels";

const LAVA = ["#7a1404", "#b92d06", "#e2560c", "#f98a1c", "#ffc74a"];
/** Lava as the game draws it: slow blobs, sixteen pixels a side. Drawn again a few times a second. */
export class LavaPicture {
  readonly tex: THREE.CanvasTexture;
  private c: CanvasRenderingContext2D;
  private last = -1;
  constructor() {
    const cv = document.createElement("canvas"); cv.width = cv.height = 16;
    this.c = cv.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.generateMipmaps = false;
    this.draw(0);
  }
  draw(t: number) {
    const f = Math.floor(t * 6);
    if (f === this.last) return false;
    this.last = f;
    const s = f / 6;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      const v = Math.sin(x * 0.7 + s * 0.5) + Math.sin(y * 0.55 - s * 0.37) + Math.sin((x + y) * 0.42 + s * 0.6) + Math.sin(Math.hypot(x - 7, y - 9) * 0.8 - s * 0.8);
      this.c.fillStyle = LAVA[Math.max(0, Math.min(4, Math.floor(((v + 4) / 8) * 5.6 - 0.2)))]!;
      this.c.fillRect(x, y, 1, 1);
    }
    this.tex.needsUpdate = true;
    return true;
  }
}

/** An anvil full of lava: the anvil's own foot and waist, its top a trough with a lava pool in it. */
export function makeLavaAnvil(lava: LavaPicture): THREE.Group {
  const g = new THREE.Group();
  g.name = "lava anvil";
  const iron = noisy("#3f3b3a", 0.16, 13), rim = noisy("#565150", 0.14, 17);
  const add = (name: string, m: THREE.Mesh) => { m.name = name; g.add(m); };
  add("lava anvil foot", pixelBox(16, 4, 16, [0, 0, 0], iron));
  add("lava anvil waist", pixelBox(10, 5, 10, [0, 4, 0], iron));
  add("lava anvil bowl", pixelBox(18, 3, 18, [0, 9, 0], rim));
  add("lava anvil rim", pixelBox(18, 4, 2, [0, 12, 8], rim));
  add("lava anvil rim", pixelBox(18, 4, 2, [0, 12, -8], rim));
  add("lava anvil rim", pixelBox(2, 4, 14, [8, 12, 0], rim));
  add("lava anvil rim", pixelBox(2, 4, 14, [-8, 12, 0], rim));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(14 / 16, 14 / 16), new THREE.MeshBasicMaterial({ map: lava.tex, toneMapped: false }));
  pool.material.color.setScalar(1.5); // over 1: the bloom takes it, as lava glows in the game
  pool.name = "lava"; pool.rotation.x = -Math.PI / 2; pool.position.y = 15 / 16;
  g.add(pool);
  return g;
}

/** Tongs: two bars crossed at a pin. They lie along +z from the fist (0) to the jaws (`LONG`). */
export const LONG = 0.62;
export class Tongs {
  readonly root = new THREE.Group();
  private arms: THREE.Group[] = [];
  constructor() {
    this.root.name = "tongs";
    const steel = noisy("#7d8188", 0.14, 23), dark = noisy("#3a3d42", 0.12, 24);
    for (const s of [-1, 1]) {
      const a = new THREE.Group();
      a.position.z = LONG * 0.55;
      const handle = pixelBox(1, 1, 5.4, [0, -0.5, -2.7], dark), jaw = pixelBox(1, 1, 3.6, [0, -0.5, 1.8], steel), tip = pixelBox(1.2, 1.6, 1.2, [0, -0.8, 4], steel);
      handle.name = jaw.name = tip.name = "tongs";
      a.add(handle, jaw, tip);
      a.userData.side = s;
      this.arms.push(a); this.root.add(a);
    }
    const pin = pixelBox(1.6, 1.6, 1.6, [0, -0.8, (LONG * 0.55) * 16], steel); pin.name = "tongs pin";
    this.root.add(pin);
    this.open(0.3);
  }
  /** 0 shut on something thin … 1 wide open. */
  open(k: number) { for (const a of this.arms) a.rotation.y = (a.userData.side as number) * (0.05 + 0.3 * k); }
}

export function makeHammer(): THREE.Group {
  const g = new THREE.Group();
  g.name = "hammer";
  const shaft = pixelBox(1.2, 8, 1.2, [0, -1, 0], noisy("#8a6239", 0.14, 33)), head = pixelBox(3, 3, 6, [0, 6, 0], noisy("#6d7076", 0.12, 34));
  shaft.name = head.name = "hammer";
  g.add(shaft, head);
  return g;
}

/** The smith: the sandbox's villager body in a leather apron, tongs in his right fist, the hammer in his left. */
export class Smith {
  readonly body = new PersonBody();
  readonly tongs = new Tongs();
  readonly hammer = makeHammer();
  constructor() {
    const r = this.body.root;
    r.name = "forge_smith";
    r.userData.name = "Smith";
    const leather = noisy("#4a2f1c", 0.12, 51);
    const apron = pixelBox(8.6, 14, 1, [0, 4.6, 3.1], (c, w, h, f) => { leather(c, w, h, f); if (f === "front") { c.fillStyle = "#2f1d11"; c.fillRect(0, h - 1, w, 1); c.fillRect(Math.floor(w / 2) - 2, 6, 4, 3); } });
    apron.name = "apron";
    const strap = pixelBox(8.8, 1, 5.8, [0, 14, 0], leather); strap.name = "apron strap";
    this.body.upper.add(apron, strap, this.tongs.root);
    this.hammer.position.set(0, -0.02, 0.02);
    this.body.left.fist.add(this.hammer);
  }
}

/** Sparks off the anvil: a small set of glowing cubes, thrown again at each blow. */
export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private p: { at: THREE.Vector3; v: THREE.Vector3; left: number }[];
  private m = new THREE.Matrix4();
  constructor(readonly n = 36) {
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false }); mat.color.setRGB(3.2, 1.7, 0.5);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), mat, n);
    this.mesh.name = "forge sparks"; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.visible = false;
    this.p = Array.from({ length: n }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), left: 0 }));
  }
  burst(at: THREE.Vector3, share = 0.5) {
    let k = Math.round(this.n * share);
    for (const s of this.p) {
      if (s.left > 0 || k-- <= 0) continue;
      const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.6;
      s.at.copy(at); s.v.set(Math.cos(a) * r, 1 + Math.random() * 1.9, Math.sin(a) * r); s.left = 0.35 + Math.random() * 0.4;
    }
    this.mesh.visible = true;
  }
  step(dt: number): boolean {
    if (!this.mesh.visible) return false;
    let any = false;
    this.p.forEach((s, i) => {
      if (s.left > 0) { s.left -= dt; s.v.y -= 9.8 * dt; s.at.addScaledVector(s.v, dt); any = true; }
      const k = s.left > 0 ? Math.min(1, s.left * 4) : 0;
      this.mesh.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(s.at));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!any) this.mesh.visible = false;
    return true;
  }
}

/** The glow of a piece that is still hot: a skin over every mesh of it, taken off when it is cold. */
export class HeatSkin {
  private mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    uniforms: { h: { value: 1 } },
    vertexShader: "#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 p0;void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\np0=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}",
    fragmentShader: "uniform float h;varying vec3 p0;void main(){vec3 c=mix(vec3(.75,.08,.0),vec3(2.4,1.25,.35),smoothstep(.25,1.,h));gl_FragColor=vec4(c,smoothstep(0.,.55,h)*.94);}",
  });
  private skins: THREE.Object3D[] = [];
  constructor(root: THREE.Object3D) {
    this.mat.name = "forge_heat";
    const on: THREE.Mesh[] = [];
    root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !/^(flash|casing|bullet|glow|beam|swirl|__)/i.test(m.name) && !/(flash|casing|bullet|beam)/i.test(m.parent?.name ?? "")) on.push(m); });
    for (const m of on) {
      const sk = m as THREE.SkinnedMesh, s = sk.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, this.mat) : new THREE.Mesh(m.geometry, this.mat);
      if (sk.isSkinnedMesh) (s as unknown as THREE.SkinnedMesh).bind(sk.skeleton, sk.bindMatrix);
      s.name = "__forge_heat"; s.raycast = () => {}; s.frustumCulled = false; s.castShadow = false;
      m.add(s); this.skins.push(s);
    }
  }
  set heat(h: number) { this.mat.uniforms.h!.value = h; for (const s of this.skins) s.visible = h > 0.01; }
  get heat() { return this.mat.uniforms.h!.value as number; }
  off() { for (const s of this.skins) s.removeFromParent(); this.skins = []; this.mat.dispose(); }
}
