"use client";

/**
 * The Workshop's 3D bay, and the only file in this system that imports Three.js.
 *
 * Everything on screen is assembled from `pack.rig`, so a new vehicle needs data, not code. How the data is read:
 *   - Positions are metres in the pack's own space, Y up. Which way is "forward" is worked out from the wheels
 *     (or from the propeller on a boat), so a pack may lie along X or Z.
 *   - `size` is the full width/height/depth before rotation. Cylinders and cones stand along Y. Rotations are radians.
 *   - Ground is worked out from the wheels; on a boat y = 0 is the waterline.
 *   - Wheels and brake discs always face sideways, whatever rotation the pack gives them.
 *   - `engine.center` is the middle of the crankshaft. The crank follows `layout` (transverse = across the car), so
 *     quarter turns in `rotationY` are ignored.
 *   - The cover swings about `coverHinge` in whichever direction lifts it.
 */

import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  CameraPreset,
  EngineCutawaySpec,
  ModdableItemPack,
  ModSlot,
  ModSlotId,
  PartMeshDesc,
  Workshop3DCanvasProps,
} from "./types";

const DEG = Math.PI / 180;
const INCH = 0.0254;
const CLICK_SLOP_PX = 6;
const FLIGHT_SEC = 0.95;
/** Real wheel lean is only a couple of degrees; doubled so it can be seen from across the bay. */
const CAMBER_SHOW = 2;
const PITCH_SHOW = 1.5;
/** The bump plays slower than life so the bounce can be followed by eye. */
const BUMP_SLOWMO = 0.5;
const UP = new THREE.Vector3(0, 1, 0);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: number | undefined, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const ramp = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach: covers about 63% of the gap every `tau` seconds. */
const chase = (from: number, to: number, tau: number, dt: number) => to + (from - to) * Math.exp(-dt / tau);

interface Disposable {
  dispose(): void;
}

class Bag {
  private items = new Set<Disposable>();
  own<T extends Disposable>(item: T): T {
    this.items.add(item);
    return item;
  }
  empty() {
    for (const item of this.items) item.dispose();
    this.items.clear();
  }
}

/* ------------------------------------------------------------------ */
/* Textures, all generated as raw pixels                               */
/* ------------------------------------------------------------------ */

type Pixel = readonly [number, number, number, number?];

function paintTexture(w: number, h: number, paint: (x: number, y: number) => Pixel, color = true): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a = 255] = paint(x, y);
      data.set([clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), clamp(a, 0, 255)], (y * w + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const speck = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type RotorKind = "iron" | "slotted" | "carbon";
type TreadKind = "street" | "summer" | "slick";

function rotorTexture(kind: RotorKind) {
  const n = 256;
  return paintTexture(n, n, (x, y) => {
    const dx = (x + 0.5) / n - 0.5;
    const dy = (y + 0.5) / n - 0.5;
    const r = Math.hypot(dx, dy) * 2;
    const a = Math.atan2(dy, dx);
    if (kind === "carbon") {
      const weave = ((x >> 3) + (y >> 3)) % 2 === 0 ? 14 : -8;
      const twelve = (Math.PI * 2) / 24;
      const local = Math.abs((((a + r * 1.4) % twelve) + twelve) % twelve - twelve / 2) * r;
      const ringGap = Math.abs(((r * 9) % 1) - 0.5) / 9;
      const hole = r > 0.55 && r < 0.95 && Math.hypot(local, ringGap) < 0.022;
      const v = hole ? 8 : 92 + weave + speck(x, y) * 26;
      return [v, v, v * 1.05];
    }
    const v = 205 + Math.sin(r * 190) * 12 + speck(Math.round(r * 120), 3) * 24;
    if (kind === "slotted" && r > 0.52 && r < 0.96) {
      const step = (Math.PI * 2) / 10;
      const off = Math.abs((((a + r * 1.1) % step) + step) % step - step / 2) * r;
      if (off < 0.02) return [45, 45, 50];
    }
    return [v, v, v];
  });
}

/** Across the texture (v) runs the tyre's profile: sidewall, tread, sidewall, bead. See `tireGeometry`. */
function treadTexture(kind: TreadKind) {
  return paintTexture(64, 192, (x, y) => {
    const v = y / 192;
    const inTread = v > 1 / 3 && v < 1 / 2;
    if (!inTread) {
      const band = Math.min(Math.abs(v - 0.25), Math.abs(v - 0.585));
      if (kind === "slick" && band < 0.018) return [250, 204, 21];
      if (kind === "summer" && band < 0.006) return [190, 195, 205];
      return [92, 92, 96];
    }
    const t = (v - 1 / 3) * 6;
    const grooves = kind === "slick" ? [0.4, 0.6] : [0.2, 0.4, 0.6, 0.8];
    if (grooves.some((g) => Math.abs(t - g) < 0.025)) return [18, 18, 20];
    const cuts = kind === "street" ? 4 : kind === "summer" ? 2 : 0;
    if (cuts && (x + Math.round(t * 26)) % (64 / cuts) < 3) return [28, 28, 31];
    return [112, 112, 116];
  });
}

function makeTextures(bag: Bag) {
  const waves = [[1, 2, 1], [3, -1, 0.7], [-2, 4, 0.5], [5, 3, 0.35], [-6, 5, 0.25], [8, -7, 0.18]] as const;
  const tau = Math.PI * 2;
  return {
    floor: bag.own(paintTexture(512, 512, (x, y) => {
      const seam = x < 3 || y < 3;
      const v = seam ? 12 : 42 + speck(x, y) * 9 + (speck(x + 9, y * 3) > 0.992 ? 50 : 0) + Math.sin(x / 41) * Math.sin(y / 57) * 4;
      return [v * 0.93, v, v * 1.14];
    })),
    brushed: bag.own(paintTexture(128, 128, (x, y) => {
      const v = 206 + speck(3, y) * 34 + speck(x >> 4, y) * 14;
      return [v, v, v];
    })),
    ripple: bag.own(paintTexture(256, 256, (x, y) => {
      let gx = 0;
      let gy = 0;
      for (const [kx, ky, a] of waves) {
        const c = Math.cos(tau * ((kx * x + ky * y) / 256) + kx * 1.7) * a;
        gx += c * kx;
        gy += c * ky;
      }
      const n = new THREE.Vector3(-gx * 0.07, -gy * 0.07, 1).normalize();
      return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
    }, false)),
    wall: bag.own(paintTexture(128, 128, (x, y) => {
      const v = x < 2 || y < 2 ? 14 : 34 + (y / 128) * 10 + speck(x, y) * 3;
      return [v * 0.9, v, v * 1.2];
    })),
    drawers: bag.own(paintTexture(64, 64, (x, y) => {
      const row = y % 13;
      if (row < 1) return [30, 30, 34];
      if (row === 9 && x > 8 && x < 56) return [235, 238, 245];
      return [170, 170, 176];
    })),
    glow: bag.own(paintTexture(64, 64, (x, y) => {
      const f = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31);
      return [255, 255, 255, f * f * 255];
    })),
    rotor: { iron: bag.own(rotorTexture("iron")), slotted: bag.own(rotorTexture("slotted")), carbon: bag.own(rotorTexture("carbon")) },
    tread: { street: bag.own(treadTexture("street")), summer: bag.own(treadTexture("summer")), slick: bag.own(treadTexture("slick")) },
  };
}
type Textures = ReturnType<typeof makeTextures>;

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

/** Joins shapes that share a material, so one part stays one mesh. Consumes its inputs. */
function mergeShapes(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const flat = list.map((g) => {
    if (!g.index) return g;
    const open = g.toNonIndexed();
    g.dispose();
    return open;
  });
  for (const [name, width] of [["position", 3], ["normal", 3], ["uv", 2]] as const) {
    const total = flat.reduce((sum, g) => sum + g.getAttribute(name).count, 0);
    const data = new Float32Array(total * width);
    let at = 0;
    for (const g of flat) {
      const src = g.getAttribute(name);
      for (let i = 0; i < src.count; i++) for (let c = 0; c < width; c++) data[at++] = src.getComponent(i, c);
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, width));
  }
  for (const g of flat) g.dispose();
  return out;
}

/** A box with softened edges, so panels catch the studio lights instead of looking like cardboard. */
function softBox(w: number, h: number, d: number, maxEdge = 0.035): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2] as const;
  const r = Math.min(maxEdge, Math.min(w, h, d) * 0.28);
  const geo = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5);
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const outer = new THREE.Vector3();
  const inner = new THREE.Vector3();
  const place = (unit: number, h2: number) => {
    const step = Math.round((unit + 0.5) * 5);
    return [-h2, -h2 + r * 0.42, -h2 + r, h2 - r, h2 - r * 0.42, h2][step] ?? 0;
  };
  for (let i = 0; i < pos.count; i++) {
    outer.set(place(pos.getX(i), half[0]), place(pos.getY(i), half[1]), place(pos.getZ(i), half[2]));
    inner.set(clamp(outer.x, r - half[0], half[0] - r), clamp(outer.y, r - half[1], half[1] - r), clamp(outer.z, r - half[2], half[2] - r));
    outer.sub(inner).normalize();
    nor.setXYZ(i, outer.x, outer.y, outer.z);
    outer.multiplyScalar(r).add(inner);
    pos.setXYZ(i, outer.x, outer.y, outer.z);
  }
  return geo;
}

/** Hollow, so the brakes stay visible through the wheel. Axle along Y. */
function tireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const bead = radius * 0.7;
  const w = width / 2;
  const profile = [[bead, -w * 0.8], [radius * 0.92, -w], [radius, -w * 0.78], [radius, w * 0.78], [radius * 0.92, w], [bead, w * 0.8], [bead, -w * 0.8]];
  return new THREE.LatheGeometry(profile.map(([r = 0, y = 0]) => new THREE.Vector2(r, y)), 56);
}

