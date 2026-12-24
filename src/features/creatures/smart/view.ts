/**
 * 🧠 SMARTMOBS: why, for the eye. Point at a mob and a small card says what it does, wants and senses. With the switch
 * on, every mob's sight is a fan on the ground (cut short by hills and trunks), the sound it makes is a ring (wider the
 * louder), and its scent drifts off down the wind in puffs. All of them share three drawn things, whatever their number.
 */
import * as THREE from "three";
import type { Land, Mob, SmartField } from "./field";
import { BEAM } from "./field";

const RAYS = 20, MOST = 60, SEG = 40, PUFFS = 14;
/** A frame's time: none when it is no number or runs backwards, a tenth of a second at most after a stall. */
const frameTime = (dt: number) => (Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0);

export class SmartView {
  /** Whose card is up. */
  over: string | null = null;
  raining = false;
  private box: HTMLDivElement | null = null;
  private text = "";
  private cones: THREE.Mesh | null = null;
  private rings: THREE.LineSegments | null = null;
  private scent: THREE.Points | null = null;
  private drops: THREE.LineSegments | null = null;
  private left = 0;
  /** The scent and the rain each keep their own time: both on, neither runs double. */
  private scentClock = 0;
  private rainClock = 0;
  /** The mobs drawn this frame, the same list filled again each time. */
  private mobs: Mob[] = [];
  private disposed = false;
  private v = new THREE.Vector3();
  constructor(readonly scene: THREE.Object3D, readonly host: HTMLElement) {}

  /** The card by the mob under the pointer. */
  card(f: SmartField, camera: THREE.PerspectiveCamera, canvas: HTMLElement, at: { x: number; y: number } | null) {
    if (this.disposed) return;
    let best: Mob | null = null, bestD = 1.15, bx = 0, by = 0, br = 0;
    const r = canvas.getBoundingClientRect(), h = this.host.getBoundingClientRect();
    /* a view with no real angle shows nothing to point at */
    if (at && camera.fov > 0 && camera.fov < 180 && at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom) {
      const half = r.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      for (const m of f.mobs.values()) {
        const b = m.b, dist = this.v.set(b.x, b.y + b.r * 0.6, b.z).distanceTo(camera.position);
        this.v.project(camera);
        if (this.v.z > 1 || this.v.z < -1) continue;
        const x = r.left + ((this.v.x + 1) / 2) * r.width, y = r.top + ((1 - this.v.y) / 2) * r.height, px = Math.max(14, (b.r * half) / Math.max(0.5, dist)), d = Math.hypot(x - at.x, y - at.y) / px;
        if (d < bestD) { bestD = d; best = m; bx = x; by = y; br = px; }
      }
    }
    /* A panel over it: not the view you point at. */
    if (best && at) { const top = document.elementFromPoint(at.x, at.y); if (top && !this.host.contains(top) && !top.contains(this.host)) best = null; }
    this.over = best?.id ?? null;
    if (!best) { if (this.box) this.box.style.display = "none"; return; }
    if (!this.box) {
      this.box = document.createElement("div");
      this.box.dataset.smartCard = "";
      this.box.style.cssText = "position:absolute;pointer-events:none;z-index:4;max-width:250px;padding:7px 9px;border-radius:8px;background:rgba(14,12,20,.9);border:1px solid rgba(255,255,255,.16);color:#f3f0fa;font:600 12px/1.35 Inter,system-ui,sans-serif";
      this.host.appendChild(this.box);
    }
    const rep = f.report(best.id)!, key = JSON.stringify([rep.name, rep.does, rep.wants, rep.senses]);
    if (key !== this.text) {
      this.text = key;
      const row = (k: string, v: string, c: string) => { const d = document.createElement("div"), b = document.createElement("span"); b.textContent = `${k} `; b.style.color = c; d.append(b, v); d.dataset.smart = k.toLowerCase(); return d; };
      const head = document.createElement("div"); head.textContent = rep.name; head.style.cssText = "font-weight:800;font-size:13px;margin-bottom:2px";
      this.box.replaceChildren(head, row("Does", rep.does, "#ffd479"), row("Wants", rep.wants, "#ff9ec4"), row("Senses", rep.senses.join(", "), "#7fe0c2"));
    }
    this.box.style.display = "block";
    const w = this.box.offsetWidth, tall = this.box.offsetHeight, side = bx + br + 12 + w < r.right ? bx + br + 12 : bx - br - 12 - w;
    this.box.style.left = `${Math.max(4, Math.min(r.width - w - 4, side - r.left)) + r.left - h.left}px`;
    this.box.style.top = `${Math.max(4, Math.min(r.height - tall - 4, by - tall / 2 - r.top)) + r.top - h.top}px`;
  }

