import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type {
  CameraPresetId,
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
  OC_COUNTY_POLYGON,
  OC_BOUNDS,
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
  signedCoastDistanceKm,
  worldToLatLng,
} from "./data/terrain.ts";
import { OC_CITIES } from "./data/cities.ts";
import { OC_CITY_BOUNDARIES, findCityBoundaryAt } from "./data/cityBoundaries.ts";
import { OC_MAJOR_STREETS, OC_OSM_FREEWAYS } from "./data/streets.ts";
import { OC_ZIPS, nearestPlace } from "./data/zips.ts";
import { cloudDeckAt, interpolateWeatherAt } from "./data/weather.ts";
import {
  BEACH,
  DARK_MAP,
  PILLAR_STOPS,
  darkMapColor,
  depthColor,
  elevationColor,
  hexRgb,
  populationColor,
  radarColor,
  sampleRamp,
  srgbToLinear,
  topoColor,
} from "./palette.ts";
import { COAST_VIEW_KM, coastCamera, fitCamera, nearPlane, type Vec3 } from "./framing.ts";
import type { Rect } from "./stageKit.ts";
import { easeRoadFt, gradeRoadFt, gridElevationFt, gridSlopes, hillShade, rayToGround } from "./relief.ts";
import { centerLine, drawnOnce, roundedLine, routeSign, steppedLine, type FlatPoint, type RouteSign } from "./lines.ts";
import { addLandLines } from "./contours.ts";
import { patchSeaShader } from "./seaPattern.ts";
import { pierMesh, placePiers } from "./piers.ts";
import { runToSurf, shoreDistances } from "./shore.ts";
import { CASING_SHARE, CLOSE_LINE_WIDTH, LINE_LIFT, RIVER_RADIUS, ROAD_RADIUS, clearBedFt, lineTube, slimWithZoom } from "./lineTubes.ts";
import { detailStrength } from "./landDetail.ts";
import { dryFoot, spotsAlong, standsBetween, towerWidth } from "./towers.ts";
import { OC_LAKES, lakeAt, lakeShapes } from "./lakes.ts";
import { HARBOR_GROUND_FT, OC_HARBORS, harborAt, harborShapes, placeById, type HarborShape } from "./harbors.ts";
import { WindStreaks, createFogSheets } from "./weatherFx.ts";
import { windToward } from "./wind.ts";
import { clearOfCards, declutterLabels, placeRovingLabels, type LabelBox } from "./declutter.ts";
import {
  createSoftCloudTexture,
  createWaterAlbedoTexture,
  createWaterNormalTexture,
  seededRand,
} from "./surfaceTextures.ts";

export interface OcMapStageCallbacks {
  onSelect?: (entity: SelectedMapEntity) => void;
  onProbe?: (probe: TerrainProbeResult | null) => void;
  onHoverEntity?: (entity: SelectedMapEntity) => void;
  onContextLost?: (lost: boolean) => void;
  /** The view got a new width: at the start and on every resize. */
  onViewWidth?: (width: number) => void;
  /** The part of the view the page's cards leave free, in pixels. Asked for whenever a preset is framed. */
  freeRect?: () => Rect | null;
}

export interface OcMapStageOptions {
  container: HTMLElement;
  layers: OcMapLayerState;
  weather: WeatherSnapshot;
  selected: SelectedMapEntity;
  callbacks?: OcMapStageCallbacks;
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
  /** The drawn ground under the tower; the listed height can be the top of a canyon road. */
  groundFt: number;
  population: number;
  densityPerSqMi: number;
  /** Where it is drawn: the place itself, or the nearest dry ground when its foot would stand in water. */
  worldX: number;
  worldZ: number;
  /** Its radius at the foot, at full width. */
  radius: number;
  /** Its own see-through share, times `fade`: 1 normally, FADED while it stands before the chosen place. */
  opacity: number;
  fade: number;
  covers: boolean;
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
  samples: Array<{ x: number; z: number; elevFt: number }>;
  radius: number;
  /** Freeways only: the dark edge around the road. */
  casing: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial> | null;
}

/** Thin lines lying on the land, all in one buffer: two points for each piece, and the height of each point. */
interface DrapedLines {
  position: THREE.BufferAttribute;
  elevFt: Float32Array;
}

/** The thick bright line round one city. */
interface CityOutline {
  mesh: LineSegments2;
  id: string | null;
}

/** One name of a freeway, and the places along the drawn road it may stand. */
interface RoadNameRecord {
  road: PolylineRecord;
  sprite: THREE.Sprite;
  spots: Array<{ x: number; z: number; elevFt: number }>;
  along: number[];
  /** The place it has now; -1 until one has been free. */
  at: number;
  shown: boolean;
  hiddenSec: number;
}

interface CloudClusterRecord {
  station: WeatherStationReading;
  group: THREE.Group;
  anchorX: number;
  anchorZ: number;
  baseOffsetY: number;
  driftPhase: number;
  windDx: number;
  windDz: number;
  windSpeedWorld: number;
  sprites: THREE.Sprite[];
}

interface RainDropState {
  stationIdx: number;
  /** Where this drop lands, and the drawn ground there. Read once: a drop falls to the same spot every time. */
  landX: number;
  landZ: number;
  groundFt: number;
  y: number;
  speed: number;
  length: number;
  /** Sideways drift for every unit of height. */
  slantX: number;
  slantZ: number;
  topY: number;
  bottomY: number;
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

const RAIN_COUNT = 3600;
/** Labels are drawn at 22 and 17 px type, then shown at this scale: 14.5 and 11.2 px on screen. */
const LABEL_SCALE = 0.66;
/** The relief modes name the biggest cities only; the dark map names every place that has room. */
const CITY_LABELS = 9;
const RELIEF_NAME_PX = 13;
/** On the dark map only cities this big come before the freeway signs; smaller names take the room the signs leave. */
const MAJOR_CITY = 135000;
/** Freeway signs, in pixels on screen. */
const SIGN_HEIGHT = 24;
const SIGN_TYPE_PX = 12;
/** A road longer than this has a name on each half. */
const TWO_NAMES_KM = 40;
/** A freeway name comes and goes over this long. */
const NAME_FADE_SEC = 0.15;
/** Places tried for each name, spread along its stretch of road. */
const ROAD_NAME_SPOTS = 17;
/** Gap between a tower's top and the selected place's label. */
const LABEL_GAP = 0.9;
/** Station rates adding up to this many inches an hour use every drop; a drizzle uses its share. */
const FULL_RAIN = 2.4;
/** Roads and rivers read the drawn ground this often, under one grid cell, so they follow it between bends. */
const LINE_STEP_UNITS = 0.32;
/** A corner's curve starts and ends within this of the bend, and moves the bend itself by no more than the second. */
const CORNER_REACH_KM = 0.4;
const CORNER_SHIFT_KM = 0.13;
/** A rounded river may stand this far above its bed; past that the corner stays sharp. */
const BANK_CLIMB_FT = 15;
const RAIN_SPREAD = 8.5;
/** Two lines of one street closer than this are the two sides of the same road. */
const SAME_STREET_KM = 0.055;
/** Points of a freeway's pieces closer than this are one point of its middle line. */
const SAME_ROAD_KM = 0.25;
/** City lines ride this far over the roads and rivers they often follow, as a share of a road's half width. */
const BORDER_OVER_ROAD = 1.25;
/** How strongly streets show in the full-county view and at the closest zoom. */
const PRIMARY_STREET = { color: 0xfff3d6, far: 0.4, near: 0.9 };
const SECONDARY_STREET = { color: 0xd9d2c3, far: 0, near: 0.7 };
/** The smaller streets are all there once the camera has come this share of the way in. */
const SECONDARY_IN_BY = 0.6;
/** The dark map's lines already are its quiet slate blue, so they may be firmer. */
const DARK_STREETS = { primary: { far: 0.8, near: 1 }, secondary: { far: 0.45, near: 1 } };
const BORDER_COLOR = 0xe25cf5;
/** City borders, then the softer borders of the communities. */
const BORDER_OPACITY = [0.85, 0.4] as const;
const DARK_BORDER_OPACITY = [0.34, 0.16] as const;
/** The dark map's freeways are this many pixels wide from middle to edge, far off and at the closest zoom. */
const DARK_ROAD_HALF_PX = { far: 1.4, near: 3 };
/** Straight down, but for the hair's breadth that tells the camera which way is north. */
const NORTH_UP = { x: 0, y: 92, z: 0.01 };
/** The ground kept in view around a place flown to on the north-up map, in world units. */
const NORTH_UP_REACH = 11;
const HOVER_OUTLINE = 0xffffff;
const SELECTED_OUTLINE = 0xfacc15;
/** What is left of a tower that stands before the chosen place, and how fast it gets there. */
const FADED = 0.25;
const FADE_PER_SEC = 7;
/** A tower fades once it comes this close to the line of sight, and comes back once it is further off than the second. */
const COVER_NEAR = 0.15;
const COVER_CLEAR = 0.6;
/** The longer side of a world unit on the ground. */
const KM_PER_UNIT = 0.5546;
const SKIRT_BOTTOM_Y = -2.4;
const WATER_LEVEL_Y = -0.05;
/** Harbor water lies this far above its flat ground: too little to see, enough for the two not to flicker. */
const HARBOR_LIFT_Y = 0.035;
const GRID_RES = 256;
/** The height scale the baked hill shading is worked out for; it does not change with the height slider. */
const SHADE_EXAGGERATION = 2.4;
const FT_TO_M = 0.3048;

const flatLine = (line: readonly (readonly [number, number])[]): FlatPoint[] => line.map(([lat, lng]) => latLngToWorld(lat, lng));

/** Which end of a road (its first or last point, as the hand-drawn list runs) is its junction with which other road. */
const ROAD_JOINS: ReadonlyArray<readonly [string, "first" | "last", string]> = [
  ["i-405", "last", "i-5"], ["sr-55", "first", "sr-91"], ["sr-22", "first", "i-405"], ["sr-22", "last", "sr-55"], ["sr-57", "last", "sr-22"],
  ["sr-73", "first", "i-405"], ["sr-73", "last", "i-5"], ["sr-241", "first", "sr-91"], ["sr-133", "first", "pch-sr1"], ["sr-133", "last", "sr-241"],
  ["sr-261", "first", "i-5"], ["sr-261", "last", "sr-241"], ["pch-sr1", "last", "i-5"],
];
/** This near the road it joins, a road is already there: mapped ramps and shared stretches past that point are left out. */
const JOINED_KM = 0.15;
/** The mapped Coast Highway stops at Dana Point: the hand-drawn one takes it on to the I-5. */
const FINISHED_BY_HAND = "pch-sr1";

const apart = (a: FlatPoint, b: FlatPoint) => Math.hypot(a.x - b.x, a.z - b.z);

function nearestOn(line: readonly FlatPoint[], p: FlatPoint): FlatPoint {
  let best = line[0]!;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const len2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
    const u = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / len2, 0, 1);
    const at = { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
    if (apart(at, p) < apart(best, p)) best = at;
  }
  return best;
}

