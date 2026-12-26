import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  CameraPresetId,
  LatLng,
  LocalWeatherSample,
  OcCity,
  OcLandmark,
  OcMapLayerState,
  OcPolylineFeature,
  OcZipCode,
  SelectedMapEntity,
  TerrainGrid,
  TerrainProbeResult,
  WeatherSnapshot,
  WeatherStationReading,
} from "./types";
import {
  OC_COASTLINE_POINTS,
  OC_FREEWAYS,
  OC_LANDMARKS,
  OC_RIVERS,
  OC_WORLD_DEPTH,
  OC_WORLD_WIDTH,
  buildTerrainGrid,
  classifyMicroclimate,
  elevationFtToWorldY,
  isInsideOrangeCounty,
  isOcean,
  latLngToWorld,
  sampleElevationFt,
  worldToLatLng,
} from "./data/terrain";
import { OC_CITIES, findNearestCity } from "./data/cities";
import { OC_ZIPS, findNearestZip } from "./data/zips";
import { interpolateWeatherAt } from "./data/weather";
import { declutterLabels, type LabelBox } from "./declutter";

export interface OcMapStageCallbacks {
  onSelect?: (entity: SelectedMapEntity) => void;
  onProbe?: (probe: TerrainProbeResult | null) => void;
  onHoverEntity?: (entity: SelectedMapEntity) => void;
  onContextLost?: (lost: boolean) => void;
}

export interface OcMapStageOptions {
  container: HTMLElement;
  layers: OcMapLayerState;
  weather: WeatherSnapshot;
  selected: SelectedMapEntity;
  callbacks?: OcMapStageCallbacks;
}

interface ColorStop {
  t: number;
  r: number;
  g: number;
  b: number;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

interface PillarRecord {
  entity: NonNullable<SelectedMapEntity>;
  key: string;
  label: string;
  lat: number;
  lng: number;
  elevationFt: number;
  population: number;
  densityPerSqMi: number;
  worldX: number;
  worldZ: number;
  baseColor: THREE.Color;
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  capMesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  currentHeight: number;
  targetHeight: number;
}

interface LandmarkRecord {
  landmark: OcLandmark;
  group: THREE.Group;
  hitMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  diamond: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshStandardMaterial>;
  stem: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  labelSprite: THREE.Sprite;
  worldX: number;
  worldZ: number;
}

interface PolylineRecord {
  feature: OcPolylineFeature;
  tube: THREE.Mesh<THREE.TubeGeometry, THREE.MeshStandardMaterial>;
  samples: Array<{ lat: number; lng: number; x: number; z: number; elevFt: number }>;
  liftY: number;
  radius: number;
}

interface CloudClusterRecord {
  station: WeatherStationReading;
  group: THREE.Group;
  anchorX: number;
  anchorZ: number;
  baseOffsetY: number;
  driftPhase: number;
  windRad: number;
  windSpeedWorld: number;
  sprites: THREE.Sprite[];
  rainShaft?: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
}

interface RainDropState {
  stationIdx: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  length: number;
  dx: number;
  dz: number;
  topY: number;
  bottomY: number;
  spread: number;
  anchorX: number;
  anchorZ: number;
}

interface BeaconRecord {
  station: WeatherStationReading;
  group: THREE.Group;
  sprite: THREE.Sprite;
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  dot: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  worldX: number;
  worldZ: number;
  heightOffset: number;
}

const ELEVATION_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.055, g: 0.145, b: 0.245 },
  { t: 0.015, r: 0.11, g: 0.31, b: 0.36 },
  { t: 0.04, r: 0.20, g: 0.45, b: 0.38 },
  { t: 0.10, r: 0.33, g: 0.54, b: 0.35 },
  { t: 0.22, r: 0.56, g: 0.58, b: 0.31 },
  { t: 0.40, r: 0.72, g: 0.50, b: 0.28 },
  { t: 0.62, r: 0.64, g: 0.36, b: 0.25 },
  { t: 0.80, r: 0.58, g: 0.45, b: 0.41 },
  { t: 0.92, r: 0.82, g: 0.80, b: 0.79 },
  { t: 1.0, r: 0.95, g: 0.96, b: 0.98 },
];

const POP_HEAT_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.055, g: 0.075, b: 0.145 },
  { t: 0.18, r: 0.16, g: 0.12, b: 0.36 },
  { t: 0.42, r: 0.45, g: 0.14, b: 0.54 },
  { t: 0.68, r: 0.86, g: 0.33, b: 0.28 },
  { t: 0.88, r: 0.98, g: 0.68, b: 0.18 },
  { t: 1.0, r: 1.0, g: 0.95, b: 0.62 },
];

const PILLAR_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.12, g: 0.76, b: 0.88 },
  { t: 0.35, r: 0.24, g: 0.52, b: 0.98 },
  { t: 0.65, r: 0.56, g: 0.36, b: 0.96 },
  { t: 0.85, r: 0.98, g: 0.56, b: 0.18 },
  { t: 1.0, r: 1.0, g: 0.88, b: 0.34 },
];

const RAIN_COUNT = 2200;
const SKIRT_BOTTOM_Y = -2.4;
const WATER_LEVEL_Y = -0.05;
const GRID_RES_X = 128;
const GRID_RES_Z = 128;
const FT_TO_M = 0.3048;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleRamp(
  stops: readonly ColorStop[],
  tInput: number,
  out: { r: number; g: number; b: number },
): void {
  const t = clamp(tInput, 0, 1);
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) {
    out.r = 0.5;
    out.g = 0.5;
    out.b = 0.5;
    return;
  }
  if (t <= first.t) {
    out.r = first.r;
    out.g = first.g;
    out.b = first.b;
    return;
  }
  if (t >= last.t) {
    out.r = last.r;
    out.g = last.g;
    out.b = last.b;
    return;
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (!a || !b) continue;
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t;
      const localT = span > 1e-6 ? (t - a.t) / span : 0;
      out.r = lerp(a.r, b.r, localT);
      out.g = lerp(a.g, b.g, localT);
      out.b = lerp(a.b, b.b, localT);
      return;
    }
  }
  out.r = last.r;
  out.g = last.g;
  out.b = last.b;
}

function sampleRadarColor(
  rainInPerHr: number,
  out: { r: number; g: number; b: number },
): number {
  if (rainInPerHr <= 0.012) return 0;
  if (rainInPerHr < 0.08) {
    const u = (rainInPerHr - 0.012) / (0.08 - 0.012);
    out.r = lerp(0.08, 0.14, u);
    out.g = lerp(0.68, 0.86, u);
    out.b = lerp(0.92, 0.72, u);
    return lerp(0.45, 0.78, u);
  }
  if (rainInPerHr < 0.2) {
    const u = (rainInPerHr - 0.08) / (0.2 - 0.08);
    out.r = lerp(0.14, 0.24, u);
    out.g = lerp(0.86, 0.90, u);
    out.b = lerp(0.54, 0.22, u);
    return lerp(0.78, 0.88, u);
  }
  if (rainInPerHr < 0.38) {
    const u = (rainInPerHr - 0.2) / (0.38 - 0.2);
    out.r = lerp(0.24, 0.98, u);
    out.g = lerp(0.90, 0.84, u);
    out.b = lerp(0.22, 0.12, u);
    return lerp(0.88, 0.94, u);
  }
  if (rainInPerHr < 0.62) {
    const u = (rainInPerHr - 0.38) / (0.62 - 0.38);
    out.r = lerp(0.98, 0.98, u);
    out.g = lerp(0.84, 0.36, u);
    out.b = lerp(0.12, 0.14, u);
    return lerp(0.94, 0.98, u);
  }
  const u = clamp((rainInPerHr - 0.62) / 0.45, 0, 1);
  out.r = lerp(0.98, 0.96, u);
  out.g = lerp(0.36, 0.18, u);
  out.b = lerp(0.14, 0.82, u);
  return 1;
}

function entityKey(entity: SelectedMapEntity): string | null {
  if (!entity) return null;
  if (entity.kind === "city") return `city:${entity.id}`;
  if (entity.kind === "zip") return `zip:${entity.zip}`;
  return `landmark:${entity.id}`;
}