  private make() {
    const add = <T extends THREE.Object3D>(o: T, name: string, order: number) => { o.name = name; o.renderOrder = order; o.frustumCulled = false; this.scene.add(o); return o; };
    const geo = (n: number, colour = true) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); if (colour) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); return g; };
    this.cones = add(new THREE.Mesh(geo(MOST * RAYS * 3), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })), "smart_sight", 4);
    this.rings = add(new THREE.LineSegments(geo(MOST * SEG * 2), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false })), "smart_sound", 5);
    this.scent = add(new THREE.Points(geo(MOST * PUFFS), new THREE.PointsMaterial({ vertexColors: true, size: 0.45, transparent: true, opacity: 0.55, depthWrite: false })), "smart_scent", 6);
  }
  /** What everyone senses and gives away, drawn on the ground. */
  senses(f: SmartField, dt: number) {
    if (this.disposed) return;
    dt = frameTime(dt);
    if (!this.cones) this.make();
    const C = this.cones!, R = this.rings!, S = this.scent!;
    C.visible = R.visible = S.visible = true;
    this.scentClock += dt;
    const mobs = this.mobs; mobs.length = 0;
    for (const m of f.mobs.values()) { if (mobs.length >= MOST) break; mobs.push(m); }
    const L = f.land, up = (x: number, z: number) => { const g = L.ground(x, z) ?? 0, w = L.water(x, z); return (w !== null && w > g ? w : g) + 0.12; };
    /* The wind carries the puffs: drawn every frame. */
    const sp = S.geometry.getAttribute("position") as THREE.BufferAttribute, sc = S.geometry.getAttribute("color") as THREE.BufferAttribute, [wx, wz] = L.wind ?? [1, 0], wl = Math.max(0.05, Math.hypot(wx, wz));
    let n = 0;
    for (const m of mobs) { const long = 10 + m.b.r * 5; for (let i = 0; i < PUFFS; i++) { const k = (this.scentClock * 0.12 + i / PUFFS + (m.seed % 10) / 10) % 1, d = k * long, j = Math.sin(i * 12.9 + m.seed) * (m.b.r * 0.4 + d * 0.22), x = m.b.x + (wx / wl) * d - (wz / wl) * j, z = m.b.z + (wz / wl) * d + (wx / wl) * j; sp.setXYZ(n, x, up(x, z) + 0.4 + m.b.r * 0.3, z); const a = 1 - k * 0.85, hurt = m.b.hp < 0.6; sc.setXYZ(n++, (hurt ? 1 : 0.62) * a, (hurt ? 0.3 : 0.9) * a, (hurt ? 0.25 : 0.45) * a); } }
    sp.needsUpdate = sc.needsUpdate = true; S.geometry.setDrawRange(0, n);
    if ((this.left -= dt) > 0) return;
    this.left = 0.1;
    const cp = C.geometry.getAttribute("position") as THREE.BufferAttribute, cc = C.geometry.getAttribute("color") as THREE.BufferAttribute, rp = R.geometry.getAttribute("position") as THREE.BufferAttribute, rc = R.geometry.getAttribute("color") as THREE.BufferAttribute;
    let c = 0, q = 0;
    for (const m of mobs) {
      const b = m.b, beam = m.scan !== null /* 🌋 the searching beam */, far = beam ? f.beamOf(m) : f.sightOf(m), half = beam ? BEAM : f.fovOf(m), turned = b.heading + (m.scan ?? 0), eye = b.y + b.r * 0.9 + 0.6, hunter = m.kind.hunts !== "none", col = beam ? [1, 0.95, 0.5] : hunter ? [1, 0.55, 0.25] : [0.35, 0.75, 1];
      let px = 0, pz = 0;
      for (let i = 0; i <= RAYS; i++) {
        const a = turned - half + (i / RAYS) * half * 2, sx = Math.sin(a), cz = Math.cos(a);
        let d = b.r + 1;
        for (; d < far; d += 1) { const x = b.x + sx * d, z = b.z + cz * d, g = L.ground(x, z), v = f.cover(x, z); if ((g !== null && g > eye) || v === "tree" || v === "rock") break; }
        const x = b.x + sx * Math.min(d, far), z = b.z + cz * Math.min(d, far);
        if (i) { for (const [vx, vz, s] of [[b.x, b.z, 1], [px, pz, 0.45], [x, z, 0.45]] as const) { cp.setXYZ(c, vx, up(vx, vz), vz); cc.setXYZ(c++, col[0]! * s, col[1]! * s, col[2]! * s); } }
        px = x; pz = z;
      }
      const loud = f.loudOf(b) + b.r;
      for (let i = 0; i < SEG; i++) for (const k of [i, i + 1]) { const a = (k / SEG) * Math.PI * 2, x = b.x + Math.sin(a) * loud, z = b.z + Math.cos(a) * loud; rp.setXYZ(q, x, up(x, z), z); rc.setXYZ(q++, 1, 0.85, 0.4); }
    }
    for (const a of [cp, cc, rp, rc]) a.needsUpdate = true;
    C.geometry.setDrawRange(0, c); R.geometry.setDrawRange(0, q);
  }
  hide() { this.mobs.length = 0; for (const o of [this.cones, this.rings, this.scent]) if (o) o.visible = false; }

  /** Rain round the camera, in short straight blocks of water as the game draws it. */
  rain(on: boolean, dt: number, eye: THREE.Vector3, land: Land) {
    if (this.disposed) return;
    dt = frameTime(dt);
    this.raining = on;
    if (!this.drops) { if (!on) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(900 * 6), 3).setUsage(THREE.DynamicDrawUsage)); this.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8fb4e8, transparent: true, opacity: 0.45, depthWrite: false })); this.drops.name = "smart_rain"; this.drops.frustumCulled = false; this.scene.add(this.drops); }
    this.drops.visible = on;
    if (!on) return;
    this.rainClock += dt;
    const p = this.drops.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < 900; i++) { const x = eye.x + (((i * 37.17) % 48) - 24), z = eye.z + (((i * 53.71) % 48) - 24), y = eye.y + 12 - ((this.rainClock * 22 + i * 7.3) % 26), g = land.ground(x, z) ?? -1e3, low = Math.max(g, y); p.setXYZ(i * 2, x, low, z); p.setXYZ(i * 2 + 1, x, Math.max(low, y + 0.8), z); }
    p.needsUpdate = true;
  }
  clear() { this.hide(); if (this.box) this.box.style.display = "none"; if (this.drops) this.drops.visible = false; this.raining = false; this.over = null; }
  /** Closed for good: everything it drew is let go of, and nothing is drawn after. */
  dispose() {
    this.disposed = true;
    this.box?.remove();
    for (const o of [this.cones, this.rings, this.scent, this.drops]) if (o) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.box = this.cones = this.rings = this.scent = this.drops = null;
    this.text = ""; this.over = null; this.raining = false; this.left = 0; this.mobs.length = 0;
  }
}
