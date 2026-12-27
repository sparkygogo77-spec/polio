/** The two kinds of weather without rain drops: the coastal fog sheet and the Santa Ana wind streaks. */
import * as THREE from "three";
import { elevationFtToWorldY, latLngToWorld, signedCoastDistanceKm, worldToLatLng } from "./data/terrain.ts";
import { gridElevationFt } from "./relief.ts";
import { seededRand } from "./surfaceTextures.ts";
import type { TerrainGrid, WeatherSnapshot } from "./types";
import { windToward } from "./wind.ts";

const FOG_TEX = 160;
/** The fog's upper sheet: Signal Peak (1,164 ft) and the Saddleback stand clear of it. */
export const FOG_TOP_FT = 620;
const FOG_SHEETS_FT = [330, FOG_TOP_FT];

const smooth = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** How thick the fog is at a world point, 0 to 1: full over the sea and beaches, gone 15 km inland and on the hills. */
export function fogDensityAt(grid: TerrainGrid, x: number, z: number): number {
  const at = worldToLatLng(x, z);
  const inland = 1 - smooth(1, 15, signedCoastDistanceKm(at.lat, at.lng));
  if (inland <= 0) return 0;
  const hills = 1 - smooth(FOG_TOP_FT * 0.25, FOG_TOP_FT * 0.8, gridElevationFt(grid, x, z));
  const rim = Math.min(grid.worldWidth / 2 - Math.abs(x), grid.worldDepth / 2 - Math.abs(z));
  const drift = Math.sin(x * 0.17 + z * 0.09) + Math.sin(x * 0.07 - z * 0.21 + 1.3) + Math.sin(x * 0.31 + z * 0.27 + 4) * 0.5;
  return inland * hills * smooth(0, 9, rim) * (0.8 + drift * 0.08);
}

/** Two soft flat sheets sharing one picture. The caller frees it like any other mesh. */
export function createFogSheets(grid: TerrainGrid): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] {
  const data = new Uint8Array(FOG_TEX * FOG_TEX * 4);
  for (let row = 0; row < FOG_TEX; row++) {
    // Rows are stored bottom first, and the bottom of the plane is the south edge.
    const z = (0.5 - (row + 0.5) / FOG_TEX) * grid.worldDepth;
    for (let col = 0; col < FOG_TEX; col++) {
      const x = ((col + 0.5) / FOG_TEX - 0.5) * grid.worldWidth;
      data.set([255, 255, 255, Math.round(fogDensityAt(grid, x, z) * 255)], (row * FOG_TEX + col) * 4);
    }
  }
  const map = new THREE.DataTexture(data, FOG_TEX, FOG_TEX, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const geometry = new THREE.PlaneGeometry(grid.worldWidth, grid.worldDepth);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ map, color: 0xc9d6e2, transparent: true, opacity: 0.5, depthWrite: false });
  return FOG_SHEETS_FT.map((ft, i) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.ft = ft;
    mesh.renderOrder = 3 + i;
    return mesh;
  });
}

// ── Santa Ana winds ─────────────────────────────────────────────────────────
/** Where the wind comes through the mountains: Santa Ana Canyon, Santiago Canyon, Trabuco and the Ortega gap. */
const PASSES = [
  { lat: 33.872, lng: -117.66, share: 0.4, wide: 9 },
  { lat: 33.79, lng: -117.61, share: 0.25, wide: 8 },
  { lat: 33.66, lng: -117.55, share: 0.2, wide: 7 },
  { lat: 33.56, lng: -117.5, share: 0.15, wide: 7 },
];
const STREAKS = 240;
const STEPS = 96;
const STREAK_LENGTH = 9;
/** Straight pieces in one streak: enough to lie along the ground over a hill. */
const STREAK_PARTS = 6;
const LIFT = 0.22;
/** Each streak snakes a little from side to side: a straight one coming at you looks like falling rain. */
const SWAY = 0.5;
const SWAY_LENGTH = 13;
const swayAt = (streak: number, d: number) => Math.sin((d / SWAY_LENGTH) * Math.PI * 2 + streak) * SWAY;