/** Every freeway's OpenStreetMap route as one line on the map, running the way the hand-drawn one does, its ends joined to the roads they meet. */
function mappedRoutes(): Map<string, FlatPoint[]> {
  const routes = new Map<string, FlatPoint[]>();
  for (const road of OC_OSM_FREEWAYS) {
    const line = centerLine(road.segments.map(flatLine), SAME_ROAD_KM / KM_PER_UNIT).filter(
      (p) => Math.abs(p.x) <= OC_WORLD_WIDTH / 2 && Math.abs(p.z) <= OC_WORLD_DEPTH / 2,
    );
    if (line.length < 2) continue;
    const hand = OC_FREEWAYS.find((f) => f.id === road.id)?.points.map((p) => latLngToWorld(p.lat, p.lng));
    if (hand && apart(line[0]!, hand[0]!) > apart(line[line.length - 1]!, hand[0]!)) line.reverse();
    if (hand && road.id === FINISHED_BY_HAND) {
      const end = line[line.length - 1]!;
      const nearest = hand.reduce((best, p, i) => (apart(p, end) < apart(hand[best]!, end) ? i : best), 0);
      line.push(...hand.slice(nearest + 1));
    }
    routes.set(road.id, line);
  }
  for (const [id, end, to] of ROAD_JOINS) {
    const line = routes.get(id);
    const other = routes.get(to);
    if (!line || !other) continue;
    if (end === "last") line.reverse();
    const there = line.findLastIndex((p) => apart(nearestOn(other, p), p) * KM_PER_UNIT < JOINED_KM);
    if (there >= 0) line.splice(0, there + 1);
    // A last ramp that doubles back is no part of the road.
    const doublesBack = () => {
      const [a, b, spot] = [line[0]!, line[1]!, nearestOn(other, line[0]!)];
      return (a.x - spot.x) * (b.x - a.x) + (a.z - spot.z) * (b.z - a.z) < 0;
    };
    while (line.length > 2 && doublesBack()) line.shift();
    line.unshift(nearestOn(other, line[0]!));
    if (end === "last") line.reverse();
  }
  return routes;
}

/**
 * Every freeway along its real route. The hand-drawn list (up to 3 km off between its few points) gives only names and colours,
 * and leaves out I-605 and SR-74.
 */
function drawnFreeways(): OcPolylineFeature[] {
  const routes = mappedRoutes();
  const mapped = (id: string) => routes.get(id)?.map((p) => worldToLatLng(p.x, p.z));
  return [
    ...OC_FREEWAYS.map((road) => ({ ...road, points: mapped(road.id) ?? road.points })),
    ...OC_OSM_FREEWAYS.filter((road) => !OC_FREEWAYS.some((f) => f.id === road.id)).map((road) => ({
      id: road.id,
      name: road.name,
      kind: "freeway" as const,
      label: road.label ?? road.name,
      color: road.color ?? "#fbbf24",
      points: mapped(road.id) ?? [],
    })),
  ];
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function entityKey(entity: SelectedMapEntity): string | null {
  if (!entity) return null;
  if (entity.kind === "city") return `city:${entity.id}`;
  if (entity.kind === "zip") return `zip:${entity.zip}`;
  return `landmark:${entity.id}`;
}

function stationWeatherText(st: WeatherStationReading): string {
  return st.isRaining
    ? `${Math.round(st.tempF)}°F · ${st.rainInPerHr.toFixed(2)}"/hr`
    : `${Math.round(st.tempF)}°F · ${Math.round(st.windMph)} mph ${st.windDirLabel}`;
}

function formatCompactPop(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `${Math.round(value / 1000).toLocaleString("en-US")}k`;
  return Math.round(value).toLocaleString("en-US");
}

function createPillSprite(
  title: string,
  subtitle: string | undefined,
  accentHex: string,
  bgColor = "rgba(8, 13, 24, 0.88)",
  scale = LABEL_SCALE,
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const dpr = 2;
  const padX = 16;
  const padY = 9;
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  const titleFont = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  const subFont = "600 17px ui-monospace, SFMono-Regular, Menlo, monospace";

  let textW = 60;
  if (mctx) {
    textW = 0;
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

  return labelSprite(canvas, logicalW * scale, logicalH * scale, (subtitle ? 17 : 22) * scale);
}

/** A drawn label as a sprite `w` by `h` pixels on screen. `typePx` is its smallest type. */
function labelSprite(canvas: HTMLCanvasElement, w: number, h: number, typePx: number): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // The same size on screen however far away; declutterPills sets that size.
    sizeAttenuation: false,
  });
  const sprite = new THREE.Sprite(material);
  // Stands on its anchor, so the label never covers the thing it names.
  sprite.center.set(0.5, 0);
  sprite.userData.px = { w, h };
  sprite.userData.typePx = typePx;
  sprite.renderOrder = 30;
  return { sprite, texture };
}

const LABEL_FONT = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

/** An empty label canvas of `w` by `h` screen pixels, drawn at twice the screen's own sharpness. */
function labelCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const sharp = Math.min(window.devicePixelRatio || 1, 2) * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * sharp);
  canvas.height = Math.ceil(h * sharp);
  const ctx = canvas.getContext("2d");
  ctx?.scale(canvas.width / w, canvas.height / h);
  return { canvas, ctx };
}

/** White type with a dark halo and no box. Its true colours: no film look, no haze. */
function createHaloSprite(lines: readonly string[], typePx: number, weight: number, color: string): THREE.Sprite {
  const font = `${weight} ${typePx}px ${LABEL_FONT}`;
  const measure = document.createElement("canvas").getContext("2d");
  if (measure) measure.font = font;
  const textW = Math.max(...lines.map((line) => measure?.measureText(line).width ?? line.length * typePx * 0.55));
  const halo = 2.5;
  const lineH = Math.round(typePx * 1.12);
  const w = Math.ceil(textW + halo * 2 + 2);
  const h = Math.ceil(lineH * lines.length + halo * 2);
  const { canvas, ctx } = labelCanvas(w, h);
  if (ctx) {
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = halo * 2;
    ctx.strokeStyle = "rgba(6, 13, 25, 0.88)";
    ctx.fillStyle = color;
    const at = (i: number) => halo + lineH * (i + 0.5) + 0.5;
    lines.forEach((line, i) => ctx.strokeText(line, w / 2, at(i)));
    lines.forEach((line, i) => ctx.fillText(line, w / 2, at(i)));
  }
  const { sprite } = labelSprite(canvas, w, h, typePx);
  sprite.material.toneMapped = false;
  sprite.material.fog = false;
  return sprite;
}

/** The outline of an Interstate shield, filling the box at x, y. */
function shieldPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const X = (u: number) => x + u * w;
  const Y = (v: number) => y + v * h;
  ctx.beginPath();
  ctx.moveTo(X(0.14), Y(0));
  ctx.quadraticCurveTo(X(0.32), Y(0.11), X(0.5), Y(0.03));
  ctx.quadraticCurveTo(X(0.68), Y(0.11), X(0.86), Y(0));
  ctx.bezierCurveTo(X(0.97), Y(0.14), X(1.02), Y(0.34), X(0.98), Y(0.52));
  ctx.bezierCurveTo(X(0.93), Y(0.76), X(0.72), Y(0.9), X(0.5), Y(1));
  ctx.bezierCurveTo(X(0.28), Y(0.9), X(0.07), Y(0.76), X(0.02), Y(0.52));
  ctx.bezierCurveTo(X(-0.02), Y(0.34), X(0.03), Y(0.14), X(0.14), Y(0));
  ctx.closePath();
}