/** Ten slim twin spokes on the outer face (+Y), with an open barrel behind them. */
function rimGeometry(radius: number, width: number): THREE.BufferGeometry {
  const w = width / 2;
  const lip = [[radius * 0.93, -w], [radius, -w], [radius, w], [radius * 0.9, w], [radius * 0.93, w * 0.8], [radius * 0.93, -w]];
  const shapes: THREE.BufferGeometry[] = [
    new THREE.LatheGeometry(lip.map(([r = 0, y = 0]) => new THREE.Vector2(r, y)), 48),
    new THREE.CylinderGeometry(radius * 0.2, radius * 0.24, width * 0.16, 20).translate(0, w * 0.72, 0),
  ];
  for (let i = 0; i < 10; i++) {
    const a = (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.17 : -0.17);
    shapes.push(softBox(radius * 0.78, width * 0.1, radius * 0.085).translate(radius * 0.55, w * 0.74, 0).rotateY(a));
  }
  return mergeShapes(shapes);
}

function rotorGeometry(radius: number, width: number): THREE.BufferGeometry {
  const t = clamp(width, 0.018, 0.045);
  return mergeShapes([
    new THREE.CylinderGeometry(radius, radius, t, 56),
    new THREE.CylinderGeometry(radius * 0.42, radius * 0.48, t * 2.2, 28),
  ]);
}

