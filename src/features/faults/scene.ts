import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { OC_BOUNDS, sampleElevationFt } from "../ocmap/data/terrain.ts";
import { isShownInScene } from "../ocmap/stageKit.ts";
import {
  CRUST_LAYERS,
  FAULTS_MAX_DEPTH_KM,
  FAULTS_WORLD_DEPTH,
  FAULTS_WORLD_DEPTH_SPAN,
  FAULTS_WORLD_WIDTH,
  KM_PER_DEG_LAT,
  KM_PER_DEG_LNG,
  RUPTURE_SCENARIOS,
  SOCAL_BOUNDS,
  SOCAL_CITIES,
  SOCAL_COASTLINE,
  SOCAL_FAULTS,
  depthKmToWorldY,
  kmToWorldHorizontal,
  latLngToFaultWorld,
  offsetLatLngByKm,
} from "./data/faults.ts";
import {
  computeWaveSnapshot,
  evaluateCityShaking,
  pgaToMmi,
} from "./data/seismic.ts";
import type {
  FaultCameraPresetId,
  FaultsViewState,
  RuptureScenario,
  SoCalCity,
  SoCalFault,
} from "./types.ts";

export type FaultPickEntity =
  | { kind: "fault"; id: string }
  | { kind: "city"; id: string }
  | null;

export interface FaultsStageCallbacks {
  onSelect?: (entity: FaultPickEntity) => void;
  onHover?: (entity: FaultPickEntity) => void;
  onContextLost?: (lost: boolean) => void;
  /** The running time, about 10 times a second while playing, at once on a wrap to 0, and once on pause. */
  onTimeUpdate?: (elapsedSec: number) => void;
}

export interface FaultsStageOptions {
  container: HTMLElement;
  state: FaultsViewState;
  callbacks?: FaultsStageCallbacks;
}

interface FaultVisual {
  fault: SoCalFault;
  group: THREE.Group;
  ribbons: Array<THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>;
  traces: Array<THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>>;
  hitMeshes: THREE.Mesh[];
}

