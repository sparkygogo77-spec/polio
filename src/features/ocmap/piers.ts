/**
 * Four ocean piers as thin flat decks. Simplified: their lengths are general knowledge, not looked up, and they are drawn wider than
 * they are so that they show at all. Seal Beach's pier is left out, as the shore list has no place for it.
 */
import * as THREE from "three";
import { KM_PER_DEG_LAT, KM_PER_DEG_LNG, OC_SHORE_SOURCE_POINTS, latLngToWorld, signedCoastDistanceKm } from "./data/terrain.ts";
import { SURF_INNER_KM, seaward } from "./shore.ts";
import type { LatLng } from "./types";

const PIERS = [
  { name: "Huntington Beach Pier", lng: -118.005, lengthKm: 0.56 },
  { name: "Newport Pier", lng: -117.921, lengthKm: 0.315 },
  { name: "Balboa Pier", lng: -117.901, lengthKm: 0.29 },
  { name: "San Clemente Pier", lng: -117.622, lengthKm: 0.395 },
] as const;

const WIDTH_KM = 0.03;
/** How much of each deck lies over the sand before it meets the surf. */
const ON_SAND_KM = 0.05;
const DECK_THICK = 0.03;
/** The deck's top stands this far over the water, or over the sand under it. */
const DECK_OVER = 0.09;

export interface Pier {
  name: string;
  from: LatLng;
  to: LatLng;
}

export function pierLines(): Pier[] {
  return PIERS.map((p) => {
    const shore = OC_SHORE_SOURCE_POINTS.find((s) => s.lng === p.lng)!;
    const far = seaward(shore, 1);
    const out = (km: number): LatLng => ({ lat: shore.lat + (far.lat - shore.lat) * km, lng: shore.lng + (far.lng - shore.lng) * km });
    // The drawn shore is rounded, so it passes a little to one side of the listed place.
    const startKm = signedCoastDistanceKm(shore.lat, shore.lng) - SURF_INNER_KM - ON_SAND_KM;
    return { name: p.name, from: out(startKm), to: out(startKm + p.lengthKm) };
  });
}

/** All four decks as one mesh. */
export function pierMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const positions: number[] = [];
  const index: number[] = [];
  for (const { from, to } of pierLines()) {
    const east = (to.lng - from.lng) * KM_PER_DEG_LNG;
    const north = (to.lat - from.lat) * KM_PER_DEG_LAT;
    const half = WIDTH_KM / 2 / Math.hypot(east, north);
    const side = { lat: (east * half) / KM_PER_DEG_LAT, lng: (-north * half) / KM_PER_DEG_LNG };
    const base = positions.length / 3;
    // Anticlockwise from above, the top four and then the bottom four. placePiers sets their heights.
    for (let k = 0; k < 2; k++) {
      for (const [end, s] of [[from, -1], [to, -1], [to, 1], [from, 1]] as const) {
        const w = latLngToWorld(end.lat + side.lat * s, end.lng + side.lng * s);
        positions.push(w.x, 0, w.z);
      }
    }
    const quads = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]] as const;
    for (const [a, b, c, d] of quads) index.push(base + a, base + b, base + c, base + a, base + c, base + d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8f7d66, roughness: 0.9, flatShading: true }));
  mesh.name = "piers";
  return mesh;
}

/** Sets each deck level, just clear of the water at `waterY` and of the highest sand under it. */
export function placePiers(mesh: THREE.Mesh, groundY: (x: number, z: number) => number, waterY: number): void {
  const pos = mesh.geometry.getAttribute("position");
  for (let base = 0; base < pos.count; base += 8) {
    let top = waterY;
    for (let i = 0; i <= 12; i++) {
      for (const [a, b] of [[0, 1], [3, 2]] as const) {
        const at = (get: (n: number) => number) => get(base + a) + ((get(base + b) - get(base + a)) * i) / 12;
        top = Math.max(top, groundY(at((n) => pos.getX(n)), at((n) => pos.getZ(n))));
      }
    }
    for (let i = 0; i < 8; i++) pos.setY(base + i, top + DECK_OVER - (i < 4 ? 0 : DECK_THICK));
  }
  pos.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
}