export class WindStreaks {
  readonly lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  /** Per streak: start x and z, path length, speed, phase. */
  private readonly paths: Float32Array;
  /** Ground height in feet at STEPS even places along each streak's path; below zero on the sea. */
  private readonly groundFt: Float32Array;
  readonly dx: number;
  readonly dz: number;

  constructor(grid: TerrainGrid, weather: WeatherSnapshot) {
    let east = 0;
    let south = 0;
    let mph = 0;
    for (const st of weather.stations) {
      const w = windToward(st.windDirDeg);
      east += w.dx * st.windMph;
      south += w.dz * st.windMph;
      mph += st.windMph / weather.stations.length;
    }
    const len = Math.hypot(east, south) || 1;
    this.dx = east / len;
    this.dz = south / len;

    this.paths = new Float32Array(STREAKS * 5);
    this.groundFt = new Float32Array(STREAKS * STEPS);
    const rng = seededRand(5813);
    const [halfW, halfD] = [grid.worldWidth / 2, grid.worldDepth / 2];
    for (let i = 0; i < STREAKS; i++) {
      let pick = rng();
      const pass = PASSES.find((p) => (pick -= p.share) <= 0) ?? PASSES[0]!;
      const from = latLngToWorld(pass.lat, pass.lng);
      const across = (rng() + rng() - 1) * pass.wide;
      const x = from.x - this.dz * across;
      const z = from.z + this.dx * across;
      // As far as the edge of the map, which on this heading is out over the sea.
      const toX = this.dx < 0 ? (x + halfW) / -this.dx : this.dx > 0 ? (halfW - x) / this.dx : Infinity;
      const toZ = this.dz < 0 ? (z + halfD) / -this.dz : this.dz > 0 ? (halfD - z) / this.dz : Infinity;
      const length = Math.max(STREAK_LENGTH, Math.min(toX, toZ, 95));
      this.paths.set([x, z, length, (mph / 22) * (9 + rng() * 6), rng() * length], i * 5);
      for (let s = 0; s < STEPS; s++) {
        const d = (s / (STEPS - 1)) * length;
        const side = swayAt(i, d);
        this.groundFt[i * STEPS + s] = gridElevationFt(grid, x + this.dx * d - this.dz * side, z + this.dz * d + this.dx * side);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(STREAKS * STREAK_PARTS * 6), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(STREAKS * STREAK_PARTS * 8).fill(1), 4));
    this.lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: 0xffdfae, vertexColors: true, transparent: true, depthWrite: false }),
    );
    this.lines.frustumCulled = false;
  }

  update(elapsedSec: number, exaggeration: number): void {
    const pos = this.lines.geometry.getAttribute("position");
    const col = this.lines.geometry.getAttribute("color");
    for (let i = 0; i < STREAKS; i++) {
      const x = this.paths[i * 5]!;
      const z = this.paths[i * 5 + 1]!;
      const length = this.paths[i * 5 + 2]!;
      const head = (this.paths[i * 5 + 4]! + elapsedSec * this.paths[i * 5 + 3]!) % length;
      const fade = smooth(0, 8, head) * (1 - smooth(length - 8, length, head));
      for (let v = 0; v < STREAK_PARTS * 2; v++) {
        // How far along the streak: 0 at its tail, 1 at its head.
        const along = ((v + 1) >> 1) / STREAK_PARTS;
        const d = Math.max(0, head - (1 - along) * STREAK_LENGTH);
        const s = Math.min(STEPS - 1.001, (d / length) * (STEPS - 1));
        const at = i * STEPS + Math.floor(s);
        const ft = this.groundFt[at]! + (this.groundFt[at + 1]! - this.groundFt[at]!) * (s % 1);
        const y = elevationFtToWorldY(Math.max(0, ft), exaggeration) + LIFT + (i % 7) * 0.03;
        const n = i * STREAK_PARTS * 2 + v;
        const side = swayAt(i, d);
        pos.setXYZ(n, x + this.dx * d - this.dz * side, y, z + this.dz * d + this.dx * side);
        col.setW(n, along * fade * (ft < 0 ? 0.22 : 0.6));
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}