interface CityVisual {
  city: SoCalCity;
  group: THREE.Group;
  baseY: number;
  baseX: number;
  baseZ: number;
  pillar: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  beacon: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  hitMesh: THREE.Mesh;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const TIME_UPDATE_MS = 100;
const MAX_ELAPSED_SEC = 180;

const CAMERA_PRESETS: Record<FaultCameraPresetId, { position: [number, number, number]; target: [number, number, number] }> = {
  socal_overview: { position: [-42, 68, 128], target: [8, -6, 6] },
  oc_cutaway: { position: [18, 28, 86], target: [-6, -7, 36] },
  puente_hills_slice: { position: [-46, 20, 48], target: [-18, -9, 26] },
  san_andreas_mojave: { position: [56, 36, 72], target: [16, -6, -10] },
  top_down: { position: [0, 148, 24], target: [0, -2, 6] },
};

function safeNum(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/** Deterministic regional SoCal elevation envelope (ft) outside OC_BOUNDS. */
function estimateRegionalSoCalElevationFt(lat: number, lng: number): number {
  // Approximate Pacific Ocean cutoff west of the SoCal coastline.
  const coastLat = 33.42 + Math.max(0, -117.62 - lng) * 0.42;
  const coastLng =
    lat >= 34.0
      ? -118.48 - (lat - 34.0) * 1.4
      : lat >= 33.75
        ? -118.42 + (34.0 - lat) * 0.85
        : -118.12 + (33.75 - lat) * 1.45;
  if (lng < coastLng - 0.14 && lat < coastLat + 0.55) {
    return -180;
  }

  let elev = 220;
  // San Gabriel Mountains (Transverse Ranges)
  const sg =
    Math.pow((lat - 34.28) / 0.16, 2) + Math.pow((lng + 117.85) / 0.48, 2);
  elev = Math.max(elev, 7800 * Math.exp(-sg));

  // San Bernardino Mountains
  const sb =
    Math.pow((lat - 34.14) / 0.18, 2) + Math.pow((lng + 116.85) / 0.42, 2);
  elev = Math.max(elev, 9200 * Math.exp(-sb));

  // San Jacinto Mountains
  const sj =
    Math.pow((lat - 33.81) / 0.16, 2) + Math.pow((lng + 116.68) / 0.22, 2);
  elev = Math.max(elev, 8400 * Math.exp(-sj));

  // Santa Ana / Peninsular extension
  const sa =
    Math.pow((lat - 33.68) / 0.26, 2) + Math.pow((lng + 117.46) / 0.18, 2);
  elev = Math.max(elev, 5200 * Math.exp(-sa));

  // Sierra / Argus / Mojave high desert
  if (lat > 34.55) {
    elev = Math.max(elev, 2350 + 550 * Math.sin((lng + 117.5) * 4.5) * Math.cos((lat - 35.1) * 3.8));
  }

  // Salton Trough depression
  const salton =
    Math.pow((lat - 33.36) / 0.34, 2) + Math.pow((lng + 115.88) / 0.32, 2);
  elev = elev * (1 - 0.9 * Math.exp(-salton)) - 220 * Math.exp(-salton);

  return clamp(elev, -260, 10500);
}

/**
 * Unified surface relief sampler: uses exact `sampleElevationFt` from
 * `../ocmap/data/terrain` inside Orange County bounds, smoothly blended to
 * regional SoCal topography outside OC_BOUNDS.
 */
export function sampleSoCalElevationFt(lat: number, lng: number): number {
  const safeLat = safeNum(lat, 33.75);
  const safeLng = safeNum(lng, -117.85);
  const insideOc =
    safeLat >= OC_BOUNDS.minLat &&
    safeLat <= OC_BOUNDS.maxLat &&
    safeLng >= OC_BOUNDS.minLng &&
    safeLng <= OC_BOUNDS.maxLng;

  if (!insideOc) {
    return estimateRegionalSoCalElevationFt(safeLat, safeLng);
  }

  const ocFt = sampleElevationFt(safeLat, safeLng);
  const margin = 0.08;
  const dx = Math.min(safeLng - OC_BOUNDS.minLng, OC_BOUNDS.maxLng - safeLng);
  const dy = Math.min(safeLat - OC_BOUNDS.minLat, OC_BOUNDS.maxLat - safeLat);
  const edge = clamp(Math.min(dx, dy) / margin, 0, 1);
  if (edge >= 1) return ocFt;
  const regional = estimateRegionalSoCalElevationFt(safeLat, safeLng);
  return regional + (ocFt - regional) * (edge * edge * (3 - 2 * edge));
}

function elevationFtToSurfaceY(elevFt: number): number {
  if (elevFt >= 0) {
    return clamp((elevFt / 10000) * 6.5, 0, 7.0);
  }
  return clamp((elevFt / 500) * 0.7, -1.2, 0);
}

/** Build a procedural DataTexture grid (zero DOM/canvas dependency). */
function createSliceGridTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const step = Math.max(8, Math.floor(size / 8));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const major = x % step === 0 || y % step === 0;
      const minor = x % (step / 2) === 0 || y % (step / 2) === 0;
      if (major) {
        data[idx] = 56;
        data[idx + 1] = 189;
        data[idx + 2] = 248;
        data[idx + 3] = 140;
      } else if (minor) {
        data[idx] = 30;
        data[idx + 1] = 64;
        data[idx + 2] = 100;
        data[idx + 3] = 58;
      } else {
        data[idx] = 14;
        data[idx + 1] = 116;
        data[idx + 2] = 144;
        data[idx + 3] = 26;
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** Create a subtle 2D RGBA DataTexture representing subsurface strata bands for cutaway walls. */
function createStrataWallTexture(width = 64, height = 128): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const depthFrac = 1 - y / Math.max(1, height - 1); // 0 top -> 1 bottom
    const depthKm = depthFrac * FAULTS_MAX_DEPTH_KM;
    let r = 71;
    let g = 85;
    let b = 105;
    if (depthKm < 4) {
      r = 133;
      g = 106;
      b = 78;
    } else if (depthKm < 12) {
      r = 62;
      g = 76;
      b = 98;
    } else if (depthKm < 16) {
      r = 52;
      g = 62;
      b = 84;
    } else {
      r = 124;
      g = 45;
      b = 18;
    }
    const band = Math.sin(depthKm * 2.4) * 8;
    const isLine = Math.abs(depthKm - 4) < 0.25 || Math.abs(depthKm - 12) < 0.25 || Math.abs(depthKm - 16) < 0.25;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const grain = ((x * 37 + y * 17) % 13) - 6;
      data[idx] = isLine ? 226 : Math.round(clamp(r + band + grain * 0.5, 0, 255));
      data[idx + 1] = isLine ? 232 : Math.round(clamp(g + band + grain * 0.5, 0, 255));
      data[idx + 2] = isLine ? 240 : Math.round(clamp(b + band + grain * 0.5, 0, 255));
      data[idx + 3] = isLine ? 120 : 68;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export class FaultsStage {
  readonly container: HTMLElement;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;

  private callbacks: FaultsStageCallbacks;
  private state: FaultsViewState;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastTimeUpdateMs = 0;
  private disposed = false;
  private contextLost = false;
  private lastRenderW = 0;
  private lastRenderH = 0;
  private lastRenderDpr = 0;
  private resizeObserver: ResizeObserver | null = null;
  private cameraGoal: CameraGoal | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos: { x: number; y: number } | null = null;

  private surfaceMesh!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private slicePlane!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private sliceBorder!: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private sliceTex!: THREE.DataTexture;
  private strataTex!: THREE.DataTexture;

  private faultVisuals: FaultVisual[] = [];
  private cityVisuals: CityVisual[] = [];
  private pickableMeshes: THREE.Object3D[] = [];

  private hypoGroup = new THREE.Group();
  private hypoMarker!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private hypoStem!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private pWaveSphere!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private sWaveSphere!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private pWaveRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private sWaveRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private ruptureLine!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;

  private activeScenario: RuptureScenario = RUPTURE_SCENARIOS[0]!;
  private hoverEntity: FaultPickEntity = null;

  private readonly handleResizeBound: () => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: (e: PointerEvent) => void;
  private readonly handlePointerLeaveBound: () => void;
  private readonly handleControlStartBound: () => void;
  private readonly handleContextLostBound: (e: Event) => void;
  private readonly handleContextRestoredBound: () => void;
  readonly tick: (nowMs: number) => void;

  constructor(options: FaultsStageOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks ?? {};
    this.state = { ...options.state };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#040914");
    this.scene.fog = new THREE.FogExp2("#040914", 0.0022);

    const w = Math.max(1, this.container.clientWidth || 800);
    const h = Math.max(1, this.container.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 900);
    const initPreset = CAMERA_PRESETS.socal_overview;
    this.camera.position.set(...initPreset.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    const dpr = this.pixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.lastRenderW = w;
    this.lastRenderH = h;
    this.lastRenderDpr = dpr;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 24;
    this.controls.maxDistance = 260;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.target.set(...initPreset.target);
    this.controls.update();

    this.buildLights();
    this.buildSurfaceTerrain();
    this.buildCutawayBox();
    this.buildDepthSlicePlane();
    this.buildCoastline();
    this.buildFaultRibbons();
    this.buildCityBeacons();
    this.buildWaveSystem();

    this.setState(options.state);

    this.handleResizeBound = () => this.handleResize();
    this.handlePointerMoveBound = (e) => this.onPointerMove(e);
    this.handlePointerDownBound = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this.handlePointerUpBound = (e) => this.onPointerUp(e);
    this.handlePointerLeaveBound = () => {
      this.pointerDownPos = null;
      this.setHover(null);
    };
    // The user took hold of the view: a camera flight must not pull against them.
    this.handleControlStartBound = () => {
      this.cameraGoal = null;
    };
    this.controls.addEventListener("start", this.handleControlStartBound);
    this.handleContextLostBound = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.callbacks.onContextLost?.(true);
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
      this.callbacks.onContextLost?.(false);
      if (!this.disposed) this.draw();
    };

    const dom = this.renderer.domElement as unknown as EventTarget;
    dom.addEventListener("pointermove", this.handlePointerMoveBound as EventListener);
    dom.addEventListener("pointerdown", this.handlePointerDownBound as EventListener);
    dom.addEventListener("pointerup", this.handlePointerUpBound as EventListener);
    dom.addEventListener("pointerleave", this.handlePointerLeaveBound);
    dom.addEventListener("webglcontextlost", this.handleContextLostBound);
    dom.addEventListener("webglcontextrestored", this.handleContextRestoredBound);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(this.handleResizeBound);
      this.resizeObserver.observe(this.container);
    }

    this.tick = (nowMs: number) => {
      if (this.disposed) return;
      const safeNow = safeNum(nowMs, this.lastFrameMs + 16);
      const dtSec = this.lastFrameMs > 0 ? clamp((safeNow - this.lastFrameMs) / 1000, 0, 0.1) : 0.016;
      this.lastFrameMs = safeNow;

      this.updateCameraGoal(dtSec);

      if (this.state.playing) {
        let nextTime = this.state.elapsedSec + dtSec * 3.0;
        const wrapped = nextTime > this.activeScenario.simDurationSec;
        if (wrapped) nextTime = 0;
        this.state.elapsedSec = nextTime;
        if (wrapped || safeNow - this.lastTimeUpdateMs >= TIME_UPDATE_MS) {
          this.lastTimeUpdateMs = safeNow;
          this.callbacks.onTimeUpdate?.(nextTime);
        }
      }

      this.updateWavesAndCities(safeNow * 0.001);
      this.controls.update();
      this.draw();
      this.rafId = requestAnimationFrame(this.tick);
    };

    this.lastFrameMs = typeof performance !== "undefined" ? performance.now() : 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private buildLights(): void {
    const hemi = new THREE.HemisphereLight("#dbeafe", "#0f172a", 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight("#f8fafc", 1.15);
    key.position.set(55, 95, 70);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight("#38bdf8", 0.55);
    rim.position.set(-70, 40, -60);
    this.scene.add(rim);

    const under = new THREE.DirectionalLight("#f97316", 0.45);
    under.position.set(0, -45, 30);
    this.scene.add(under);
  }

  private buildSurfaceTerrain(): void {
    const segX = 72;
    const segZ = 66;
    const geo = new THREE.PlaneGeometry(FAULTS_WORLD_WIDTH, FAULTS_WORLD_DEPTH, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const u = wx / FAULTS_WORLD_WIDTH + 0.5;
      const v = wz / FAULTS_WORLD_DEPTH + 0.5;
      const lat = SOCAL_BOUNDS.maxLat - v * (SOCAL_BOUNDS.maxLat - SOCAL_BOUNDS.minLat);
      const lng = SOCAL_BOUNDS.minLng + u * (SOCAL_BOUNDS.maxLng - SOCAL_BOUNDS.minLng);
      const elevFt = sampleSoCalElevationFt(lat, lng);
      const wy = elevationFtToSurfaceY(elevFt);
      pos.setY(i, wy);

      const inOc =
        lat >= OC_BOUNDS.minLat &&
        lat <= OC_BOUNDS.maxLat &&
        lng >= OC_BOUNDS.minLng &&
        lng <= OC_BOUNDS.maxLng;

      if (elevFt < 0) {
        color.set("#0a2540");
      } else if (elevFt < 600) {
        color.set(inOc ? "#1e4b5a" : "#1e3a4c");
      } else if (elevFt < 2600) {
        color.set(inOc ? "#2c5f4c" : "#334b44");
      } else if (elevFt < 5800) {
        color.set(inOc ? "#556847" : "#4b5563");
      } else {
        color.set("#94a3b8");
      }
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.08,
      transparent: true,
      opacity: clamp(this.state.surfaceOpacity, 0, 1),
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.surfaceMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.surfaceMesh);
  }

  private buildCutawayBox(): void {
    const hw = FAULTS_WORLD_WIDTH / 2;
    const hd = FAULTS_WORLD_DEPTH / 2;
    const h = FAULTS_WORLD_DEPTH_SPAN;

    this.strataTex = createStrataWallTexture(64, 128);
    const wallMat = new THREE.MeshBasicMaterial({
      map: this.strataTex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Subtle North and East cutaway crust walls so faults pop clearly against deep space.
    const backWallGeo = new THREE.PlaneGeometry(FAULTS_WORLD_WIDTH, h);
    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, -h / 2, -hd);
    this.scene.add(backWall);

    const eastWallGeo = new THREE.PlaneGeometry(FAULTS_WORLD_DEPTH, h);
    const eastWall = new THREE.Mesh(eastWallGeo, wallMat);
    eastWall.rotation.y = Math.PI / 2;
    eastWall.position.set(hw, -h / 2, 0);
    this.scene.add(eastWall);

    // Wireframe block outline for depth perception.
    const boxGeo = new THREE.BoxGeometry(FAULTS_WORLD_WIDTH, h, FAULTS_WORLD_DEPTH);
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    const edgeLines = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: "#334155", transparent: true, opacity: 0.65 }),
    );
    edgeLines.position.set(0, -h / 2, 0);
    this.scene.add(edgeLines);

    // Subtle horizontal boundary ticks at 4 km, 12 km, and 16 km (brittle-ductile transition).
    for (const layer of CRUST_LAYERS) {
      if (layer.minDepthKm <= 0) continue;
      const y = depthKmToWorldY(layer.minDepthKm);
      const pts = [
        new THREE.Vector3(-hw, y, -hd),
        new THREE.Vector3(hw, y, -hd),
        new THREE.Vector3(hw, y, hd),
        new THREE.Vector3(-hw, y, hd),
      ];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: layer.regime === "ductile" ? "#f97316" : "#64748b",
        transparent: true,
        opacity: layer.regime === "ductile" ? 0.5 : 0.25,
      });
      this.scene.add(new THREE.LineLoop(lineGeo, lineMat));
    }
  }