function createSignSprite(sign: RouteSign): THREE.Sprite {
  const h = SIGN_HEIGHT;
  const interstate = sign.kind === "interstate";
  const w = interstate ? 20 + sign.number.length * 5 : 14 + sign.number.length * 5.5;
  const { canvas, ctx } = labelCanvas(w, h);
  if (ctx) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${SIGN_TYPE_PX}px ${LABEL_FONT}`;
    if (interstate) {
      shieldPath(ctx, 0.5, 0.5, w - 1, h - 1);
      ctx.fillStyle = "#e8edf6";
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "#0a1322";
      ctx.stroke();
      ctx.save();
      shieldPath(ctx, 2, 2, w - 4, h - 4);
      ctx.clip();
      ctx.fillStyle = "#2f62b5";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#c23b42";
      ctx.fillRect(0, 0, w, h * 0.29);
      ctx.fillStyle = "#e8edf6";
      ctx.fillRect(0, h * 0.29, w, 1);
      ctx.restore();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(sign.number, w / 2, h * 0.57);
    } else {
      const top = 2.5;
      const r = (h - top * 2) / 2 - 1;
      ctx.beginPath();
      ctx.moveTo(1 + r, top);
      ctx.arcTo(w - 1, top, w - 1, h - top, r);
      ctx.arcTo(w - 1, h - top, 1, h - top, r);
      ctx.arcTo(1, h - top, 1, top, r);
      ctx.arcTo(1, top, w - 1, top, r);
      ctx.closePath();
      ctx.fillStyle = "#c6ccd6";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#5d6a7e";
      ctx.stroke();
      ctx.fillStyle = "#1a2332";
      ctx.fillText(sign.number, w / 2, h / 2 + 0.5);
    }
  }
  const { sprite } = labelSprite(canvas, w, h, SIGN_TYPE_PX);
  sprite.material.toneMapped = false;
  sprite.material.fog = false;
  // A sign lies on its road, not above it.
  sprite.center.set(0.5, 0.5);
  return sprite;
}

/** A long name on two lines of about the same length. */
function nameLines(name: string): string[] {
  if (name.length <= 13) return [name];
  const words = name.split(" ");
  let best = [name];
  let longest = name.length;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const most = Math.max(...pair.map((p) => p.length));
    if (most < longest) [best, longest] = [pair, most];
  }
  return best;
}

/** Bigger cities have bigger names. */
function createCityName(city: OcCity): THREE.Sprite {
  const lines = nameLines(city.name);
  if (city.kind !== "city") return createHaloSprite(lines, 11.5, 500, "#c3cede");
  if (city.population >= MAJOR_CITY) return createHaloSprite(lines, 17, 600, "#ffffff");
  return city.population >= 60000 ? createHaloSprite(lines, 14.5, 500, "#f6f8fc") : createHaloSprite(lines, 13, 500, "#e9eef6");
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
  private readonly haze = new THREE.FogExp2(0x070b14, 0.0028);
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  /** The page's cards lying over the map, and where they are in the view: measured when one changes size, not every frame. */
  private cards: readonly HTMLElement[] = [];
  private cardRects: Rect[] = [];
  private cardObserver: ResizeObserver | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly grid: TerrainGrid;
  /** Slope and hill shading of every grid point; the plane's vertices are in the grid's own order. */
  private readonly slopes: Float32Array;
  private readonly shade: Float32Array;
  private readonly terrainGeo: THREE.PlaneGeometry;
  private readonly terrainMat: THREE.MeshStandardMaterial;
  /** 1 draws the contour lines, 0 leaves them out: the switch only turns this over. */
  private readonly contoursOn = { value: 1 };
  /** The same for the county line: on in every view but the rain radar. */
  private readonly countyOn = { value: 1 };
  /** How much of the close-up light and shade shows: 0 in the full-county view. */
  private readonly detailOn = { value: 0 };
  /** How wide roads and rivers are drawn, as a share of their full-county width: one number for all of them. */
  private readonly lineWidth = { value: 1 };
  /** 1 for the dark map, 0 for every other colouring. */
  private readonly darkOn = { value: 0 };
  /** The dark map's own line width: its roads keep about the same width on screen at any zoom. */
  private readonly darkLineWidth = { value: 1 };
  /** The dark map is drawn flat, in exactly its own colours: no lights, no film look. */
  private readonly darkMats = {
    land: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    water: new THREE.MeshBasicMaterial({ color: DARK_MAP.sea, toneMapped: false }),
    pier: new THREE.MeshBasicMaterial({ color: DARK_MAP.mainStreet, toneMapped: false }),
    road: new THREE.MeshBasicMaterial({ color: DARK_MAP.freeway, toneMapped: false }),
    casing: new THREE.MeshBasicMaterial({ color: DARK_MAP.casing, toneMapped: false, side: THREE.BackSide }),
    river: new THREE.MeshBasicMaterial({ color: DARK_MAP.river, toneMapped: false }),
  };
  /** Everything that wears another material on the dark map. */
  private readonly dressed: Array<{ mesh: THREE.Mesh; lit: THREE.Material; dark: THREE.Material }> = [];
  /** Drawn in the relief modes only. */
  private readonly litOnly: THREE.Object3D[] = [];
  /** The cities' border lines, then the communities'. */
  private readonly borderMats: THREE.LineBasicMaterial[] = [];
  private contoursFailed = false;
  /** The line shader could not be built: the land outside the county is dimmed point by point instead. */
  private plainLand = false;
  private seaFailed = false;
  private readonly terrainMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly skirtGeo: THREE.BufferGeometry;
  private readonly skirtMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly waterAlbedoTex: THREE.DataTexture;
  private readonly waterNormalTex: THREE.DataTexture;
  private readonly cloudSoftTex: THREE.DataTexture;

  private readonly harborGroup = new THREE.Group();
  private readonly pierGroup = new THREE.Group();
  private readonly piers = pierMesh();
  private readonly lakeGroup = new THREE.Group();
  private readonly freewayGroup = new THREE.Group();
  private readonly streetGroup = new THREE.Group();
  private readonly borderGroup = new THREE.Group();
  private readonly riverGroup = new THREE.Group();
  private readonly landmarkGroup = new THREE.Group();
  private readonly populationGroup = new THREE.Group();
  private readonly weatherCloudGroup = new THREE.Group();
  private readonly weatherBeaconGroup = new THREE.Group();
  private readonly rainGroup = new THREE.Group();
  private readonly fogGroup = new THREE.Group();
  private readonly windGroup = new THREE.Group();
  private windStreaks: WindStreaks | null = null;
  private readonly selectionGroup = new THREE.Group();

  private readonly freewayRecords: PolylineRecord[] = [];
  private readonly riverRecords: PolylineRecord[] = [];
  private readonly draped: DrapedLines[] = [];
  private readonly primaryStreets: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly secondaryStreets: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private borderLines!: DrapedLines;
  /** Each city's points in the one buffer all borders share: the first, and how many. */
  private readonly borderSpans = new Map<string, { start: number; count: number }>();
  private readonly hoverOutline: CityOutline;
  private readonly selectedOutline: CityOutline;
  private readonly landmarkRecords: LandmarkRecord[] = [];
  private pillarRecords: PillarRecord[] = [];
  private readonly cityLabelGroup = new THREE.Group();
  private readonly roadNameGroup = new THREE.Group();
  private readonly roadNames: RoadNameRecord[] = [];
  private namesPlacedSec = 0;
  private readonly cityLabels: Array<{ city: OcCity; sprite: THREE.Sprite; groundFt: number; size: { w: number; h: number; typePx: number } }> = [];
  private cloudRecords: CloudClusterRecord[] = [];
  private beaconRecords: BeaconRecord[] = [];

  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly rainPositions: Float32Array;
  private readonly rainColors: Float32Array;
  private rainDrops: RainDropState[] = [];
  /** The raining stations, in the order a drop's stationIdx counts them. */
  private rainStations: WeatherStationReading[] = [];
  private activeRainCount = 0;

  private readonly selectionRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly selectionHalo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private selectionSprite: THREE.Sprite | null = null;
  /** Enough to put the selection ring and label back on the ground at another height exaggeration. */
  private selectionAnchor: { elevationFt: number; minGroundY: number; labelY: number } | null = null;

  /** The spots of the chosen place that towers must not hide: one, or all along a harbor. */
  private focusSpots: Array<{ x: number; z: number }> = [];
  /** Flown to without being picked (a weather station's button): it comes first until the next pick or preset. */
  private flownTo: THREE.Vector3 | null = null;
  /** How far the camera stands off in the full-county view. */
  private fullCountyAway = 1;
  private towerScale = 1;

  private readonly popDensityGrid: Float32Array;

  private layers: OcMapLayerState;
  private weather: WeatherSnapshot;
  private selected: SelectedMapEntity;
  private hoveredKey: string | null = null;

  private currentExag: number;
  private targetExag: number;
  private cameraGoal: CameraGoal | null = null;
  /** The preset on show; null once the user has moved the camera or flown to a place. */
  private heldPreset: CameraPresetId | null = "top_down";
  /** The last preset asked for was the north-up map: flights stay straight overhead, and dragging moves the map. */
  private northUp = true;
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
    this.scene.fog = this.haze;

    this.camera = new THREE.PerspectiveCamera(42, width / height, nearPlane(0), 900);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = 0; // the north-up map looks straight down
    this.controls.minDistance = 14;
    this.controls.maxDistance = 420;
    this.controls.panSpeed = 0.9;
    this.controls.rotateSpeed = 0.72;
    this.controls.addEventListener("start", this.handleControlStart);

    this.setupLightingAndBackdrop();

    // Build terrain grid & cached world/latLng lookups
    this.grid = buildTerrainGrid(GRID_RES, GRID_RES);
    this.terrainGeo = new THREE.PlaneGeometry(
      OC_WORLD_WIDTH,
      OC_WORLD_DEPTH,
      this.grid.resX - 1,
      this.grid.resZ - 1,
    );
    this.terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = this.terrainGeo.getAttribute("position");
    const vertCount = posAttr.count;
    this.slopes = gridSlopes(this.grid);
    this.shade = hillShade(this.slopes, elevationFtToWorldY(1, SHADE_EXAGGERATION));

    const colorArray = new Float32Array(vertCount * 3);
    this.terrainGeo.setAttribute("color", new THREE.BufferAttribute(colorArray, 3));

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
      flatShading: false,
    });
    // The grid's own heights, so stretching the land does not move the lines. The shade dims them like the land under them.
    this.terrainGeo.setAttribute("heightFt", new THREE.BufferAttribute(Float32Array.from(this.grid.elevationsFt), 1));
    const { coastKm, countyKm } = shoreDistances(this.grid);
    this.terrainGeo.setAttribute("coastKm", new THREE.BufferAttribute(coastKm, 1));
    this.terrainGeo.setAttribute("countyKm", new THREE.BufferAttribute(countyKm, 1));
    this.terrainGeo.setAttribute("lineShade", new THREE.BufferAttribute(this.shade.slice(), 1));
    const grade = new Float32Array(vertCount);
    for (let i = 0; i < vertCount; i++) grade[i] = Math.hypot(this.slopes[i * 2]!, this.slopes[i * 2 + 1]!) / (KM_PER_UNIT * 3280.84);
    this.terrainGeo.setAttribute("grade", new THREE.BufferAttribute(grade, 1));
    this.contoursOn.value = this.layers.showContours ? 1 : 0;
    this.countyOn.value = this.layers.shadingMode === "weather_radar" ? 0 : 1;
    const landSwitches = { contours: this.contoursOn, county: this.countyOn, detail: this.detailOn, dark: this.darkOn };
    addLandLines(this.terrainMat, landSwitches);
    addLandLines(this.darkMats.land, landSwitches);
    this.guardContourShader();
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
      roughness: 0.42,
      metalness: 0.2,
      transparent: true,
      vertexColors: true,
    });
    this.waterMat.onBeforeCompile = (shader) => {
      patchSeaShader(shader, THREE.ShaderChunk);
    };
    this.waterMat.customProgramCacheKey = () => "oc-sea";
    const oceanGeo = this.buildWaterGeometry();
    const oceanMesh = new THREE.Mesh(oceanGeo, this.waterMat);
    oceanMesh.position.y = WATER_LEVEL_Y;
    this.scene.add(oceanMesh);
    this.litOnly.push(oceanMesh); // the dark map's sea is the land shader's own flat colour

    this.initHarbors();
    this.pierGroup.add(this.piers);
    this.scene.add(this.harborGroup, this.lakeGroup, this.pierGroup);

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
    this.litOnly.push(frameGrid);

    // Add feature layer groups
    this.scene.add(this.streetGroup);
    this.scene.add(this.freewayGroup);
    this.scene.add(this.riverGroup);
    this.scene.add(this.borderGroup);
    this.scene.add(this.landmarkGroup);
    this.scene.add(this.populationGroup);
    this.scene.add(this.cityLabelGroup);
    this.scene.add(this.roadNameGroup);
    this.scene.add(this.weatherCloudGroup);
    this.scene.add(this.rainGroup);
    this.scene.add(this.fogGroup);
    this.scene.add(this.windGroup);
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
    this.rainColors = new Float32Array(RAIN_COUNT * 2 * 4);
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(this.rainPositions, 3),
    );
    this.rainGeo.setAttribute("color", new THREE.BufferAttribute(this.rainColors, 4));
    this.rainMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainGroup.add(this.rainLines);

    // Build initial geometry & overlays
    this.initPolylineRecords(drawnFreeways(), this.freewayRecords, this.freewayGroup, ROAD_RADIUS, true);
    this.initPolylineRecords(OC_RIVERS, this.riverRecords, this.riverGroup, RIVER_RADIUS, false);
    this.primaryStreets = this.initStreets("primary", PRIMARY_STREET.color);
    this.secondaryStreets = this.initStreets("secondary", SECONDARY_STREET.color);
    this.initCityBorders();
    this.hoverOutline = this.initOutline(HOVER_OUTLINE, 2.5);
    this.selectedOutline = this.initOutline(SELECTED_OUTLINE, 3);
    this.initLandmarks();
    this.initCityLabels();
    this.initRoadNames();
    this.dressForDark();

    this.updateTerrainGeometry();
    this.updateTerrainColors();
    this.rebuildPolylineGeometries(this.freewayRecords);
    this.rebuildPolylineGeometries(this.riverRecords);
    this.moveDrapedLines();
    this.repositionLandmarks();
    this.rebuildPopulationPillars();
    this.rebuildWeatherOverlays();
    this.applyVisibilityFlags();
    this.updateSelectionVisuals();

    // Start on the north-up map; the full-county distance is what every zoom is measured by.
    this.callbacks.onViewWidth?.(width);
    this.computePresetGoal("full_county");
    this.setNorthUp(true);
    this.placeCamera(this.computePresetGoal("top_down"));

    // Pointer, WebGL context-loss & Resize bindings
    this.renderer.domElement.addEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.addEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.addEventListener("pointerup", this.handlePointerUp);
    this.renderer.domElement.addEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.addEventListener("webglcontextlost", this.handleContextLost, false);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    // Paint initial frame synchronously so the canvas is never pitch-black before first rAF
    this.updateTowers(1);
    this.declutterPills();
    this.fadeRoadNames(1);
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

    if (prev.shadingMode !== layers.shadingMode) {
      this.needsTerrainColorsUpdate = true;
      this.applyTheme();
    }
    this.contoursOn.value = layers.showContours ? 1 : 0;
    this.countyOn.value = layers.shadingMode === "weather_radar" ? 0 : 1;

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
      prev.showStreets !== layers.showStreets ||
      prev.showCityBoundaries !== layers.showCityBoundaries ||
      prev.showRivers !== layers.showRivers ||
      prev.showPeaks !== layers.showPeaks
    ) {
      this.applyVisibilityFlags();
    }
    if (prev.showWeatherBeacons !== layers.showWeatherBeacons) this.updateSelectionVisuals();
  }

  public setWeather(weather: WeatherSnapshot): void {
    this.weather = weather;
    this.rebuildWeatherOverlays();
    this.updateSelectionVisuals();
    if (this.layers.shadingMode === "weather_radar") {
      this.needsTerrainColorsUpdate = true;
    }
    this.applyVisibilityFlags();
  }

  public setSelected(selected: SelectedMapEntity): void {
    this.selected = selected;
    this.flownTo = null;
    this.updateSelectionVisuals();
  }

  public focusCamera(preset: CameraPresetId): void {
    this.heldPreset = preset;
    this.flownTo = null;
    this.setNorthUp(preset === "top_down");
    this.cameraGoal = this.computePresetGoal(preset);
  }

  /** On the north-up map a drag moves the map and a right-drag tilts it; in 3D it is the other way round. */
  private setNorthUp(on: boolean): void {
    this.northUp = on;
    const { ROTATE, PAN, DOLLY } = THREE.MOUSE;
    this.controls.mouseButtons = { LEFT: on ? PAN : ROTATE, MIDDLE: DOLLY, RIGHT: on ? ROTATE : PAN };
    this.controls.touches = { ONE: on ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  }

  private get dark(): boolean {
    return this.layers.shadingMode === "dark_map";
  }

  private dressForDark(): void {
    const { land, water, pier, road, casing, river } = this.darkMats;
    for (const mat of [road, casing, river]) slimWithZoom(mat, this.darkLineWidth);
    const dress = (mesh: THREE.Mesh, dark: THREE.Material) => this.dressed.push({ mesh, lit: mesh.material as THREE.Material, dark });
    dress(this.terrainMesh, land);
    dress(this.piers, pier);
    for (const mesh of [...this.harborGroup.children, ...this.lakeGroup.children]) dress(mesh as THREE.Mesh, water);
    for (const rec of this.freewayRecords) {
      dress(rec.tube, road);
      if (rec.casing) dress(rec.casing, casing);
    }
    for (const rec of this.riverRecords) dress(rec.tube, river);
    this.applyTheme();
  }

  /** Changes everything but the land's own colours between the dark map and the lit relief modes. */
  private applyTheme(): void {
    const dark = this.dark;
    this.darkOn.value = dark ? 1 : 0;
    for (const d of this.dressed) d.mesh.material = dark ? d.dark : d.lit;
    for (const o of this.litOnly) o.visible = !dark;
    this.scene.fog = dark ? null : this.haze;
    (this.scene.background as THREE.Color).set(dark ? DARK_MAP.backdrop : 0x070b14);
    this.primaryStreets.material.color.set(dark ? DARK_MAP.mainStreet : PRIMARY_STREET.color);
    this.secondaryStreets.material.color.set(dark ? DARK_MAP.smallStreet : SECONDARY_STREET.color);
    // Pins, towers and weather share the view in the relief modes: the big names give up some room.
    for (const { sprite, size } of this.cityLabels) {
      const k = dark ? 1 : Math.min(1, RELIEF_NAME_PX / size.typePx);
      sprite.userData.px = { w: size.w * k, h: size.h * k };
      sprite.userData.typePx = size.typePx * k;
    }
    this.borderMats.forEach((mat, i) => {
      mat.color.set(dark ? DARK_MAP.border : BORDER_COLOR);
      mat.opacity = (dark ? DARK_BORDER_OPACITY : BORDER_OPACITY)[i]!;
    });
  }

  /** The cards over the map changed size: glide to the new framing, unless the user has moved the camera. */
  public refit(): void {
    if (this.heldPreset) this.cameraGoal = this.computePresetGoal(this.heldPreset);
  }

  /** The cards lying over the map: place names keep clear of them. Call again when a card comes, goes or moves. */
  public setCards(cards: readonly HTMLElement[]): void {
    if (this.disposed) return;
    this.cards = cards;
    this.cardObserver ??= new ResizeObserver(() => this.measureCards());
    this.cardObserver.disconnect();
    for (const card of cards) this.cardObserver.observe(card);
    this.measureCards();
  }

  private measureCards(): void {
    if (this.disposed) return;
    const view = this.renderer.domElement.getBoundingClientRect();
    this.cardRects = this.cards
      .map((card) => card.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ x: r.left - view.left, y: r.top - view.top, w: r.width, h: r.height }));
  }

  public flyToLatLng(lat: number, lng: number, elevFt?: number): void {
    this.heldPreset = null;
    const w = latLngToWorld(lat, lng);
    const e = elevFt ?? sampleElevationFt(lat, lng);
    const targetY = Math.max(0.25, elevationFtToWorldY(e, this.targetExag)) + 0.6;
    const target = new THREE.Vector3(w.x, targetY, w.z);
    const ring = this.selectionRing;
    const picked = ring.visible && Math.hypot(ring.position.x - w.x, ring.position.z - w.z) < 1;
    this.flownTo = picked ? null : new THREE.Vector3(w.x, targetY - 0.5, w.z);
    if (this.northUp) {
      this.cameraGoal = this.fitted(this.discAround(lat, lng, targetY, NORTH_UP_REACH), NORTH_UP);
      return;
    }
    if (signedCoastDistanceKm(lat, lng) < COAST_VIEW_KM) {
      const view = { w: this.lastRenderW, h: this.lastRenderH };
      const seaAt = (x: number, z: number) => {
        const at = worldToLatLng(x, z);
        return isOcean(at.lat, at.lng);
      };
      const goal = coastCamera(target, { x: -19, y: 18, z: 22 }, this.camera.fov, view, this.callbacks.freeRect?.() ?? null, seaAt);
      this.cameraGoal = {
        position: new THREE.Vector3(goal.position.x, goal.position.y, goal.position.z),
        target: new THREE.Vector3(goal.target.x, goal.target.y, goal.target.z),
      };
      return;
    }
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
    this.callbacks.onViewWidth?.(width);
    // Cards pinned to the right or bottom moved with the edge.
    this.measureCards();
    this.computePresetGoal("full_county"); // the full-county distance is another in another shape of view
    if (this.heldPreset) {
      const goal = this.computePresetGoal(this.heldPreset);
      // Mid-flight, only the destination changes.
      if (this.cameraGoal) this.cameraGoal = goal;
      else this.placeCamera(goal);
    }
    this.declutterPills();
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    this.resizeObserver.disconnect();
    this.cardObserver?.disconnect();
    this.cardObserver = null;
    this.cards = [];
    this.controls.removeEventListener("start", this.handleControlStart);
    this.controls.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointermove", this.handlePointerMove);
    dom.removeEventListener("pointerup", this.handlePointerUp);
    dom.removeEventListener("pointerleave", this.handlePointerLeave);
    dom.removeEventListener("webglcontextlost", this.handleContextLost);
    dom.removeEventListener("webglcontextrestored", this.handleContextRestored);

    // Back in their own materials, so each is freed with its mesh; the dark ones are shared.
    for (const d of this.dressed) d.mesh.material = d.lit;
    for (const mat of Object.values(this.darkMats)) mat.dispose();

    this.clearSelectionSprite();
    this.clearGroupChildren(this.populationGroup);
    this.clearGroupChildren(this.weatherCloudGroup);
    this.clearGroupChildren(this.weatherBeaconGroup);
    this.clearGroupChildren(this.fogGroup);
    this.clearGroupChildren(this.windGroup);
    this.windStreaks = null;
    this.clearGroupChildren(this.freewayGroup);
    this.clearGroupChildren(this.streetGroup);
    this.clearGroupChildren(this.borderGroup);
    this.clearGroupChildren(this.riverGroup);
    this.clearGroupChildren(this.landmarkGroup);
    this.clearGroupChildren(this.cityLabelGroup);
    this.clearGroupChildren(this.roadNameGroup);
    this.clearGroupChildren(this.pierGroup);

    disposeObjectResources(this.scene);
    this.waterAlbedoTex.dispose();
    this.waterNormalTex.dispose();
    this.cloudSoftTex.dispose();

    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }

  /** The sea's surface: clear over the shallows so the bright sea bed shows, closing up as the bottom drops away. */
  private buildWaterGeometry(): THREE.PlaneGeometry {
    const geo = new THREE.PlaneGeometry(OC_WORLD_WIDTH, OC_WORLD_DEPTH, 160, 160);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position");
    const colors = new Float32Array(pos.count * 4).fill(1);
    for (let i = 0; i < pos.count; i++) {
      const depthFt = Math.max(0, -this.groundFtAt(pos.getX(i), pos.getZ(i)));
      // Quite clear at the very edge: the surf lies half in and half out of the water, and must not change colour there.
      colors[i * 4 + 3] = lerp(0.12, 0.72, Math.sqrt(clamp(depthFt / 300, 0, 1))) * clamp((depthFt - 18) / 25, 0, 1);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    return geo;
  }

  private initHarbors(): void {
    this.addWater(harborShapes(), this.harborGroup);
    this.addWater(lakeShapes(), this.lakeGroup);
    this.moveHarbors();
  }

  private addWater(shapes: readonly HarborShape[], group: THREE.Group): void {
    for (const { harbor, positions, colors } of shapes) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 4));
      const up = new Float32Array(positions.length);
      for (let i = 1; i < up.length; i += 3) up[i] = 1;
      geo.setAttribute("normal", new THREE.BufferAttribute(up, 3));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.42, metalness: 0.1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = harbor.id;
      mesh.renderOrder = 1; // after the open sea, which it covers at the harbor mouth
      group.add(mesh);
    }
  }

  private moveHarbors(): void {
    placePiers(this.piers, (x, z) => elevationFtToWorldY(this.groundFtAt(x, z), this.currentExag), WATER_LEVEL_Y);
    this.harborGroup.position.y = elevationFtToWorldY(HARBOR_GROUND_FT, this.currentExag) + HARBOR_LIFT_Y;
    this.lakeGroup.children.forEach((mesh, i) => {
      const { lat, lng } = OC_LAKES[i]!.line[1]!;
      const w = latLngToWorld(lat, lng);
      mesh.position.y = elevationFtToWorldY(this.groundFtAt(w.x, w.z), this.currentExag) + HARBOR_LIFT_Y;
    });
  }

  /** A graphics card that cannot build the line shader would draw no land at all: note it, and draw the next frame without lines. */
  private guardContourShader(): void {
    // The tests' stand-in renderer has no `debug`.
    const debug = this.renderer.debug as THREE.WebGLRenderer["debug"] | undefined;
    if (!debug) return;
    debug.onShaderError = (gl, program, _vertex, fragment) => {
      console.error("OC Map shader error:", gl.getProgramInfoLog(program), gl.getShaderInfoLog(fragment));
      if (gl.getShaderSource(fragment)?.includes("contourStrength")) this.contoursFailed = true;
      if (gl.getShaderSource(fragment)?.includes("secondWaveUv")) this.seaFailed = true;
    };
  }

  private dropContourLines(): void {
    this.contoursFailed = false;
    for (const mat of [this.terrainMat, this.darkMats.land]) {
      mat.onBeforeCompile = () => {};
      mat.customProgramCacheKey = () => "oc-land-plain";
      mat.needsUpdate = true;
    }
    this.plainLand = true;
    this.needsTerrainColorsUpdate = true;
  }

  private dropSeaPattern(): void {
    this.seaFailed = false;
    this.waterMat.onBeforeCompile = () => {};
    this.waterMat.customProgramCacheKey = () => "oc-sea-plain";
    this.waterMat.needsUpdate = true;
  }

  private setupLightingAndBackdrop(): void {
    const hemi = new THREE.HemisphereLight(0x9ec5fe, 0x2a3244, 1.7);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d4, 2.2);
    sun.position.set(-48, 78, 30);
    this.scene.add(sun);

    const oceanRim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    oceanRim.position.set(-72, 26, -18);
    this.scene.add(oceanRim);

    const backFill = new THREE.DirectionalLight(0x818cf8, 0.45);
    backFill.position.set(22, 34, -76);
    this.scene.add(backFill);
  }

  private buildPopulationHeatField(): Float32Array {
    const pos = this.terrainGeo.getAttribute("position");
    const count = pos.count;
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
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let sum = 0;
      for (let s = 0; s < sources.length; s++) {
        const src = sources[s];
        if (!src) continue;
        const dx = x - src.x;
        const dz = z - src.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 140) continue;
        sum += src.weight * Math.exp(-d2 / sigmaSq);
      }
      out[i] = clamp(Math.pow(sum * 0.48, 0.72), 0, 1);
    }
    return out;
  }

  /** Height of the drawn ground under a world point, whatever a place's listed height says. */
  private groundFtAt(x: number, z: number): number {
    return gridElevationFt(this.grid, x, z);
  }

  private updateTerrainGeometry(): void {
    const posAttr = this.terrainGeo.getAttribute("position");
    const normalAttr = this.terrainGeo.getAttribute("normal");
    const heights = this.grid.elevationsFt;
    const exag = this.currentExag;
    const landScale = elevationFtToWorldY(1, exag);
    const seaScale = -elevationFtToWorldY(-1, exag);
    for (let i = 0; i < heights.length; i++) {
      const ft = heights[i]!;
      posAttr.setY(i, elevationFtToWorldY(ft, exag));
      const k = ft >= 0 ? landScale : seaScale;
      const nx = -this.slopes[i * 2]! * k;
      const nz = -this.slopes[i * 2 + 1]! * k;
      const len = Math.hypot(nx, 1, nz);
      normalAttr.setXYZ(i, nx / len, 1 / len, nz / len);
    }
    posAttr.needsUpdate = true;
    normalAttr.needsUpdate = true;
    this.terrainGeo.computeBoundingSphere();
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

  /** Is any of the grid points around this one land? */
  private touchesLand(ix: number, iz: number): boolean {
    const { resX, resZ, landMask } = this.grid;
    for (let z = Math.max(0, iz - 1); z <= Math.min(resZ - 1, iz + 1); z++) {
      for (let x = Math.max(0, ix - 1); x <= Math.min(resX - 1, ix + 1); x++) if (landMask[z * resX + x]! > 0.5) return true;
    }
    return false;
  }

  private updateTerrainColors(): void {
    const colorAttr = this.terrainGeo.getAttribute("color");
    const posAttr = this.terrainGeo.getAttribute("position");
    const mode = this.layers.shadingMode;
    const { resX, resZ, elevationsFt, landMask, ocMask } = this.grid;
    const c = this.tmpColor;
    const dark = this.dark;
    const darkSea = hexRgb(DARK_MAP.sea);

    const stationCache = this.weather.stations.map((st) => {
      const p = latLngToWorld(st.lat, st.lng);
      return { x: p.x, z: p.z, rain: st.isRaining ? st.rainInPerHr : 0, cloud: st.cloudCoverPct };
    });

    for (let iz = 0; iz < resZ; iz++) {
      for (let ix = 0; ix < resX; ix++) {
        const i = iz * resX + ix;
        const ft = elevationsFt[i]!;
        if (landMask[i]! < 0.5) {
          // The card blends each point's colour into the land next to it: sea blue there showed as specks behind the beach.
          // On the dark map the shader draws the shore itself, so land runs on under it to the next point.
          if (dark) this.touchesLand(ix, iz) && !this.plainLand ? darkMapColor(0, 1, c) : Object.assign(c, darkSea);
          else if (this.touchesLand(ix, iz)) Object.assign(c, BEACH);
          else depthColor(-ft, c);
          colorAttr.setXYZ(i, srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b));
          continue;
        }

        if (dark) {
          darkMapColor(ft, this.popDensityGrid[i] ?? 0, c);
        } else if (mode === "elevation") {
          elevationColor(ft, c);
        } else if (mode === "weather_radar") {
          const here = this.sampleFastStationWeather(posAttr.getX(i), posAttr.getZ(i), stationCache);
          radarColor(ft, here.rain, here.cloud, c);
        } else if (mode === "population_density") {
          populationColor(ft, this.popDensityGrid[i] ?? 0, c);
        } else {
          topoColor(ft, this.popDensityGrid[i] ?? 0, c);
        }

        const relief = dark ? 1 + (this.shade[i]! - 1) * 0.45 : this.shade[i]!;
        const shade = relief * (this.plainLand && ocMask[i]! < 0.5 ? 0.5 : 1);
        c.r = Math.min(1, c.r * shade);
        c.g = Math.min(1, c.g * shade);
        c.b = Math.min(1, c.b * shade);
        colorAttr.setXYZ(i, srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b));
      }
    }

    colorAttr.needsUpdate = true;
    this.needsTerrainColorsUpdate = false;
  }

  private initPolylineRecords(
    features: readonly OcPolylineFeature[],
    targetArr: PolylineRecord[],
    group: THREE.Group,
    radius: number,
    isFreeway: boolean,
  ): void {
    // Depths are drawn flatter than heights, so a river's bed over the sand is worked out as if the sea bed were at 0 ft: never too low.
    const shoreGrid = isFreeway ? this.grid : { ...this.grid, elevationsFt: this.grid.elevationsFt.map((ft) => Math.max(0, ft)) };
    const bedFt = (x: number, z: number) => gridElevationFt(shoreGrid, x, z);
    for (const listed of features) {
      if (listed.points.length < 2) continue;
      const feature = isFreeway ? listed : { ...listed, points: [...runToSurf(listed.points)] };
      // Close enough together to hug passes and canyons, with every corner rounded.
      const kmPerUnit = ((OC_BOUNDS.maxLat - OC_BOUNDS.minLat) * 110.916) / OC_WORLD_DEPTH;
      const line = roundedLine(feature.points.map((p) => latLngToWorld(p.lat, p.lng)), {
        step: isFreeway ? LINE_STEP_UNITS : LINE_STEP_UNITS * 0.75, // canyon floors bend more sharply than roads
        reach: CORNER_REACH_KM / kmPerUnit,
        maxShift: CORNER_SHIFT_KM / kmPerUnit,
        // Creek beds follow the sharp line: a curve that would climb the bank is not drawn.
        allow: isFreeway ? undefined : (at, bed) => this.groundFtAt(at.x, at.z) - this.groundFtAt(bed.x, bed.z) <= BANK_CLIMB_FT,
      });
      const samples: PolylineRecord["samples"] = line.map(({ x, z }) => ({ x, z, elevFt: bedFt(x, z) }));
      if (isFreeway) {
        const alongKm = [0];
        for (let i = 1; i < samples.length; i++) {
          const p = samples[i - 1]!;
          const q = samples[i]!;
          alongKm.push(alongKm[i - 1]! + Math.hypot(q.x - p.x, q.z - p.z) * kmPerUnit);
        }
        const ground = samples.map((s) => s.elevFt);
        const road = feature.easeKm ? easeRoadFt(ground, alongKm, feature.easeKm) : gradeRoadFt(ground, alongKm);
        samples.forEach((s, i) => (s.elevFt = road[i]!));
      }

      const clear = clearBedFt(samples, bedFt);
      samples.forEach((s, i) => (s.elevFt = clear[i]!));

      const baseColor = new THREE.Color(feature.color || (isFreeway ? "#fbbf24" : "#38bdf8"));
      // Water is a deep matte blue, roads are bright: at a glance they are not the same kind of line.
      if (!isFreeway) baseColor.lerp(new THREE.Color(0x0b3a8c), 0.4);
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: isFreeway ? 0.3 : 0.12,
        roughness: 0.35,
        metalness: 0.15,
      });
      slimWithZoom(mat, this.lineWidth);
      const dummyGeo = new THREE.TubeGeometry(
        new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.01, 0)),
        2,
        radius,
        5,
        false,
      );
      const tube = new THREE.Mesh(dummyGeo, mat);
      group.add(tube);
      let casing: PolylineRecord["casing"] = null;
      if (isFreeway) {
        // Only its far side is drawn, so it shows as an edge and never covers the road.
        casing = new THREE.Mesh(dummyGeo.clone(), new THREE.MeshBasicMaterial({ color: 0x0b1220, side: THREE.BackSide }));
        slimWithZoom(casing.material, this.lineWidth);
        group.add(casing);
      }
      targetArr.push({ feature, tube, samples, radius, casing });
    }
  }

  /** The height a road or river is drawn at, where its own height is `elevFt`. */
  private lineY(elevFt: number): number {
    return Math.max(WATER_LEVEL_Y + 0.08, elevationFtToWorldY(elevFt, this.currentExag)) + LINE_LIFT;
  }

  /** Every piece of every run in one buffer, its ends high enough that the straight between them clears the ground. */
  private drape(runs: readonly (readonly FlatPoint[])[]): DrapedLines {
    const at: number[] = [];
    const elevFt: number[] = [];
    const ground = (x: number, z: number) => this.groundFtAt(x, z);
    for (const run of runs) {
      const bed = clearBedFt(run.map((p) => ({ ...p, elevFt: ground(p.x, p.z) })), ground);
      for (let i = 1; i < run.length; i++) {
        for (const k of [i - 1, i]) {
          at.push(run[k]!.x, 0, run[k]!.z);
          elevFt.push(bed[k]!);
        }
      }
    }
    const lines = { position: new THREE.BufferAttribute(new Float32Array(at), 3), elevFt: new Float32Array(elevFt) };
    this.draped.push(lines);
    return lines;
  }

  private addThinLines(position: THREE.BufferAttribute, color: number, opacity: number, group: THREE.Group) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", position);
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    lines.material.toneMapped = false; // the picture's film look would wash city lines and streets to the same grey
    lines.frustumCulled = false;
    lines.renderOrder = 2; // after the sea and the harbors
    group.add(lines);
    return lines;
  }

  private initStreets(tier: "primary" | "secondary", color: number) {
    const runs = OC_MAJOR_STREETS.filter((s) => s.tier === tier).flatMap((s) => drawnOnce(s.segments.map(flatLine), LINE_STEP_UNITS, SAME_STREET_KM / KM_PER_UNIT));
    return this.addThinLines(this.drape(runs).position, color, 1, this.streetGroup);
  }

  private initCityBorders(): void {
    // Cities first, then the communities: each kind is one stretch of the same buffer.
    const ordered = [...OC_CITY_BOUNDARIES].sort((a, b) => Number(a.kind !== "city") - Number(b.kind !== "city"));
    const runs: FlatPoint[][] = [];
    let cityEnd = 0;
    let end = 0;
    for (const place of ordered) {
      const start = end;
      for (const ring of place.rings) {
        const run = steppedLine(flatLine(ring), LINE_STEP_UNITS);
        runs.push(run);
        end += (run.length - 1) * 2;
      }
      this.borderSpans.set(place.id, { start, count: end - start });
      if (place.kind === "city") cityEnd = end;
    }
    this.borderLines = this.drape(runs);
    [[0, cityEnd], [cityEnd, end - cityEnd]].forEach(([start, count], i) => {
      const lines = this.addThinLines(this.borderLines.position, BORDER_COLOR, BORDER_OPACITY[i]!, this.borderGroup);
      lines.geometry.setDrawRange(start!, count!);
      this.borderMats.push(lines.material);
    });
  }

  private initOutline(color: number, linewidth: number): CityOutline {
    const mesh = new LineSegments2(new LineSegmentsGeometry(), new LineMaterial({ color, linewidth, transparent: true, depthWrite: false }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.visible = false;
    this.borderGroup.add(mesh);
    return { mesh, id: null };
  }

  private setOutline(outline: CityOutline, id: string | null): void {
    if (outline.id === id) return;
    outline.id = id;
    const span = id === null ? undefined : this.borderSpans.get(id);
    if (span) {
      outline.mesh.geometry.dispose();
      // A window onto the borders' own numbers, not a copy: moveDrapedLines moves both.
      const own = this.borderLines.position.array.subarray(span.start * 3, (span.start + span.count) * 3) as Float32Array;
      outline.mesh.geometry = new LineSegmentsGeometry().setPositions(own);
    }
    outline.mesh.visible = span !== undefined;
  }

  /** The chosen city keeps its own colour while the pointer is on it. */
  private hoverCity(id: string | null): void {
    this.setOutline(this.hoverOutline, id === this.selectedOutline.id ? null : id);
  }

  private moveDrapedLines(): void {
    for (const { position, elevFt } of this.draped) {
      for (let i = 0; i < elevFt.length; i++) position.setY(i, this.lineY(elevFt[i]!));
      position.needsUpdate = true;
    }
    for (const { mesh } of [this.hoverOutline, this.selectedOutline]) {
      const points = mesh.geometry.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute | undefined;
      if (points) points.data.needsUpdate = true;
    }
  }

  /** Main streets are faint in the full-county view and firm close up; the smaller ones come in on the way. */
  private fadeStreets(away: number): void {
    const near = this.controls.minDistance;
    const closeness = clamp((this.fullCountyAway - away) / Math.max(1, this.fullCountyAway - near), 0, 1);
    const [main, small] = this.dark ? [DARK_STREETS.primary, DARK_STREETS.secondary] : [PRIMARY_STREET, SECONDARY_STREET];
    this.primaryStreets.material.opacity = lerp(main.far, main.near, closeness);
    this.secondaryStreets.material.opacity = lerp(small.far, small.near, Math.min(1, closeness / SECONDARY_IN_BY));
    const unitsPerPx = (2 * away * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / Math.max(1, this.lastRenderH);
    this.darkLineWidth.value = (lerp(DARK_ROAD_HALF_PX.far, DARK_ROAD_HALF_PX.near, closeness) * unitsPerPx) / ROAD_RADIUS;
    this.secondaryStreets.visible = this.secondaryStreets.material.opacity > 0.01;
  }

  private moveRoadNames(): void {
    for (const r of this.roadNames) {
      const s = r.spots[r.at];
      if (s) r.sprite.position.y = this.lineY(s.elevFt);
    }
  }

  private rebuildPolylineGeometries(records: PolylineRecord[]): void {
    const groundY = (x: number, z: number) => this.lineY(this.groundFtAt(x, z));
    for (const rec of records) {
      if (rec.samples.length < 2) continue;
      const vecs = rec.samples.map((s) => new THREE.Vector3(s.x, this.lineY(s.elevFt), s.z));
      const curve = new THREE.CatmullRomCurve3(vecs);
      const steps = Math.max(24, vecs.length * 2);
      curve.arcLengthDivisions = steps * 2;
      rec.tube.geometry.dispose();
      rec.tube.geometry = lineTube(curve, steps, rec.radius, false, groundY);
      if (rec.casing) {
        rec.casing.geometry.dispose();
        rec.casing.geometry = lineTube(curve, steps, rec.radius * CASING_SHARE, true, groundY);
      }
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

  private initCityLabels(): void {
    // Biggest first: the relief modes take only the first few.
    for (const city of [...OC_CITIES].sort((a, b) => b.population - a.population)) {
      const w = latLngToWorld(city.lat, city.lng);
      const sprite = createCityName(city);
      sprite.position.set(w.x, 0, w.z);
      this.cityLabelGroup.add(sprite);
      this.cityLabels.push({ city, sprite, groundFt: this.groundFtAt(w.x, w.z), size: { ...sprite.userData.px, typePx: sprite.userData.typePx } });
    }
  }

  private initRoadNames(): void {
    const kmPerUnit = ((OC_BOUNDS.maxLat - OC_BOUNDS.minLat) * 110.916) / OC_WORLD_DEPTH;
    for (const road of this.freewayRecords) {
      const { samples, feature } = road;
      const alongKm = [0];
      for (let i = 1; i < samples.length; i++) {
        alongKm.push(alongKm[i - 1]! + Math.hypot(samples[i]!.x - samples[i - 1]!.x, samples[i]!.z - samples[i - 1]!.z) * kmPerUnit);
      }
      const km = alongKm[alongKm.length - 1]!;
      const names = km > TWO_NAMES_KM ? 2 : 1;
      for (let n = 0; n < names; n++) {
        const sign = routeSign(feature.id);
        const sprite = sign ? createSignSprite(sign) : createHaloSprite([feature.label], SIGN_TYPE_PX, 600, "#e9eef6");
        // Under the place names, should the two ever meet mid-move.
        sprite.renderOrder = 29;
        sprite.visible = false;
        // The middle of its stretch first, then further and further out to both sides.
        const along = Array.from({ length: ROAD_NAME_SPOTS }, (_, i) => {
          const out = (Math.ceil(i / 2) * (i % 2 ? 1 : -1)) / (ROAD_NAME_SPOTS + 1);
          return Math.round(((n + 0.5 + out) / names) * (samples.length - 1));
        });
        const spots = along.map((i) => samples[i]!);
        sprite.material.opacity = 0;
        this.roadNameGroup.add(sprite);
        this.roadNames.push({ road, sprite, spots, along: along.map((i) => alongKm[i]!), at: -1, shown: false, hiddenSec: 0 });
      }
    }
    // Every road gets its first sign before any gets a second, and the shortest roads, with the fewest places to put one, choose first.
    const first = this.roadNames.filter((r, i) => this.roadNames[i - 1]?.road !== r.road).sort((a, b) => a.road.samples.length - b.road.samples.length);
    this.roadNames.splice(0, Infinity, ...first, ...this.roadNames.filter((r) => !first.includes(r)));
  }

  /** City names sit on their tower, or just above the ground when the city towers are off. */
  private placeCityLabels(): void {
    for (const l of this.cityLabels) {
      const tower = this.pillarRecords.find((p) => p.entity.kind === "city" && p.entity.id === l.city.id);
      if (tower) l.sprite.position.set(tower.worldX, elevationFtToWorldY(tower.groundFt, this.currentExag) + tower.currentHeight + 0.3, tower.worldZ);
      else {
        const w = latLngToWorld(l.city.lat, l.city.lng);
        l.sprite.position.set(w.x, elevationFtToWorldY(l.groundFt, this.currentExag) + 0.5, w.z);
      }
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
      rec.labelSprite.position.y = pinHeight + 1.05;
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
      const foot = dryFoot(lat, lng, baseRadius * KM_PER_UNIT);
      const w = latLngToWorld(foot.lat, foot.lng);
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
        transparent: true, // solid until its tower fades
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
        groundFt: this.groundFtAt(w.x, w.z),
        population: item.data.population,
        densityPerSqMi: item.data.densityPerSqMi,
        worldX: w.x,
        worldZ: w.z,
        radius: baseRadius,
        opacity: 1,
        fade: 1,
        covers: false,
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
      p.baseColor.setRGB(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b, THREE.SRGBColorSpace);
      if (snap) {
        p.currentHeight = p.targetHeight;
      }

      const groundY = Math.max(0.02, elevationFtToWorldY(p.groundFt, exag));
      p.mesh.scale.set(this.towerScale, p.currentHeight, this.towerScale);
      p.mesh.position.set(p.worldX, groundY + p.currentHeight * 0.5, p.worldZ);
      p.capMesh.position.set(p.worldX, groundY + p.currentHeight + 0.05, p.worldZ);
      p.capMesh.scale.set(this.towerScale, 1, this.towerScale);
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
      p.opacity = 1;
      p.capMesh.material.color.setHex(0xfef08a);
      p.capMesh.material.emissive.setHex(0xfacc15);
      p.capMesh.material.emissiveIntensity = 1.4;
    } else if (isHovered) {
      p.mesh.material.color.copy(p.baseColor).lerp(new THREE.Color(0xffffff), 0.35);
      p.mesh.material.emissive.copy(p.baseColor);
      p.mesh.material.emissiveIntensity = 0.95;
      p.opacity = 0.98;
      p.capMesh.material.color.setHex(0xffffff);
      p.capMesh.material.emissive.copy(p.baseColor);
      p.capMesh.material.emissiveIntensity = 1.15;
    } else {
      p.mesh.material.color.copy(p.baseColor);
      p.mesh.material.emissive.copy(p.baseColor);
      p.mesh.material.emissiveIntensity = 0.42;
      p.opacity = 0.88;
      p.capMesh.material.color.copy(p.baseColor).lerp(new THREE.Color(0xffffff), 0.42);
      p.capMesh.material.emissive.copy(p.baseColor);
      p.capMesh.material.emissiveIntensity = 0.85;
    }
    this.applyPillarFade(p);
  }

  private applyPillarFade(p: PillarRecord): void {
    p.mesh.material.opacity = p.opacity * p.fade;
    p.capMesh.material.opacity = p.fade;
    // Drawn after the harbor water and leaving no mark in depth, so what is behind a faded tower shows through it.
    const solid = p.fade > 0.98;
    for (const part of [p.mesh, p.capMesh]) {
      part.material.depthWrite = solid;
      part.renderOrder = solid ? 0 : 2;
    }
  }

  private moveNearPlane(away: number): void {
    const near = nearPlane(away);
    // Small moves are not worth a new projection.
    if (Math.abs(near - this.camera.near) < this.camera.near * 0.02) return;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
  }

  /** Towers get slimmer as the camera comes closer, and the ones before the chosen place fade. Their heights are the numbers: never touched. */
  private updateTowers(dt: number): void {
    const eye = this.camera.position;
    const away = eye.distanceTo(this.controls.target);
    this.moveNearPlane(away);
    this.towerScale = towerWidth(away, this.controls.minDistance, this.fullCountyAway);
    this.lineWidth.value = towerWidth(away, this.controls.minDistance, this.fullCountyAway, CLOSE_LINE_WIDTH);
    this.detailOn.value = detailStrength(away, this.controls.minDistance, this.fullCountyAway);
    this.fadeStreets(away);
    this.borderGroup.position.y = ROAD_RADIUS * BORDER_OVER_ROAD * this.lineWidth.value;
    const chosen = entityKey(this.selected);
    const y = this.selectionRing.position.y;
    const spots = this.flownTo ? [this.flownTo] : this.focusSpots.map((s) => ({ x: s.x, y, z: s.z }));
    for (const p of this.pillarRecords) {
      p.mesh.scale.x = p.mesh.scale.z = p.capMesh.scale.x = p.capMesh.scale.z = this.towerScale;
      const spare = p.covers ? COVER_CLEAR : COVER_NEAR;
      const bottom = p.mesh.position.y - p.currentHeight / 2 - spare;
      const tower = { x: p.worldX, z: p.worldZ, radius: p.radius * this.towerScale + spare, bottom, top: bottom + p.currentHeight + 0.12 + spare * 2 };
      p.covers = p.key !== chosen && spots.some((s) => standsBetween(eye, s, tower));
      const goal = p.covers ? FADED : 1;
      if (p.fade === goal) continue;
      p.fade = Math.abs(goal - p.fade) < 0.01 ? goal : lerp(p.fade, goal, clamp(dt * FADE_PER_SEC, 0, 1));
      this.applyPillarFade(p);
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

    this.clearGroupChildren(this.fogGroup);
    this.clearGroupChildren(this.windGroup);
    this.windStreaks = null;
    const marine = this.weather.scenarioId === "marine_layer";
    if (marine) {
      this.fogGroup.add(...createFogSheets(this.grid));
      this.moveFog();
    } else if (this.weather.scenarioId === "santa_ana_winds") {
      this.windStreaks = new WindStreaks(this.grid, this.weather);
      this.windStreaks.update(this.elapsedSec, exag);
      this.windGroup.add(this.windStreaks.lines);
    }

    // 1. Volumetric cloud decks
    for (const st of stations) {
      if (cloudDeckAt(st, st.elevationFt) === "none") continue;
      // The marine layer's low deck is the fog sheet, not separate puffs.
      if (marine && st.cloudBaseFt < 2000) continue;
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

      this.weatherCloudGroup.add(group);
      const wind = windToward(st.windDirDeg);
      this.cloudRecords.push({
        station: st,
        group,
        anchorX: w.x,
        anchorZ: w.z,
        baseOffsetY,
        driftPhase: rng() * Math.PI * 2,
        windDx: wind.dx,
        windDz: wind.dz,
        windSpeedWorld: clamp(st.windMph / 18, 0.15, 2.2),
        sprites,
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

      const detail = stationWeatherText(st);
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
        "rgba(6, 12, 24, 0.90)",
      );
      sprite.position.y = heightOffset + 0.1;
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

  /** The height a station's rain falls from at the current height exaggeration. */
  private rainTop(st: WeatherStationReading): number {
    const exag = this.currentExag;
    const deck = elevationFtToWorldY(Math.max(st.cloudBaseFt - st.elevationFt, 1600), exag) * 0.65 + 4.2;
    return Math.max(0, elevationFtToWorldY(st.elevationFt, exag)) + clamp(deck, 4.2, 13.2);
  }

  /** A drop's fall: from its station's cloud to the ground under it, or a short fall where a hill reaches into the cloud. */
  private setDropColumn(d: RainDropState, stationTopY: number): void {
    d.bottomY = Math.max(WATER_LEVEL_Y, elevationFtToWorldY(d.groundFt, this.currentExag));
    d.topY = Math.max(stationTopY, d.bottomY + 3);
  }

  /** Slides the drops already falling into their new columns: the cheap stand-in for a rebuild while heights animate. */
  private moveRainPool(): void {
    const tops = this.rainStations.map((st) => this.rainTop(st));
    for (const d of this.rainDrops) {
      const fallen = (d.y - d.bottomY) / (d.topY - d.bottomY);
      this.setDropColumn(d, tops[d.stationIdx]!);
      d.y = lerp(d.bottomY, d.topY, fallen);
    }
  }

  private rebuildRainPool(): void {
    const raining = this.weather.stations.filter((s) => s.isRaining && s.rainInPerHr > 0.01);
    this.rainStations = raining;
    this.rainDrops = [];

    const rateSum = raining.reduce((sum, st) => sum + st.rainInPerHr, 0);
    const total = RAIN_COUNT * Math.min(1, rateSum / FULL_RAIN);
    const halfW = OC_WORLD_WIDTH / 2;
    const halfD = OC_WORLD_DEPTH / 2;
    const rng = seededRand(7741);
    raining.forEach((st, si) => {
      const count = Math.floor((st.rainInPerHr / rateSum) * total);
      const w = latLngToWorld(st.lat, st.lng);
      const topY = this.rainTop(st);
      const wind = windToward(st.windDirDeg);
      const heavy = clamp(st.rainInPerHr / 0.6, 0, 1);
      const speed = 11 + heavy * 13;
      const slant = clamp(st.windMph / 10, 0.2, 2.8) / speed;
      const alpha = lerp(0.26, 0.66, heavy);

      for (let i = 0; i < count; i++) {
        // Thickest in the middle and thinning out with no edge, so neighbouring storms run into each other.
        const angle = rng() * Math.PI * 2;
        const rad = Math.min(2.6, Math.sqrt(-2 * Math.log(1 - rng() * 0.999))) * RAIN_SPREAD;
        const landX = clamp(w.x + Math.cos(angle) * rad, -halfW, halfW);
        const landZ = clamp(w.z + Math.sin(angle) * rad, -halfD, halfD);
        const drop: RainDropState = {
          stationIdx: si,
          landX,
          landZ,
          groundFt: this.groundFtAt(landX, landZ),
          y: 0,
          speed: speed * (0.86 + rng() * 0.3),
          length: lerp(0.45, 1.7, heavy) * (0.8 + rng() * 0.4),
          slantX: wind.dx * slant,
          slantZ: wind.dz * slant,
          topY: 0,
          bottomY: 0,
        };
        this.setDropColumn(drop, topY);
        drop.y = lerp(drop.bottomY, drop.topY, rng());

        // Blue-grey, fading to nothing at the tail.
        const ci = this.rainDrops.length * 8;
        this.rainColors.set([0.4, 0.5, 0.62, 0, 0.5, 0.61, 0.74, alpha], ci);
        this.rainDrops.push(drop);
      }
    });

    this.activeRainCount = this.rainDrops.length;
    this.rainGeo.getAttribute("color").needsUpdate = true;
    this.rainGeo.setDrawRange(0, this.activeRainCount * 2);
    this.writeRainVertices();
  }

  private writeRainVertices(): void {
    const pos = this.rainPositions;
    for (let i = 0; i < this.activeRainCount; i++) {
      const d = this.rainDrops[i]!;
      const vi = i * 6;
      const up = d.y - d.bottomY;
      const tail = up + d.length;
      pos[vi] = d.landX - d.slantX * tail;
      pos[vi + 1] = d.y + d.length;
      pos[vi + 2] = d.landZ - d.slantZ * tail;
      pos[vi + 3] = d.landX - d.slantX * up;
      pos[vi + 4] = d.y;
      pos[vi + 5] = d.landZ - d.slantZ * up;
    }
    this.rainGeo.getAttribute("position").needsUpdate = true;
  }

  private moveFog(): void {
    for (const sheet of this.fogGroup.children) {
      sheet.position.y = elevationFtToWorldY(sheet.userData.ft as number, this.currentExag);
    }
  }

  private repositionWeatherOverlays(): void {
    this.moveFog();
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
    }
    for (const b of this.beaconRecords) {
      const groundY = Math.max(0.05, elevationFtToWorldY(b.station.elevationFt, exag));
      b.group.position.y = groundY;
    }
  }

  private applyVisibilityFlags(): void {
    this.freewayGroup.visible = this.layers.showFreeways;
    this.roadNameGroup.visible = this.layers.showFreeways;
    this.streetGroup.visible = this.layers.showStreets;
    this.borderGroup.visible = this.layers.showCityBoundaries;
    this.riverGroup.visible = this.layers.showRivers;
    this.landmarkGroup.visible = this.layers.showPeaks;
    this.weatherCloudGroup.visible = this.layers.showRainAndClouds;
    this.rainGroup.visible = this.layers.showRainAndClouds;
    this.fogGroup.visible = this.layers.showRainAndClouds;
    this.windGroup.visible = this.layers.showRainAndClouds;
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
    this.selectionAnchor = null;
    this.focusSpots = [];
    for (const p of this.pillarRecords) {
      this.applyPillarStyle(p);
    }

    const sel = this.selected;
    this.setOutline(this.selectedOutline, sel?.kind === "city" ? sel.id : null);
    this.hoverCity(this.hoverOutline.id);
    if (!sel) {
      this.selectionRing.visible = false;
      this.selectionHalo.visible = false;
      return;
    }

    let x = 0;
    let z = 0;
    let elevationFt = 0;
    let minGroundY = 0.06;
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
      const pillar = this.pillarRecords.find((p) => p.key === `city:${city.id}`);
      x = pillar?.worldX ?? w.x;
      z = pillar?.worldZ ?? w.z;
      elevationFt = this.groundFtAt(x, z);
      labelY = (pillar ? pillar.targetHeight : 0.8) + LABEL_GAP;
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
      const pillar = this.pillarRecords.find((p) => p.key === `zip:${zip.zip}`);
      x = pillar?.worldX ?? w.x;
      z = pillar?.worldZ ?? w.z;
      elevationFt = this.groundFtAt(x, z);
      labelY = (pillar ? pillar.targetHeight : 0.8) + LABEL_GAP;
      title = `ZIP ${zip.zip} · ${zip.city}`;
      subtitle =
        this.layers.populationMetric === "population"
          ? `Pop ${formatCompactPop(zip.population)} · ${zip.neighborhood}`
          : `${Math.round(zip.densityPerSqMi).toLocaleString("en-US")}/mi² · ${zip.neighborhood}`;
      accent = "#38bdf8";
    } else {
      const lm = placeById(sel.id);
      if (!lm) {
        this.selectionRing.visible = false;
        this.selectionHalo.visible = false;
        return;
      }
      const w = latLngToWorld(lm.lat, lm.lng);
      x = w.x;
      z = w.z;
      elevationFt = Math.max(lm.elevationFt, sampleElevationFt(lm.lat, lm.lng));
      minGroundY = 0.08;
      labelY = 4.4;
      title = lm.name;
      const station = this.layers.showWeatherBeacons ? this.beaconRecords.find((b) => b.station.id === lm.id)?.station : undefined;
      subtitle = `${lm.elevationFt.toLocaleString("en-US")} ft · ${station ? stationWeatherText(station) : lm.kind}`;
      accent = "#fbbf24";
    }

    const harbor = sel.kind === "landmark" ? [...OC_HARBORS, ...OC_LAKES].find((h) => h.id === sel.id) : undefined;
    this.focusSpots = harbor ? spotsAlong(harbor.line, 0.3) : [{ x, z }];

    this.selectionRing.position.set(x, 0, z);
    this.selectionRing.material.color.set(accent);
    this.selectionRing.visible = true;

    this.selectionHalo.position.set(x, 0, z);
    this.selectionHalo.material.color.set(accent);
    this.selectionHalo.visible = true;

    const { sprite } = createPillSprite(
      title,
      subtitle,
      accent,
      "rgba(7, 11, 20, 0.94)",
    );
    sprite.position.set(x, 0, z);
    this.selectionSprite = sprite;
    this.selectionGroup.add(sprite);
    this.selectionAnchor = { elevationFt, minGroundY, labelY };
    this.moveSelection();
  }

  /** Puts the ring, halo and label at the right height for the current exaggeration, without making a new label. */
  private moveSelection(): void {
    const at = this.selectionAnchor;
    if (!at) return;
    const groundY = Math.max(at.minGroundY, elevationFtToWorldY(at.elevationFt, this.currentExag));
    this.selectionRing.position.y = groundY + 0.14;
    this.selectionHalo.position.y = groundY + 0.12;
    if (this.selectionSprite) this.selectionSprite.position.y = groundY + at.labelY;
  }

  private placeCamera(goal: CameraGoal): void {
    this.camera.position.copy(goal.position);
    this.controls.target.copy(goal.target);
    this.controls.update();
  }

  /** A disc of ground to keep in view around one spot. */
  private discAround(lat: number, lng: number, y: number, radius: number): Vec3[] {
    const c = latLngToWorld(lat, lng);
    return Array.from({ length: 8 }, (_, i) => ({
      x: c.x + Math.cos((i * Math.PI) / 4) * radius,
      y,
      z: c.z + Math.sin((i * Math.PI) / 4) * radius,
    }));
  }

  /** Where to stand, looking along `-from`, with every point in the part of the view the cards leave free. */
  private fitted(points: readonly Vec3[], from: Vec3): CameraGoal {
    const view = { w: this.lastRenderW, h: this.lastRenderH };
    const fit = fitCamera(points, from, this.camera.fov, view, this.callbacks.freeRect?.() ?? null);
    return {
      position: new THREE.Vector3(fit.position.x, fit.position.y, fit.position.z),
      target: new THREE.Vector3(fit.target.x, fit.target.y, fit.target.z),
    };
  }

  private computePresetGoal(preset: CameraPresetId): CameraGoal {
    const exag = this.targetExag;
    const place = (lat: number, lng: number, y: number): Vec3 => {
      const w = latLngToWorld(lat, lng);
      return { x: w.x, y, z: w.z };
    };
    let points: Vec3[];
    let from: Vec3;
    switch (preset) {
      case "saddleback":
        points = this.discAround(33.711, -117.534, elevationFtToWorldY(4200, exag), 13);
        from = { x: -28, y: 17, z: 25 };
        break;
      case "coastal_bluffs":
        points = this.discAround(33.545, -117.785, 1.2, 12);
        from = { x: -24, y: 10.5, z: 22 };
        break;
      case "central_basin":
        points = this.discAround(33.76, -117.91, 1.2, 14);
        from = { x: -20, y: 26, z: 28 };
        break;
      case "south_foothills":
        points = this.discAround(33.56, -117.64, elevationFtToWorldY(800, exag), 13);
        from = { x: -26, y: 20, z: 24 };
        break;
      default: {
        // The border runs along the coast and over Santiago Peak; the peak also gets room for its pin.
        points = OC_COUNTY_POLYGON.map((p) => {
          const at = place(p.lat, p.lng, 0);
          at.y = elevationFtToWorldY(Math.max(0, this.groundFtAt(at.x, at.z)), exag);
          return at;
        });
        points.push(place(33.7106, -117.5342, elevationFtToWorldY(5689, exag) + 3.5));
        from = preset === "top_down" ? NORTH_UP : { x: -62, y: 59, z: 68 };
      }
    }
    const goal = this.fitted(points, from);
    if (preset === "full_county") this.fullCountyAway = goal.position.distanceTo(goal.target);
    return goal;
  }

  private readonly handleControlStart = (): void => {
    this.heldPreset = null;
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
    const first = this.raycaster.intersectObjects(targets, false)[0];
    if (!first) return this.pickHarbor();
    const entity = first.object.userData.entity as SelectedMapEntity | undefined;
    return entity ?? null;
  }

  /** The harbor or lake whose water is under the pointer, with no hill in front of it. */
  private pickHarbor(): SelectedMapEntity {
    const drawn = this.terrainGeo.getAttribute("position");
    const { origin, direction } = this.raycaster.ray;
    const at = rayToGround(this.grid, (i) => drawn.getY(i), origin, direction);
    if (!at) return null;
    const { lat, lng } = worldToLatLng(at.x, at.z);
    const harbor = harborAt(lat, lng) ?? lakeAt(lat, lng);
    return harbor && { kind: "landmark", id: harbor.id };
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
    this.hoverCity(null);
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
    const drawn = this.terrainGeo.getAttribute("position");
    const { origin, direction } = this.raycaster.ray;
    const pt = rayToGround(this.grid, (i) => drawn.getY(i), origin, direction);
    const ground = pt && worldToLatLng(pt.x, pt.z);
    const cityBoundary = ground && findCityBoundaryAt(ground.lat, ground.lng);
    // On a city's tower that city is meant, not the one behind it.
    this.hoverCity(entity?.kind === "city" ? entity.id : (cityBoundary?.id ?? null));
    if (!ground) {
      this.callbacks.onProbe?.(null);
      return;
    }

    const ll = ground;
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

    this.callbacks.onProbe?.({
      lat: ll.lat,
      lng: ll.lng,
      elevationFt: elevFt,
      elevationM: Math.round(elevFt * FT_TO_M),
      isLand: !ocean,
      isInsideOc: insideOc,
      microclimateZone,
      weather: weatherSample,
      ...nearestPlace(ll.lat, ll.lng),
      cityBoundary: cityBoundary && { id: cityBoundary.id, name: cityBoundary.name },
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

    if (this.contoursFailed) this.dropContourLines();
    if (this.seaFailed) this.dropSeaPattern();
    if (this.needsTerrainVertsUpdate) {
      this.updateTerrainGeometry();
    }
    if (this.needsTerrainColorsUpdate) {
      this.updateTerrainColors();
    }
    if (this.needsOverlaysReposition) {
      this.rebuildPolylineGeometries(this.freewayRecords);
      this.rebuildPolylineGeometries(this.riverRecords);
      this.moveDrapedLines();
      this.moveRoadNames();
      this.moveHarbors();
      this.repositionLandmarks();
      this.repositionWeatherOverlays();
      this.updatePillarTargets(false);
      if (this.currentExag === this.targetExag) {
        this.rebuildRainPool();
        this.updateSelectionVisuals();
      } else {
        // Still moving: 60 new labels and rain pools a second is what made the slider stutter.
        this.moveRainPool();
        this.moveSelection();
      }
      this.needsOverlaysReposition = false;
    }

    // 2. Smooth pillar height morphing
    let anyPillarMoved = false;
    const exag = this.currentExag;
    for (const p of this.pillarRecords) {
      const diff = p.targetHeight - p.currentHeight;
      if (Math.abs(diff) > 0.01) {
        p.currentHeight = lerp(p.currentHeight, p.targetHeight, clamp(dt * 7.5, 0, 1));
        const groundY = Math.max(0.02, elevationFtToWorldY(p.groundFt, exag));
        p.mesh.scale.set(this.towerScale, p.currentHeight, this.towerScale);
        p.mesh.position.set(p.worldX, groundY + p.currentHeight * 0.5, p.worldZ);
        p.capMesh.position.set(p.worldX, groundY + p.currentHeight + 0.05, p.worldZ);
        anyPillarMoved = true;
      }
    }
    if (anyPillarMoved && this.selectionSprite && this.selected && this.selected.kind !== "landmark") {
      const selKey = entityKey(this.selected);
      const selPillar = this.pillarRecords.find((p) => p.key === selKey);
      if (selPillar) {
        const groundY = Math.max(0.06, elevationFtToWorldY(selPillar.groundFt, exag));
        this.selectionSprite.position.y = groundY + selPillar.currentHeight + LABEL_GAP;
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
        c.group.position.x = c.anchorX + c.windDx * sway;
        c.group.position.z = c.anchorZ + c.windDz * sway;
        c.group.position.y =
          Math.max(0.05, elevationFtToWorldY(c.station.elevationFt, exag)) +
          c.baseOffsetY +
          bob;
      }

      this.windStreaks?.update(this.elapsedSec, exag);

      if (this.activeRainCount > 0) {
        for (let i = 0; i < this.activeRainCount; i++) {
          const d = this.rainDrops[i];
          if (!d) continue;
          d.y -= d.speed * dt;
          if (d.y < d.bottomY) d.y = Math.max(d.bottomY, d.topY - ((i * 0.037) % 1.2));
        }
        this.writeRainVertices();
      }
    }

    // 6. Smooth camera transition
    if (this.cameraGoal) {
      const alpha = clamp(dt * 4.5, 0, 1);
      const { position, target } = this.cameraGoal;
      // Turned, tilted and moved in as three separate glides: straight lines would leave the map askew until a last snap to north.
      const from = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
      const to = new THREE.Spherical().setFromVector3(position.clone().sub(target));
      const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
      this.controls.target.lerp(target, alpha);
      from.set(lerp(from.radius, to.radius, alpha), lerp(from.phi, to.phi, alpha), from.theta + turn * alpha);
      this.camera.position.setFromSpherical(from).add(this.controls.target);
      if (
        Math.abs(turn) < 0.01 &&
        this.camera.position.distanceTo(this.cameraGoal.position) < 0.12 &&
        this.controls.target.distanceTo(this.cameraGoal.target) < 0.12
      ) {
        this.camera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      }
    }

    this.controls.update();
    // A tall narrow view stands further back; the haze must not swallow the land from there.
    const away = this.camera.position.distanceTo(this.controls.target);
    this.updateTowers(dt);
    this.haze.density = Math.min(0.0028, 0.3 / away);
    if (this.labelFrame++ % 4 === 0) this.declutterPills();
    this.fadeRoadNames(dt);
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
  };

  /** Lays the place names out on screen and draws only those that stand clear (the selected one always). */
  private declutterPills(): void {
    const pills: Array<{ sprite: THREE.Sprite; rank: number; keep?: boolean; afterSigns?: boolean }> = [];
    if (this.selectionSprite) pills.push({ sprite: this.selectionSprite, rank: 0, keep: true });
    if (this.weatherBeaconGroup.visible) {
      for (const b of this.beaconRecords) {
        // The selected peak's own label has its station's weather on it.
        if (this.selected?.kind === "landmark" && this.selected.id === b.station.id) b.sprite.visible = false;
        else pills.push({ sprite: b.sprite, rank: 1e6 });
      }
    }
    if (this.landmarkGroup.visible) {
      for (const l of this.landmarkRecords) {
        // A weather station on a peak names it too, height and all: one label for the two.
        if (this.weatherBeaconGroup.visible && this.beaconRecords.some((b) => b.station.id === l.landmark.id)) {
          l.labelSprite.visible = false;
          continue;
        }
        pills.push({ sprite: l.labelSprite, rank: l.landmark.elevationFt + (l.landmark.kind === "peak" ? 1e4 : 0) });
      }
    }
    this.placeCityLabels();
    for (const [i, l] of this.cityLabels.entries()) {
      // The selected city already has its own label.
      if ((i >= CITY_LABELS && !this.dark) || (this.selected?.kind === "city" && this.selected.id === l.city.id)) l.sprite.visible = false;
      else pills.push({ sprite: l.sprite, rank: 2e4 + l.city.population / 1000, afterSigns: this.dark && l.city.population < MAJOR_CITY });
    }
    this.camera.updateMatrixWorld();
    const viewW = this.lastRenderW;
    const viewH = this.lastRenderH;
    const focal = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const at = new THREE.Vector3();
    const perPx = 1 / focal;
    const live: typeof pills = [];
    const boxes: LabelBox[] = [];
    for (const p of pills) {
      const { w, h } = p.sprite.userData.px as { w: number; h: number };
      p.sprite.scale.set(w * perPx, h * perPx, 1);
      p.sprite.updateWorldMatrix(true, false);
      at.setFromMatrixPosition(p.sprite.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse);
      const distance = -at.z;
      if (distance <= this.camera.near) continue;
      const k = focal / distance;
      const box = { x: viewW / 2 + at.x * k, y: viewH / 2 - at.y * k - h / 2, w, h };
      if (p.keep) {
        const spot = new THREE.Vector3().setFromMatrixPosition(this.selectionRing.matrixWorld).project(this.camera);
        const place = { x: ((spot.x + 1) / 2) * viewW, y: ((1 - spot.y) / 2) * viewH };
        const { dx, dy } = clearOfCards(box, { w: viewW, h: viewH }, this.cardRects, place);
        // The point of the sprite that stands on the place: moving it one way moves the label the other.
        p.sprite.center.set(0.5 - dx / w, dy / h);
        box.x += dx;
        box.y += dy;
      }
      live.push(p);
      boxes.push({
        ...box,
        rank: p.rank,
        distance,
        shown: p.sprite.visible,
        keep: p.keep,
      });
    }
    const first = boxes.filter((_, i) => !live[i]!.afterSigns);
    const firstShown = declutterLabels(first, viewW, 16, viewH, this.cardRects);
    const drawn = first.filter((_, i) => firstShown[i]);
    if (this.roadNameGroup.visible) drawn.push(...this.placeRoadNames(drawn, focal));
    const later = boxes.filter((_, i) => live[i]!.afterSigns);
    const laterShown = declutterLabels([...drawn.map((l) => ({ ...l, keep: true })), ...later], viewW, 16, viewH, this.cardRects).slice(drawn.length);
    const shown = new Set([...drawn, ...later.filter((_, i) => laterShown[i])]);
    live.forEach((p, i) => {
      p.sprite.visible = shown.has(boxes[i]!);
    });
  }

  /** Freeway names take the room the places leave, and stay put as long as they can. Returns the room they take themselves. */
  private placeRoadNames(drawn: readonly LabelBox[], focal: number): LabelBox[] {
    const viewW = this.lastRenderW;
    const viewH = this.lastRenderH;
    const at = new THREE.Vector3();
    const names = this.roadNames.map((r) => {
      const { w, h } = r.sprite.userData.px as { w: number; h: number };
      const spots = r.spots.map((s) => {
        at.set(s.x, this.lineY(s.elevFt), s.z).applyMatrix4(this.camera.matrixWorldInverse);
        const k = focal / -at.z;
        // Behind the camera: nowhere on screen.
        if (-at.z <= this.camera.near) return { x: -1e6, y: -1e6, w, h };
        return { x: viewW / 2 + at.x * k, y: viewH / 2 - at.y * k + (r.sprite.center.y - 0.5) * h, w, h };
      });
      return { spots, along: r.along, at: r.at, shown: r.shown, hiddenSec: r.hiddenSec, fading: r.sprite.visible };
    });
    const dt = this.elapsedSec - this.namesPlacedSec;
    this.namesPlacedSec = this.elapsedSec;
    const taken: LabelBox[] = [];
    placeRovingLabels(names, drawn, viewW, viewH, this.cardRects, dt).forEach((place, i) => {
      const r = this.roadNames[i]!;
      if (place.at !== r.at || place.cut) r.sprite.material.opacity = 0;
      r.at = place.at;
      r.shown = place.shown;
      r.hiddenSec = place.hiddenSec;
      r.sprite.visible = r.shown || r.sprite.material.opacity > 0;
      const s = r.spots[r.at];
      if (!s) return;
      const { w, h } = r.sprite.userData.px as { w: number; h: number };
      r.sprite.scale.set(w / focal, h / focal, 1);
      r.sprite.position.set(s.x, this.lineY(s.elevFt), s.z);
      if (r.sprite.visible) taken.push({ ...names[i]!.spots[r.at]!, rank: 0, distance: 0, shown: true });
    });
    return taken;
  }

  private fadeRoadNames(dt: number): void {
    for (const r of this.roadNames) {
      const mat = r.sprite.material;
      mat.opacity = clamp(mat.opacity + (r.shown ? dt : -dt) / NAME_FADE_SEC, 0, 1);
      r.sprite.visible = r.shown || mat.opacity > 0;
    }
  }
}
