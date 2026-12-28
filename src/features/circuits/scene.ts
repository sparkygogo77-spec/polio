/**
 * The 3D bench for /circuits: boxes, wires and arrows that show what the solver says.
 *
 * `createCircuitsRig()` builds and animates everything with no browser, so Node tests run
 * it. `CircuitsStage` adds the renderer, camera, picking and labels.
 *
 * Each circuit is one ring lying on the bench: a part on the left, maybe one at the top, one
 * on the right, and a ground wire back along the front. Beads run round the ring on the wires.
 * Antenna distances are drawn in wavelengths, so AM and Wi-Fi share one picture.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createFieldSample, peakFieldAt, sampleDipoleField } from "./data/fields.ts";
import { CIRCUIT_PRESETS, getPreset } from "./data/presets.ts";
import { SPEED_OF_LIGHT, type ComponentKind } from "./data/solver.ts";
import { applyFrame, frameView, sameRect, stepBack, type Rect } from "../ocmap/stageKit.ts";
import type { BenchState, CircuitPreset, CircuitPresetId, RingSlot } from "./types.ts";

const RING_X = 3;
const RING_Z = 1.8;
const WIRE_Y = 0.3;
const PART_HALF = 0.7;
const BEAD_GAP = 0.42;
/** Bench units a second at full-scale current, and the most a bead may ever do. */
const BEAD_SPEED = 1.5;
const BEAD_SPEED_MAX = 4;
const BAR_HEIGHT = 1.5;

/** One wavelength in bench units, and where the drawn arrows start and stop, in wavelengths. */
const WAVE_UNITS = 2.4;
const ARROW_FROM = 1;
const ARROW_TO = 3.5;
const ARROW_STEP = 0.1;
/** Arrow length at one wavelength out, straight off the antenna. */
const ARROW_LENGTH = 1.05;

export const E_COLOR = "#fb923c";
export const B_COLOR = "#38bdf8";
export const CURRENT_COLOR = "#fde047";
export const ELECTRON_COLOR = "#67e8f9";
export const LOW_COLOR = "#3b82f6";
export const ZERO_COLOR = "#64748b";
export const HIGH_COLOR = "#f97316";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Beads and arrows are pictures of a quantity, not things to click. */
const notPicked = () => {};

export interface WireRig {
  node: string;
  points: readonly THREE.Vector3[];
  /** Distance along the wire at each point. */
  along: readonly number[];
  length: number;
  beads: number;
  /** How far the beads have moved along the wire, kept inside one bead gap. */
  offset: number;
}

export interface CircuitRig {
  id: CircuitPresetId;
  group: THREE.Group;
  wires: WireRig[];
  beads: THREE.InstancedMesh;
  /** The part whose a-to-b current runs the same way round as the wires. */
  loopPart: string;
  nodeMaterials: Record<string, THREE.MeshStandardMaterial>;
  bars: Record<string, THREE.Mesh>;
}

export interface CircuitsRig {
  scene: THREE.Scene;
  circuits: Partial<Record<CircuitPresetId, CircuitRig>>;
  dipole: { group: THREE.Group; e: THREE.InstancedMesh; b: THREE.InstancedMesh; spots: Float32Array };
  /** Where a label for each part or wire goes, by preset and then id. */
  anchors: Record<CircuitPresetId, Record<string, THREE.Vector3>>;
  apply: (state: BenchState, dt: number) => void;
  /** Id of the front-most visible part or wire (`node:<name>`) under the ray. */
  pick: (ray: THREE.Raycaster) => string | null;
  dispose: () => void;
}

const isShown = (obj: THREE.Object3D): boolean => {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) if (!o.visible) return false;
  return true;
};