function plainGeometry(desc: PartMeshDesc, roundScale: number, maxEdge: number): THREE.BufferGeometry {
  const [x, y, z] = desc.size.map((v) => Math.max(0.004, Math.abs(num(v, 0.1)))) as [number, number, number];
  const k = roundScale;
  switch (desc.primitive) {
    case "box":
      return softBox(x, y, z, maxEdge);
    case "cylinder":
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 32).scale(x * k, y, z * k);
    case "cone":
      return new THREE.ConeGeometry(0.5, 1, 32).scale(x * k, y, z * k);
    case "sphere":
      return new THREE.SphereGeometry(0.5, 32, 20).scale(x * k, y * k, z * k);
    case "torus": {
      // The thinnest side is the tube; the ring lies flat across the other two.
      const thin = Math.min(x, y, z);
      const wide = Math.max(x, y, z);
      const tube = Math.min(thin / 2, wide * 0.2) * k;
      const geo = new THREE.TorusGeometry((wide / 2) * k - tube, tube, 16, 44);
      if (thin === z) return geo;
      return thin === y ? geo.rotateX(Math.PI / 2) : geo.rotateY(Math.PI / 2);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Reading the rig                                                     */
/* ------------------------------------------------------------------ */

interface Frame {
  fwd: THREE.Vector3;
  /** Right-hand side. Turning a positive angle about it lifts the nose. */
  side: THREE.Vector3;
  center: THREE.Vector3;
  ground: number;
  /** 2 when the pack writes round parts as a radius instead of a full width. */
  roundScale: number;
}

const isWheel = (d: PartMeshDesc) => d.rigGroup === "frontWheels" || d.rigGroup === "rearWheels";
const isBrake = (d: PartMeshDesc) => d.rigGroup === "brakesFront" || d.rigGroup === "brakesRear";
const isFrontAxle = (d: PartMeshDesc) => d.rigGroup === "frontWheels" || d.rigGroup === "brakesFront";
const isRound = (d: PartMeshDesc) => d.primitive === "cylinder" || d.primitive === "torus";
const at = (d: PartMeshDesc) => new THREE.Vector3(num(d.position[0], 0), num(d.position[1], 0), num(d.position[2], 0));

function middle(parts: readonly PartMeshDesc[]): THREE.Vector3 | null {
  if (!parts.length) return null;
  return new THREE.Box3().setFromPoints(parts.map(at)).getCenter(new THREE.Vector3());
}

function readFrame(pack: ModdableItemPack): Frame {
  const { parts, wheelRadiusM, engine } = pack.rig;
  const front = middle(parts.filter((d) => d.rigGroup === "frontWheels"));
  const rear = middle(parts.filter((d) => d.rigGroup === "rearWheels"));
  const hull = middle(parts.filter((d) => d.rigGroup === "waterHull" || d.rigGroup === "bodyShell")) ?? middle(parts) ?? new THREE.Vector3();
  const prop = middle(parts.filter((d) => d.rigGroup === "propeller"));
  const raw = front && rear ? front.clone().sub(rear) : prop ? hull.clone().sub(prop) : new THREE.Vector3(engine.coverAxis === "x" ? 0 : 1, 0, engine.coverAxis === "x" ? 1 : 0);
  const fwd = Math.abs(raw.x) > Math.abs(raw.z) ? new THREE.Vector3(Math.sign(raw.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(raw.z) || 1);
  const side = fwd.clone().cross(UP);

  const wheels = parts.filter((d) => isWheel(d) && isRound(d));
  const biggest = Math.max(0, ...wheels.map((d) => Math.max(...d.size)));
  const lowest = Math.min(...parts.map((d) => num(d.position[1], 0) - num(d.size[1], 0) / 2));
  const center = front && rear ? front.clone().add(rear).multiplyScalar(0.5) : hull;
  const ground = front && rear ? Math.min(front.y, rear.y) - wheelRadiusM : Number.isFinite(lowest) ? lowest : 0;
  return { fwd, side, center, ground, roundScale: biggest > 0 && biggest < wheelRadiusM * 1.5 ? 2 : 1 };
}

const GROUP_SLOT: Partial<Record<PartMeshDesc["rigGroup"], string>> = {
  frontWheels: "tires", rearWheels: "tires", brakesFront: "brakes", brakesRear: "brakes", suspension: "suspension",
  cooling: "cooling", aero: "aero", propeller: "prop", trimTabs: "trim",
};

/** The look each slot is currently wearing. */
function activeVariants(pack: ModdableItemPack, slots: Record<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const slot of pack.slots) {
    const option = slot.options.find((o) => o.id === slots[slot.id]) ?? slot.options.find((o) => o.id === slot.defaultOptionId);
    if (option) out.set(slot.id, option.visualVariant);
  }
  return out;
}

function isFitted(desc: PartMeshDesc, variants: Map<string, string>): boolean {
  if (!desc.onlyVariants?.length) return true;
  if (desc.slotId) return desc.onlyVariants.includes(variants.get(desc.slotId) ?? "");
  return [...variants.values()].some((v) => desc.onlyVariants?.includes(v));
}

/* ------------------------------------------------------------------ */
/* Moving engine                                                       */
/* ------------------------------------------------------------------ */

interface EngineRig {
  group: THREE.Group;
  /** Half extents of the space the pistons sweep; a casing over this space is drawn see-through. */
  reach: number;
  turn(theta: number, fanAngle: number, load: number, calm: boolean): void;
}

function buildEngine(spec: EngineCutawaySpec, frame: Frame, tex: Textures, accent: string, bag: Bag): EngineRig {
  const count = Math.round(clamp(num(spec.cylinders, 0), 0, 16));
  const vee = spec.layout === "v8-90" || spec.layout === "marine-v8";
  // Packs may give metres or a plain multiplier; anything too big to be metres is a multiplier.
  const metres = (v: number, base: number, limit: number) => (v > 0 && v <= limit ? v : base * clamp(num(v, 1), 0.4, 2));
  const bore = metres(spec.boreScale, 0.095, 0.2);
  const throwR = metres(spec.strokeAmp, 0.042, 0.12);
  const webR = Math.max(throwR * 1.25, metres(spec.crankRadius, 0.05, 0.14));
  const rod = Math.max(throwR * 3.2, bore * 1.3);
  const rows = vee ? Math.ceil(count / 2) : count;
  const pitch = bore * (vee ? 1.32 : 1.16);
  const length = Math.max(1, rows) * pitch;

  const group = new THREE.Group();
  group.position.set(num(spec.center[0], 0), num(spec.center[1], 0), num(spec.center[2], 0));
  const crankAxis = spec.layout === "i4-transverse" ? frame.side : frame.fwd;
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(UP.clone().cross(crankAxis), UP, crankAxis));
  const extra = num(spec.rotationY, 0);
  group.rotateY(extra - Math.round(extra / (Math.PI / 2)) * (Math.PI / 2));

  const steel = bag.own(new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.28, map: tex.brushed }));
  const dark = bag.own(new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.8, roughness: 0.4 }));
  const alloy = bag.own(new THREE.MeshStandardMaterial({ color: "#f1f5f9", metalness: 0.6, roughness: 0.3, map: tex.brushed }));
  const rubber = bag.own(new THREE.MeshStandardMaterial({ color: "#111318", roughness: 0.85 }));
  const trim = bag.own(new THREE.MeshStandardMaterial({ color: accent, metalness: 0.5, roughness: 0.35 }));
  const sleeve = bag.own(new THREE.MeshStandardMaterial({ color: "#bae6fd", transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mat !== sleeve;
    parent.add(mesh);
    return mesh;
  };
  const along = (r: number, len: number, seg = 24) => bag.own(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2));

  const crank = new THREE.Group();
  group.add(crank);
  if (count) add(crank, along(throwR * 0.42, length + 0.12), steel);

  const pistonGeo = bag.own(mergeShapes([
    new THREE.CylinderGeometry(bore * 0.47, bore * 0.47, bore * 0.2, 28).translate(0, bore * 0.24, 0),
    new THREE.CylinderGeometry(bore * 0.43, bore * 0.43, bore * 0.5, 28),
    new THREE.CylinderGeometry(bore * 0.465, bore * 0.465, bore * 0.2, 28).translate(0, -bore * 0.18, 0),
  ]));
  const rodGeo = bag.own(mergeShapes([
    softBox(bore * 0.2, rod, bore * 0.13),
    new THREE.CylinderGeometry(throwR * 0.55, throwR * 0.55, bore * 0.24, 20).rotateX(Math.PI / 2).translate(0, -rod / 2, 0),
    new THREE.CylinderGeometry(bore * 0.17, bore * 0.17, bore * 0.22, 16).rotateX(Math.PI / 2).translate(0, rod / 2, 0),
  ]));
  const webGeo = bag.own(softBox(webR * 1.1, webR * 1.9, bore * 0.12));
  const pinGeo = along(throwR * 0.36, bore * 0.5, 16);
  const sleeveLen = throwR * 2 + bore * 0.9;
  const sleeveGeo = bag.own(new THREE.CylinderGeometry(bore * 0.5, bore * 0.5, sleeveLen, 28, 1, true));
  const flashGeo = bag.own(new THREE.CylinderGeometry(bore * 0.45, bore * 0.45, bore * 0.06, 24));

  const cylinders = Array.from({ length: count }, (_, i) => {
    const row = vee ? Math.floor(i / 2) : i;
    const bank = vee ? (i % 2 ? 45 : -45) * DEG : 0;
    const z = length / 2 - (row + 0.5) * pitch + (vee ? (i % 2 ? -1 : 1) * bore * 0.16 : 0);
    const fireAt = num(spec.firingOrderDeg[i], (720 / count) * i) * DEG;
    const pinAngle = bank - fireAt;

    const arm = new THREE.Group();
    arm.position.z = z;
    arm.rotation.z = -pinAngle;
    crank.add(arm);
    const pin = add(arm, pinGeo, steel);
    pin.position.y = throwR;
    for (const s of vee ? [i % 2 ? -1 : 1] : [-1, 1]) add(arm, webGeo, dark).position.set(0, throwR * 0.2, s * bore * 0.24);

    const line = new THREE.Group();
    line.position.z = z;
    line.rotation.z = -bank;
    group.add(line);
    const piston = add(line, pistonGeo, alloy);
    const conrod = add(line, rodGeo, steel);
    add(line, sleeveGeo, sleeve).position.y = rod + bore * 0.2;
    const flashMat = bag.own(new THREE.MeshBasicMaterial({ map: null, color: "#ff9a3c", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    const flash = add(line, flashGeo, flashMat);
    flash.castShadow = false;
    return { fireAt, piston, conrod, flash, flashMat };
  });

  const nose = length / 2 + 0.06;
  let idler: THREE.Object3D | null = null;
  const idlerRatio = 1.7;
  if (spec.hasBeltPulley) {
    const big = webR * 1.15;
    const small = big / idlerRatio;
    const rise = rod + throwR;
    const pulley = (r: number) => bag.own(mergeShapes([
      new THREE.CylinderGeometry(r, r, 0.012, 32).rotateX(Math.PI / 2).translate(0, 0, 0.016),
      new THREE.CylinderGeometry(r, r, 0.012, 32).rotateX(Math.PI / 2).translate(0, 0, -0.016),
      new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.03, 32).rotateX(Math.PI / 2),
    ]));
    const marks = (r: number, parent: THREE.Object3D) => {
      // Three bright bolts: without them a turning disc looks like it is standing still.
      const bolt = along(r * 0.13, 0.012, 10);
      for (let i = 0; i < 3; i++) add(parent, bolt, trim).position.set(Math.sin(i * 2.094) * r * 0.55, Math.cos(i * 2.094) * r * 0.55, 0.026);
    };
    const lower = add(crank, pulley(big), dark);
    lower.position.z = nose;
    marks(big, lower);
    const upper = add(group, pulley(small), dark);
    upper.position.set(0, rise, nose);
    marks(small, upper);
    idler = upper;
    const lean = Math.asin((big - small) / rise);
    const run = Math.sqrt(rise * rise - (big - small) ** 2);
    const strap = bag.own(new THREE.BoxGeometry(0.007, run, 0.022));
    for (const s of [-1, 1]) {
      const belt = add(group, strap, rubber);
      const nx = s * Math.cos(lean);
      const ny = Math.sin(lean);
      belt.position.set((nx * (big + small)) / 2, rise / 2 + (ny * (big + small)) / 2, nose);
      belt.rotation.z = s * lean;
    }
  }

  let fan: THREE.Group | null = null;
  if (spec.hasCoolingFan) {
    const r = clamp(length * 0.34, 0.12, 0.2);
    fan = new THREE.Group();
    fan.position.set(0, rod * 0.55, nose + 0.085);
    group.add(fan);
    const blades: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.03, 24).rotateX(Math.PI / 2)];
    for (let i = 0; i < 7; i++) {
      blades.push(softBox(r * 0.3, r * 0.74, 0.007).rotateY(0.5).translate(0, r * 0.58, 0).rotateZ((i / 7) * Math.PI * 2));
    }
    add(fan, bag.own(mergeShapes(blades)), rubber);
    const shroud = add(group, bag.own(new THREE.TorusGeometry(r * 1.05, 0.01, 10, 48)), dark);
    shroud.position.copy(fan.position);
  }

  return {
    group,
    reach: Math.max(length / 2, throwR + rod + bore * 0.5) * 1.3,
    turn(theta, fanAngle, load, calm) {
      crank.rotation.z = -theta;
      if (idler) idler.rotation.z = -theta * idlerRatio;
      if (fan) fan.rotation.z = -fanAngle;
      for (const c of cylinders) {
        const phi = theta - c.fireAt;
        const sx = throwR * Math.sin(phi);
        const cy = throwR * Math.cos(phi);
        const top = cy + Math.sqrt(rod * rod - sx * sx);
        c.piston.position.y = top;
        c.conrod.position.set(sx / 2, (top + cy) / 2, 0);
        c.conrod.rotation.z = Math.atan2(sx, top - cy);
        const cycle = Math.PI * 4;
        const since = ((phi % cycle) + cycle) % cycle;
        const burn = calm ? 0 : Math.max(0, 1 - since / 1.6);
        c.flash.position.y = top + bore * 0.38;
        c.flash.visible = burn > 0;
        c.flashMat.opacity = burn * (0.25 + 0.5 * load);
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Vehicle                                                             */
/* ------------------------------------------------------------------ */

interface PartNode {
  desc: PartMeshDesc;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  slot: ModSlot | null;
  look: "solid" | "shell" | "glass" | "casing";
  color: THREE.Color;
  opacity: number;
  fitted: boolean;
  /** 1 the moment a part is swapped in, easing to 0. */
  pop: number;
  lit: number;
  restY: number;
  restQ: THREE.Quaternion;
  halo: THREE.Sprite | null;
  wears: "tread" | "rotor" | null;
}

interface Corner {
  front: boolean;
  sign: number;
  hub: THREE.Vector3;
  carrier: THREE.Group;
  spin: THREE.Group;
}

interface VehicleRig {
  pack: ModdableItemPack;
  frame: Frame;
  root: THREE.Group;
  sprung: THREE.Group;
  cover: THREE.Group;
  coverAxis: THREE.Vector3;
  coverAngle: number;
  prop: THREE.Group;
  corners: Corner[];
  nodes: PartNode[];
  engine: EngineRig;
  bag: Bag;
}

function buildVehicle(pack: ModdableItemPack, tex: Textures): VehicleRig {
  const bag = new Bag();
  const frame = readFrame(pack);
  const { rig } = pack;
  const { fwd, side } = frame;
  const R = Math.max(0.05, num(rig.wheelRadiusM, 0.33));
  const root = new THREE.Group();
  const sprung = new THREE.Group();
  root.add(sprung);
  const sideTurn = new THREE.Quaternion().setFromUnitVectors(UP, side);
  const sideTurnLeft = new THREE.Quaternion().setFromUnitVectors(UP, side.clone().negate());

  const parts: PartMeshDesc[] = [...rig.parts];
  const wheelSize = (d: PartMeshDesc) => ({ r: (Math.max(...d.size) * frame.roundScale) / 2, w: Math.max(0.01, Math.min(...d.size)) });
  const sideOf = (d: PartMeshDesc) => at(d).sub(frame.center).dot(side);

  const corners: Corner[] = [];
  for (const front of [true, false]) {
    for (const sign of [-1, 1]) {
      const mine = parts.filter((d) => isWheel(d) && isFrontAxle(d) === front && sideOf(d) * sign > 0.05);
      const tires = mine.filter((d) => isRound(d) && wheelSize(d).r > R * 0.85);
      const tire = tires[0] ?? mine[0];
      if (!tire) continue;
      const hub = at(tire);
      const carrier = new THREE.Group();
      carrier.position.copy(hub);
      const spin = new THREE.Group();
      carrier.add(spin);
      root.add(carrier);
      corners.push({ front, sign, hub, carrier, spin });
      // A pack that only lists tyres still gets wheels.
      const hasRim = mine.some((d) => isRound(d) && wheelSize(d).r > R * 0.45 && wheelSize(d).r <= R * 0.85);
      if (tires.length && !hasRim) {
        const d = (R * 1.42) / frame.roundScale;
        parts.push({ id: `${tire.id}-wheel`, primitive: "cylinder", slotId: tire.slotId, rigGroup: tire.rigGroup, position: tire.position, size: [d, wheelSize(tire).w * 0.92, d], color: "#c3cad4", metalness: 0.8, roughness: 0.3 });
      }
    }
  }
  const cornerFor = (d: PartMeshDesc) => corners.find((c) => c.front === isFrontAxle(d) && sideOf(d) * c.sign > 0.05);

  const engine = buildEngine(rig.engine, frame, tex, rig.accentColor || pack.accent, bag);
  sprung.add(engine.group);
  const engineMid = new THREE.Vector3(num(rig.engine.center[0], 0), num(rig.engine.center[1], 0), num(rig.engine.center[2], 0));

  // Cover: use the pack's hinge line unless the panel sits right on it, then lift whichever way goes up.
  const hinge = new THREE.Vector3(num(rig.engine.coverHinge[0], 0), num(rig.engine.coverHinge[1], 0), num(rig.engine.coverHinge[2], 0));
  const cover = new THREE.Group();
  cover.position.copy(hinge);
  sprung.add(cover);
  const arm = (middle(parts.filter((d) => d.rigGroup === "cover")) ?? hinge).clone().sub(hinge);
  let coverAxis = rig.engine.coverAxis === "x" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  if (Math.abs(coverAxis.clone().cross(arm).y) < 0.05) coverAxis = coverAxis.x ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const lifts = Math.sign(coverAxis.clone().cross(arm).y) || 1;
  const coverAngle = lifts * Math.abs(num(rig.engine.coverOpenAngleDeg, 60)) * DEG;

  const isBlade = (d: PartMeshDesc) => d.rigGroup === "propeller" && !/drive|\bleg\b|skeg|housing|strut|gearcase/i.test(`${d.id} ${d.label ?? ""}`);
  const prop = new THREE.Group();
  prop.position.copy(middle(parts.filter(isBlade)) ?? new THREE.Vector3());
  sprung.add(prop);

  const shapes = new Map<string, THREE.BufferGeometry>();
  const shape = (key: string, make: () => THREE.BufferGeometry) => {
    const found = shapes.get(key);
    if (found) return found;
    const made = bag.own(make());
    shapes.set(key, made);
    return made;
  };

  const nodes = parts.map((desc): PartNode => {
    const pos = at(desc);
    const corner = isWheel(desc) || isBrake(desc) ? cornerFor(desc) : undefined;
    const restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(...((desc.rotation ?? [0, 0, 0]).map((v) => num(v, 0)) as [number, number, number])));
    let geometry: THREE.BufferGeometry;
    let wears: PartNode["wears"] = null;
    let spins = Boolean(corner && isWheel(desc));
    if (corner && isRound(desc) && isWheel(desc) && wheelSize(desc).r > R * 0.45) {
      const { r, w } = wheelSize(desc);
      const tire = r > R * 0.85;
      geometry = shape(`${tire ? "tire" : "rim"}:${r}:${w}`, () => (tire ? tireGeometry(r, w) : rimGeometry(r, w)));
      if (tire) wears = "tread";
      restQ.copy(corner.sign > 0 ? sideTurn : sideTurnLeft);
    } else if (corner && isBrake(desc) && desc.primitive === "cylinder" && wheelSize(desc).r > R * 0.28) {
      const { r, w } = wheelSize(desc);
      geometry = shape(`rotor:${r}:${w}`, () => rotorGeometry(Math.min(r, R * 0.68), w));
      wears = "rotor";
      spins = true;
      restQ.copy(corner.sign > 0 ? sideTurn : sideTurnLeft);
    } else {
      // Bodywork is built from many slices; crisp edges let them read as one panel instead of a row of pillows.
      const edge = desc.transparentShell ? 0.004 : 0.02;
      geometry = shape(`${desc.primitive}:${desc.size.join(":")}:${edge}`, () => plainGeometry(desc, frame.roundScale, edge));
    }

    const words = `${desc.id} ${desc.label ?? ""}`;
    const glass = /glass|windshield|windscreen|window|canopy/i.test(words) && !/frame|trim|surround/i.test(words);
    const overPistons =
      desc.rigGroup === "engineBlock" && Math.abs(pos.x - engineMid.x) < engine.reach && Math.abs(pos.z - engineMid.z) < engine.reach && Math.min(...desc.size) > 0.03;
    const look: PartNode["look"] = glass ? "glass" : desc.transparentShell ? "shell" : overPistons ? "casing" : "solid";
    const color = new THREE.Color(desc.color);
    const metal = clamp(num(desc.metalness, look === "shell" ? 0.25 : 0.3), 0, 1);
    const rough = clamp(num(desc.roughness, look === "shell" ? 0.35 : 0.5), 0.04, 1);
    const base = { color, metalness: metal, roughness: rough };
    const material: THREE.MeshStandardMaterial = bag.own(
      look === "glass"
        ? new THREE.MeshPhysicalMaterial({ ...base, metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false })
        : look === "shell"
          ? new THREE.MeshPhysicalMaterial({ ...base, metalness: Math.min(metal, 0.45), clearcoat: 1, clearcoatRoughness: 0.06 })
          : new THREE.MeshStandardMaterial({ ...base, map: wears === "tread" ? tex.tread.street : wears === "rotor" ? tex.rotor.iron : metal > 0.5 ? tex.brushed : null }),
    );
    if (wears === "tread") Object.assign(material, { metalness: 0, roughness: 0.88 });
    if (wears === "tread") material.color.set("#6b6d73");
    if (look === "casing") Object.assign(material, { transparent: true, opacity: 0.24, depthWrite: false });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = look === "solid" || look === "shell";
    mesh.receiveShadow = look !== "glass";
    const place = (parent: THREE.Object3D, pivot: THREE.Vector3 | null) => {
      mesh.position.copy(pos);
      if (pivot) mesh.position.sub(pivot);
      parent.add(mesh);
    };
    if (corner) place(spins ? corner.spin : corner.carrier, corner.hub);
    else if (desc.rigGroup === "cover") place(cover, hinge);
    else if (isBlade(desc)) place(prop, prop.position);
    else if (desc.rigGroup === "suspension") place(root, null);
    else place(sprung, null);
    mesh.quaternion.copy(restQ);

    let halo: THREE.Sprite | null = null;
    if (desc.glowRole === "turbo" || desc.glowRole === "brakeFront" || desc.glowRole === "brakeRear") {
      halo = new THREE.Sprite(bag.own(new THREE.SpriteMaterial({ map: tex.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
      halo.scale.setScalar(Math.max(...desc.size) * frame.roundScale * 1.9);
      halo.visible = false;
      halo.position.copy(mesh.position);
      mesh.parent?.add(halo);
    }

    const slotId = desc.slotId ?? GROUP_SLOT[desc.rigGroup];
    return {
      desc, mesh, look, halo, wears, restQ,
      slot: pack.slots.find((s) => s.id === slotId) ?? null,
      color: material.color.clone(),
      opacity: material.opacity,
      fitted: true, pop: 0, lit: 0,
      restY: mesh.position.y,
    };
  });

  return { pack, frame, root, sprung, cover, coverAxis, coverAngle, prop, corners, nodes, engine, bag };
}

function fitParts(rig: VehicleRig, slots: Record<string, string>, tex: Textures, animate: boolean) {
  const variants = activeVariants(rig.pack, slots);
  const tires = `${variants.get("tires") ?? ""} ${slots["tires"] ?? ""}`;
  const brakes = `${variants.get("brakes") ?? ""} ${slots["brakes"] ?? ""}`;
  const tread: TreadKind = /slick/i.test(tires) ? "slick" : /summer|hp|sport/i.test(tires) ? "summer" : "street";
  const rotor: RotorKind = /carbon|ceramic/i.test(brakes) ? "carbon" : /slot|big/i.test(brakes) ? "slotted" : "iron";
  for (const node of rig.nodes) {
    const fitted = isFitted(node.desc, variants);
    if (fitted && !node.fitted && animate) node.pop = 1;
    node.fitted = fitted;
    node.mesh.visible = fitted;
    if (node.halo && !fitted) node.halo.visible = false;
    if (node.wears === "tread") node.mesh.material.map = tex.tread[tread];
    if (node.wears === "rotor") node.mesh.material.map = tex.rotor[rotor];
  }
}

/* ------------------------------------------------------------------ */
/* Room                                                                */
/* ------------------------------------------------------------------ */

interface Room {
  group: THREE.Group;
  half: number;
  waterline: number;
  rollers: THREE.Object3D[];
  bump: THREE.Mesh | null;
  /** `bow` (radians) and `lift` (metres) say how far the hull has climbed out of the water. */
  update(dt: number, clock: number, mph: number, calm: boolean, bow: number, lift: number): void;
  bag: Bag;
}

function buildRoom(rig: VehicleRig, tex: Textures): Room {
  const bag = new Bag();
  const group = new THREE.Group();
  const { frame, pack } = rig;
  const { fwd, side, center } = frame;
  const boat = pack.specs.kind === "boat";
  const length = Math.max(1.5, num(pack.rig.lengthM, 4.5));
  const width = Math.max(0.6, num(pack.rig.widthM, 1.8));
  const half = Math.max(7.5, length * 1.55);
  const accent = new THREE.Color(pack.accent);

  const hullParts = pack.rig.parts.filter((d) => d.rigGroup === "waterHull");
  const hullLow = Math.min(...hullParts.map((d) => num(d.position[1], 0) - num(d.size[1], 0) / 2));
  const low = Number.isFinite(hullLow) ? hullLow : frame.ground;
  // Boats put the waterline at y = 0. One that sits wholly above or below that gets an estimate instead.
  const waterline = low < -0.05 && low > -1.5 ? 0 : low + Math.min(0.38, num(pack.rig.heightM, 1.2) * 0.28);
  const base = boat ? waterline - 2 : frame.ground;

  const place = (mesh: THREE.Object3D, f: number, y: number, s: number) => {
    mesh.position.copy(center).addScaledVector(fwd, f).addScaledVector(side, s);
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  const wallTex = bag.own(tex.wall.clone());
  wallTex.repeat.set(10, 4);
  const top = (boat ? waterline : base) + 5;
  // Only the inside faces are drawn, so a camera outside the room still sees in.
  const walls = new THREE.Mesh(
    bag.own(new THREE.BoxGeometry(half * 2, top - base, half * 2)),
    bag.own(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8, side: THREE.BackSide })),
  );
  place(walls, 0, (top + base) / 2 - 0.02, 0);

  const tube = bag.own(softBox(fwd.x ? length * 1.3 : 0.12, 0.05, fwd.x ? 0.12 : length * 1.3));
  const tubeMat = bag.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.4, 2.7) }));
  for (const s of [-2.6, -0.9, 0.9, 2.6]) place(new THREE.Mesh(tube, tubeMat), 0, top - 0.35, s);
  const strip = bag.own(new THREE.BoxGeometry(fwd.x ? half * 1.96 : 0.03, 0.04, fwd.x ? 0.03 : half * 1.96));
  const stripMat = bag.own(new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(1.6) }));
  for (const s of [-1, 1]) place(new THREE.Mesh(strip, stripMat), 0, base + (boat ? 3 : 1.35), s * (half - 0.05));

  const rollers: THREE.Object3D[] = [];
  let bump: THREE.Mesh | null = null;
  let update: Room["update"] = () => {};

  if (!boat) {
    const floorTex = bag.own(tex.floor.clone());
    floorTex.repeat.set(half * 1.2, half * 1.2);
    const floor = new THREE.Mesh(
      bag.own(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2)),
      bag.own(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.15 })),
    );
    floor.receiveShadow = true;
    place(floor, 0, base, 0);

    const shade = new THREE.Mesh(
      bag.own(new THREE.PlaneGeometry(fwd.x ? length * 1.5 : width * 1.9, fwd.x ? width * 1.9 : length * 1.5).rotateX(-Math.PI / 2)),
      bag.own(new THREE.MeshBasicMaterial({ map: tex.glow, color: "#000000", transparent: true, opacity: 0.75, depthWrite: false })),
    );
    place(shade, 0, base + 0.004, 0);
    const ring = new THREE.Mesh(
      bag.own(new THREE.RingGeometry(length * 0.68, length * 0.68 + 0.035, 96).rotateX(-Math.PI / 2)),
      bag.own(new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.7 })),
    );
    place(ring, 0, base + 0.006, 0);

    // Test rollers under each wheel, and the 3-inch strip that runs beneath during the bump test.
    const rollerMat = bag.own(new THREE.MeshStandardMaterial({ map: tex.brushed, color: "#94a3b8", metalness: 0.8, roughness: 0.35 }));
    const wellMat = bag.own(new THREE.MeshStandardMaterial({ color: "#06080c", roughness: 1 }));
    const R = num(pack.rig.wheelRadiusM, 0.33);
    const rollerGeo = bag.own(new THREE.CylinderGeometry(R * 0.2, R * 0.2, 0.42, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, side)));
    const wellGeo = bag.own(new THREE.PlaneGeometry(fwd.x ? R * 1.7 : 0.5, fwd.x ? 0.5 : R * 1.7).rotateX(-Math.PI / 2));
    for (const c of rig.corners) {
      const f = c.hub.clone().sub(center).dot(fwd);
      const s = c.hub.clone().sub(center).dot(side);
      place(new THREE.Mesh(wellGeo, wellMat), f, base + 0.005, s);
      for (const o of [-1, 1]) rollers.push(place(new THREE.Mesh(rollerGeo, rollerMat), f + o * R * 0.5, base - R * 0.1, s));
    }
    bump = new THREE.Mesh(
      bag.own(softBox(fwd.x ? 0.36 : width * 1.25, 3 * INCH, fwd.x ? width * 1.25 : 0.36)),
      bag.own(new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.6 })),
    );
    bump.visible = false;
    place(bump, 0, base + 1.5 * INCH, 0);

    const cabinetMat = bag.own(new THREE.MeshStandardMaterial({ map: tex.drawers, color: accent, metalness: 0.3, roughness: 0.4 }));
    const benchMat = bag.own(new THREE.MeshStandardMaterial({ map: tex.brushed, color: "#8b95a5", metalness: 0.7, roughness: 0.35 }));
    const cabinet = bag.own(softBox(fwd.x ? 1.1 : 0.6, 0.95, fwd.x ? 0.6 : 1.1));
    const slab = bag.own(softBox(fwd.x ? 4.9 : 0.7, 0.06, fwd.x ? 0.7 : 4.9));
    const stackTire = bag.own(tireGeometry(0.33, 0.24));
    const stackMat = bag.own(new THREE.MeshStandardMaterial({ map: tex.tread.summer, color: "#6b6d73", roughness: 0.9 }));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) place(new THREE.Mesh(cabinet, cabinetMat), (i - 1.5) * 1.2, base + 0.48, s * (half - 0.45));
      place(new THREE.Mesh(slab, benchMat), 0, base + 0.99, s * (half - 0.45));
      for (let i = 0; i < 3; i++) place(new THREE.Mesh(stackTire, stackMat), -3.2 * s, base + 0.125 + i * 0.245, s * (half - 0.6));
    }
  } else {
    const bed = new THREE.Mesh(
      bag.own(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2)),
      bag.own(new THREE.MeshStandardMaterial({ color: "#04202e", roughness: 0.9 })),
    );
    place(bed, 0, base, 0);

    const n = 56;
    const geo = bag.own(new THREE.PlaneGeometry(half * 2, half * 2, n, n).rotateX(-Math.PI / 2));
    const ripple = bag.own(tex.ripple.clone());
    ripple.repeat.set(7, 7);
    const material = bag.own(new THREE.MeshPhysicalMaterial({
      color: "#0a5570", transparent: true, opacity: 0.78, roughness: 0.16, metalness: 0.05, clearcoat: 0.6,
      normalMap: ripple, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide, depthWrite: false,
    }));
    // Leave a boat-shaped hole in the surface, otherwise the water would show inside the cockpit and engine bay.
    const hull = middle(hullParts) ?? center;
    const hole = {
      uHull: { value: new THREE.Vector4(hull.x - center.x, hull.z - center.z, length * 0.48, width * 0.4) },
      uFwd: { value: new THREE.Vector2(fwd.x, fwd.z) },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, hole);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPool = position.xz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPool;\nuniform vec4 uHull;\nuniform vec2 uFwd;")
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
          vec2 fromHull = vPool - uHull.xy;
          float ahead = dot(fromHull, uFwd) / uHull.z;
          float beside = abs(dot(fromHull, vec2(-uFwd.y, uFwd.x))) / uHull.w;
          if (abs(ahead) < 1.0 && beside < 1.0 - smoothstep(0.05, 1.0, ahead)) discard;`);
    };
    const water = new THREE.Mesh(geo, material);
    water.renderOrder = 2;
    water.receiveShadow = true;
    place(water, 0, waterline, 0);

    const drops = 220;
    const spot = new Float32Array(drops * 3).fill(-50);
    const speed = new Float32Array(drops * 3);
    const life = new Float32Array(drops);
    const sprayGeo = bag.own(new THREE.BufferGeometry());
    sprayGeo.setAttribute("position", new THREE.BufferAttribute(spot, 3));
    const spray = new THREE.Points(sprayGeo, bag.own(new THREE.PointsMaterial({ map: tex.glow, color: "#e0f7ff", size: 0.34, transparent: true, opacity: 0.75, depthWrite: false })));
    spray.frustumCulled = false;
    spray.renderOrder = 3;
    group.add(spray);
    const stern = center.clone().addScaledVector(fwd, -length * 0.47);

    const pos = geo.getAttribute("position");
    const nor = geo.getAttribute("normal");
    const swell = [[1.1, 0.35, 0.9, 0.02], [-0.5, 1.5, 1.25, 0.014], [2.1, -1.7, 1.8, 0.007]] as const;
    let drift = 0;
    let next = 0;
    const draft = waterline - low;
    update = (dt, clock, mph, calm, bow, lift) => {
      // The hole follows the hull: it closes up from the front as the bow leaves the water.
      const aft = -length * 0.48;
      const pivotAt = -length * 0.36;
      const nose = bow > 0.002 ? Math.min(length * 0.44, pivotAt + Math.max(0, draft * 0.35 - lift) / Math.tan(bow)) : length * 0.44;
      const mid = (nose + aft) / 2;
      hole.uHull.value.set(hull.x - center.x + fwd.x * mid, hull.z - center.z + fwd.z * mid, Math.max(0.01, (nose - aft) / 2), Math.max(0.001, width * 0.4 * clamp(1 - lift / 0.09, 0, 1)));

      const flow = 0.12 + mph * 0.11;
      drift += flow * dt;
      const perMetre = 7 / (half * 2);
      ripple.offset.set((fwd.x * drift * perMetre) % 1, (-fwd.z * drift * perMetre) % 1);
      const height = calm ? 0.4 : 1 + mph * 0.012;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        let y = 0;
        let gx = 0;
        let gz = 0;
        for (const [kx, kz, w, a] of swell) {
          const phase = kx * (x + fwd.x * drift) + kz * (z + fwd.z * drift) + w * clock;
          y += Math.sin(phase) * a;
          const c = Math.cos(phase) * a;
          gx += c * kx;
          gz += c * kz;
        }
        pos.setY(i, y * height);
        const inv = 1 / Math.hypot(gx * height, 1, gz * height);
        nor.setXYZ(i, -gx * height * inv, inv, -gz * height * inv);
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;

      let births = calm || mph < 4 ? 0 : Math.min(4, Math.ceil(mph * 0.08));
      for (let i = 0; i < drops; i++) {
        const k = i * 3;
        const left = life[i] ?? 0;
        if (left <= 0) continue;
        life[i] = left - dt;
        speed[k + 1] = (speed[k + 1] ?? 0) - 5.5 * dt;
        for (let c = 0; c < 3; c++) spot[k + c] = (spot[k + c] ?? 0) + (speed[k + c] ?? 0) * dt;
        if ((life[i] ?? 0) <= 0 || (spot[k + 1] ?? 0) < waterline - 0.05) {
          life[i] = 0;
          spot[k + 1] = -50;
        }
      }
      while (births-- > 0) {
        const k = next * 3;
        const s = (Math.random() - 0.5) * width * 0.8;
        const back = 1.2 + mph * 0.055 * (0.6 + Math.random() * 0.6);
        const out = s * 0.9;
        life[next] = 1.1;
        spot[k] = stern.x + side.x * s;
        spot[k + 1] = waterline;
        spot[k + 2] = stern.z + side.z * s;
        speed[k] = -fwd.x * back + side.x * out;
        speed[k + 1] = 0.8 + Math.random() * (0.9 + mph * 0.022);
        speed[k + 2] = -fwd.z * back + side.z * out;
        next = (next + 1) % drops;
      }
      const attr = sprayGeo.getAttribute("position");
      attr.needsUpdate = true;
    };
  }
  return { group, half, waterline, rollers, bump, update, bag };
}

/* ------------------------------------------------------------------ */
/* What the machine is doing right now                                 */
/* ------------------------------------------------------------------ */

interface Moment {
  /** 0 = ticking over, 1 = redline. */
  revs: number;
  load: number;
  /** Road speed, 0..1. Wheels only turn during a test. */
  roll: number;
  braking: number;
  launch: number;
  /** Seconds since the bump sequence began, or -1. */
  bump: number;
  mph: number;
}

function scriptMoment(props: Workshop3DCanvasProps, t: number): Moment {
  const { bench, report } = props;
  const throttle = clamp(num(bench.throttle, 0), 0, 1);
  const calm: Moment = { revs: throttle, load: throttle, roll: 0, braking: 0, launch: 0, bump: -1, mph: 0 };
  if (report.kind === "boat") {
    if (bench.activeTest === "plane-run") {
      const s = t % 12;
      const top = Math.min(75, report.topSpeedMph);
      const go = s < 7 ? (s / 7) ** 1.25 : s < 10 ? 1 : 1 - ramp(10, 12, s);
      return { ...calm, revs: 0.25 + 0.7 * Math.min(1, go * 1.3), load: s < 10 ? 1 : 0, mph: top * go };
    }
    if (bench.activeTest !== "pulls") return calm;
  }
  if (bench.activeTest === "pulls") {
    const s = t % 5.4;
    if (s > 3.9) return { ...calm, revs: 0.12, roll: 1 - ramp(3.9, 5.3, s) };
    const gear = Math.floor(s / 1.3);
    const into = (s % 1.3) / 1.3;
    return { ...calm, revs: gear === 0 ? 0.15 + 0.83 * into : 0.55 + 0.43 * into, load: 1, roll: 0.15 + 0.85 * (s / 3.9) };
  }
  if (bench.activeTest === "stops") {
    const s = t % 4.8;
    if (s < 2.5) return { ...calm, revs: 0.3 + 0.6 * ((s % 0.9) / 0.9), load: 0.8, roll: s / 2.5 };
    if (s < 4) return { ...calm, revs: 0.35 * (1 - (s - 2.5) / 1.5), roll: 1 - (s - 2.5) / 1.5, braking: 1 };
    return { ...calm, revs: 0 };
  }
  if (bench.activeTest === "launch-bump") {
    const s = t % 7;
    if (s < 2) return { ...calm, revs: 0.4 + 0.55 * (s / 2), load: 1, roll: 0.1 + 0.6 * (s / 2), launch: ramp(0, 0.25, s) * (1 - ramp(1.6, 2, s)) };
    return { ...calm, revs: 0.3, load: 0.2, roll: 0.7 * (1 - ramp(6, 7, s)), bump: s - 2.4 };
  }
  return calm;
}

/** Straight-line lookup in a sampled curve, holding the end values. */
function sample<T>(points: readonly T[], x: number, px: (p: T) => number, py: (p: T) => number): number {
  const first = points[0];
  if (!first) return 0;
  let prev: T = first;
  for (const p of points) {
    if (px(p) >= x) {
      const span = px(p) - px(prev);
      return span > 0 ? py(prev) + ((py(p) - py(prev)) * clamp(x - px(prev), 0, span)) / span : py(p);
    }
    prev = p;
  }
  return py(prev);
}

const DULL = new THREE.Color(0.55, 0.02, 0.0);
const ORANGE = new THREE.Color(1, 0.22, 0.02);
const BRIGHT = new THREE.Color(1, 0.27, 0.025);

/** Hot metal: plain grey below about 900°F, then dull red, orange and bright orange. Returns 0..1. */
function hotMetal(tempF: number, out: THREE.Color): number {
  const heat = clamp((tempF - 880) / 720, 0, 1);
  if (heat < 0.5) out.lerpColors(DULL, ORANGE, heat * 2);
  else out.lerpColors(ORANGE, BRIGHT, heat * 2 - 1);
  return heat;
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

interface Stage {
  setPack(pack: ModdableItemPack): void;
  fit(): void;
  fly(): void;
  dispose(): void;
}

function studioLight(renderer: THREE.WebGLRenderer, bag: Bag): THREE.Texture {
  const local = new Bag();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.035, 0.042, 0.055);
  const panel = (w: number, h: number, x: number, y: number, z: number, r: number, g: number, b: number) => {
    const mesh = new THREE.Mesh(local.own(new THREE.PlaneGeometry(w, h)), local.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  for (const x of [-3, 0, 3]) panel(1.3, 9, x, 5, 0, 7, 7.3, 7.8);
  panel(7, 2.2, 0, 1.6, 8, 2.6, 2.8, 3.2);
  panel(7, 2.2, 0, 1.6, -8, 3, 2.6, 2.2);
  panel(5, 1.2, 8, 1.4, 0, 2.2, 2.6, 3.4);
  panel(5, 1.2, -8, 1.4, 0, 2.2, 2.6, 3.4);
  const maker = new THREE.PMREMGenerator(renderer);
  const target = bag.own(maker.fromScene(scene, 0.03));
  maker.dispose();
  local.empty();
  return target.texture;
}

function createStage(host: HTMLDivElement, tip: HTMLDivElement, live: { current: Workshop3DCanvasProps }, onLost: () => void): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  const bag = new Bag();
  const undo: (() => void)[] = [];
  let rig: VehicleRig | null = null;
  let room: Room | null = null;
  let raf = 0;
  let dead = false;

  const dispose = () => {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    for (const fn of undo) fn();
    rig?.bag.empty();
    room?.bag.empty();
    bag.empty();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
    tip.style.opacity = "0";
  };

  try {
    const listen = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      canvas.addEventListener(type, fn, options);
      undo.push(() => canvas.removeEventListener(type, fn, options));
    };
    const lost = (e: Event) => {
      e.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    undo.push(() => canvas.removeEventListener("webglcontextlost", lost));

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    host.appendChild(canvas);

    const tex = makeTextures(bag);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070a11");
    scene.environment = studioLight(renderer, bag);
    scene.environmentIntensity = 0.6;
    const camera = new THREE.PerspectiveCamera(40, 1, 0.03, 80);

    // Three-point light: a warm key with shadows, a cool fill, and a rim light that picks out the roofline.
    const key = bag.own(new THREE.DirectionalLight("#fff3e2", 2.6));
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const fill = bag.own(new THREE.DirectionalLight("#a9cdff", 0.9));
    const rim = bag.own(new THREE.DirectionalLight("#e8f1ff", 2.1));
    const ember = bag.own(new THREE.PointLight("#ff5a14", 0, 0.75, 2));
    scene.add(key, key.target, fill, fill.target, rim, rim.target, ember);

    const controls = new OrbitControls(camera, canvas);
    undo.push(() => controls.dispose());
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.minDistance = 0.45;
    controls.zoomSpeed = 0.8;
    controls.panSpeed = 0.7;

    const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* ---- camera flight ---- */
    let width = 0;
    let height = 0;
    let flight: { t: number; from: THREE.Spherical; to: THREE.Spherical; look: THREE.Vector3; lookTo: THREE.Vector3 } | null = null;
    let placed = false;

    const goalFor = (r: VehicleRig, id: string) => {
      const preset: CameraPreset | undefined = r.pack.cameraPresets.find((p) => p.id === id) ?? r.pack.cameraPresets[0];
      const { center, fwd, side } = r.frame;
      const len = num(r.pack.rig.lengthM, 4.5);
      const look = preset ? new THREE.Vector3(...preset.target) : center.clone().setY(center.y + 0.25);
      const from = preset ? new THREE.Vector3(...preset.position) : center.clone().addScaledVector(fwd, len * 0.95).addScaledVector(side, len * 0.75).setY(center.y + len * 0.42);
      const offset = new THREE.Spherical().setFromVector3(from.sub(look));
      // A tall, narrow panel needs a step back to keep the same width in view.
      if (width && height) offset.radius *= clamp(1.35 / (width / height), 1, 2);
      offset.radius = clamp(offset.radius, controls.minDistance, controls.maxDistance);
      offset.makeSafe();
      return { look, offset };
    };
    const fly = () => {
      if (!rig) return;
      const { look, offset } = goalFor(rig, live.current.cameraPresetId);
      if (!placed || calmQuery.matches) {
        controls.target.copy(look);
        camera.position.setFromSpherical(offset).add(look);
        flight = null;
        placed = width > 0;
        return;
      }
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const turn = Math.PI * 2;
      offset.theta = from.theta + (((offset.theta - from.theta + Math.PI) % turn) + turn) % turn - Math.PI;
      flight = { t: 0, from, to: offset, look: controls.target.clone(), lookTo: look };
    };

    /* ---- picking ---- */
    const caster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hover: { x: number; y: number } | null = null;
    let hoverDirty = false;
    let hovered: PartNode | null = null;
    let press: { id: number; x: number; y: number; moved: boolean } | null = null;
    const seeThrough = (n: PartNode) => n.look === "glass" || n.look === "casing" || (n.look === "shell" && live.current.bench.xrayShell);

    const pick = (x: number, y: number): PartNode | null => {
      if (!rig || !width || !height) return null;
      pointer.set((x / width) * 2 - 1, 1 - (y / height) * 2);
      caster.setFromCamera(pointer, camera);
      const byMesh = new Map<THREE.Object3D, PartNode>();
      for (const n of rig.nodes) if (n.fitted) byMesh.set(n.mesh, n);
      let shell: PartNode | null = null;
      for (const hit of caster.intersectObjects([...byMesh.keys()], false)) {
        const node = byMesh.get(hit.object);
        if (!node) continue;
        // Look through glass and x-ray panels for a real part first; settle for the panel if nothing is behind it.
        if (seeThrough(node)) {
          if (node.slot) shell ??= node;
          continue;
        }
        return node.slot ? node : shell;
      }
      return shell;
    };

    const tipTitle = document.createElement("div");
    tipTitle.className = "font-semibold text-white";
    const tipNow = document.createElement("div");
    tipNow.className = "mt-0.5 text-sky-300";
    const tipWhy = document.createElement("div");
    tipWhy.className = "mt-0.5 text-slate-300";
    tip.replaceChildren(tipTitle, tipNow, tipWhy);

    const showTip = (node: PartNode | null, x: number, y: number) => {
      canvas.style.cursor = press?.moved ? "grabbing" : node ? "pointer" : "grab";
      if (!node?.slot) {
        tip.style.opacity = "0";
        return;
      }
      if (node !== hovered || tip.style.opacity !== "1") {
        const { slot } = node;
        const chosen = live.current.selections.slots[slot.id] ?? slot.defaultOptionId;
        const option = slot.options.find((o) => o.id === chosen);
        tipTitle.textContent = `Click to modify: ${slot.label}`;
        tipNow.textContent = option ? `Fitted now: ${option.shortName || option.name}` : "";
        tipWhy.textContent = slot.plainWhatItDoes;
      }
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const left = x + 16 + w > width - 8 ? x - w - 14 : x + 16;
      const top = y + 18 + h > height - 8 ? y - h - 12 : y + 18;
      tip.style.transform = `translate(${Math.round(clamp(left, 8, Math.max(8, width - w - 8)))}px, ${Math.round(clamp(top, 8, Math.max(8, height - h - 8)))}px)`;
      tip.style.opacity = "1";
    };

    const local = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    listen("pointerdown", (e) => {
      // A second finger means a pinch, never a click.
      if (press) press.moved = true;
      else press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: e.button !== 0 };
    });
    listen("pointermove", (e) => {
      if (press) {
        if (e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > CLICK_SLOP_PX) press.moved = true;
        if (press.moved) {
          flight = null;
          hover = null;
          hoverDirty = true;
          return;
        }
      }
      if (e.pointerType !== "touch") {
        hover = local(e);
        hoverDirty = true;
      }
    });
    listen("pointerup", (e) => {
      if (!press || e.pointerId !== press.id) return;
      const click = !press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_SLOP_PX;
      press = null;
      const p = local(e);
      if (e.pointerType !== "touch") hover = p;
      hoverDirty = true;
      const node = click ? pick(p.x, p.y) : null;
      if (node?.slot) live.current.onSelectSlot(node.slot.id);
    });
    listen("pointercancel", () => {
      press = null;
      hover = null;
      hoverDirty = true;
    });
    listen("pointerleave", () => {
      hover = null;
      hoverDirty = true;
    });
    listen("wheel", () => {
      flight = null;
    }, { passive: true });

    /* ---- live state ---- */
    let clock = 0;
    let testClock = 0;
    let testName = "";
    let last = 0;
    let revs = 0;
    let load = 0;
    let theta = 0;
    let fanAngle = 0;
    let propAngle = 0;
    let coverT = live.current.bench.coverOpen ? 1 : 0;
    let xray = live.current.bench.xrayShell ? 1 : 0;
    let pitch = 0;
    let heave = 0;
    let rideDrop = 0;
    let lean = 0;
    let turboF = 200;
    const spinAngle = { front: 0, rear: 0 };
    const discF = { front: 150, rear: 150 };
    const quat = new THREE.Quaternion();
    const v3 = new THREE.Vector3();
    const heatColor = new THREE.Color();
    const accent = new THREE.Color();
    const ice = new THREE.Color("#a5dcff");

    const step = (dt: number) => {
      if (!rig || !room) return;
      const props = live.current;
      const { bench, report, pack } = props;
      const calm = calmQuery.matches;
      const { frame } = rig;
      const { fwd, side, center } = frame;
      clock += dt;
      if (bench.activeTest !== testName) {
        testName = bench.activeTest;
        testClock = 0;
      }
      testClock += dt;
      const now = scriptMoment(props, testClock);

      revs = chase(revs, now.revs, 0.12, dt);
      load = chase(load, now.load, 0.15, dt);
      // Shown far slower than real, or the pistons would blur into a flicker.
      const { idleRpm, redlineRpm } = pack.specs;
      const rpm = idleRpm + (redlineRpm - idleRpm) * revs;
      const turns = clamp((rpm / Math.max(1000, redlineRpm)) * 3.6, 0.35, 3.6);
      theta = (theta + turns * Math.PI * 2 * dt) % (Math.PI * 4 * 1000);
      fanAngle += turns * 0.9 * Math.PI * 2 * dt;
      rig.engine.turn(theta, fanAngle, load, calm);

      /* ---- cover and x-ray ---- */
      coverT = calm ? (bench.coverOpen ? 1 : 0) : chase(coverT, bench.coverOpen ? 1 : 0, 0.24, dt);
      rig.cover.quaternion.setFromAxisAngle(rig.coverAxis, rig.coverAngle * coverT);
      xray = chase(xray, bench.xrayShell ? 1 : 0, 0.14, dt);
      if (xray < 0.004 && !bench.xrayShell) xray = 0;

      /* ---- body and wheels ---- */
      let bodyPitch = 0;
      let bodyHeave = 0;
      const pivot = v3.copy(center);
      let mph = 0;
      if (report.kind === "car" && pack.specs.kind === "car") {
        const drive = pack.specs.drivetrain;
        const wheelbase = Math.max(1, num(pack.rig.wheelbaseM, 2.7));
        rideDrop = chase(rideDrop, report.rideHeightDeltaIn * INCH, 0.25, dt);
        const knob = pack.slots.flatMap((s) => s.knobs ?? []).find((k) => k.id === "camberDeg");
        const leanIn = knob && knob.min >= 0 ? report.camberDeg : -report.camberDeg;
        lean = chase(lean, leanIn * DEG * CAMBER_SHOW, 0.25, dt);

        // Rear-drive sits down at the back; front-drive lifts its nose; all-wheel drive does a little of both.
        const squat = report.launchSquatDeg * DEG * PITCH_SHOW * now.launch;
        const dive = -1.1 * DEG * PITCH_SHOW * now.braking;
        const settle = ((drive === "RWD" ? -1 : drive === "FWD" ? 1 : 0) * Math.sin(squat) * wheelbase) / 2;
        pitch = chase(pitch, squat + dive, 0.12, dt);
        heave = chase(heave, settle, 0.12, dt);

        // Bump: the strip runs back under the car, the front wheels climb it, then the rear.
        let kickFront = 0;
        let kickRear = 0;
        let stripAt = -Infinity;
        const stripSpeed = 5.2;
        if (now.bump > -0.6) {
          stripAt = wheelbase / 2 - now.bump * stripSpeed;
          const settled = Math.max(60, report.bumpSettleMs);
          const bounce = (since: number) => {
            const ms = since * 1000 * BUMP_SLOWMO;
            if (ms < 0) return 0;
            return sample(report.bumpResponse, ms, (p) => p.ms, (p) => p.displacementIn) * INCH * ramp(0, 45, ms) * (1 - ramp(settled * 1.4, settled * 1.9, ms));
          };
          kickFront = bounce(now.bump);
          kickRear = bounce(now.bump - wheelbase / stripSpeed);
        }
        bodyPitch = pitch + Math.atan2(kickFront - kickRear, wheelbase);
        bodyHeave = rideDrop + heave + (kickFront + kickRear) / 2;
        if (room.bump) {
          room.bump.visible = Math.abs(stripAt) < wheelbase * 1.1;
          if (room.bump.visible) {
            room.bump.position.copy(center).addScaledVector(fwd, stripAt);
            room.bump.position.y = frame.ground + 1.5 * INCH;
          }
        }

        const roadTurns = now.roll * 2.6 * Math.PI * 2;
        const onRollers = bench.activeTest === "pulls";
        const slip = 1 + now.launch * 0.8;
        const spinning = (driven: boolean) => (onRollers && !driven ? 0 : roadTurns * (driven ? slip : 1));
        spinAngle.front -= spinning(drive !== "RWD") * dt;
        spinAngle.rear -= spinning(drive !== "FWD") * dt;
        for (const c of rig.corners) {
          const along = c.hub.clone().sub(center).dot(fwd);
          const gap = Math.abs(along - stripAt);
          const climb = gap < 0.42 ? 3 * INCH * Math.cos((gap / 0.42) * (Math.PI / 2)) : 0;
          c.carrier.position.y = c.hub.y + climb;
          c.carrier.quaternion.setFromAxisAngle(fwd, -c.sign * lean);
          c.spin.quaternion.setFromAxisAngle(side, c.front ? spinAngle.front : spinAngle.rear);
        }
        for (const roller of room.rollers) roller.quaternion.setFromAxisAngle(side, -(drive === "FWD" ? spinAngle.front : spinAngle.rear) * 4);

        const pull = clamp(Math.round(num(bench.activePullIndex, 1)), 1, 6);
        const turboGoal =
          bench.activeTest === "pulls" ? report.turboGlowTempF * (0.8 + 0.04 * (pull - 1)) * (now.load > 0 ? 1 : 0.85) : 200 + Math.max(0, report.turboGlowTempF - 200) * load ** 1.4 * 0.95;
        turboF = chase(turboF, turboGoal, turboGoal > turboF ? 0.9 : 2.6, dt);
        const stop = report.brakeStops[clamp(Math.round(num(bench.activeStopIndex, 1)), 1, 8) - 1];
        const stopping = bench.activeTest === "stops" && stop !== undefined;
        const peak = stop?.rotorTempF ?? 150;
        for (const [axle, share] of [["front", 1], ["rear", 0.82]] as const) {
          const goal = stopping ? peak * share * (now.braking ? 1.02 : 0.86) : 150;
          discF[axle] = chase(discF[axle], goal, stopping ? (now.braking ? 0.45 : 1.8) : 3.2, dt);
        }
      } else if (report.kind === "boat") {
        mph = now.mph;
        const bow = sample(report.planingCurve, mph, (p) => p.mph, (p) => p.bowAngleDeg);
        const planing = ramp(report.planingThresholdMph - 3, report.planingThresholdMph + 6, mph);
        const rock = calm ? 0 : Math.sin(clock * 5.2) * report.porpoiseAmplitudeDeg * planing * ramp(0.7, 1, mph / Math.max(20, report.topSpeedMph));
        const bob = calm ? 0 : Math.sin(clock * 0.9) * 0.35;
        pitch = chase(pitch, (bow + rock + bob) * DEG, 0.12, dt);
        heave = chase(heave, planing * 0.13 + (calm ? 0 : Math.sin(clock * 1.25) * 0.012) + Math.abs(rock) * 0.012, 0.2, dt);
        bodyPitch = pitch;
        bodyHeave = heave;
        // The stern stays in the water while the bow climbs.
        pivot.addScaledVector(fwd, -num(pack.rig.lengthM, 5.5) * 0.36);
        propAngle += (mph > 1 || load > 0.02 ? turns * 1.5 : 0.3) * Math.PI * 2 * dt;
        rig.prop.quaternion.setFromAxisAngle(fwd, propAngle);
        const goal = 200 + 1250 * load ** 1.3;
        turboF = chase(turboF, goal, goal > turboF ? 1.1 : 2.6, dt);
      }
      rig.sprung.quaternion.setFromAxisAngle(side, bodyPitch);
      rig.sprung.position.copy(pivot).sub(pivot.clone().applyQuaternion(rig.sprung.quaternion));
      rig.sprung.position.y += bodyHeave;
      const pivotAlong = pivot.dot(fwd);
      room.update(dt, clock, mph, calm, bodyPitch, bodyHeave);

      /* ---- every part ---- */
      accent.set(pack.accent);
      const activeSlot = props.activeSlotId;
      const hoverSlot = hovered?.slot?.id;
      const iat = report.heatPulls[clamp(Math.round(num(bench.activePullIndex, 1)), 1, 6) - 1]?.iatF ?? 100;
      let hottest = 0;
      for (const node of rig.nodes) {
        if (!node.fitted) continue;
        const { mesh, desc } = node;
        const mat = mesh.material;
        const wanted = node.slot && node.slot.id === hoverSlot ? 0.4 : node.slot && node.slot.id === activeSlot ? 0.16 + (calm ? 0 : 0.05 * Math.sin(clock * 3)) : 0;
        node.lit = chase(node.lit, wanted, 0.07, dt);
        // Panels are huge next to the parts, so the same tint would drown them.
        mat.emissive.copy(accent).multiplyScalar(node.lit * (node.look === "shell" ? 0.35 : 1));

        const role = desc.glowRole;
        if (role === "turbo" || role === "brakeFront" || role === "brakeRear") {
          const heat = hotMetal(role === "turbo" ? turboF : role === "brakeFront" ? discF.front : discF.rear, heatColor);
          mat.emissive.add(v3Color.copy(heatColor).multiplyScalar(heat * 0.8));
          if (node.halo) {
            node.halo.visible = heat > 0.02;
            node.halo.material.color.copy(heatColor);
            node.halo.material.opacity = heat * 0.3;
          }
          if (role === "turbo" && heat > hottest) {
            hottest = heat;
            mesh.getWorldPosition(ember.position);
            ember.position.y += 0.16;
          }
        } else if (role === "intercooler") {
          const warm = ramp(110, 260, iat) * (bench.activeTest === "pulls" ? 1 : load);
          mat.emissive.add(v3Color.setRGB(0.55 * warm, 0.06 * warm, 0.02));
        }

        if (node.look === "shell" || node.look === "glass") {
          const see = xray > 0.001;
          if (node.look === "shell" && mat.transparent !== see) {
            mat.transparent = see;
            mat.depthWrite = !see;
            mat.needsUpdate = true;
          }
          mat.opacity = THREE.MathUtils.lerp(node.opacity, node.look === "glass" ? 0.1 : 0.13, xray);
          mat.color.lerpColors(node.color, ice, xray * 0.55);
          mesh.castShadow = node.look === "shell" && xray < 0.5;
        }

        node.pop = node.pop > 0.003 ? chase(node.pop, 0, 0.11, dt) : 0;
        const size = calm ? 1 : 1 - node.pop * 0.35;
        mesh.scale.setScalar(size);
        if (desc.rigGroup === "suspension") {
          // Springs squash between the moving body and the wheel.
          const tall = Math.max(desc.size[0], desc.size[1], desc.size[2]);
          const drop = bodyHeave + (at(desc).dot(fwd) - pivotAlong) * Math.sin(bodyPitch);
          mesh.position.y = node.restY + drop / 2;
          if (tall > 0.14 && desc.size[1] === tall) mesh.scale.y = size * clamp(1 + drop / tall, 0.55, 1.3);
        } else if (desc.rigGroup === "trimTabs" && report.kind === "boat") {
          const press = ramp(4, 14, mph) * (1 - ramp(report.planingThresholdMph + 8, report.planingThresholdMph + 26, mph) * 0.6);
          mesh.quaternion.copy(quat.setFromAxisAngle(side, press * 14 * DEG)).multiply(node.restQ);
        }
      }
      ember.intensity = hottest * 0.9;
    };
    const v3Color = new THREE.Color();

    /* ---- drawing ---- */
    const draw = () => {
      if (width && height) renderer.render(scene, camera);
    };
    const moveCamera = (dt: number) => {
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / FLIGHT_SEC);
        const k = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2;
        const { from, to } = flight;
        controls.target.lerpVectors(flight.look, flight.lookTo, k);
        const s = new THREE.Spherical(from.radius + (to.radius - from.radius) * k, from.phi + (to.phi - from.phi) * k, from.theta + (to.theta - from.theta) * k);
        camera.position.setFromSpherical(s).add(controls.target);
        if (flight.t >= 1) flight = null;
      }
      controls.update();
      if (rig && rig.pack.specs.kind !== "boat") camera.position.y = Math.max(camera.position.y, rig.frame.ground + 0.07);
    };
    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0.016;
      last = ms;
      if (!width || !height) return;
      moveCamera(dt);
      step(dt);
      if (hoverDirty || (hover && flight)) {
        hoverDirty = false;
        camera.updateMatrixWorld();
        const node = hover ? pick(hover.x, hover.y) : null;
        showTip(node, hover?.x ?? 0, hover?.y ?? 0);
        hovered = node;
      }
      draw();
    };

    const resize = () => {
      const w = Math.round(host.clientWidth);
      const h = Math.round(host.clientHeight);
      if (w === width && h === height) return;
      width = w;
      height = h;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (!placed) fly();
      controls.update();
      // Resizing clears the picture; draw in the same tick so it never flashes black.
      draw();
    };
    const watcher = new ResizeObserver(resize);
    undo.push(() => watcher.disconnect());
    watcher.observe(host);
    resize();
    raf = requestAnimationFrame(frame);

    return {
      setPack(pack) {
        if (rig?.pack === pack) return;
        if (rig) {
          scene.remove(rig.root);
          rig.bag.empty();
        }
        if (room) {
          scene.remove(room.group);
          room.bag.empty();
        }
        hovered = null;
        hoverDirty = true;
        rig = buildVehicle(pack, tex);
        fitParts(rig, live.current.selections.slots, tex, false);
        room = buildRoom(rig, tex);
        scene.add(rig.root, room.group);
        pitch = heave = rideDrop = lean = 0;
        turboF = 200;
        discF.front = discF.rear = 150;
        testClock = 0;

        const { center, fwd, side } = rig.frame;
        const boat = pack.specs.kind === "boat";
        controls.maxDistance = room.half * 0.96;
        controls.maxPolarAngle = Math.PI * (boat ? 0.68 : 0.56);
        const aim = (light: THREE.DirectionalLight, f: number, up: number, s: number) => {
          light.position.copy(center).addScaledVector(fwd, f).addScaledVector(side, s);
          light.position.y = center.y + up;
          light.target.position.copy(center);
        };
        aim(key, 4, 7, 4.5);
        aim(fill, 3.5, 2.6, -6);
        aim(rim, -6.5, 4.2, -2);
        const reach = num(pack.rig.lengthM, 4.5) * 0.75;
        Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 22 });
        key.shadow.camera.updateProjectionMatrix();
        placed = false;
        fly();
      },
      fit() {
        if (!rig) return;
        fitParts(rig, live.current.selections.slots, tex, true);
        hoverDirty = true;
        tip.style.opacity = "0";
      },
      fly,
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function Workshop3DCanvas(props: Workshop3DCanvasProps) {
  const { pack, selections, cameraPresetId, activeSlotId } = props;
  const hostRef = React.useRef<HTMLDivElement>(null);
  const tipRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<Stage | null>(null);
  const live = React.useRef(props);
  const [epoch, setEpoch] = React.useState(0);
  const [failed, setFailed] = React.useState(false);

  // Runs before the effects below, so they always see the newest props.
  React.useLayoutEffect(() => {
    live.current = props;
  });

  React.useEffect(() => {
    const host = hostRef.current;
    const tip = tipRef.current;
    if (!host || !tip) return;
    let stage: Stage | null = null;
    try {
      stage = createStage(host, tip, live, () => setFailed(true));
      stage.setPack(live.current.pack);
      stageRef.current = stage;
    } catch (error) {
      console.error("Workshop 3D bay could not start", error);
      stage?.dispose();
      stage = null;
      setFailed(true);
    }
    return () => {
      stageRef.current = null;
      stage?.dispose();
    };
  }, [epoch]);

  React.useEffect(() => {
    try {
      stageRef.current?.setPack(pack);
    } catch (error) {
      console.error("Workshop 3D bay could not build this item", error);
      setFailed(true);
    }
  }, [pack]);

  React.useEffect(() => {
    stageRef.current?.fit();
  }, [selections.slots]);

  // Two parts can share one view, so picking a new part flies back even when the view's name is unchanged.
  const seen = React.useRef({ pack, cameraPresetId, activeSlotId });
  React.useEffect(() => {
    const before = seen.current;
    seen.current = { pack, cameraPresetId, activeSlotId };
    if (before.pack !== pack) return;
    const sharedView = activeSlotId !== null && before.activeSlotId !== activeSlotId && pack.slots.some((s) => s.id === activeSlotId && s.cameraPresetId === cameraPresetId);
    if (before.cameraPresetId !== cameraPresetId || sharedView) stageRef.current?.fly();
  }, [pack, cameraPresetId, activeSlotId]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070a11]" data-workshop-bay={pack.id}>
      <div ref={hostRef} role="img" aria-label={`3D workshop bay showing the ${pack.name}`} className="absolute inset-0" />
      <div
        ref={tipRef}
        aria-hidden
        data-workshop-tip=""
        style={{ opacity: 0 }}
        className="pointer-events-none absolute left-0 top-0 z-10 w-max max-w-[min(260px,calc(100%-16px))] rounded-lg border border-slate-600/70 bg-slate-950/90 px-3 py-2 text-xs leading-snug shadow-xl transition-opacity duration-100"
      />
      {failed ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#070a11] p-6 text-center">
          <p className="max-w-xs text-sm text-slate-300">The 3D bay stopped. Your build is safe, and the rest of the workshop still works.</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setEpoch((n) => n + 1);
            }}
            className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-95"
          >
            Restart 3D Bay
          </button>
        </div>
      ) : null}
    </div>
  );
}