function formatCompactPop(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `${Math.round(value / 1000).toLocaleString("en-US")}k`;
  return Math.round(value).toLocaleString("en-US");
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const ny = (y / size) * Math.PI * 2;
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * Math.PI * 2;
        const w1 = Math.sin(nx * 4 + ny * 2);
        const w2 = Math.cos(nx * 3 - ny * 5 + 1.2);
        const w3 = Math.sin(nx * 9 + ny * 7 + 0.4) * 0.45;
        const dx = Math.cos(nx * 4 + ny * 2) * 0.45 - Math.sin(nx * 3 - ny * 5 + 1.2) * 0.35;
        const dy = Math.cos(nx * 4 + ny * 2) * 0.25 + Math.sin(nx * 3 - ny * 5 + 1.2) * 0.42;
        const bump = (w1 + w2 + w3) * 0.14;
        const idx = (y * size + x) * 4;
        data[idx] = Math.round(clamp(128 + dx * 48 + bump * 18, 0, 255));
        data[idx + 1] = Math.round(clamp(128 + dy * 48 + bump * 18, 0, 255));
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function createWaterAlbedoTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#082036";
    ctx.fillRect(0, 0, size, size);
    const rng = seededRand(90210);
    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = 8 + rng() * 24;
      const h = 1.2 + rng() * 2.4;
      ctx.fillStyle =
        rng() > 0.45 ? "rgba(56, 189, 248, 0.08)" : "rgba(125, 211, 252, 0.045)";
      ctx.fillRect(x, y, w, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.06,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );
    grad.addColorStop(0.0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(0.32, "rgba(242, 247, 255, 0.68)");
    grad.addColorStop(0.68, "rgba(214, 226, 244, 0.24)");
    grad.addColorStop(1.0, "rgba(200, 216, 240, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPillSprite(
  title: string,
  subtitle: string | undefined,
  accentHex: string,
  scaleWorld: number,
  bgColor = "rgba(8, 13, 24, 0.88)",
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const dpr = 2;
  const padX = 16;
  const padY = 9;
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  const titleFont = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  const subFont = "600 17px ui-monospace, SFMono-Regular, Menlo, monospace";

  let textW = 140;
  if (mctx) {
    mctx.font = titleFont;
    textW = Math.max(textW, mctx.measureText(title).width);
    if (subtitle) {
      mctx.font = subFont;
      textW = Math.max(textW, mctx.measureText(subtitle).width);
    }
  }

  const logicalW = Math.ceil(textW + padX * 2 + 12);
  const logicalH = subtitle ? 58 : 38;
  const canvas = document.createElement("canvas");
  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(dpr, dpr);
    const r = 10;
    ctx.beginPath();
    ctx.moveTo(r, 2);
    ctx.lineTo(logicalW - r, 2);
    ctx.quadraticCurveTo(logicalW - 2, 2, logicalW - 2, r);
    ctx.lineTo(logicalW - 2, logicalH - r);
    ctx.quadraticCurveTo(logicalW - 2, logicalH - 2, logicalW - r, logicalH - 2);
    ctx.lineTo(r, logicalH - 2);
    ctx.quadraticCurveTo(2, logicalH - 2, 2, logicalH - r);
    ctx.lineTo(2, r);
    ctx.quadraticCurveTo(2, 2, r, 2);
    ctx.closePath();

    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Accent bar on left
    ctx.fillStyle = accentHex;
    ctx.fillRect(10, 10, 4, logicalH - 20);

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f1f5f9";
    ctx.font = titleFont;
    ctx.fillText(title, 22, subtitle ? 21 : logicalH / 2 + 1);

    if (subtitle) {
      ctx.fillStyle = accentHex;
      ctx.font = subFont;
      ctx.fillText(subtitle, 22, 43);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  const aspect = logicalW / logicalH;
  sprite.scale.set(scaleWorld * aspect, scaleWorld, 1);
  sprite.renderOrder = 30;
  return { sprite, texture };
}

function disposeObjectResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Sprite
    ) {
      if ("geometry" in obj && obj.geometry instanceof THREE.BufferGeometry) {
        obj.geometry.dispose();
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          disposeMaterial(m);
        }
      } else if (mat) {
        disposeMaterial(mat);
      }
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  if ("map" in mat && mat.map instanceof THREE.Texture) {
    mat.map.dispose();
  }
  if ("normalMap" in mat && mat.normalMap instanceof THREE.Texture) {
    mat.normalMap.dispose();
  }
  mat.dispose();
}

export class OcMapStage {
  private readonly container: HTMLElement;
  private readonly callbacks: OcMapStageCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly grid: TerrainGrid;
  private readonly vertexCoords: Array<{ x: number; z: number; lat: number; lng: number }>;
  private readonly terrainGeo: THREE.PlaneGeometry;
  private readonly terrainMat: THREE.MeshStandardMaterial;
  private readonly terrainMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly skirtGeo: THREE.BufferGeometry;
  private readonly skirtMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly waterAlbedoTex: THREE.CanvasTexture;
  private readonly waterNormalTex: THREE.CanvasTexture;
  private readonly cloudSoftTex: THREE.CanvasTexture;

  private readonly coastGroup = new THREE.Group();
  private readonly freewayGroup = new THREE.Group();
  private readonly riverGroup = new THREE.Group();
  private readonly landmarkGroup = new THREE.Group();
  private readonly populationGroup = new THREE.Group();
  private readonly weatherCloudGroup = new THREE.Group();
  private readonly weatherBeaconGroup = new THREE.Group();
  private readonly rainGroup = new THREE.Group();
  private readonly selectionGroup = new THREE.Group();

  private readonly freewayRecords: PolylineRecord[] = [];
  private readonly riverRecords: PolylineRecord[] = [];
  private readonly coastSamples: Array<{ x: number; z: number; elevFt: number }> = [];
  private coastTube: THREE.Mesh<THREE.TubeGeometry, THREE.MeshStandardMaterial> | null = null;
  private readonly landmarkRecords: LandmarkRecord[] = [];
  private pillarRecords: PillarRecord[] = [];
  private cloudRecords: CloudClusterRecord[] = [];
  private beaconRecords: BeaconRecord[] = [];

  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly rainPositions: Float32Array;
  private readonly rainColors: Float32Array;
  private rainDrops: RainDropState[] = [];
  private activeRainCount = 0;

  private readonly selectionRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly selectionHalo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private selectionSprite: THREE.Sprite | null = null;

  private readonly popDensityGrid: Float32Array;

  private layers: OcMapLayerState;
  private weather: WeatherSnapshot;
  private selected: SelectedMapEntity;
  private hoveredKey: string | null = null;

  private currentExag: number;
  private targetExag: number;
  private cameraGoal: CameraGoal | null = null;
  private rafId = 0;
  private disposed = false;
  private contextLost = false;
  private labelFrame = 0;
  private lastRenderW = 0;
  private lastRenderH = 0;
  private lastRenderDpr = 0;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private lastProbeMs = 0;
  private pointerDownPos: { x: number; y: number } | null = null;
  private needsTerrainVertsUpdate = true;
  private needsTerrainColorsUpdate = true;
  private needsOverlaysReposition = true;

  // Reusable temp vectors for allocation-free per-frame updates
  private readonly tmpColor = { r: 0, g: 0, b: 0 };
  private readonly tmpRadar = { r: 0, g: 0, b: 0 };

  constructor(options: OcMapStageOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks ?? {};
    this.layers = { ...options.layers };
    this.weather = options.weather;
    this.selected = options.selected;
    this.currentExag = clamp(options.layers.verticalExaggeration, 0.5, 6.0);
    this.targetExag = this.currentExag;

    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.lastRenderW = width;
    this.lastRenderH = height;
    this.lastRenderDpr = dpr;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.0028);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 520);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = 0.08;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 210;
    this.controls.panSpeed = 0.9;
    this.controls.rotateSpeed = 0.72;
    this.controls.addEventListener("start", this.handleControlStart);

    this.setupLightingAndBackdrop();

    // Build terrain grid & cached world/latLng lookups
    this.grid = buildTerrainGrid(GRID_RES_X, GRID_RES_Z);
    this.terrainGeo = new THREE.PlaneGeometry(
      OC_WORLD_WIDTH,
      OC_WORLD_DEPTH,
      this.grid.resX - 1,
      this.grid.resZ - 1,
    );
    this.terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = this.terrainGeo.getAttribute("position");
    const vertCount = posAttr.count;
    this.vertexCoords = new Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const ll = worldToLatLng(vx, vz);
      this.vertexCoords[i] = { x: vx, z: vz, lat: ll.lat, lng: ll.lng };
    }

    const colorArray = new Float32Array(vertCount * 3);
    this.terrainGeo.setAttribute("color", new THREE.BufferAttribute(colorArray, 3));

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
      flatShading: false,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.name = "oc-terrain";
    this.scene.add(this.terrainMesh);

    // Precompute population density field once across all terrain vertices
    this.popDensityGrid = this.buildPopulationHeatField();

    // Architectural diorama skirt around the terrain slab
    this.skirtGeo = new THREE.BufferGeometry();
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x101828,
      roughness: 0.85,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    this.skirtMesh = new THREE.Mesh(this.skirtGeo, skirtMat);
    this.scene.add(this.skirtMesh);

    // Ocean plane & subtle procedural wave maps
    this.waterAlbedoTex = createWaterAlbedoTexture();
    this.waterNormalTex = createWaterNormalTexture();
    this.cloudSoftTex = createSoftCloudTexture();
    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x0b2e4d,
      map: this.waterAlbedoTex,
      normalMap: this.waterNormalTex,
      normalScale: new THREE.Vector2(0.32, 0.32),
      emissive: 0x041526,
      emissiveIntensity: 0.65,
      roughness: 0.26,
      metalness: 0.52,
      transparent: true,
      opacity: 0.83,
    });
    const oceanGeo = new THREE.PlaneGeometry(OC_WORLD_WIDTH * 1.45, OC_WORLD_DEPTH * 1.45);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMesh = new THREE.Mesh(oceanGeo, this.waterMat);
    oceanMesh.position.y = WATER_LEVEL_Y;
    this.scene.add(oceanMesh);

    // Subtle deep-ocean reference frame ring & base slab
    const basePlateGeo = new THREE.BoxGeometry(OC_WORLD_WIDTH + 0.6, 0.6, OC_WORLD_DEPTH + 0.6);
    const basePlateMat = new THREE.MeshStandardMaterial({
      color: 0x0a101d,
      roughness: 0.9,
      metalness: 0.3,
    });
    const basePlate = new THREE.Mesh(basePlateGeo, basePlateMat);
    basePlate.position.y = SKIRT_BOTTOM_Y - 0.3;
    this.scene.add(basePlate);

    const frameGrid = new THREE.GridHelper(
      Math.max(OC_WORLD_WIDTH, OC_WORLD_DEPTH) * 1.55,
      26,
      0x1e3a5f,
      0x122036,
    );
    frameGrid.position.y = SKIRT_BOTTOM_Y - 0.62;
    const fgMat = frameGrid.material;
    if (Array.isArray(fgMat)) {
      for (const m of fgMat) {
        m.transparent = true;
        m.opacity = 0.28;
      }
    } else {
      fgMat.transparent = true;
      fgMat.opacity = 0.28;
    }
    this.scene.add(frameGrid);

    // Add feature layer groups
    this.scene.add(this.coastGroup);
    this.scene.add(this.freewayGroup);
    this.scene.add(this.riverGroup);
    this.scene.add(this.landmarkGroup);
    this.scene.add(this.populationGroup);
    this.scene.add(this.weatherCloudGroup);
    this.scene.add(this.rainGroup);
    this.scene.add(this.weatherBeaconGroup);
    this.scene.add(this.selectionGroup);

    // Selection pulsing base rings
    const ringGeo = new THREE.RingGeometry(0.85, 1.18, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.visible = false;
    this.selectionGroup.add(this.selectionRing);

    const haloGeo = new THREE.RingGeometry(1.3, 1.55, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionHalo = new THREE.Mesh(haloGeo, haloMat);
    this.selectionHalo.visible = false;
    this.selectionGroup.add(this.selectionHalo);

    // Rain streak pool
    this.rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    this.rainColors = new Float32Array(RAIN_COUNT * 2 * 3);
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(this.rainPositions, 3),
    );
    this.rainGeo.setAttribute("color", new THREE.BufferAttribute(this.rainColors, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainGroup.add(this.rainLines);

    // Build initial geometry & overlays
    this.initCoastlineSamples();
    this.initPolylineRecords(OC_FREEWAYS, this.freewayRecords, this.freewayGroup, 0.2, 0.105, true);
    this.initPolylineRecords(OC_RIVERS, this.riverRecords, this.riverGroup, 0.14, 0.088, false);
    this.initLandmarks();

    this.updateTerrainGeometry();
    this.updateTerrainColors();
    this.rebuildCoastlineGeometry();
    this.rebuildPolylineGeometries(this.freewayRecords);
    this.rebuildPolylineGeometries(this.riverRecords);
    this.repositionLandmarks();
    this.rebuildPopulationPillars();
    this.rebuildWeatherOverlays();
    this.applyVisibilityFlags();
    this.updateSelectionVisuals();

    // Start on panoramic full_county view immediately
    const startGoal = this.computePresetGoal("full_county");
    this.camera.position.copy(startGoal.position);
    this.controls.target.copy(startGoal.target);
    this.controls.update();

    // Pointer, WebGL context-loss & Resize bindings
    this.renderer.domElement.addEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.addEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.addEventListener("pointerup", this.handlePointerUp);
    this.renderer.domElement.addEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.addEventListener("webglcontextlost", this.handleContextLost, false);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    // Paint initial frame synchronously so the canvas is never pitch-black before first rAF
    this.declutterPills();
    this.renderer.render(this.scene, this.camera);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    this.lastTimeMs = performance.now();
    this.animate(this.lastTimeMs);
  }

  public setLayers(layers: OcMapLayerState): void {
    const prev = this.layers;
    this.layers = { ...layers };

    this.targetExag = clamp(layers.verticalExaggeration, 0.5, 6.0);

    if (
      prev.shadingMode !== layers.shadingMode ||
      prev.showContours !== layers.showContours
    ) {
      this.needsTerrainColorsUpdate = true;
    }

    if (prev.populationMode !== layers.populationMode) {
      this.rebuildPopulationPillars();
      this.updateSelectionVisuals();
    } else if (prev.populationMetric !== layers.populationMetric) {
      this.updatePillarTargets();
      this.updateSelectionVisuals();
    }

    if (prev.showRainAndClouds !== layers.showRainAndClouds) {
      this.applyVisibilityFlags();
    }
    if (
      prev.showWeatherBeacons !== layers.showWeatherBeacons ||
      prev.showFreeways !== layers.showFreeways ||
      prev.showRivers !== layers.showRivers ||
      prev.showPeaks !== layers.showPeaks
    ) {
      this.applyVisibilityFlags();
    }
  }

  public setWeather(weather: WeatherSnapshot): void {
    this.weather = weather;
    this.rebuildWeatherOverlays();
    if (this.layers.shadingMode === "weather_radar") {
      this.needsTerrainColorsUpdate = true;
    }
    this.applyVisibilityFlags();
  }

  public setSelected(selected: SelectedMapEntity): void {
    this.selected = selected;
    this.updateSelectionVisuals();
  }

  public focusCamera(preset: CameraPresetId): void {
    this.cameraGoal = this.computePresetGoal(preset);
  }

  public flyToLatLng(lat: number, lng: number, elevFt?: number): void {
    const w = latLngToWorld(lat, lng);
    const e = elevFt ?? sampleElevationFt(lat, lng);
    const targetY = Math.max(0.25, elevationFtToWorldY(e, this.targetExag)) + 0.6;
    const target = new THREE.Vector3(w.x, targetY, w.z);
    // Flattering coastal-facing 3/4 view angle
    const offset = new THREE.Vector3(-19, 18, 22);
    const pos = target.clone().add(offset);
    pos.y = Math.max(pos.y, targetY + 12);
    this.cameraGoal = { position: pos, target };
  }

  private readonly handleContextLost = (ev: Event): void => {
    ev.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost?.(false);
    if (!this.disposed) this.renderer.render(this.scene, this.camera);
  };

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (width === this.lastRenderW && height === this.lastRenderH && dpr === this.lastRenderDpr) return;
    this.lastRenderW = width;
    this.lastRenderH = height;
    this.lastRenderDpr = dpr;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.declutterPills();
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    this.resizeObserver.disconnect();
    this.controls.removeEventListener("start", this.handleControlStart);
    this.controls.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointermove", this.handlePointerMove);
    dom.removeEventListener("pointerup", this.handlePointerUp);
    dom.removeEventListener("pointerleave", this.handlePointerLeave);
    dom.removeEventListener("webglcontextlost", this.handleContextLost);
    dom.removeEventListener("webglcontextrestored", this.handleContextRestored);

    this.clearSelectionSprite();
    this.clearGroupChildren(this.populationGroup);
    this.clearGroupChildren(this.weatherCloudGroup);
    this.clearGroupChildren(this.weatherBeaconGroup);
    this.clearGroupChildren(this.coastGroup);
    this.clearGroupChildren(this.freewayGroup);
    this.clearGroupChildren(this.riverGroup);
    this.clearGroupChildren(this.landmarkGroup);

    disposeObjectResources(this.scene);
    this.waterAlbedoTex.dispose();
    this.waterNormalTex.dispose();
    this.cloudSoftTex.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }

  private setupLightingAndBackdrop(): void {
    const hemi = new THREE.HemisphereLight(0x9ec5fe, 0x161d2e, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d4, 2.2);
    sun.position.set(62, 68, 36);
    this.scene.add(sun);

    const oceanRim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    oceanRim.position.set(-72, 26, -18);
    this.scene.add(oceanRim);

    const backFill = new THREE.DirectionalLight(0x818cf8, 0.45);
    backFill.position.set(22, 34, -76);
    this.scene.add(backFill);
  }

  private buildPopulationHeatField(): Float32Array {
    const count = this.vertexCoords.length;
    const out = new Float32Array(count);
    // Use ZIP codes for crisp hyperlocal basin hotspots
    const maxDensity = 18000;
    const sigmaSq = 4.6 * 4.6;
    const sources = OC_ZIPS.map((z) => {
      const w = latLngToWorld(z.lat, z.lng);
      return {
        x: w.x,
        z: w.z,
        weight: clamp(z.densityPerSqMi / maxDensity, 0.08, 1.35),
      };
    });

    for (let i = 0; i < count; i++) {
      const vc = this.vertexCoords[i];
      if (!vc) continue;
      let sum = 0;
      for (let s = 0; s < sources.length; s++) {
        const src = sources[s];
        if (!src) continue;
        const dx = vc.x - src.x;
        const dz = vc.z - src.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 140) continue;
        sum += src.weight * Math.exp(-d2 / sigmaSq);
      }
      out[i] = clamp(Math.pow(sum * 0.48, 0.72), 0, 1);
    }
    return out;
  }

  private getTerrainYAtWorld(x: number, z: number): number {
    const ll = worldToLatLng(x, z);
    const elevFt = sampleElevationFt(ll.lat, ll.lng);
    return elevationFtToWorldY(elevFt, this.currentExag);
  }

  private updateTerrainGeometry(): void {
    const posAttr = this.terrainGeo.getAttribute("position");
    const count = posAttr.count;
    const exag = this.currentExag;
    for (let i = 0; i < count; i++) {
      const vc = this.vertexCoords[i];
      if (!vc) continue;
      const elevFt = sampleElevationFt(vc.lat, vc.lng);
      const y = elevationFtToWorldY(elevFt, exag);
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    this.rebuildSkirtGeometry();
    this.needsTerrainVertsUpdate = false;
  }

  private rebuildSkirtGeometry(): void {
    const resX = this.grid.resX;
    const resZ = this.grid.resZ;
    const posAttr = this.terrainGeo.getAttribute("position");
    const verts: number[] = [];

    const pushWallSegment = (i0: number, i1: number): void => {
      const x0 = posAttr.getX(i0);
      const y0 = posAttr.getY(i0);
      const z0 = posAttr.getZ(i0);
      const x1 = posAttr.getX(i1);
      const y1 = posAttr.getY(i1);
      const z1 = posAttr.getZ(i1);

      verts.push(
        x0, y0, z0,
        x0, SKIRT_BOTTOM_Y, z0,
        x1, y1, z1,
        x1, y1, z1,
        x0, SKIRT_BOTTOM_Y, z0,
        x1, SKIRT_BOTTOM_Y, z1,
      );
    };

    for (let x = 0; x < resX - 1; x++) {
      pushWallSegment(x, x + 1); // north edge
      pushWallSegment((resZ - 1) * resX + x + 1, (resZ - 1) * resX + x); // south edge
    }
    for (let z = 0; z < resZ - 1; z++) {
      pushWallSegment((z + 1) * resX, z * resX); // west edge
      pushWallSegment(z * resX + (resX - 1), (z + 1) * resX + (resX - 1)); // east edge
    }

    this.skirtGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(verts, 3),
    );
    this.skirtGeo.computeVertexNormals();
  }

  private sampleFastStationWeather(
    wx: number,
    wz: number,
    stationCache: Array<{ x: number; z: number; rain: number; cloud: number }>,
  ): { rain: number; cloud: number } {
    if (stationCache.length === 0) return { rain: 0, cloud: 0 };
    let wSum = 0;
    let rainSum = 0;
    let cloudSum = 0;
    for (let i = 0; i < stationCache.length; i++) {
      const s = stationCache[i];
      if (!s) continue;
      const dx = wx - s.x;
      const dz = wz - s.z;
      const w = 1 / Math.pow(dx * dx + dz * dz + 16, 1.35);
      wSum += w;
      rainSum += s.rain * w;
      cloudSum += s.cloud * w;
    }
    return wSum > 0
      ? { rain: rainSum / wSum, cloud: cloudSum / wSum }
      : { rain: 0, cloud: 0 };
  }

  private updateTerrainColors(): void {
    const colorAttr = this.terrainGeo.getAttribute("color");
    const count = colorAttr.count;
    const mode = this.layers.shadingMode;
    const showContours = this.layers.showContours;
    const maxElev = Math.max(this.grid.maxElevationFt, 5689);

    const stationCache = this.weather.stations.map((st) => {
      const p = latLngToWorld(st.lat, st.lng);
      return {
        x: p.x,
        z: p.z,
        rain: st.isRaining ? st.rainInPerHr : 0,
        cloud: st.cloudCoverPct,
      };
    });

    for (let i = 0; i < count; i++) {
      const vc = this.vertexCoords[i];
      if (!vc) continue;
      const ocean = isOcean(vc.lat, vc.lng);
      const insideOc = isInsideOrangeCounty(vc.lat, vc.lng);
      const rawElevFt = sampleElevationFt(vc.lat, vc.lng);
      const elevFt = ocean ? 0 : Math.max(0, rawElevFt);

      // Detect razor-sharp OC county border by checking land neighbors for inside/outside transition
      let isBorderBand = false;
      if (!ocean) {
        const resX = this.grid.resX;
        const ix = i % resX;
        const iz = Math.floor(i / resX);
        const curOc = this.grid.ocMask[i] ?? (insideOc ? 1 : 0.3);
        const checkNeighbor = (ni: number): boolean => {
          const nLand = this.grid.landMask[ni] ?? 0;
          if (nLand < 0.5) return false;
          const nOc = this.grid.ocMask[ni] ?? curOc;
          return Math.abs(nOc - curOc) > 0.4;
        };
        if (
          (ix > 0 && checkNeighbor(i - 1)) ||
          (ix < resX - 1 && checkNeighbor(i + 1)) ||
          (iz > 0 && checkNeighbor(i - resX)) ||
          (iz < this.grid.resZ - 1 && checkNeighbor(i + resX))
        ) {
          isBorderBand = true;
        }
      }

      let r = 0.08;
      let g = 0.14;
      let b = 0.22;

      if (ocean) {
        const depthT = clamp(-rawElevFt / 500, 0, 1);
        r = lerp(0.08, 0.025, depthT);
        g = lerp(0.24, 0.075, depthT);
        b = lerp(0.36, 0.155, depthT);
      } else if (mode === "elevation") {
        // Non-linear hypsometric stretch gives low basin & foothills crisp color steps
        const norm = Math.pow(clamp(elevFt / maxElev, 0, 1), 0.72);
        sampleRamp(ELEVATION_STOPS, norm, this.tmpColor);
        r = this.tmpColor.r;
        g = this.tmpColor.g;
        b = this.tmpColor.b;
      } else if (mode === "weather_radar") {
        const shade = clamp(elevFt / maxElev, 0, 1);
        r = lerp(0.085, 0.22, shade);
        g = lerp(0.115, 0.27, shade);
        b = lerp(0.175, 0.35, shade);
        const wSample = this.sampleFastStationWeather(vc.x, vc.z, stationCache);
        if (wSample.cloud > 28) {
          const ct = clamp((wSample.cloud - 28) / 72, 0, 1) * 0.26;
          r = lerp(r, 0.62, ct);
          g = lerp(g, 0.74, ct);
          b = lerp(b, 0.88, ct);
        }
        const radarAlpha = sampleRadarColor(wSample.rain, this.tmpRadar);
        if (radarAlpha > 0) {
          r = lerp(r, this.tmpRadar.r, radarAlpha * 0.88);
          g = lerp(g, this.tmpRadar.g, radarAlpha * 0.88);
          b = lerp(b, this.tmpRadar.b, radarAlpha * 0.88);
        }
      } else if (mode === "population_density") {
        const heat = this.popDensityGrid[i] ?? 0;
        const elevBoost = clamp(elevFt / maxElev, 0, 1) * 0.16;
        sampleRamp(POP_HEAT_STOPS, heat, this.tmpColor);
        r = clamp(this.tmpColor.r + elevBoost * 0.45, 0, 1);
        g = clamp(this.tmpColor.g + elevBoost * 0.45, 0, 1);
        b = clamp(this.tmpColor.b + elevBoost * 0.55, 0, 1);
      } else {
        // topo_satellite: naturalistic SoCal coastal sage / urban basin / chaparral / granite
        const heat = this.popDensityGrid[i] ?? 0;
        if (elevFt < 350) {
          const urban = clamp(heat * 1.15, 0, 1);
          r = lerp(0.24, 0.34, urban);
          g = lerp(0.36, 0.35, urban);
          b = lerp(0.26, 0.37, urban);
        } else if (elevFt < 1500) {
          const u = (elevFt - 350) / 1150;
          r = lerp(0.34, 0.43, u);
          g = lerp(0.39, 0.38, u);
          b = lerp(0.25, 0.24, u);
        } else if (elevFt < 3600) {
          const u = (elevFt - 1500) / 2100;
          r = lerp(0.43, 0.33, u);
          g = lerp(0.38, 0.33, u);
          b = lerp(0.24, 0.28, u);
        } else {
          const u = clamp((elevFt - 3600) / 2100, 0, 1);
          r = lerp(0.38, 0.72, u);
          g = lerp(0.38, 0.73, u);
          b = lerp(0.40, 0.76, u);
        }
      }

      // Crisp elevation contour lines every 400 ft (stronger every 1,200 ft)
      if (!ocean && showContours && elevFt > 100) {
        const minorMod = elevFt % 400;
        const majorMod = elevFt % 1200;
        const isMajor = majorMod < 26 || majorMod > 1174;
        const isMinor = minorMod < 20 || minorMod > 380;
        if (isMajor) {
          r = lerp(r, 0.96, 0.42);
          g = lerp(g, 0.98, 0.42);
          b = lerp(b, 1.0, 0.46);
        } else if (isMinor) {
          r = lerp(r, 0.08, 0.28);
          g = lerp(g, 0.12, 0.28);
          b = lerp(b, 0.18, 0.24);
        }
      }

      // Subtle dimming outside Orange County so the county border reads cleanly
      if (!ocean && !insideOc) {
        r *= 0.42;
        g *= 0.45;
        b *= 0.52;
      }

      // Crisp luminous border highlight strictly along the Orange County boundary line
      if (isBorderBand && mode !== "weather_radar") {
        r = lerp(r, 0.35, 0.72);
        g = lerp(g, 0.85, 0.72);
        b = lerp(b, 1.0, 0.78);
      }

      colorAttr.setXYZ(i, r, g, b);
    }

    colorAttr.needsUpdate = true;
    this.needsTerrainColorsUpdate = false;
  }

  private initCoastlineSamples(): void {
    const pts: readonly LatLng[] = OC_COASTLINE_POINTS;
    for (const p of pts) {
      const w = latLngToWorld(p.lat, p.lng);
      this.coastSamples.push({ x: w.x, z: w.z, elevFt: 0 });
    }
  }

  private rebuildCoastlineGeometry(): void {
    if (this.coastTube) {
      this.coastGroup.remove(this.coastTube);
      this.coastTube.geometry.dispose();
      this.coastTube.material.dispose();
      this.coastTube = null;
    }
    if (this.coastSamples.length < 2) return;
    const vecs = this.coastSamples.map(
      (s) => new THREE.Vector3(s.x, WATER_LEVEL_Y + 0.12, s.z),
    );
    const curve = new THREE.CatmullRomCurve3(vecs);
    const geo = new THREE.TubeGeometry(
      curve,
      Math.max(48, vecs.length * 4),
      0.13,
      6,
      false,
    );
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.3,
      metalness: 0.2,
    });
    this.coastTube = new THREE.Mesh(geo, mat);
    this.coastGroup.add(this.coastTube);
  }

  private initPolylineRecords(
    features: readonly OcPolylineFeature[],
    targetArr: PolylineRecord[],
    group: THREE.Group,
    liftY: number,
    radius: number,
    isFreeway: boolean,
  ): void {
    for (const feature of features) {
      if (feature.points.length < 2) continue;
      // Densify points so ribbons hug mountain passes & canyons smoothly
      const samples: PolylineRecord["samples"] = [];
      for (let i = 0; i < feature.points.length - 1; i++) {
        const a = feature.points[i];
        const b = feature.points[i + 1];
        if (!a || !b) continue;
        const steps = 4;
        for (let s = 0; s < steps; s++) {
          const u = s / steps;
          const lat = lerp(a.lat, b.lat, u);
          const lng = lerp(a.lng, b.lng, u);
          const w = latLngToWorld(lat, lng);
          const elevFt = sampleElevationFt(lat, lng);
          samples.push({ lat, lng, x: w.x, z: w.z, elevFt });
        }
      }
      const last = feature.points[feature.points.length - 1];
      if (last) {
        const w = latLngToWorld(last.lat, last.lng);
        samples.push({
          lat: last.lat,
          lng: last.lng,
          x: w.x,
          z: w.z,
          elevFt: sampleElevationFt(last.lat, last.lng),
        });
      }

      const baseColor = new THREE.Color(feature.color || (isFreeway ? "#fbbf24" : "#38bdf8"));
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: isFreeway ? 0.55 : 0.85,
        roughness: 0.35,
        metalness: 0.15,
      });
      const dummyGeo = new THREE.TubeGeometry(
        new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.01, 0)),
        2,
        radius,
        5,
        false,
      );
      const tube = new THREE.Mesh(dummyGeo, mat);
      group.add(tube);
      targetArr.push({ feature, tube, samples, liftY, radius });
    }
  }

  private rebuildPolylineGeometries(records: PolylineRecord[]): void {
    const exag = this.currentExag;
    for (const rec of records) {
      if (rec.samples.length < 2) continue;
      const vecs = rec.samples.map((s) => {
        const y = Math.max(WATER_LEVEL_Y + 0.08, elevationFtToWorldY(s.elevFt, exag)) + rec.liftY;
        return new THREE.Vector3(s.x, y, s.z);
      });
      const curve = new THREE.CatmullRomCurve3(vecs);
      const newGeo = new THREE.TubeGeometry(
        curve,
        Math.min(140, Math.max(24, vecs.length * 2)),
        rec.radius,
        6,
        false,
      );
      rec.tube.geometry.dispose();
      rec.tube.geometry = newGeo;
    }
  }

  private initLandmarks(): void {
    const diamondGeo = new THREE.OctahedronGeometry(0.55, 0);
    const hitGeo = new THREE.SphereGeometry(1.15, 10, 10);

    for (const lm of OC_LANDMARKS) {
      const w = latLngToWorld(lm.lat, lm.lng);
      const group = new THREE.Group();

      const accent =
        lm.kind === "peak"
          ? "#fbbf24"
          : lm.kind === "coastal"
            ? "#38bdf8"
            : lm.kind === "canyon"
              ? "#a78bfa"
              : "#34d399";

      const mat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.45,
      });
      const diamond = new THREE.Mesh(diamondGeo, mat);
      diamond.scale.set(0.85, 1.35, 0.85);
      group.add(diamond);

      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData = {
        entity: { kind: "landmark", id: lm.id } satisfies SelectedMapEntity,
      };
      group.add(hitMesh);

      const stemGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 1.6, 0),
      ]);
      const stemMat = new THREE.LineBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.75,
      });
      const stem = new THREE.Line(stemGeo, stemMat);
      group.add(stem);

      const labelText =
        lm.elevationFt > 100
          ? `${lm.elevationFt.toLocaleString("en-US")} ft`
          : lm.kind.toUpperCase();
      const { sprite } = createPillSprite(
        lm.name,
        labelText,
        accent,
        lm.kind === "peak" ? 2.15 : 1.72,
      );
      group.add(sprite);

      this.landmarkGroup.add(group);
      this.landmarkRecords.push({
        landmark: lm,
        group,
        hitMesh,
        diamond,
        stem,
        labelSprite: sprite,
        worldX: w.x,
        worldZ: w.z,
      });
    }
  }

  private repositionLandmarks(): void {
    const exag = this.currentExag;
    for (const rec of this.landmarkRecords) {
      const groundY = Math.max(
        0.05,
        elevationFtToWorldY(
          Math.max(
            rec.landmark.elevationFt,
            sampleElevationFt(rec.landmark.lat, rec.landmark.lng),
          ),
          exag,
        ),
      );
      rec.group.position.set(rec.worldX, groundY, rec.worldZ);
      const pinHeight = rec.landmark.kind === "peak" ? 2.8 : 1.85;
      const stemPos = rec.stem.geometry.getAttribute("position");
      stemPos.setXYZ(0, 0, 0, 0);
      stemPos.setXYZ(1, 0, pinHeight, 0);
      stemPos.needsUpdate = true;
      rec.diamond.position.y = pinHeight + 0.2;
      rec.hitMesh.position.y = pinHeight + 0.2;
      rec.labelSprite.position.y = pinHeight + (rec.landmark.kind === "peak" ? 2.0 : 1.6);
    }
  }

  private clearGroupChildren(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      if (!child) break;
      disposeObjectResources(child);
      group.remove(child);
    }
  }

  private rebuildPopulationPillars(): void {
    this.clearGroupChildren(this.populationGroup);
    this.pillarRecords = [];

    const mode = this.layers.populationMode;
    if (mode === "off") return;

    const isCity = mode === "city";
    const baseRadius = isCity ? 0.62 : 0.44;
    const cylGeo = new THREE.CylinderGeometry(baseRadius * 0.86, baseRadius, 1, 6);
    const capGeo = new THREE.CylinderGeometry(baseRadius * 0.92, baseRadius * 0.92, 0.14, 6);

    const items: Array<
      | { kind: "city"; data: OcCity }
      | { kind: "zip"; data: OcZipCode }
    > = isCity
      ? OC_CITIES.map((c) => ({ kind: "city" as const, data: c }))
      : OC_ZIPS.map((z) => ({ kind: "zip" as const, data: z }));

    for (const item of items) {
      const lat = item.data.lat;
      const lng = item.data.lng;
      const w = latLngToWorld(lat, lng);
      const entity: NonNullable<SelectedMapEntity> =
        item.kind === "city"
          ? { kind: "city", id: item.data.id }
          : { kind: "zip", zip: item.data.zip };
      const key = entityKey(entity) ?? "";
      const label =
        item.kind === "city"
          ? item.data.name
          : `${item.data.zip} · ${item.data.city}`;

      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.48,
        roughness: 0.3,
        metalness: 0.35,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(cylGeo, mat);
      mesh.userData = { entity };

      const capMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.userData = { entity };

      this.populationGroup.add(mesh);
      this.populationGroup.add(capMesh);

      this.pillarRecords.push({
        entity,
        key,
        label,
        lat,
        lng,
        elevationFt: item.data.elevationFt,
        population: item.data.population,
        densityPerSqMi: item.data.densityPerSqMi,
        worldX: w.x,
        worldZ: w.z,
        baseColor: new THREE.Color(0x38bdf8),
        mesh,
        capMesh,
        currentHeight: 0.3,
        targetHeight: 1.0,
      });
    }

    this.updatePillarTargets(true);
  }

  private updatePillarTargets(snap = false): void {
    if (this.pillarRecords.length === 0) return;
    const metric = this.layers.populationMetric;
    const isCity = this.layers.populationMode === "city";
    let maxVal = 1;
    for (const p of this.pillarRecords) {
      const v = metric === "population" ? p.population : p.densityPerSqMi;
      if (v > maxVal) maxVal = v;
    }

    const maxHeight = isCity ? 13.5 : 9.8;
    const exag = this.currentExag;
    for (const p of this.pillarRecords) {
      const val = metric === "population" ? p.population : p.densityPerSqMi;
      const ratio = clamp(val / maxVal, 0, 1);
      const shaped = Math.pow(ratio, 0.58);
      p.targetHeight = 0.55 + shaped * maxHeight;
      sampleRamp(PILLAR_STOPS, shaped, this.tmpColor);
      p.baseColor.setRGB(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
      if (snap) {
        p.currentHeight = p.targetHeight;
      }

      const groundY = Math.max(0.02, elevationFtToWorldY(p.elevationFt, exag));
      p.mesh.scale.set(1, p.currentHeight, 1);
      p.mesh.position.set(p.worldX, groundY + p.currentHeight * 0.5, p.worldZ);
      p.capMesh.position.set(p.worldX, groundY + p.currentHeight + 0.05, p.worldZ);
      this.applyPillarStyle(p);
    }
  }

  private applyPillarStyle(p: PillarRecord): void {
    const isSelected = entityKey(this.selected) === p.key;
    const isHovered = this.hoveredKey === p.key;
    if (isSelected) {
      p.mesh.material.color.setHex(0xffffff);
      p.mesh.material.emissive.setHex(0x38bdf8);
      p.mesh.material.emissiveIntensity = 1.15;
      p.mesh.material.opacity = 1;
      p.capMesh.material.color.setHex(0xfef08a);
      p.capMesh.material.emissive.setHex(0xfacc15);
      p.capMesh.material.emissiveIntensity = 1.4;
    } else if (isHovered) {
      p.mesh.material.color.copy(p.baseColor).lerp(new THREE.Color(0xffffff), 0.35);
      p.mesh.material.emissive.copy(p.baseColor);
      p.mesh.material.emissiveIntensity = 0.95;
      p.mesh.material.opacity = 0.98;
      p.capMesh.material.color.setHex(0xffffff);
      p.capMesh.material.emissive.copy(p.baseColor);
      p.capMesh.material.emissiveIntensity = 1.15;
    } else {
      p.mesh.material.color.copy(p.baseColor);
      p.mesh.material.emissive.copy(p.baseColor);
      p.mesh.material.emissiveIntensity = 0.42;
      p.mesh.material.opacity = 0.88;
      p.capMesh.material.color.copy(p.baseColor).lerp(new THREE.Color(0xffffff), 0.42);
      p.capMesh.material.emissive.copy(p.baseColor);
      p.capMesh.material.emissiveIntensity = 0.85;
    }
  }

  private rebuildWeatherOverlays(): void {
    this.clearGroupChildren(this.weatherCloudGroup);
    this.clearGroupChildren(this.weatherBeaconGroup);
    this.cloudRecords = [];
    this.beaconRecords = [];

    const stations = this.weather.stations;
    const rng = seededRand(4219);
    const exag = this.currentExag;

    // 1. Volumetric cloud decks & heavy-rain translucent shafts
    for (const st of stations) {
      if (st.cloudCoverPct < 28 && !st.isRaining) continue;
      const w = latLngToWorld(st.lat, st.lng);
      const groundY = Math.max(0.05, elevationFtToWorldY(st.elevationFt, exag));
      const baseOffsetY = clamp(
        elevationFtToWorldY(Math.max(st.cloudBaseFt - st.elevationFt, 1600), exag) * 0.65 + 4.4,
        4.2,
        13.5,
      );

      const group = new THREE.Group();
      group.position.set(w.x, groundY + baseOffsetY, w.z);

      const puffCount = st.isRaining ? 12 : Math.round(5 + (st.cloudCoverPct / 100) * 6);
      const spread = st.isRaining ? 6.4 : 5.2;
      const cloudTint = st.isRaining
        ? st.rainInPerHr >= 0.4
          ? new THREE.Color(0x3b4d6d)
          : new THREE.Color(0x5b6e8e)
        : new THREE.Color(0xcbdcf0);
      const baseOpacity = st.isRaining
        ? clamp(0.42 + st.rainInPerHr * 0.32, 0.42, 0.72)
        : clamp(0.2 + (st.cloudCoverPct / 100) * 0.28, 0.2, 0.48);

      const sprites: THREE.Sprite[] = [];
      for (let i = 0; i < puffCount; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this.cloudSoftTex,
          color: cloudTint,
          transparent: true,
          opacity: baseOpacity * (0.7 + rng() * 0.35),
          depthWrite: false,
        });
        const sp = new THREE.Sprite(mat);
        const angle = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * spread;
        const sx = 5.4 + rng() * 5.2;
        const sy = 2.6 + rng() * 2.1;
        sp.position.set(
          Math.cos(angle) * dist,
          (rng() - 0.35) * 1.9,
          Math.sin(angle) * dist,
        );
        sp.scale.set(sx, sy, 1);
        group.add(sp);
        sprites.push(sp);
      }

      let rainShaft: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial> | undefined;
      if (st.isRaining && st.rainInPerHr >= 0.24) {
        const shaftHeight = Math.max(2.5, baseOffsetY - 0.4);
        const shaftRadiusTop = 3.2 + clamp(st.rainInPerHr, 0, 1) * 2.4;
        const shaftRadiusBot = shaftRadiusTop * 1.25;
        const shaftGeo = new THREE.CylinderGeometry(
          shaftRadiusTop,
          shaftRadiusBot,
          shaftHeight,
          16,
          1,
          true,
        );
        const shaftMat = new THREE.MeshBasicMaterial({
          color: st.rainInPerHr >= 0.5 ? 0x38bdf8 : 0x60a5fa,
          transparent: true,
          opacity: clamp(0.08 + st.rainInPerHr * 0.14, 0.08, 0.22),
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        rainShaft = new THREE.Mesh(shaftGeo, shaftMat);
        rainShaft.position.y = -shaftHeight * 0.5;
        group.add(rainShaft);
      }

      this.weatherCloudGroup.add(group);
      const windRad = ((st.windDirDeg + 180) * Math.PI) / 180;
      this.cloudRecords.push({
        station: st,
        group,
        anchorX: w.x,
        anchorZ: w.z,
        baseOffsetY,
        driftPhase: rng() * Math.PI * 2,
        windRad,
        windSpeedWorld: clamp(st.windMph / 18, 0.15, 2.2),
        sprites,
        rainShaft,
      });
    }

    // 2. Rain streak pool strictly over raining stations
    this.rebuildRainPool();

    // 3. High-altitude weather beacons ("on high") on key stations so cards never crowd
    const chosen = this.pickBeaconStations(stations);
    for (const st of chosen) {
      const w = latLngToWorld(st.lat, st.lng);
      const groundY = Math.max(0.05, elevationFtToWorldY(st.elevationFt, exag));
      const heightOffset = st.elevationFt > 2500 ? 7.8 : st.isRaining ? 7.2 : 5.9;

      const accent = st.isRaining
        ? st.rainInPerHr >= 0.45
          ? "#38bdf8"
          : "#60a5fa"
        : st.windGustMph >= 28
          ? "#f59e0b"
          : st.cloudCoverPct >= 60
            ? "#cbd5e1"
            : "#34d399";

      const detail = st.isRaining
        ? `${Math.round(st.tempF)}°F · ${st.rainInPerHr.toFixed(2)}"/hr`
        : `${Math.round(st.tempF)}°F · ${Math.round(st.windMph)} mph ${st.windDirLabel}`;
      const title =
        st.elevationFt >= 2000
          ? `${st.name} (${st.elevationFt.toLocaleString("en-US")}')`
          : st.name;

      const group = new THREE.Group();
      group.position.set(w.x, groundY, w.z);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, heightOffset, 0),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.72,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      group.add(line);

      const dotGeo = new THREE.SphereGeometry(0.28, 10, 10);
      const dotMat = new THREE.MeshBasicMaterial({ color: accent });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.y = 0.25;
      group.add(dot);

      const { sprite } = createPillSprite(
        title,
        detail,
        accent,
        2.35,
        "rgba(6, 12, 24, 0.90)",
      );
      sprite.position.y = heightOffset + 1.1;
      group.add(sprite);

      this.weatherBeaconGroup.add(group);
      this.beaconRecords.push({
        station: st,
        group,
        sprite,
        line,
        dot,
        worldX: w.x,
        worldZ: w.z,
        heightOffset,
      });
    }
  }

  private pickBeaconStations(
    stations: readonly WeatherStationReading[],
  ): WeatherStationReading[] {
    if (stations.length <= 6) return [...stations];
    const picked = new Map<string, WeatherStationReading>();
    const sortedElev = [...stations].sort((a, b) => b.elevationFt - a.elevationFt);
    const highest = sortedElev[0];
    if (highest) picked.set(highest.id, highest);

    // Always highlight heaviest raining station
    const raining = [...stations]
      .filter((s) => s.isRaining)
      .sort((a, b) => b.rainInPerHr - a.rainInPerHr);
    for (let i = 0; i < Math.min(2, raining.length); i++) {
      const s = raining[i];
      if (s) picked.set(s.id, s);
    }

    // Add coastal, inland, and south foothill anchors spaced cleanly apart
    const remaining = [...stations].filter((s) => !picked.has(s.id));
    for (const candidate of remaining) {
      if (picked.size >= 6) break;
      const cw = latLngToWorld(candidate.lat, candidate.lng);
      let tooClose = false;
      for (const existing of picked.values()) {
        const ew = latLngToWorld(existing.lat, existing.lng);
        const dx = cw.x - ew.x;
        const dz = cw.z - ew.z;
        if (Math.hypot(dx, dz) < 13) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) picked.set(candidate.id, candidate);
    }
    return [...picked.values()];
  }

  private rebuildRainPool(): void {
    const raining = this.weather.stations.filter(
      (s) => s.isRaining && s.rainInPerHr > 0.01,
    );
    this.rainDrops = [];
    this.activeRainCount = 0;
    if (raining.length === 0) {
      this.rainGeo.setDrawRange(0, 0);
      return;
    }

    let weightSum = 0;
    for (const st of raining) weightSum += Math.max(0.08, st.rainInPerHr);

    const rng = seededRand(7741);
    const exag = this.currentExag;
    for (let si = 0; si < raining.length; si++) {
      const st = raining[si];
      if (!st) continue;
      const share = Math.max(0.08, st.rainInPerHr) / weightSum;
      const quota =
        si === raining.length - 1
          ? RAIN_COUNT - this.rainDrops.length
          : Math.round(share * RAIN_COUNT);
      const count = Math.max(0, Math.min(quota, RAIN_COUNT - this.rainDrops.length));
      if (count === 0) continue;

      const w = latLngToWorld(st.lat, st.lng);
      const groundY = Math.max(0.0, elevationFtToWorldY(st.elevationFt, exag));
      const topY = groundY + clamp(
        elevationFtToWorldY(Math.max(st.cloudBaseFt - st.elevationFt, 1600), exag) * 0.65 + 4.2,
        4.2,
        13.2,
      );
      const spread = st.rainInPerHr >= 0.4 ? 7.6 : 6.0;
      const windRad = ((st.windDirDeg + 180) * Math.PI) / 180;
      const windDrift = clamp(st.windMph / 10, 0.2, 2.8);
      const dx = Math.cos(windRad) * windDrift;
      const dz = Math.sin(windRad) * windDrift;
      const speed = 13 + clamp(st.rainInPerHr, 0.05, 1.2) * 12;
      const len = 0.85 + clamp(st.rainInPerHr, 0.05, 1.2) * 1.45;

      const intensityColor =
        st.rainInPerHr >= 0.45
          ? { r: 0.42, g: 0.84, b: 1.0 }
          : st.rainInPerHr >= 0.2
            ? { r: 0.48, g: 0.78, b: 0.98 }
            : { r: 0.65, g: 0.82, b: 0.96 };

      for (let i = 0; i < count; i++) {
        const dropIdx = this.rainDrops.length;
        const angle = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * spread;
        const x = w.x + Math.cos(angle) * rad;
        const z = w.z + Math.sin(angle) * rad;
        const y = lerp(groundY, topY, rng());

        this.rainDrops.push({
          stationIdx: si,
          x,
          y,
          z,
          speed: speed * (0.86 + rng() * 0.3),
          length: len * (0.85 + rng() * 0.35),
          dx,
          dz,
          topY,
          bottomY: groundY,
          spread,
          anchorX: w.x,
          anchorZ: w.z,
        });

        const ci = dropIdx * 6;
        // Brighter tail at head, softer tail above
        this.rainColors[ci] = intensityColor.r * 0.2;
        this.rainColors[ci + 1] = intensityColor.g * 0.35;
        this.rainColors[ci + 2] = intensityColor.b * 0.65;
        this.rainColors[ci + 3] = intensityColor.r;
        this.rainColors[ci + 4] = intensityColor.g;
        this.rainColors[ci + 5] = intensityColor.b;
      }
    }

    this.activeRainCount = this.rainDrops.length;
    const colAttr = this.rainGeo.getAttribute("color");
    colAttr.needsUpdate = true;
    this.rainGeo.setDrawRange(0, this.activeRainCount * 2);
    this.writeRainVertices();
  }

  private writeRainVertices(): void {
    const pos = this.rainPositions;
    for (let i = 0; i < this.activeRainCount; i++) {
      const d = this.rainDrops[i];
      if (!d) continue;
      const vi = i * 6;
      const tailX = d.x - d.dx * 0.16;
      const tailZ = d.z - d.dz * 0.16;
      pos[vi] = tailX;
      pos[vi + 1] = d.y + d.length;
      pos[vi + 2] = tailZ;
      pos[vi + 3] = d.x;
      pos[vi + 4] = d.y;
      pos[vi + 5] = d.z;
    }
    const posAttr = this.rainGeo.getAttribute("position");
    posAttr.needsUpdate = true;
  }

  private repositionWeatherOverlays(): void {
    const exag = this.currentExag;
    for (const c of this.cloudRecords) {
      const groundY = Math.max(0.05, elevationFtToWorldY(c.station.elevationFt, exag));
      const baseOffsetY = clamp(
        elevationFtToWorldY(
          Math.max(c.station.cloudBaseFt - c.station.elevationFt, 1600),
          exag,
        ) * 0.65 + 4.4,
        4.2,
        13.5,
      );
      c.baseOffsetY = baseOffsetY;
      c.group.position.y = groundY + baseOffsetY;
      if (c.rainShaft) {
        const shaftHeight = Math.max(2.5, baseOffsetY - 0.4);
        const origH = c.rainShaft.geometry.parameters.height || shaftHeight;
        c.rainShaft.scale.y = shaftHeight / origH;
        c.rainShaft.position.y = -shaftHeight * 0.5;
      }
    }
    for (const b of this.beaconRecords) {
      const groundY = Math.max(0.05, elevationFtToWorldY(b.station.elevationFt, exag));
      b.group.position.y = groundY;
    }
    this.rebuildRainPool();
  }

  private applyVisibilityFlags(): void {
    this.freewayGroup.visible = this.layers.showFreeways;
    this.riverGroup.visible = this.layers.showRivers;
    this.landmarkGroup.visible = this.layers.showPeaks;
    this.weatherCloudGroup.visible = this.layers.showRainAndClouds;
    this.rainGroup.visible = this.layers.showRainAndClouds;
    this.weatherBeaconGroup.visible = this.layers.showWeatherBeacons;
  }

  private clearSelectionSprite(): void {
    if (this.selectionSprite) {
      disposeObjectResources(this.selectionSprite);
      this.selectionGroup.remove(this.selectionSprite);
      this.selectionSprite = null;
    }
  }

  private updateSelectionVisuals(): void {
    this.clearSelectionSprite();
    for (const p of this.pillarRecords) {
      this.applyPillarStyle(p);
    }

    const sel = this.selected;
    if (!sel) {
      this.selectionRing.visible = false;
      this.selectionHalo.visible = false;
      return;
    }

    let x = 0;
    let z = 0;
    let groundY = 0;
    let labelY = 2.6;
    let title = "";
    let subtitle = "";
    let accent = "#38bdf8";

    if (sel.kind === "city") {
      const city = OC_CITIES.find((c) => c.id === sel.id);
      if (!city) {
        this.selectionRing.visible = false;
        this.selectionHalo.visible = false;
        return;
      }
      const w = latLngToWorld(city.lat, city.lng);
      x = w.x;
      z = w.z;
      groundY = Math.max(0.06, elevationFtToWorldY(city.elevationFt, this.currentExag));
      const pillar = this.pillarRecords.find((p) => p.key === `city:${city.id}`);
      labelY = (pillar ? pillar.targetHeight : 0.8) + 2.4;
      title = city.name;
      subtitle =
        this.layers.populationMetric === "population"
          ? `Pop ${formatCompactPop(city.population)} · ${city.elevationFt.toLocaleString("en-US")} ft`
          : `${Math.round(city.densityPerSqMi).toLocaleString("en-US")}/mi² · ${city.elevationFt.toLocaleString("en-US")} ft`;
      accent = "#facc15";
    } else if (sel.kind === "zip") {
      const zip = OC_ZIPS.find((zRec) => zRec.zip === sel.zip);
      if (!zip) {
        this.selectionRing.visible = false;
        this.selectionHalo.visible = false;
        return;
      }
      const w = latLngToWorld(zip.lat, zip.lng);
      x = w.x;
      z = w.z;
      groundY = Math.max(0.06, elevationFtToWorldY(zip.elevationFt, this.currentExag));
      const pillar = this.pillarRecords.find((p) => p.key === `zip:${zip.zip}`);
      labelY = (pillar ? pillar.targetHeight : 0.8) + 2.4;
      title = `ZIP ${zip.zip} · ${zip.city}`;
      subtitle =
        this.layers.populationMetric === "population"
          ? `Pop ${formatCompactPop(zip.population)} · ${zip.neighborhood}`
          : `${Math.round(zip.densityPerSqMi).toLocaleString("en-US")}/mi² · ${zip.neighborhood}`;
      accent = "#38bdf8";
    } else {
      const lm = OC_LANDMARKS.find((l) => l.id === sel.id);
      if (!lm) {
        this.selectionRing.visible = false;
        this.selectionHalo.visible = false;
        return;
      }
      const w = latLngToWorld(lm.lat, lm.lng);
      x = w.x;
      z = w.z;
      groundY = Math.max(
        0.08,
        elevationFtToWorldY(
          Math.max(lm.elevationFt, sampleElevationFt(lm.lat, lm.lng)),
          this.currentExag,
        ),
      );
      labelY = 5.4;
      title = lm.name;
      subtitle = `${lm.elevationFt.toLocaleString("en-US")} ft · ${lm.kind}`;
      accent = "#fbbf24";
    }

    this.selectionRing.position.set(x, groundY + 0.14, z);
    this.selectionRing.material.color.set(accent);
    this.selectionRing.visible = true;

    this.selectionHalo.position.set(x, groundY + 0.12, z);
    this.selectionHalo.material.color.set(accent);
    this.selectionHalo.visible = true;

    const { sprite } = createPillSprite(
      title,
      subtitle,
      accent,
      2.35,
      "rgba(7, 11, 20, 0.94)",
    );
    sprite.position.set(x, groundY + labelY, z);
    this.selectionSprite = sprite;
    this.selectionGroup.add(sprite);
  }

  private computePresetGoal(preset: CameraPresetId): CameraGoal {
    const aim = (lat: number, lng: number, y: number): THREE.Vector3 => {
      const w = latLngToWorld(lat, lng);
      return new THREE.Vector3(w.x, y, w.z);
    };

    switch (preset) {
      case "saddleback": {
        const t = aim(33.711, -117.534, elevationFtToWorldY(4200, this.targetExag));
        return {
          position: t.clone().add(new THREE.Vector3(-28, 17, 25)),
          target: t,
        };
      }
      case "coastal_bluffs": {
        const t = aim(33.545, -117.785, 1.2);
        return {
          position: t.clone().add(new THREE.Vector3(-24, 10.5, 22)),
          target: t,
        };
      }
      case "central_basin": {
        const t = aim(33.76, -117.91, 1.2);
        return {
          position: t.clone().add(new THREE.Vector3(-20, 26, 28)),
          target: t,
        };
      }
      case "south_foothills": {
        const t = aim(33.56, -117.64, elevationFtToWorldY(800, this.targetExag));
        return {
          position: t.clone().add(new THREE.Vector3(-26, 20, 24)),
          target: t,
        };
      }
      case "top_down": {
        const t = aim(33.72, -117.77, 0.5);
        return {
          position: t.clone().add(new THREE.Vector3(-2, 92, 16)),
          target: t,
        };
      }
      case "full_county":
      default: {
        const t = aim(33.71, -117.75, 1.8);
        return {
          position: t.clone().add(new THREE.Vector3(-62, 59, 68)),
          target: t,
        };
      }
    }
  }

  private readonly handleControlStart = (): void => {
    this.cameraGoal = null;
  };

  private updatePointerNdc(ev: PointerEvent): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  private pickInteractiveEntity(): SelectedMapEntity {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets: THREE.Object3D[] = [];
    if (this.layers.populationMode !== "off") {
      for (const p of this.pillarRecords) {
        targets.push(p.mesh, p.capMesh);
      }
    }
    if (this.layers.showPeaks) {
      for (const lm of this.landmarkRecords) {
        targets.push(lm.hitMesh);
      }
    }
    if (targets.length === 0) return null;
    const hits = this.raycaster.intersectObjects(targets, false);
    const first = hits[0];
    if (!first) return null;
    const entity = first.object.userData.entity as SelectedMapEntity | undefined;
    return entity ?? null;
  }

  private readonly handlePointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
  };

  private readonly handlePointerUp = (ev: PointerEvent): void => {
    const down = this.pointerDownPos;
    this.pointerDownPos = null;
    if (!down) return;
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
    if (moved >= 6) return;
    if (!this.updatePointerNdc(ev)) return;

    const entity = this.pickInteractiveEntity();
    if (entity) {
      this.callbacks.onSelect?.(entity);
    } else {
      this.callbacks.onSelect?.(null);
    }
  };

  private readonly handlePointerLeave = (): void => {
    this.pointerDownPos = null;
    if (this.hoveredKey !== null) {
      this.hoveredKey = null;
      for (const p of this.pillarRecords) this.applyPillarStyle(p);
      this.callbacks.onHoverEntity?.(null);
    }
    this.renderer.domElement.style.cursor = "grab";
    this.callbacks.onProbe?.(null);
  };

  private readonly handlePointerMove = (ev: PointerEvent): void => {
    if (!this.updatePointerNdc(ev)) return;

    // Entity hover feedback
    const entity = this.pickInteractiveEntity();
    const nextHoverKey = entityKey(entity);
    if (nextHoverKey !== this.hoveredKey) {
      this.hoveredKey = nextHoverKey;
      for (const p of this.pillarRecords) this.applyPillarStyle(p);
      this.renderer.domElement.style.cursor = entity ? "pointer" : "grab";
      this.callbacks.onHoverEntity?.(entity);
    }

    // Throttled terrain probe (~60ms)
    const now = performance.now();
    if (now - this.lastProbeMs < 60) return;
    this.lastProbeMs = now;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.terrainMesh, false);
    const hit = hits[0];
    if (!hit) {
      this.callbacks.onProbe?.(null);
      return;
    }

    const pt = hit.point;
    const ll = worldToLatLng(pt.x, pt.z);
    const ocean = isOcean(ll.lat, ll.lng);
    const rawElevFt = Math.round(sampleElevationFt(ll.lat, ll.lng));
    const elevFt = ocean ? Math.min(0, rawElevFt) : Math.max(0, rawElevFt);
    const insideOc = isInsideOrangeCounty(ll.lat, ll.lng);
    const microclimateZone = classifyMicroclimate(ll.lat, ll.lng, Math.max(0, elevFt));
    const weatherSample: LocalWeatherSample = interpolateWeatherAt(
      ll.lat,
      ll.lng,
      Math.max(0, elevFt),
      this.weather,
    );
    const nearestCity = findNearestCity(ll.lat, ll.lng);
    const nearestZip = findNearestZip(ll.lat, ll.lng);

    this.callbacks.onProbe?.({
      lat: ll.lat,
      lng: ll.lng,
      elevationFt: elevFt,
      elevationM: Math.round(elevFt * FT_TO_M),
      isLand: !ocean,
      isInsideOc: insideOc,
      microclimateZone,
      weather: weatherSample,
      nearestCityName: nearestCity.name,
      nearestZip: nearestZip.zip,
    });
  };

  private readonly animate = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = clamp((nowMs - this.lastTimeMs) / 1000, 0.001, 0.05);
    this.lastTimeMs = nowMs;
    this.elapsedSec += dt;

    // 1. Smooth vertical exaggeration animation
    if (Math.abs(this.targetExag - this.currentExag) > 0.004) {
      this.currentExag = lerp(this.currentExag, this.targetExag, clamp(dt * 8, 0, 1));
      this.needsTerrainVertsUpdate = true;
      this.needsOverlaysReposition = true;
    } else if (this.currentExag !== this.targetExag) {
      this.currentExag = this.targetExag;
      this.needsTerrainVertsUpdate = true;
      this.needsOverlaysReposition = true;
    }

    if (this.needsTerrainVertsUpdate) {
      this.updateTerrainGeometry();
    }
    if (this.needsTerrainColorsUpdate) {
      this.updateTerrainColors();
    }
    if (this.needsOverlaysReposition) {
      this.rebuildPolylineGeometries(this.freewayRecords);
      this.rebuildPolylineGeometries(this.riverRecords);
      this.repositionLandmarks();
      this.repositionWeatherOverlays();
      this.updatePillarTargets(false);
      this.updateSelectionVisuals();
      this.needsOverlaysReposition = false;
    }

    // 2. Smooth pillar height morphing
    let anyPillarMoved = false;
    const exag = this.currentExag;
    for (const p of this.pillarRecords) {
      const diff = p.targetHeight - p.currentHeight;
      if (Math.abs(diff) > 0.01) {
        p.currentHeight = lerp(p.currentHeight, p.targetHeight, clamp(dt * 7.5, 0, 1));
        const groundY = Math.max(0.02, elevationFtToWorldY(p.elevationFt, exag));
        p.mesh.scale.set(1, p.currentHeight, 1);
        p.mesh.position.set(p.worldX, groundY + p.currentHeight * 0.5, p.worldZ);
        p.capMesh.position.set(p.worldX, groundY + p.currentHeight + 0.05, p.worldZ);
        anyPillarMoved = true;
      }
    }
    if (anyPillarMoved && this.selectionSprite && this.selected && this.selected.kind !== "landmark") {
      const selKey = entityKey(this.selected);
      const selPillar = this.pillarRecords.find((p) => p.key === selKey);
      if (selPillar) {
        const groundY = Math.max(0.06, elevationFtToWorldY(selPillar.elevationFt, exag));
        this.selectionSprite.position.y = groundY + selPillar.currentHeight + 2.4;
      }
    }

    // 3. Subtle shimmering Pacific ocean wave drift
    this.waterNormalTex.offset.x = (this.elapsedSec * 0.028) % 1;
    this.waterNormalTex.offset.y = (this.elapsedSec * 0.017) % 1;
    this.waterAlbedoTex.offset.x = (this.elapsedSec * 0.011) % 1;
    this.waterAlbedoTex.offset.y = -(this.elapsedSec * 0.008) % 1;
    this.waterMat.emissiveIntensity = 0.6 + Math.sin(this.elapsedSec * 0.9) * 0.08;

    // 4. Gently rotating peak diamonds & pulsing selection halo
    for (let i = 0; i < this.landmarkRecords.length; i++) {
      const lm = this.landmarkRecords[i];
      if (!lm) continue;
      lm.diamond.rotation.y = this.elapsedSec * 0.9 + i * 0.7;
    }

    if (this.selectionRing.visible) {
      const pulse = 1 + Math.sin(this.elapsedSec * 3.4) * 0.14;
      this.selectionRing.scale.set(pulse, 1, pulse);
      const haloWave = (this.elapsedSec * 0.85) % 1;
      const haloScale = 1 + haloWave * 1.45;
      this.selectionHalo.scale.set(haloScale, 1, haloScale);
      this.selectionHalo.material.opacity = (1 - haloWave) * 0.52;
    }

    // 5. Drifting volumetric clouds & falling rain streaks
    if (this.layers.showRainAndClouds) {
      for (const c of this.cloudRecords) {
        const sway = Math.sin(this.elapsedSec * 0.28 * c.windSpeedWorld + c.driftPhase) * 1.15;
        const bob = Math.sin(this.elapsedSec * 0.45 + c.driftPhase) * 0.25;
        c.group.position.x = c.anchorX + Math.cos(c.windRad) * sway;
        c.group.position.z = c.anchorZ + Math.sin(c.windRad) * sway;
        c.group.position.y =
          Math.max(0.05, elevationFtToWorldY(c.station.elevationFt, exag)) +
          c.baseOffsetY +
          bob;
      }

      if (this.activeRainCount > 0) {
        for (let i = 0; i < this.activeRainCount; i++) {
          const d = this.rainDrops[i];
          if (!d) continue;
          d.y -= d.speed * dt;
          d.x += d.dx * dt;
          d.z += d.dz * dt;
          if (d.y <= d.bottomY) {
            d.y = d.topY - ((i * 0.037) % 1.2);
            const angle = (i * 2.39996 + this.elapsedSec * 0.37) % (Math.PI * 2);
            const r = Math.sqrt(((i * 0.61803) % 1)) * d.spread;
            d.x = d.anchorX + Math.cos(angle) * r;
            d.z = d.anchorZ + Math.sin(angle) * r;
          }
        }
        this.writeRainVertices();
      }
    }

    // 6. Smooth camera transition
    if (this.cameraGoal) {
      const alpha = clamp(dt * 4.5, 0, 1);
      this.camera.position.lerp(this.cameraGoal.position, alpha);
      this.controls.target.lerp(this.cameraGoal.target, alpha);
      if (
        this.camera.position.distanceTo(this.cameraGoal.position) < 0.12 &&
        this.controls.target.distanceTo(this.cameraGoal.target) < 0.12
      ) {
        this.camera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      }
    }

    this.controls.update();
    if (this.labelFrame++ % 4 === 0) this.declutterPills();
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
  };

  /** Lays the place names out on screen and draws only those that stand clear (the selected one always). */
  private declutterPills(): void {
    const pills: Array<{ sprite: THREE.Sprite; rank: number; keep?: boolean }> = [];
    if (this.selectionSprite) pills.push({ sprite: this.selectionSprite, rank: 0, keep: true });
    if (this.weatherBeaconGroup.visible) {
      for (const b of this.beaconRecords) pills.push({ sprite: b.sprite, rank: 1e6 });
    }
    if (this.landmarkGroup.visible) {
      for (const l of this.landmarkRecords) {
        pills.push({ sprite: l.labelSprite, rank: l.landmark.elevationFt + (l.landmark.kind === "peak" ? 1e4 : 0) });
      }
    }
    if (pills.length === 0) return;
    this.camera.updateMatrixWorld();
    const viewW = this.lastRenderW;
    const viewH = this.lastRenderH;
    const focal = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const at = new THREE.Vector3();
    const live: typeof pills = [];
    const boxes: LabelBox[] = [];
    for (const p of pills) {
      p.sprite.updateWorldMatrix(true, false);
      at.setFromMatrixPosition(p.sprite.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse);
      const distance = -at.z;
      if (distance <= this.camera.near) continue;
      const k = focal / distance;
      live.push(p);
      boxes.push({
        x: viewW / 2 + at.x * k,
        y: viewH / 2 - at.y * k,
        w: p.sprite.scale.x * k,
        h: p.sprite.scale.y * k,
        rank: p.rank,
        distance,
        shown: p.sprite.visible,
        keep: p.keep,
      });
    }
    const show = declutterLabels(boxes, viewW);
    live.forEach((p, i) => {
      p.sprite.visible = show[i]!;
    });
  }
}