export function createCircuitsRig(): CircuitsRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0a1220");
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(4, 9, 6);
  scene.add(sun);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const solid = (color: string, glow = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, emissive: color, emissiveIntensity: glow });
  const mats = {
    bench: solid("#1e293b"), benchEdge: solid("#334155"),
    battery: solid("#334155"), batteryPlus: solid("#f97316", 0.2),
    body: solid("#d6b98c"), band: solid("#7c4a21"), bandLight: solid("#facc15"),
    plate: solid("#cbd5e1"), gap: solid("#0ea5e9", 0.25), core: solid("#475569"), coil: solid("#c2703d", 0.1),
    barBack: solid("#0f172a"), barC: solid("#22d3ee", 0.7), barL: solid("#e879f9", 0.7),
    rod: solid("#e2e8f0", 0.15), mast: solid("#475569"),
  };
  const beadMat = new THREE.MeshBasicMaterial({ color: CURRENT_COLOR });
  const addBox = (to: THREE.Object3D, mat: THREE.Material, size: [number, number, number], at: [number, number, number]) => {
    const m = new THREE.Mesh(box, mat);
    m.scale.set(...size);
    m.position.set(...at);
    to.add(m);
    return m;
  };

  const benchGroup = new THREE.Group();
  addBox(benchGroup, mats.bench, [9.6, 0.24, 6], [0, -0.12, 0]);
  addBox(benchGroup, mats.benchEdge, [9.8, 0.12, 6.2], [0, -0.3, 0]);
  scene.add(benchGroup);

  /* ---- Parts. Local X runs from terminal a to terminal b. ---- */
  const drawPart = (g: THREE.Group, kind: ComponentKind) => {
    if (kind === "V") {
      addBox(g, mats.battery, [1.02, 0.6, 0.66], [0.19, 0, 0]);
      addBox(g, mats.batteryPlus, [0.38, 0.6, 0.66], [-0.51, 0, 0]);
    } else if (kind === "R") {
      addBox(g, mats.body, [1.4, 0.44, 0.44], [0, 0, 0]);
      for (const x of [-0.4, -0.15, 0.1]) addBox(g, mats.band, [0.12, 0.47, 0.47], [x, 0, 0]);
      addBox(g, mats.bandLight, [0.12, 0.47, 0.47], [0.45, 0, 0]);
    } else if (kind === "C") {
      addBox(g, mats.plate, [0.5, 0.14, 0.14], [-0.45, 0, 0]);
      addBox(g, mats.plate, [0.5, 0.14, 0.14], [0.45, 0, 0]);
      addBox(g, mats.plate, [0.1, 0.9, 1], [-0.2, 0.2, 0]);
      addBox(g, mats.plate, [0.1, 0.9, 1], [0.2, 0.2, 0]);
      addBox(g, mats.gap, [0.28, 0.78, 0.86], [0, 0.2, 0]);
    } else {
      addBox(g, mats.core, [1.4, 0.3, 0.3], [0, 0, 0]);
      for (let k = 0; k < 7; k++) addBox(g, mats.coil, [0.1, 0.62, 0.62], [-0.54 + k * 0.18, 0, 0]);
    }
  };

  const slotAt: Record<RingSlot, { at: [number, number, number]; turn: number; barZ: number }> = {
    /* Turned a quarter, local +X points to the front of the bench and local +Z to the left. */
    left: { at: [-RING_X, WIRE_Y, 0], turn: -Math.PI / 2, barZ: 0.95 },
    right: { at: [RING_X, WIRE_Y, 0], turn: -Math.PI / 2, barZ: -0.95 },
    top: { at: [0, WIRE_Y, -RING_Z], turn: 0, barZ: -0.8 },
  };

  const anchors = { divider: {}, rc: {}, lc: {}, dipole: {} } as CircuitsRig["anchors"];
  const circuits: CircuitsRig["circuits"] = {};

  const buildCircuit = (preset: CircuitPreset): CircuitRig => {
    const group = new THREE.Group();
    const parts = preset.build(Object.fromEntries(preset.params.map((p) => [p.id, p.initial])), true);
    const inSlot = (slot: RingSlot) => {
      const place = preset.places.find((p) => p.slot === slot);
      return place ? parts.find((p) => p.id === place.id)! : null;
    };
    const left = inSlot("left")!, top = inSlot("top"), right = inSlot("right")!;
    const bars: Record<string, THREE.Mesh> = {};
    for (const place of preset.places) {
      const part = parts.find((p) => p.id === place.id)!;
      const slot = slotAt[place.slot];
      const g = new THREE.Group();
      g.position.set(...slot.at);
      g.rotation.y = slot.turn;
      g.userData.pickId = part.id;
      drawPart(g, part.kind);
      if (part.kind === "C" || part.kind === "L") {
        addBox(g, mats.barBack, [0.36, BAR_HEIGHT + 0.08, 0.1], [0, BAR_HEIGHT / 2 - WIRE_Y, slot.barZ + Math.sign(slot.barZ) * 0.12]);
        bars[part.id] = addBox(g, part.kind === "C" ? mats.barC : mats.barL, [0.26, 0.001, 0.14], [0, -WIRE_Y, slot.barZ]);
      }
      group.add(g);
      anchors[preset.id][part.id] = new THREE.Vector3(slot.at[0], 1.15, slot.at[2]);
    }

    /* ---- Wires, all listed the same way round the ring. ---- */
    const v = (x: number, z: number) => new THREE.Vector3(x, WIRE_Y, z);
    const runs: { node: string; points: THREE.Vector3[] }[] = [];
    if (top) {
      runs.push({ node: left.a, points: [v(-RING_X, -PART_HALF), v(-RING_X, -RING_Z), v(-PART_HALF, -RING_Z)] });
      runs.push({ node: top.b, points: [v(PART_HALF, -RING_Z), v(RING_X, -RING_Z), v(RING_X, -PART_HALF)] });
    } else {
      runs.push({ node: left.a, points: [v(-RING_X, -PART_HALF), v(-RING_X, -RING_Z), v(RING_X, -RING_Z), v(RING_X, -PART_HALF)] });
    }
    runs.push({ node: right.b, points: [v(RING_X, PART_HALF), v(RING_X, RING_Z), v(-RING_X, RING_Z), v(-RING_X, PART_HALF)] });

    const nodeMaterials: Record<string, THREE.MeshStandardMaterial> = {};
    const wires = runs.map(({ node, points }): WireRig => {
      const mat = (nodeMaterials[node] ??= solid(ZERO_COLOR, 0.35));
      const wireGroup = new THREE.Group();
      wireGroup.userData.pickId = `node:${node}`;
      const along = [0];
      for (let k = 1; k < points.length; k++) {
        const p = points[k - 1]!, q = points[k]!;
        const len = p.distanceTo(q);
        along.push(along[k - 1]! + len);
        const flat = p.z === q.z;
        addBox(wireGroup, mat, flat ? [len + 0.12, 0.12, 0.12] : [0.12, 0.12, len + 0.12], [(p.x + q.x) / 2, WIRE_Y, (p.z + q.z) / 2]);
      }
      group.add(wireGroup);
      const length = along[along.length - 1]!;
      return { node, points, along, length, beads: Math.round(length / BEAD_GAP), offset: 0 };
    });
    anchors[preset.id][`node:${left.a}`] = new THREE.Vector3(top ? -1.9 : 0, 0.75, -RING_Z);
    if (top) anchors[preset.id][`node:${top.b}`] = new THREE.Vector3(1.9, 0.75, -RING_Z);
    anchors[preset.id][`node:${right.b}`] = new THREE.Vector3(0, 0.65, RING_Z);

    const beads = new THREE.InstancedMesh(box, beadMat, wires.reduce((t, w) => t + w.beads, 0));
    beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    beads.frustumCulled = false;
    beads.raycast = notPicked;
    group.add(beads);
    group.visible = false;
    scene.add(group);
    return { id: preset.id, group, wires, beads, loopPart: right.id, nodeMaterials, bars };
  };
  for (const preset of CIRCUIT_PRESETS) if (preset.places.length > 0) circuits[preset.id] = buildCircuit(preset);

  /* ---- Antenna and its wave arrows. ---- */
  const dipoleGroup = new THREE.Group();
  dipoleGroup.visible = false;
  const rods = new THREE.Group();
  rods.userData.pickId = "antenna";
  const arm = WAVE_UNITS / 4;
  addBox(rods, mats.rod, [0.1, arm - 0.05, 0.1], [0, arm / 2 + 0.025, 0]);
  addBox(rods, mats.rod, [0.1, arm - 0.05, 0.1], [0, -arm / 2 - 0.025, 0]);
  addBox(rods, mats.mast, [0.5, 0.06, 0.06], [-0.3, 0, 0]);
  dipoleGroup.add(rods);
  anchors.dipole.antenna = new THREE.Vector3(0, arm + 0.35, 0);
  anchors.dipole.field = new THREE.Vector3(ARROW_TO * WAVE_UNITS + 0.5, 0, 0);

  /* One arrow, one unit long, pointing up from its tail. */
  const shaft = new THREE.BoxGeometry(0.035, 0.76, 0.035).translate(0, 0.38, 0);
  const head = new THREE.ConeGeometry(0.075, 0.24, 4).translate(0, 0.88, 0);
  const arrow = mergeGeometries([shaft, head])!;
  shaft.dispose();
  head.dispose();

  const spotList: number[] = [];
  const ray = (x: number, y: number, z: number) => {
    const count = Math.round((ARROW_TO - ARROW_FROM) / ARROW_STEP) + 1;
    for (let k = 0; k < count; k++) {
      const r = ARROW_FROM + k * ARROW_STEP;
      spotList.push(x * r, y * r, z * r);
    }
  };
  for (let k = 0; k < 8; k++) ray(Math.cos((k * Math.PI) / 4), 0, Math.sin((k * Math.PI) / 4));
  for (const x of [-1, 1]) for (const y of [-1, 1]) ray(x * Math.SQRT1_2, y * Math.SQRT1_2, 0);
  const spots = Float32Array.from(spotList);
  const arrows = (color: string) => {
    const m = new THREE.InstancedMesh(arrow, new THREE.MeshBasicMaterial({ color }), spots.length / 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.raycast = notPicked;
    dipoleGroup.add(m);
    return m;
  };
  const eArrows = arrows(E_COLOR);
  const bArrows = arrows(B_COLOR);
  scene.add(dipoleGroup);

  /* ---- Selection frame. ---- */
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: "#f8fafc" }));
  frame.raycast = notPicked;
  frame.visible = false;
  scene.add(frame);

  /* ---- Per-frame work: everything below reuses these. ---- */
  const low = new THREE.Color(LOW_COLOR), zero = new THREE.Color(ZERO_COLOR), high = new THREE.Color(HIGH_COLOR);
  const conventional = new THREE.Color(CURRENT_COLOR), electron = new THREE.Color(ELECTRON_COLOR);
  const matrix = new THREE.Matrix4();
  const where = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector3();
  const turn = new THREE.Quaternion(), noTurn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const beadSize = new THREE.Vector3(0.2, 0.2, 0.2);
  const field = createFieldSample();
  const source = { frequencyHz: 1, currentA: 1 };

  const moveBeads = (c: CircuitRig, state: BenchState, dt: number) => {
    const share = (state.currents[c.loopPart] ?? 0) / (state.ampsFull || 1);
    const speed = clamp(share * BEAD_SPEED, -BEAD_SPEED_MAX, BEAD_SPEED_MAX) * (state.electrons ? -1 : 1);
    let slot = 0;
    for (const w of c.wires) {
      const gap = w.length / w.beads;
      const moved = (w.offset + speed * dt) % gap;
      w.offset = moved < 0 ? moved + gap : moved;
      let seg = 1;
      for (let k = 0; k < w.beads; k++) {
        const s = Math.min(w.length, w.offset + k * gap);
        while (seg < w.along.length - 1 && s > w.along[seg]!) seg++;
        const from = w.along[seg - 1]!;
        where.lerpVectors(w.points[seg - 1]!, w.points[seg]!, (s - from) / (w.along[seg]! - from));
        c.beads.setMatrixAt(slot++, matrix.compose(where, noTurn, beadSize));
      }
    }
    c.beads.instanceMatrix.needsUpdate = true;
  };

  const placeArrow = (mesh: THREE.InstancedMesh, k: number, f: readonly [number, number, number], full: number) => {
    const length = (Math.hypot(f[0], f[1], f[2]) / full) * ARROW_LENGTH;
    if (!(length > 0.02)) { mesh.setMatrixAt(k, matrix.makeScale(0, 0, 0)); return; }
    turn.setFromUnitVectors(up, way.set(f[0], f[1], f[2]).normalize());
    /* Short arrows get thinner as well, so a weak field reads as weak. */
    const wide = Math.min(1, 0.35 + length);
    mesh.setMatrixAt(k, matrix.compose(where, turn, size.set(wide, length, wide)));
  };

  const drawField = (state: BenchState) => {
    source.frequencyHz = state.frequencyHz;
    source.currentA = state.antennaAmps;
    const metres = SPEED_OF_LIGHT / state.frequencyHz;
    /* Judged against 1 A at one wavelength, so more antenna current means longer arrows (up to a limit). */
    const full = peakFieldAt({ frequencyHz: state.frequencyHz, currentA: 1 }, metres, Math.PI / 2) * Math.max(1, state.antennaAmps / 1.5);
    for (let k = 0; k < spots.length / 3; k++) {
      const x = spots[k * 3]!, y = spots[k * 3 + 1]!, z = spots[k * 3 + 2]!;
      sampleDipoleField(source, x * metres, y * metres, z * metres, state.time, field);
      where.set(x * WAVE_UNITS, y * WAVE_UNITS, z * WAVE_UNITS);
      placeArrow(eArrows, k, field.e, full);
      placeArrow(bArrows, k, field.b, full / SPEED_OF_LIGHT);
    }
    eArrows.instanceMatrix.needsUpdate = true;
    bArrows.instanceMatrix.needsUpdate = true;
  };

  const apply = (state: BenchState, dt: number) => {
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const antenna = state.presetId === "dipole";
    benchGroup.visible = !antenna;
    dipoleGroup.visible = antenna;
    for (const id in circuits) circuits[id as CircuitPresetId]!.group.visible = id === state.presetId;
    frame.visible = false;
    if (antenna) { drawField(state); return; }
    const c = circuits[state.presetId];
    if (!c) return;
    for (const node in c.nodeMaterials) {
      const mat = c.nodeMaterials[node]!;
      const share = clamp((state.voltages[node] ?? 0) / (state.voltsFull || 1), -1, 1);
      mat.color.lerpColors(zero, share < 0 ? low : high, Math.abs(share));
      mat.emissive.copy(mat.color);
    }
    for (const id in c.bars) {
      const tall = Math.max(0.001, clamp((state.energies[id] ?? 0) / (state.joulesFull || 1), 0, 1) * BAR_HEIGHT);
      const bar = c.bars[id]!;
      bar.scale.y = tall;
      bar.position.y = tall / 2 - WIRE_Y;
    }
    beadMat.color.copy(state.electrons ? electron : conventional);
    moveBeads(c, state, safeDt);
    const place = state.selectedId ? getPreset(state.presetId).places.find((p) => p.id === state.selectedId) : undefined;
    if (place) {
      const slot = slotAt[place.slot];
      frame.visible = true;
      frame.position.set(slot.at[0], WIRE_Y + 0.15, slot.at[2]);
      frame.rotation.y = slot.turn;
      frame.scale.set(1.6, 1.15, 1.2);
    }
  };

  const pick = (r: THREE.Raycaster): string | null => {
    for (const hit of r.intersectObjects(scene.children, true)) {
      if (!isShown(hit.object)) continue;
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (typeof o.userData.pickId === "string") return o.userData.pickId;
      }
      /* Something solid with no name, such as the bench, hides what is behind it. */
      return null;
    }
    return null;
  };

  let gone = false;
  const dispose = () => {
    if (gone) return;
    gone = true;
    const owned = new Set<{ dispose: () => void }>([...Object.values(mats), beadMat, box]);
    scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) owned.add(o);
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        owned.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) owned.add(m);
      }
    });
    owned.forEach((r) => r.dispose());
    scene.clear();
  };

  return { scene, circuits, dipole: { group: dipoleGroup, e: eArrows, b: bArrows, spots }, anchors, apply, pick, dispose };
}