  private buildDepthSlicePlane(): void {
    this.sliceTex = createSliceGridTexture(128);
    const geo = new THREE.PlaneGeometry(FAULTS_WORLD_WIDTH, FAULTS_WORLD_DEPTH);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.sliceTex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slicePlane = new THREE.Mesh(geo, mat);
    this.scene.add(this.slicePlane);

    const hw = FAULTS_WORLD_WIDTH / 2;
    const hd = FAULTS_WORLD_DEPTH / 2;
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hw, 0, -hd),
      new THREE.Vector3(hw, 0, -hd),
      new THREE.Vector3(hw, 0, hd),
      new THREE.Vector3(-hw, 0, hd),
    ]);
    this.sliceBorder = new THREE.LineLoop(
      borderGeo,
      new THREE.LineBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.85 }),
    );
    this.scene.add(this.sliceBorder);
  }

  private buildCoastline(): void {
    const pts = SOCAL_COASTLINE.map((p) => {
      const w = latLngToFaultWorld(p.lat, p.lng);
      return new THREE.Vector3(w.x, 0.25, w.z);
    });
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: "#67e8f9",
      transparent: true,
      opacity: 0.72,
    });
    this.scene.add(new THREE.Line(geo, mat));

    // OC county subtle frame rectangle on surface for instant visual anchor.
    const ocCorners = [
      latLngToFaultWorld(OC_BOUNDS.maxLat, OC_BOUNDS.minLng),
      latLngToFaultWorld(OC_BOUNDS.maxLat, OC_BOUNDS.maxLng),
      latLngToFaultWorld(OC_BOUNDS.minLat, OC_BOUNDS.maxLng),
      latLngToFaultWorld(OC_BOUNDS.minLat, OC_BOUNDS.minLng),
    ].map((w) => new THREE.Vector3(w.x, 0.45, w.z));
    const ocGeo = new THREE.BufferGeometry().setFromPoints(ocCorners);
    this.scene.add(
      new THREE.LineLoop(
        ocGeo,
        new THREE.LineBasicMaterial({ color: "#a5f3fc", transparent: true, opacity: 0.48 }),
      ),
    );
  }

  private buildFaultRibbons(): void {
    for (const fault of SOCAL_FAULTS) {
      const group = new THREE.Group();
      const ribbons: Array<THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>> = [];
      const traces: Array<THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>> = [];
      const hitMeshes: THREE.Mesh[] = [];

      const dipRad = clamp(fault.dipDeg, 15, 90) * (Math.PI / 180);
      const azRad = (fault.dipDirectionDeg * Math.PI) / 180;
      const eastDir = Math.sin(azRad);
      const northDir = Math.cos(azRad);
      const cotDip = Math.cos(dipRad) / Math.max(0.15, Math.sin(dipRad));

      for (const seg of fault.segments) {
        if (seg.trace.length < 2) continue;
        const depthSpanKm = Math.max(1, seg.bottomDepthKm - seg.topDepthKm);
        const horizShiftKm = depthSpanKm * cotDip;

        const positions: number[] = [];
        const indices: number[] = [];
        const topLinePts: THREE.Vector3[] = [];

        for (let i = 0; i < seg.trace.length; i++) {
          const p = seg.trace[i]!;
          const topWorld = latLngToFaultWorld(p.lat, p.lng);
          const topY = depthKmToWorldY(seg.topDepthKm);

          const botLatLng = offsetLatLngByKm(
            p,
            northDir * horizShiftKm,
            eastDir * horizShiftKm,
          );
          const botWorld = latLngToFaultWorld(botLatLng.lat, botLatLng.lng);
          const botY = depthKmToWorldY(seg.bottomDepthKm);

          positions.push(topWorld.x, topY, topWorld.z);
          positions.push(botWorld.x, botY, botWorld.z);

          topLinePts.push(new THREE.Vector3(topWorld.x, seg.topDepthKm === 0 ? 0.35 : topY, topWorld.z));

          if (i < seg.trace.length - 1) {
            const a = i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            indices.push(a, b, c, b, d, c);
          }
        }

        const ribbonGeo = new THREE.BufferGeometry();
        ribbonGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        ribbonGeo.setIndex(indices);
        ribbonGeo.computeVertexNormals();

        const ribbonMat = new THREE.MeshStandardMaterial({
          color: fault.color,
          emissive: fault.color,
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.1,
          transparent: true,
          opacity: fault.kind === "blind_thrust" ? 0.78 : 0.64,
          side: THREE.DoubleSide,
          depthWrite: false,
        });

        const mesh = new THREE.Mesh(ribbonGeo, ribbonMat);
        mesh.userData = { pickEntity: { kind: "fault", id: fault.id } satisfies FaultPickEntity };
        group.add(mesh);
        ribbons.push(mesh);
        hitMeshes.push(mesh);
        this.pickableMeshes.push(mesh);

        const traceGeo = new THREE.BufferGeometry().setFromPoints(topLinePts);
        const traceMat = new THREE.LineBasicMaterial({
          color: fault.color,
          transparent: true,
          opacity: 0.95,
        });
        const line = new THREE.Line(traceGeo, traceMat);
        group.add(line);
        traces.push(line);
      }

      this.scene.add(group);
      this.faultVisuals.push({ fault, group, ribbons, traces, hitMeshes });
    }
  }

  private buildCityBeacons(): void {
    const pillarGeo = new THREE.CylinderGeometry(0.45, 0.7, 1, 10);
    const beaconGeo = new THREE.SphereGeometry(1.15, 14, 12);
    const ringGeo = new THREE.RingGeometry(1.4, 2.15, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (const city of SOCAL_CITIES) {
      const w = latLngToFaultWorld(city.lat, city.lng);
      const elevFt = sampleSoCalElevationFt(city.lat, city.lng);
      const baseY = elevationFtToSurfaceY(elevFt) + 0.18;

      const group = new THREE.Group();
      group.position.set(w.x, baseY, w.z);

      const pillarMat = new THREE.MeshStandardMaterial({
        color: city.siteClass === "alluvial_basin" ? "#fb923c" : city.siteClass === "bedrock" ? "#34d399" : "#38bdf8",
        emissive: "#0f172a",
        emissiveIntensity: 0.2,
        roughness: 0.4,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.scale.y = 2.6;
      pillar.position.y = 1.3;
      group.add(pillar);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: "#38bdf8",
        emissive: "#38bdf8",
        emissiveIntensity: 0.6,
        roughness: 0.25,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 3.0;
      beacon.userData = { pickEntity: { kind: "city", id: city.id } satisfies FaultPickEntity };
      group.add(beacon);

      const ringMat = new THREE.MeshBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.2;
      group.add(ring);

      this.pickableMeshes.push(beacon);
      this.scene.add(group);
      this.cityVisuals.push({
        city,
        group,
        baseY,
        baseX: w.x,
        baseZ: w.z,
        pillar,
        beacon,
        ring,
        hitMesh: beacon,
      });
    }
  }

  private buildWaveSystem(): void {
    const hypoGeo = new THREE.SphereGeometry(1.75, 16, 14);
    const hypoMat = new THREE.MeshStandardMaterial({
      color: "#f43f5e",
      emissive: "#f43f5e",
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.hypoMarker = new THREE.Mesh(hypoGeo, hypoMat);
    this.hypoGroup.add(this.hypoMarker);

    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 10, 0),
    ]);
    this.hypoStem = new THREE.Line(
      stemGeo,
      new THREE.LineBasicMaterial({ color: "#fb7185", transparent: true, opacity: 0.85 }),
    );
    this.hypoGroup.add(this.hypoStem);

    // Expanding translucent 3D wavefront spheres centered at the hypocenter.
    const sphereGeo = new THREE.SphereGeometry(1, 32, 20);
    this.pWaveSphere = new THREE.Mesh(
      sphereGeo,
      new THREE.MeshBasicMaterial({
        color: "#22d3ee",
        transparent: true,
        opacity: 0.14,
        wireframe: false,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hypoGroup.add(this.pWaveSphere);

    this.sWaveSphere = new THREE.Mesh(
      sphereGeo,
      new THREE.MeshBasicMaterial({
        color: "#f97316",
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hypoGroup.add(this.sWaveSphere);

    // Surface intersection rings for crisp readability over terrain.
    const ringGeo = new THREE.RingGeometry(0.955, 1.0, 64);
    ringGeo.rotateX(-Math.PI / 2);
    this.pWaveRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: "#22d3ee",
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scene.add(this.pWaveRing);

    this.sWaveRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: "#ef4444",
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scene.add(this.sWaveRing);

    const rupGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    this.ruptureLine = new THREE.Line(
      rupGeo,
      new THREE.LineBasicMaterial({ color: "#fda4af", transparent: true, opacity: 0.95 }),
    );
    this.scene.add(this.ruptureLine);

    this.scene.add(this.hypoGroup);
  }

  private applyScenarioGeometry(scenario: RuptureScenario): void {
    this.activeScenario = scenario;
    const hw = latLngToFaultWorld(scenario.hypocenter.lat, scenario.hypocenter.lng);
    const hy = depthKmToWorldY(scenario.hypocenter.depthKm);
    this.hypoGroup.position.set(hw.x, hy, hw.z);

    this.hypoMarker.material.color.set(scenario.color);
    this.hypoMarker.material.emissive.set(scenario.color);

    const stemPos = this.hypoStem.geometry.attributes.position as THREE.BufferAttribute;
    stemPos.setXYZ(0, 0, 0, 0);
    stemPos.setXYZ(1, 0, -hy + 0.6, 0);
    stemPos.needsUpdate = true;

    const rupPts = scenario.ruptureTrace.map((p) => {
      const w = latLngToFaultWorld(p.lat, p.lng);
      return new THREE.Vector3(w.x, Math.max(0.75, elevationFtToSurfaceY(sampleSoCalElevationFt(p.lat, p.lng)) + 0.5), w.z);
    });
    this.ruptureLine.geometry.dispose();
    this.ruptureLine.geometry = new THREE.BufferGeometry().setFromPoints(rupPts);
    this.ruptureLine.material.color.set(scenario.color);

    this.pWaveRing.position.set(hw.x, 0.72, hw.z);
    this.sWaveRing.position.set(hw.x, 0.78, hw.z);
  }

  /** Jump to a time, playing or not. The only way to move the clock while it runs. */
  seek(sec: number): void {
    if (this.disposed) return;
    this.state.elapsedSec = clamp(sec, 0, MAX_ELAPSED_SEC);
    this.updateWavesAndCities(this.lastFrameMs * 0.001);
  }

  setState(next: FaultsViewState): void {
    if (this.disposed) return;
    // While playing the stage owns the time: the page's copy is up to a tenth of a second old.
    const wasPlaying = this.state.playing;
    this.state = {
      selectedFaultId: next.selectedFaultId ?? null,
      activeScenarioId: next.activeScenarioId,
      elapsedSec: clamp(wasPlaying ? this.state.elapsedSec : next.elapsedSec, 0, MAX_ELAPSED_SEC),
      playing: Boolean(next.playing),
      depthSliceKm: clamp(next.depthSliceKm, 0, FAULTS_MAX_DEPTH_KM),
      surfaceOpacity: clamp(next.surfaceOpacity, 0.05, 1),
      showPWaves: Boolean(next.showPWaves),
      showSWaves: Boolean(next.showSWaves),
      showFaultRibbons: Boolean(next.showFaultRibbons),
      showCityBeacons: Boolean(next.showCityBeacons),
    };

    const scenario =
      RUPTURE_SCENARIOS.find((s) => s.id === this.state.activeScenarioId) ??
      RUPTURE_SCENARIOS[0]!;
    if (scenario.id !== this.activeScenario.id || this.hypoGroup.position.lengthSq() === 0) {
      this.applyScenarioGeometry(scenario);
    }

    this.surfaceMesh.material.opacity = this.state.surfaceOpacity;
    const sliceY = depthKmToWorldY(this.state.depthSliceKm);
    this.slicePlane.position.y = sliceY;
    this.sliceBorder.position.y = sliceY;

    for (const fv of this.faultVisuals) {
      fv.group.visible = this.state.showFaultRibbons;
      const isSelected = fv.fault.id === this.state.selectedFaultId;
      const isScenarioFault = fv.fault.id === scenario.faultId;
      for (const rib of fv.ribbons) {
        rib.material.opacity = isSelected
          ? 0.94
          : isScenarioFault
            ? 0.82
            : this.state.selectedFaultId
              ? 0.28
              : fv.fault.kind === "blind_thrust"
                ? 0.72
                : 0.56;
        rib.material.emissiveIntensity = isSelected ? 0.9 : isScenarioFault ? 0.65 : 0.35;
      }
      for (const tr of fv.traces) {
        tr.material.opacity = isSelected || isScenarioFault ? 1.0 : this.state.selectedFaultId ? 0.3 : 0.85;
      }
    }

    for (const cv of this.cityVisuals) {
      cv.group.visible = this.state.showCityBeacons;
    }

    this.updateWavesAndCities(0);
    if (wasPlaying && !this.state.playing) this.callbacks.onTimeUpdate?.(this.state.elapsedSec);
  }

  private updateWavesAndCities(clockSec: number): void {
    const snap = computeWaveSnapshot(
      this.state.elapsedSec,
      this.activeScenario.hypocenter.depthKm,
    );
    const pWorldR = kmToWorldHorizontal(snap.pRadiusKm);
    const sWorldR = kmToWorldHorizontal(snap.sRadiusKm);
    const pSurfR = kmToWorldHorizontal(snap.surfacePRadiusKm);
    const sSurfR = kmToWorldHorizontal(snap.surfaceSRadiusKm);
    const maxScale = Math.max(FAULTS_WORLD_WIDTH, FAULTS_WORLD_DEPTH) * 1.15;

    this.pWaveSphere.visible = this.state.showPWaves && pWorldR > 0.2 && pWorldR < maxScale;
    if (this.pWaveSphere.visible) {
      const sY = pWorldR * (FAULTS_WORLD_DEPTH_SPAN / kmToWorldHorizontal(FAULTS_MAX_DEPTH_KM));
      this.pWaveSphere.scale.set(pWorldR, Math.min(pWorldR, sY * 0.45), pWorldR);
      this.pWaveSphere.material.opacity = clamp(0.18 * (1 - pWorldR / maxScale), 0.03, 0.2);
    }

    this.sWaveSphere.visible = this.state.showSWaves && sWorldR > 0.2 && sWorldR < maxScale;
    if (this.sWaveSphere.visible) {
      const sY = sWorldR * (FAULTS_WORLD_DEPTH_SPAN / kmToWorldHorizontal(FAULTS_MAX_DEPTH_KM));
      this.sWaveSphere.scale.set(sWorldR, Math.min(sWorldR, sY * 0.45), sWorldR);
      this.sWaveSphere.material.opacity = clamp(0.24 * (1 - sWorldR / maxScale), 0.04, 0.26);
    }

    this.pWaveRing.visible = this.state.showPWaves && pSurfR > 0.4 && pSurfR < maxScale;
    if (this.pWaveRing.visible) {
      this.pWaveRing.scale.set(pSurfR, 1, pSurfR);
      this.pWaveRing.material.opacity = clamp(0.9 - pSurfR / maxScale, 0.12, 0.9);
    }

    this.sWaveRing.visible = this.state.showSWaves && sSurfR > 0.4 && sSurfR < maxScale;
    if (this.sWaveRing.visible) {
      this.sWaveRing.scale.set(sSurfR, 1, sSurfR);
      this.sWaveRing.material.opacity = clamp(0.94 - sSurfR / maxScale, 0.15, 0.94);
    }

    const pulse = 1 + 0.12 * Math.sin(clockSec * 5.0);
    this.hypoMarker.scale.setScalar(this.state.playing ? pulse : 1);

    const results = evaluateCityShaking(this.activeScenario, this.state.elapsedSec, SOCAL_CITIES);
    const byId = new Map(results.map((r) => [r.city.id, r]));

    for (const cv of this.cityVisuals) {
      const r = byId.get(cv.city.id);
      if (!r) continue;

      const intensity = r.liveShakeFactor;
      const shakeAmp = this.state.playing && r.sArrived ? intensity * 0.95 : 0;
      const jx = shakeAmp * Math.sin(clockSec * 48 + cv.baseX);
      const jz = shakeAmp * Math.cos(clockSec * 53 + cv.baseZ);
      cv.group.position.set(cv.baseX + jx, cv.baseY, cv.baseZ + jz);

      const mmiVal = pgaToMmi(r.pgaG);
      const h = clamp(1.8 + mmiVal * 0.52, 2.0, 7.6);
      cv.pillar.scale.y = h;
      cv.pillar.position.y = h / 2;
      cv.beacon.position.y = h + 0.8;
      cv.beacon.material.color.set(r.sArrived ? r.mmiColor : r.pArrived ? "#22d3ee" : "#94a3b8");
      cv.beacon.material.emissive.set(r.sArrived ? r.mmiColor : r.pArrived ? "#22d3ee" : "#1e293b");
      cv.beacon.material.emissiveIntensity = r.sArrived ? 1.15 : r.pArrived ? 0.75 : 0.25;
      cv.beacon.scale.setScalar(r.sArrived ? 1 + intensity * 0.55 : 0.85);

      cv.ring.material.color.set(r.sArrived ? r.mmiColor : "#38bdf8");
      cv.ring.material.opacity = r.sArrived ? 0.35 + intensity * 0.6 : r.pArrived ? 0.4 : 0.14;
      const ringScale = r.sArrived ? 1.1 + intensity * 2.2 : 1.0;
      cv.ring.scale.set(ringScale, 1, ringScale);
    }
  }

  setCameraPreset(presetId: FaultCameraPresetId): void {
    const p = CAMERA_PRESETS[presetId];
    if (!p) return;
    this.cameraGoal = {
      position: new THREE.Vector3(...p.position),
      target: new THREE.Vector3(...p.target),
    };
  }

  private updateCameraGoal(dtSec: number): void {
    if (!this.cameraGoal) return;
    const t = clamp(dtSec * 4.5, 0, 1);
    this.camera.position.lerp(this.cameraGoal.position, t);
    this.controls.target.lerp(this.cameraGoal.target, t);
    if (
      this.camera.position.distanceTo(this.cameraGoal.position) < 0.25 &&
      this.controls.target.distanceTo(this.cameraGoal.target) < 0.25
    ) {
      this.cameraGoal = null;
    }
  }

  private pickAtClient(clientX: number, clientY: number): FaultPickEntity {
    const dom = this.renderer.domElement as HTMLElement;
    const rect = typeof dom.getBoundingClientRect === "function" ? dom.getBoundingClientRect() : null;
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    for (const hit of hits) {
      if (!isShownInScene(hit.object)) continue;
      const entity = hit.object.userData?.pickEntity as FaultPickEntity | undefined;
      if (entity) return entity;
    }
    return null;
  }

  private onPointerMove(e: PointerEvent): void {
    this.setHover(this.pickAtClient(e.clientX, e.clientY));
  }

  private setHover(picked: FaultPickEntity): void {
    const same =
      picked?.kind === this.hoverEntity?.kind && picked?.id === this.hoverEntity?.id;
    if (!same) {
      this.hoverEntity = picked;
      this.callbacks.onHover?.(picked);
      const style = (this.renderer.domElement as HTMLElement).style;
      if (style) style.cursor = picked ? "pointer" : "grab";
    }
  }

  private onPointerUp(e: PointerEvent): void {
    const down = this.pointerDownPos;
    this.pointerDownPos = null;
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 6) return;
    const picked = this.pickAtClient(e.clientX, e.clientY);
    if (picked) {
      this.callbacks.onSelect?.(picked);
    }
  }

  handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || 800);
    const h = Math.max(1, this.container.clientHeight || 600);
    const dpr = this.pixelRatio();
    if (w === this.lastRenderW && h === this.lastRenderH && dpr === this.lastRenderDpr) return;
    this.lastRenderW = w;
    this.lastRenderH = h;
    this.lastRenderDpr = dpr;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.draw(); // setSize wipes the canvas: draw now, or a drag shows a blank frame at every step
  }

  private pixelRatio(): number {
    return Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
  }

  private draw(): void {
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const dom = this.renderer.domElement as unknown as EventTarget;
    dom.removeEventListener("pointermove", this.handlePointerMoveBound as EventListener);
    dom.removeEventListener("pointerdown", this.handlePointerDownBound as EventListener);
    dom.removeEventListener("pointerup", this.handlePointerUpBound as EventListener);
    dom.removeEventListener("pointerleave", this.handlePointerLeaveBound);
    dom.removeEventListener("webglcontextlost", this.handleContextLostBound);
    dom.removeEventListener("webglcontextrestored", this.handleContextRestoredBound);

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      const anyObj = obj as {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if (anyObj.geometry) geometries.add(anyObj.geometry);
      if (Array.isArray(anyObj.material)) {
        for (const m of anyObj.material) materials.add(m);
      } else if (anyObj.material) {
        materials.add(anyObj.material);
      }
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    this.sliceTex?.dispose();
    this.strataTex?.dispose();

    this.controls.removeEventListener("start", this.handleControlStartBound);
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { KM_PER_DEG_LAT, KM_PER_DEG_LNG };
