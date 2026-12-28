/** Main and small streets with their names. Small ones load a map square at a time, only close up. */
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { OC_MAJOR_STREETS } from "./data/streets.ts";
import { latLngToWorld, worldToLatLng } from "./data/terrain.ts";
import { DARK_MAP } from "./palette.ts";
import { STREET_ZOOM, placeStreetNames, readStreetTile, tilesAround, zoomFade } from "./streetNames.ts";
import type { NameCandidate, ScreenBox, ScreenPoint, StreetTile } from "./streetNames.ts";

const TILE_URL = "/ocmap/streets";
/** Squares kept once loaded; the furthest go first. */
const MOST_TILES = 20;
const MOST_NAMES = 46;
const MOST_NAME_IMAGES = 260;
/** Longest straight piece over the ground, map units: short enough to follow the drawn land. */
const DRAPE_STEP = 0.3;
const NAME_PX = 12;

interface Street {
  name: string;
  rank: 0 | 1 | 2;
  xz: Float32Array;
  ft: Float32Array;
}

interface Batch {
  streets: Street[];
  mesh: LineSegments2;
}

interface NameSprite {
  sprite: THREE.Sprite;
  w: number;
  h: number;
  opacity: number;
  wanted: boolean;
  usedAt: number;
}

interface StreetLayerHooks {
  /** Drawn ground height in feet. */
  groundFt: (x: number, z: number) => number;
  /** Where a line at that height is drawn. */
  lineY: (elevFt: number) => number;
}

/** By rank: main streets, the next ones down, neighbourhood streets. */
const LIT_COLORS = [0xe6dcc0, 0xc2cfc9, 0x9dbba8] as const;
const DARK_COLORS = [DARK_MAP.mainStreet, DARK_MAP.mainStreet, DARK_MAP.smallStreet] as const;

export class StreetLayer {
  readonly group = new THREE.Group();
  private readonly nameGroup = new THREE.Group();
  private readonly mats: Record<0 | 1 | 2, LineMaterial>;
  private readonly main: Batch[] = [];
  private readonly tiles = new Map<string, Batch | null>();
  private readonly names = new Map<string, NameSprite>();
  private readonly stop = new AbortController();
  private readonly retries = new Set<ReturnType<typeof setTimeout>>();
  private known: ReadonlySet<string> = new Set();
  private step = 0.05;
  private indexAsked = false;
  private tick = 0;
  private lastView = "";

  private readonly hooks: StreetLayerHooks;

  constructor(hooks: StreetLayerHooks) {
    this.hooks = hooks;
    const mat = (color: number, linewidth: number, opacity: number) =>
      new LineMaterial({ color, linewidth, transparent: true, opacity, depthWrite: false });
    this.mats = { 0: mat(LIT_COLORS[0], 2, 0.8), 1: mat(LIT_COLORS[1], 1.4, 0.6), 2: mat(LIT_COLORS[2], 1.1, 0) };
    this.group.name = "oc-streets";
    this.group.add(this.nameGroup);
    for (const rank of [0, 1] as const) {
      const streets = OC_MAJOR_STREETS.filter((s) => (s.tier === "primary") === (rank === 0)).flatMap((s) =>
        s.segments.map((seg) => this.drape(s.name, rank, seg.map(([lat, lng]) => ({ lat, lng })))),
      );
      this.main.push(this.batch(streets, rank));
    }
  }

  /** The dark map's quiet blues, or the light lines of the relief modes. */
  setDark(dark: boolean): void {
    for (const rank of [0, 1, 2] as const) {
      this.mats[rank].color.set(dark ? DARK_COLORS[rank] : LIT_COLORS[rank]);
      this.mats[rank].toneMapped = !dark;
      this.mats[rank].needsUpdate = true;
    }
  }

  private drape(name: string, rank: Street["rank"], points: readonly { lat: number; lng: number }[]): Street {
    const xz: number[] = [];
    points.forEach((p, i) => {
      const w = latLngToWorld(p.lat, p.lng);
      if (i) {
        const x = xz[xz.length - 2]!;
        const z = xz[xz.length - 1]!;
        const n = Math.ceil(Math.hypot(w.x - x, w.z - z) / DRAPE_STEP);
        for (let k = 1; k < n; k++) xz.push(x + ((w.x - x) * k) / n, z + ((w.z - z) * k) / n);
      }
      xz.push(w.x, w.z);
    });
    const ft = new Float32Array(xz.length / 2);
    for (let i = 0; i < ft.length; i++) ft[i] = this.hooks.groundFt(xz[i * 2]!, xz[i * 2 + 1]!);
    return { name, rank, xz: Float32Array.from(xz), ft };
  }

  private linePositions(streets: readonly Street[]): Float32Array {
    const out = new Float32Array(streets.reduce((n, s) => n + Math.max(0, s.ft.length - 1) * 6, 0));
    let at = 0;
    for (const { xz, ft } of streets) {
      for (let i = 1; i < ft.length; i++) {
        for (const k of [i - 1, i]) {
          out[at++] = xz[k * 2]!;
          out[at++] = this.hooks.lineY(ft[k]!);
          out[at++] = xz[k * 2 + 1]!;
        }
      }
    }
    return out;
  }