/* ------------------------------------------------------------------ */
/* Browser stage                                                       */
/* ------------------------------------------------------------------ */

export interface StageCallbacks {
  onSelect: (id: string | null) => void;
  onHover: (hover: { id: string; x: number; y: number } | null) => void;
  onContextLost: (lost: boolean) => void;
}

const VIEWS: Record<"bench" | "antenna", { from: [number, number, number]; to: [number, number, number] }> = {
  bench: { from: [0, 7.4, 7.6], to: [0, 0, 0.2] },
  antenna: { from: [7.5, 7.5, 13.5], to: [0, 0, 0] },
};
const FLIGHT_SECONDS = 0.55;
/** The views above fit this shape; a narrower free space stands further back. */
const FRAMED_ASPECT = 1.5;

export class CircuitsStage {
  private readonly container: HTMLElement;
  private readonly callbacks: StageCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly rig: CircuitsRig;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly spot = new THREE.Vector3();
  private readonly flight = { on: false, t: 0, p0: new THREE.Vector3(), p1: new THREE.Vector3(), t0: new THREE.Vector3(), t1: new THREE.Vector3() };
  private view: keyof typeof VIEWS = "bench";
  /** The part of the canvas no panel covers. */
  private freeRect: Rect | null = null;
  private down: { x: number; y: number } | null = null;
  private lastW = 0;
  private lastH = 0;
  private lastDpr = 0;
  private contextLost = false;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: StageCallbacks, first: BenchState) {
    this.container = container;
    this.callbacks = callbacks;
    /* The renderer first: if the browser has no 3D to give, nothing else has been made yet. */
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const dom = this.renderer.domElement;
    dom.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    container.appendChild(dom);
    this.rig = createCircuitsRig();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 70;
    this.controls.addEventListener("start", this.cancelFlight);

    dom.addEventListener("pointerdown", this.handleDown);
    dom.addEventListener("pointermove", this.handleMove);
    dom.addEventListener("pointerup", this.handleUp);
    dom.addEventListener("pointerleave", this.handleLeave);
    dom.addEventListener("pointercancel", this.handleLeave);
    dom.addEventListener("webglcontextlost", this.handleLost);
    dom.addEventListener("webglcontextrestored", this.handleRestored);

    this.rig.apply(first, 0);
    this.showView(first.presetId, true);
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  /** Point the camera at the bench or the antenna. A drag or a wheel turn takes over at once. */
  public showView(presetId: CircuitPresetId, now = false): void {
    if (this.disposed) return;
    this.view = presetId === "dipole" ? "antenna" : "bench";
    this.aimAtView();
    const f = this.flight;
    if (now) {
      f.on = false;
      this.landOnView();
      return;
    }
    f.p0.copy(this.camera.position);
    f.t0.copy(this.controls.target);
    f.t = 0;
    f.on = true;
  }

  /** Tell the view which part of it the panels leave free. Null means all of it. */
  public setFreeRect(rect: Rect | null): void {
    if (this.disposed || sameRect(rect, this.freeRect)) return;
    this.freeRect = rect && { ...rect };
    this.frame();
    if (!this.contextLost) this.renderer.render(this.rig.scene, this.camera);
  }

  /** Fit the camera to the free space. A view the user has not moved also stands as far back as the new shape needs. */
  private frame(): void {
    const f = this.flight;
    const untouched = f.on || (this.camera.position.distanceTo(f.p1) < 1e-3 && this.controls.target.distanceTo(f.t1) < 1e-3);
    applyFrame(this.camera, frameView({ w: this.lastW, h: this.lastH }, this.freeRect));
    if (!untouched) return;
    this.aimAtView();
    if (!f.on) this.landOnView();
  }

  /** Where the present view wants the camera, for the present shape. */
  private aimAtView(): void {
    const { from, to } = VIEWS[this.view];
    const f = this.flight;
    f.t1.set(...to);
    f.p1.set(...from).sub(f.t1).multiplyScalar(stepBack(FRAMED_ASPECT, this.camera.aspect)).add(f.t1);
  }

  private landOnView(): void {
    this.camera.position.copy(this.flight.p1);
    this.controls.target.copy(this.flight.t1);
    this.controls.update();
  }

  public renderFrame(state: BenchState, dt: number, labels?: ReadonlyMap<string, HTMLElement>, moving = true): void {
    if (this.disposed || this.contextLost) return;
    const f = this.flight;
    if (f.on) {
      f.t = Math.min(1, f.t + Math.min(dt, 0.08) / FLIGHT_SECONDS);
      const k = f.t * f.t * (3 - 2 * f.t);
      this.camera.position.lerpVectors(f.p0, f.p1, k);
      this.controls.target.lerpVectors(f.t0, f.t1, k);
      if (f.t >= 1) f.on = false;
    }
    this.controls.update();
    this.rig.apply(state, moving ? dt : 0);
    this.renderer.render(this.rig.scene, this.camera);
    if (labels) this.placeLabels(state.presetId, labels);
  }

  /** Slide the page's own text labels over the parts they name. */
  private placeLabels(presetId: CircuitPresetId, labels: ReadonlyMap<string, HTMLElement>): void {
    const at = this.rig.anchors[presetId];
    labels.forEach((el, id) => {
      const anchor = at[id];
      if (!anchor) { el.style.visibility = "hidden"; return; }
      this.spot.copy(anchor).project(this.camera);
      const x = ((this.spot.x + 1) / 2) * this.lastW;
      const y = ((1 - this.spot.y) / 2) * this.lastH;
      el.style.visibility = this.spot.z < 1 ? "visible" : "hidden";
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  /**
   * setSize clears the canvas, and this runs after the frame's own draw but before the
   * browser paints. So: do nothing when nothing changed, and draw again at once when it did.
   */
  private resize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.lastW && h === this.lastH && dpr === this.lastDpr) return;
    this.lastW = w;
    this.lastH = h;
    this.lastDpr = dpr;
    this.frame();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (!this.contextLost) this.renderer.render(this.rig.scene, this.camera);
  }

  private pickAt(e: PointerEvent): { id: string | null; x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (rect.width <= 0 || rect.height <= 0) return { id: null, x, y };
    this.pointer.set((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return { id: this.rig.pick(this.raycaster), x, y };
  }

  private readonly cancelFlight = (): void => { this.flight.on = false; };

  private readonly handleDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY };
    this.callbacks.onHover(null);
  };

  private readonly handleUp = (e: PointerEvent): void => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    this.callbacks.onSelect(this.pickAt(e).id);
  };

  private readonly handleMove = (e: PointerEvent): void => {
    if (this.down) return;
    const { id, x, y } = this.pickAt(e);
    this.callbacks.onHover(id ? { id, x, y } : null);
  };

  private readonly handleLeave = (): void => {
    this.down = null;
    this.callbacks.onHover(null);
  };

  private readonly handleLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost(true);
  };

  private readonly handleRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost(false);
    if (!this.disposed) this.renderer.render(this.rig.scene, this.camera);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.controls.removeEventListener("start", this.cancelFlight);
    this.controls.dispose();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handleDown);
    dom.removeEventListener("pointermove", this.handleMove);
    dom.removeEventListener("pointerup", this.handleUp);
    dom.removeEventListener("pointerleave", this.handleLeave);
    dom.removeEventListener("pointercancel", this.handleLeave);
    dom.removeEventListener("webglcontextlost", this.handleLost);
    dom.removeEventListener("webglcontextrestored", this.handleRestored);
    this.rig.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
  }
}
