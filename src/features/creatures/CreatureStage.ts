/**
 * 🕷 SPIDERBOX: draws the creature sandbox (brain.ts holds all the behaviour). One room (floor, a pit, a ledge, a
 * pillar, ceiling), each creature built from boxes and spheres in 🕷 SPIDER's colours (body, hair, amber eyes, fangs),
 * legs by two-bone reach to the feet the brain plants, a silk line, the brood. The camera orbits (drag, wheel), the
 * near walls cut away; "Put me in" makes it Play's 1st person: mouse look, WASD, Space, Shift runs, click hits.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { bodyPos, frame, hipOf, step, swing, walkPlayer, ROOM, type Creature, type Vec, type World } from "./brain";

const V = (v: Vec) => new THREE.Vector3(v[0], v[1], v[2]);
const ROCK: Record<string, number> = { rock: 0x54514c, ledge: 0x615c54, pillar: 0x47443f };
const MOOD_EYE: Record<string, number> = { calm: 0xffc71a, hunting: 0xffa21a, enraged: 0xff2a1a };

type Rig = {
  c: Creature; group: THREE.Group; body: THREE.Mesh; abdomen: THREE.Mesh; head: THREE.Group; eyes: THREE.Mesh[];
  legs: { femur: THREE.Mesh; tibia: THREE.Mesh; stump: THREE.Mesh }[]; silk: THREE.Mesh; abdLag: THREE.Vector3; hp: THREE.Mesh;
};

export class CreatureStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.05, 500);
  readonly orbit: OrbitControls;
  paused = false;
  firstPerson = false;
  private rigs: Rig[] = [];
  private walls: { mesh: THREE.Object3D; out: Vec; at: number }[] = [];
  private roomMeshes: THREE.Object3D[] = [];
  private marker: THREE.Mesh;
  private brood: THREE.InstancedMesh;
  private you: THREE.Mesh;
  private stick: THREE.Mesh;
  private raf = 0;
  private last = 0;
  private ro: ResizeObserver;
  private keys = new Set<string>();
  private swingT = 0;
  private flash = 0;
  private mats: Record<string, THREE.Material> = {};
  private ray = new THREE.Raycaster();
  onPick: ((at: Vec) => void) | null = null;

  constructor(private host: HTMLElement, public w: World) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%";
    el.setAttribute("data-creatures-canvas", "");
    host.appendChild(el);
    this.scene.add(new THREE.HemisphereLight(0xd8deff, 0x3a2f45, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(20, 40, 25); this.scene.add(sun);
    this.camera.position.set(4, 17, 30);
    this.orbit = new OrbitControls(this.camera, el);
    this.orbit.target.set(0, 4, 0);
    this.orbit.maxDistance = 70; this.orbit.minDistance = 4;
    this.orbit.update();
    this.buildRoom();
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 24), new THREE.MeshBasicMaterial({ color: 0x5dffa8 }));
    this.scene.add(this.marker);
    this.brood = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshLambertMaterial({ color: 0x1a120c }), 80);
    this.brood.count = 0; this.scene.add(this.brood);
    this.you = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8), new THREE.MeshLambertMaterial({ color: 0x3359a0 }));
    this.scene.add(this.you);
    this.stick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.1), new THREE.MeshLambertMaterial({ color: 0xc9a46a }));
    this.camera.add(this.stick); this.scene.add(this.camera);
    this.stick.position.set(0.35, -0.3, -0.7);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("mousedown", this.onMouse);
    window.addEventListener("mousemove", this.onMove);
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("keyup", this.onKeyUp, true);
    document.addEventListener("pointerlockchange", this.onLockChange);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private mat(name: string, color: number, emissive = 0) {
    return (this.mats[name] ??= new THREE.MeshLambertMaterial({ color, emissive }));
  }
  private buildRoom() {
    for (const b of this.w.boxes) {
      const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
      const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this.mat(`rock-${b.kind}`, ROCK[b.kind] ?? 0x555555));
      m.position.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x8a8378, transparent: true, opacity: 0.35 }));
      m.add(edges);
      this.scene.add(m); this.roomMeshes.push(m);
      /* Walls and ceiling cut away when the camera is beyond them. */
      if (b.min[0] <= -ROOM.x - 1) this.walls.push({ mesh: m, out: [-1, 0, 0], at: -ROOM.x });
      else if (b.max[0] >= ROOM.x + 1 && b.min[0] >= ROOM.x - 0.1) this.walls.push({ mesh: m, out: [1, 0, 0], at: ROOM.x });
      else if (b.max[2] <= -ROOM.z + 0.1) this.walls.push({ mesh: m, out: [0, 0, -1], at: -ROOM.z });
      else if (b.min[2] >= ROOM.z - 0.1) this.walls.push({ mesh: m, out: [0, 0, 1], at: ROOM.z });
      else if (b.min[1] >= ROOM.y - 0.1) this.walls.push({ mesh: m, out: [0, 1, 0], at: ROOM.y });
    }
    /* A block grid on the floor, faint, for scale. */
    const grid = new THREE.GridHelper(60, 60, 0x7d776c, 0x6a655c);
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.18;
    grid.position.y = 0.01; this.scene.add(grid);
  }
  private rigOf(c: Creature): Rig {
    const found = this.rigs.find((r) => r.c === c);
    if (found) return found;
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: c.tint });
    const hair = this.mat(`hair-${c.tint}`, c.tint === 0x0e0b0a ? 0x21190f : 0x5a2510);
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin); body.scale.set(1.05, 0.7, 1.25);
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hair); abdomen.scale.set(1.45, 1.2, 1.85);
    const head = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), skin); skull.scale.set(1, 0.8, 1.05); head.add(skull);
    const eyes: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.14 : 0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc71a }));
      const row = i < 4 ? 0 : 1, col = (i % 4) - 1.5;
      e.position.set(col * 0.22, 0.28 + row * 0.14, 0.58 - Math.abs(col) * 0.06); head.add(e); eyes.push(e);
    }
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), this.mat("fang", 0x080505)); f.position.set(s * 0.18, -0.3, 0.6); f.rotation.x = Math.PI * 0.85; head.add(f); }
    const legs = c.legs.map(() => {
      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 1, 6), hair);
      const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 1, 6), skin);
      const stump = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), this.mat("wound", 0x6b8f2a, 0x223300));
      g.add(femur, tibia, stump); return { femur, tibia, stump };
    });
    const silk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), this.mat("silk", 0xdbd9cc, 0x444444));
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.18), new THREE.MeshBasicMaterial({ color: 0x5dffa8, depthTest: false, transparent: true }));
    hp.renderOrder = 5;
    g.add(body, abdomen, head, silk, hp);
    this.scene.add(g);
    const r: Rig = { c, group: g, body, abdomen, head, eyes, legs, silk, abdLag: new THREE.Vector3(), hp };
    this.rigs.push(r);
    return r;
  }
  /** Lays a cylinder from a to b. */
  private bone(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a), l = d.length();
    m.visible = l > 0.01;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }
  private drawCreature(r: Rig, dt: number) {
    const c = r.c, { r: right, u, f } = frame(c);
    const R = V(right), U = V(u), F = V(f), B = V(bodyPos(c));
    const m = new THREE.Matrix4().makeBasis(R, U, F);
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    r.body.position.copy(B); r.body.quaternion.copy(q);
    /* The abdomen on its own spring: it lags turns and swings on stops and landings; it breathes. */
    const want = B.clone().addScaledVector(F, -2.4).addScaledVector(U, 0.45);
    if (r.abdLag.lengthSq() === 0) r.abdLag.copy(want);
    r.abdLag.lerp(want, Math.min(1, dt * 9));
    r.abdomen.position.copy(r.abdLag);
    r.abdomen.quaternion.copy(q);
    const breathe = 1 + Math.sin(performance.now() / 1000 * Math.PI * 2 * 0.35) * 0.03 + (c.state === "dead" && !c.burst ? Math.min(0.5, c.deadT * 0.3) : 0);
    r.abdomen.scale.set(1.45 * breathe, 1.2 * breathe, 1.85 * breathe);
    r.abdomen.visible = !(c.state === "dead" && c.burst);
    const rear = c.doing === "strike" ? Math.sin(Math.min(1, (0.7 - c.strikeT) / 0.4) * Math.PI) * 0.5 : 0;
    r.head.position.copy(B).addScaledVector(F, 1.55).addScaledVector(U, 0.15 + rear * 0.8);
    r.head.quaternion.copy(q);
    const eye = c.state === "dead" ? 0x2a2a2a : c.hurt > 0 ? 0xffffff : MOOD_EYE[c.mood] ?? 0xffc71a;
    for (const e of r.eyes) (e.material as THREE.MeshBasicMaterial).color.setHex(eye);
    (r.body.material as THREE.MeshLambertMaterial).emissive.setHex(c.hurt > 0 ? 0x661010 : 0x000000);
    c.legs.forEach((l, i) => {
      const L = r.legs[i]!, hip = V(hipOf(c, l));
      L.stump.visible = l.gone; L.stump.position.copy(hip);
      if (l.gone) { L.femur.visible = false; L.tibia.visible = false; return; }
      let foot = V(l.foot);
      if (c.state === "dead") {
        /* Pressure gone: the legs curl in over the body. */
        const curl = Math.min(1, c.deadT / 0.9);
        const tw = c.deadT < 3 ? Math.sin(c.deadT * 23 + i) * 0.15 * (1 - c.deadT / 3) : 0;
        foot = hip.clone().addScaledVector(R, l.side * (2.6 - curl * 1.6)).addScaledVector(U, curl * 1.8 + tw).addScaledVector(F, (l.k - 1.5) * -0.6);
      }
      /* Two-bone reach: the knee bends up and out. */
      const a = 2.45, b = 2.9, d = foot.clone().sub(hip), dl = Math.min(a + b - 0.01, Math.max(0.3, d.length()));
      const dir = d.clone().normalize();
      const out = R.clone().multiplyScalar(l.side).add(U.clone().multiplyScalar(1.4)).normalize();
      const bend = out.sub(dir.clone().multiplyScalar(out.dot(dir))).normalize();
      const x = (a * a - b * b + dl * dl) / (2 * dl), y = Math.sqrt(Math.max(0, a * a - x * x));
      const knee = hip.clone().addScaledVector(dir, x).addScaledVector(bend, y);
      this.bone(L.femur, hip, knee); this.bone(L.tibia, knee, hip.clone().addScaledVector(dir, dl));
    });
    r.silk.visible = !!c.silk;
    if (c.silk) this.bone(r.silk, V(c.silk.anchor), B.clone().addScaledVector(F, -2.8));
    /* Health over its back (only once hurt). */
    const frac = c.hp / c.maxHp;
    r.hp.visible = frac < 1 && c.state !== "dead";
    r.hp.position.copy(B).add(new THREE.Vector3(0, 3.2, 0));
    r.hp.scale.set(Math.max(0.02, frac), 1, 1);
    r.hp.quaternion.copy(this.camera.quaternion);
    (r.hp.material as THREE.MeshBasicMaterial).color.setHex(frac > 0.5 ? 0x5dffa8 : frac > 0.25 ? 0xffcf5d : 0xff4d4d);
  }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const w = this.w;
    if (this.firstPerson && w.player) {
      const k = this.keys, p = w.player;
      walkPlayer(w, { f: (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0), r: (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0), jump: k.has("Space"), sprint: k.has("ShiftLeft") || k.has("ControlLeft") }, this.paused ? 0 : dt);
      this.camera.position.set(p.pos[0], p.pos[1] + 1.62, p.pos[2]);
      this.camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    }
    if (!this.paused) step(w, dt);
    /* Creatures that left the world lose their rig. */
    this.rigs = this.rigs.filter((r) => { const on = w.creatures.includes(r.c); if (!on) this.scene.remove(r.group); return on; });
    for (const c of w.creatures) this.drawCreature(this.rigOf(c), dt * (this.paused ? 0 : 1));
    this.marker.visible = !!w.marker;
    if (w.marker) { this.marker.position.set(w.marker[0], w.marker[1] + 0.08, w.marker[2]); this.marker.rotation.x = Math.PI / 2; }
    const tmp = new THREE.Object3D();
    this.brood.count = Math.min(80, w.brood.length);
    for (let i = 0; i < this.brood.count; i++) { const b = w.brood[i]!; tmp.position.set(b.pos[0], b.pos[1] + 0.2, b.pos[2]); tmp.updateMatrix(); this.brood.setMatrixAt(i, tmp.matrix); }
    this.brood.instanceMatrix.needsUpdate = true;
    this.you.visible = !!w.player && !this.firstPerson;
    if (w.player) this.you.position.set(w.player.pos[0], w.player.pos[1] + 0.9, w.player.pos[2]);
    this.stick.visible = this.firstPerson;
    this.swingT = Math.max(0, this.swingT - dt);
    this.stick.rotation.set(-Math.sin((this.swingT / 0.3) * Math.PI) * 1.1, 0, 0);
    if (!this.firstPerson) {
      this.orbit.update();
      for (const x of this.walls) { const c = this.camera.position.toArray() as Vec, s = x.out[0] * c[0] + x.out[1] * c[1] + x.out[2] * c[2]; x.mesh.visible = s < Math.abs(x.at) - 0.5; }
    } else for (const x of this.walls) x.mesh.visible = true;
    this.flash = Math.max(0, this.flash - dt);
    this.renderer.render(this.scene, this.camera);
  };
  /** Your swing (left click in 1st person). */
  hit() {
    if (!this.w.player || this.swingT > 0.1) return null;
    this.swingT = 0.3;
    const d = new THREE.Vector3(); this.camera.getWorldDirection(d);
    return swing(this.w, this.camera.position.toArray() as Vec, d.toArray() as Vec, 5);
  }
  setFirstPerson(on: boolean) {
    this.firstPerson = on;
    this.orbit.enabled = !on;
    if (on) { this.camera.fov = 100; void this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); }
    else { this.camera.fov = 55; this.camera.position.set(4, 17, 30); this.orbit.target.set(0, 4, 0); if (document.pointerLockElement) document.exitPointerLock(); }
    this.camera.updateProjectionMatrix();
  }
  locked() { return document.pointerLockElement === this.renderer.domElement; }
  private onDown = (e: PointerEvent) => {
    if (this.firstPerson) { if (!this.locked()) void this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); return; }
    /* Shift-click (or a click without a drag) puts the target marker on whatever surface is under the mouse. */
    const sx = e.clientX, sy = e.clientY;
    const up = (u: PointerEvent) => {
      window.removeEventListener("pointerup", up);
      if (Math.hypot(u.clientX - sx, u.clientY - sy) > 4) return;
      const r = this.renderer.domElement.getBoundingClientRect();
      this.ray.setFromCamera(new THREE.Vector2(((u.clientX - r.left) / r.width) * 2 - 1, -((u.clientY - r.top) / r.height) * 2 + 1), this.camera);
      const hit = this.ray.intersectObjects(this.roomMeshes.filter((m) => m.visible), false)[0];
      if (hit) { const at = hit.point.toArray() as Vec; this.w.marker = at; this.onPick?.(at); }
    };
    window.addEventListener("pointerup", up);
  };
  private onMouse = (e: MouseEvent) => { if (this.firstPerson && this.locked() && e.button === 0) this.hit(); };
  private onMove = (e: MouseEvent) => {
    if (!this.firstPerson || !this.locked() || !this.w.player) return;
    this.w.player.yaw -= e.movementX * 0.0025;
    this.w.player.pitch = Math.max(-1.5, Math.min(1.5, this.w.player.pitch - e.movementY * 0.0025));
  };
  private mine(e: KeyboardEvent) { return this.firstPerson && !(e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]"); }
  private onKey = (e: KeyboardEvent) => { if (!this.mine(e)) return; this.keys.add(e.code); if (["Space", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) { e.preventDefault(); e.stopPropagation(); } };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private onLockChange = () => { if (!this.locked()) this.keys.clear(); };
  private resize() {
    const r = this.host.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.orbit.dispose();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown); el.removeEventListener("mousedown", this.onMouse);
    window.removeEventListener("mousemove", this.onMove); window.removeEventListener("keydown", this.onKey, true); window.removeEventListener("keyup", this.onKeyUp, true);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    if (document.pointerLockElement === el) document.exitPointerLock();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); });
    this.renderer.dispose(); el.remove();
  }
}