  private batch(streets: Street[], rank: Street["rank"]): Batch {
    const geo = new LineSegmentsGeometry();
    geo.setPositions(this.linePositions(streets));
    const mesh = new LineSegments2(geo, this.mats[rank]);
    mesh.raycast = () => {};
    mesh.renderOrder = 2; // after the sea and the harbors
    this.group.add(mesh);
    return { streets, mesh };
  }

  private batches(): Batch[] {
    return [...this.main, ...[...this.tiles.values()].filter((t): t is Batch => !!t)];
  }

  /** After the land is stretched or the lines are lifted: same streets, new heights. */
  moveHeights(): void {
    for (const b of this.batches()) {
      // A fresh geometry: the old one's buffers are freed with it.
      const geo = new LineSegmentsGeometry();
      geo.setPositions(this.linePositions(b.streets));
      b.mesh.geometry.dispose();
      b.mesh.geometry = geo;
    }
    this.lastView = "";
  }

  private retry(action: () => void): void {
    if (this.stop.signal.aborted) return;
    const timer = setTimeout(() => {
      this.retries.delete(timer);
      action();
    }, 10_000);
    this.retries.add(timer);
  }

  private async loadIndex(): Promise<void> {
    this.indexAsked = true;
    try {
      const res = await fetch(`${TILE_URL}/index.json`, { signal: this.stop.signal });
      if (!res.ok) throw new Error(String(res.status));
      const index = (await res.json()) as { step: number; tiles: string[] };
      if (this.stop.signal.aborted) return;
      if (!Number.isFinite(index?.step) || index.step <= 0 || !Array.isArray(index.tiles) ||
          !index.tiles.every(key => typeof key === "string" && /^-?\d+_-?\d+$/.test(key))) {
        throw new Error("Invalid street index");
      }
      this.step = index.step;
      this.known = new Set(index.tiles);
    } catch {
      // Offline: main streets still show. Asked again in a while.
      this.retry(() => (this.indexAsked = false));
    }
  }

  private async loadTile(key: string): Promise<void> {
    this.tiles.set(key, null);
    try {
      const res = await fetch(`${TILE_URL}/${key}.json`, { signal: this.stop.signal });
      if (!res.ok) throw new Error(String(res.status));
      const tile = (await res.json()) as StreetTile;
      if (this.stop.signal.aborted) return;
      this.tiles.set(key, this.batch(readStreetTile(tile).map((s) => this.drape(s.name, 2, s.points)), 2));
      this.lastView = "";
    } catch {
      this.retry(() => this.tiles.delete(key));
    }
  }

  private loadAround(target: THREE.Vector3, away: number): void {
    if (away > STREET_ZOOM.smallStreets * 1.25) return;
    if (!this.indexAsked) void this.loadIndex();
    const at = worldToLatLng(target.x, target.z);
    const near = tilesAround(at.lat, at.lng, Math.min(0.09, 0.02 + away * 0.006), this.step, this.known).slice(0, MOST_TILES);
    for (const key of near) if (!this.tiles.has(key)) void this.loadTile(key);
    for (const [key, tile] of this.tiles) {
      if (this.tiles.size <= MOST_TILES) break;
      if (!tile || near.includes(key)) continue;
      this.group.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      this.tiles.delete(key);
    }
  }

  /** Every frame. `blocked` are the pixels other names and cards already use. */
  update(camera: THREE.PerspectiveCamera, target: THREE.Vector3, view: { w: number; h: number }, blocked: () => readonly ScreenBox[], dt: number): void {
    if (!this.group.visible) return;
    const away = camera.position.distanceTo(target);
    const small = zoomFade(away, STREET_ZOOM.smallStreets);
    // Far out the main streets are a faint web under the freeways; close up they are clear roads.
    const close = zoomFade(away, 110);
    const near = zoomFade(away, 16);
    // Whole close up: see-through pieces show a dot wherever two meet.
    this.mats[0].opacity = 0.22 + 0.38 * close + 0.4 * near;
    this.mats[0].linewidth = 1 + 0.9 * close + 2.2 * near;
    this.mats[1].opacity = 0.08 + 0.47 * zoomFade(away, 80) + 0.45 * near;
    this.mats[1].linewidth = 0.9 + 0.5 * close + 1.6 * near;
    this.mats[2].opacity = 0.5 * small + 0.5 * zoomFade(away, 7);
    this.mats[2].linewidth = 1 + 0.8 * zoomFade(away, 5);
    for (const t of this.tiles.values()) if (t) t.mesh.visible = small > 0;

    if (this.tick++ % 6 === 0) {
      this.loadAround(target, away);
      const e = camera.matrixWorld.elements;
      const now = [...e, view.w, view.h].map((n) => n.toFixed(3)).join();
      if (now !== this.lastView) {
        this.lastView = now;
        this.placeNames(camera, away, view, blocked());
      }
    }
    const k = Math.min(1, dt * 7);
    for (const n of this.names.values()) {
      n.opacity += ((n.wanted ? 1 : 0) - n.opacity) * k;
      n.sprite.material.opacity = n.opacity;
      n.sprite.visible = n.opacity > 0.03;
    }
  }

  private placeNames(camera: THREE.PerspectiveCamera, away: number, view: { w: number; h: number }, blocked: readonly ScreenBox[]): void {
    const showsAt = [STREET_ZOOM.primaryNames, STREET_ZOOM.secondaryNames, STREET_ZOOM.smallNames] as const;
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const toScreen = (x: number, y: number, z: number): ScreenPoint | null => {
      const e = m.elements;
      if (e[3]! * x + e[7]! * y + e[11]! * z + e[15]! <= camera.near) return null;
      v.set(x, y, z).applyMatrix4(m);
      return { x: ((v.x + 1) / 2) * view.w, y: ((1 - v.y) / 2) * view.h };
    };
    interface Found extends NameCandidate { lines: ScreenPoint[][]; from: { street: Street; first: number }[] }
    const found = new Map<string, Found>();
    for (const b of this.batches()) {
      const rank = b.streets[0]?.rank;
      if (rank === undefined || away > showsAt[rank]) continue;
      for (const street of b.streets) {
        let run: ScreenPoint[] = [];
        let first = 0;
        const end = () => {
          if (run.length > 1) {
            let c = found.get(street.name);
            if (!c) {
              const px = this.nameSprite(street.name);
              const held = px.wanted ? toScreen(px.sprite.position.x, px.sprite.position.y, px.sprite.position.z) : null;
              c = { key: street.name, rank, lines: [], from: [], w: px.w, h: px.h, held };
              found.set(street.name, c);
            }
            c.lines.push(run);
            c.from.push({ street, first });
          }
          run = [];
        };
        for (let i = 0; i < street.ft.length; i++) {
          const p = toScreen(street.xz[i * 2]!, this.hooks.lineY(street.ft[i]!), street.xz[i * 2 + 1]!);
          if (!p || p.x < -200 || p.y < -200 || p.x > view.w + 200 || p.y > view.h + 200) {
            end();
            continue;
          }
          if (!run.length) first = i;
          run.push(p);
        }
        end();
      }
    }
    for (const n of this.names.values()) n.wanted = false;
    const unit = 2 / (camera.projectionMatrix.elements[5]! * view.h);
    for (const place of placeStreetNames([...found.values()], blocked, view, MOST_NAMES)) {
      const { street, first } = found.get(place.key)!.from[place.line]!;
      const i = first + place.piece;
      const mix = (a: number, b: number) => a + (b - a) * place.part;
      const n = this.nameSprite(place.key);
      n.sprite.position.set(
        mix(street.xz[i * 2]!, street.xz[i * 2 + 2]!),
        mix(this.hooks.lineY(street.ft[i]!), this.hooks.lineY(street.ft[i + 1]!)),
        mix(street.xz[i * 2 + 1]!, street.xz[i * 2 + 3]!),
      );
      n.sprite.scale.set(n.w * unit, n.h * unit, 1);
      n.sprite.material.rotation = place.angle;
      n.wanted = true;
      n.usedAt = this.tick;
    }
    if (this.names.size > MOST_NAME_IMAGES) {
      const old = [...this.names].filter(([, n]) => !n.wanted && n.opacity < 0.03).sort((a, b) => a[1].usedAt - b[1].usedAt);
      for (const [key, n] of old.slice(0, this.names.size - MOST_NAME_IMAGES)) this.dropName(key, n);
    }
  }

  private nameSprite(name: string): NameSprite {
    const had = this.names.get(name);
    if (had) return had;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const font = `600 ${NAME_PX * 2}px system-ui, sans-serif`;
    if (ctx) ctx.font = font;
    canvas.width = Math.ceil(ctx?.measureText(name).width ?? name.length * NAME_PX) + 16;
    canvas.height = NAME_PX * 2 + 14;
    if (ctx) this.drawName(ctx, name, font, canvas.height / 2);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false }),
    );
    sprite.visible = false;
    sprite.renderOrder = 6;
    sprite.raycast = () => {};
    this.nameGroup.add(sprite);
    const made = { sprite, w: canvas.width / 2, h: canvas.height / 2, opacity: 0, wanted: false, usedAt: this.tick };
    this.names.set(name, made);
    return made;
  }

  private drawName(ctx: CanvasRenderingContext2D, name: string, font: string, middle: number): void {
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(8, 13, 24, 0.92)";
    ctx.strokeText(name, 8, middle);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(name, 8, middle);
  }

  private dropName(key: string, n: NameSprite): void {
    this.nameGroup.remove(n.sprite);
    n.sprite.material.map?.dispose();
    n.sprite.material.dispose();
    this.names.delete(key);
  }

  dispose(): void {
    this.stop.abort();
    for (const timer of this.retries) clearTimeout(timer);
    this.retries.clear();
    for (const b of this.batches()) b.mesh.geometry.dispose();
    for (const [key, n] of [...this.names]) this.dropName(key, n);
    for (const mat of Object.values(this.mats)) mat.dispose();
    this.tiles.clear();
    this.group.clear();
  }
}
