import * as THREE from "three";
import { create } from "zustand";
import type { Vec3 } from "../playtest/physics.ts";

// PowerLandings.java. Movement is in blocks/s, effect timings in game ticks.
export const STOP = 0, DISSOLVE = 1, PLOUGH = 2;
export const DISSOLVE_ABOVE = 25, PLOUGH_ABOVE = 15, MAX_SLIDE = 5, FULL_SPEED = 28;
export const STOP_SIDE = 6, STOP_CORNER = 8;
const LIGHT_AHEAD = 1.6, BUMP_EARLY = 2, HZ = 20;
const modes = ["stop", "dissolve", "plough"] as const;
const takes = { stop: STOP, dissolve: DISSOLVE, plough: PLOUGH } as const;
export type LandingMode = keyof typeof takes;
let hideNote: ReturnType<typeof setTimeout> | undefined;
type PowerSlam = {
  mode: LandingMode; setMode(mode: LandingMode): void;
  /** Why the last slam did not happen, shown for a moment while you play. */
  note: string; say(note: string): void;
};
export const usePowerSlam = create<PowerSlam>((set) => ({
  mode: "dissolve", setMode: mode => set({ mode }),
  note: "", say(note) {
    clearTimeout(hideNote);
    set({ note });
    if (note) hideNote = setTimeout(() => set({ note: "" }), 2600);
  },
}));

type Point = Readonly<Vec3> | THREE.Vector3Like;
type Direction = Point | readonly [number, number] | Pick<THREE.Vector3Like, "x" | "z">;
const vector = (p: Point) => "x" in p ? new THREE.Vector3(p.x, p.y, p.z) : new THREE.Vector3(...p);
// Past about 1e15 a block coordinate no longer changes when you add one, so a scan never ends.
// A billion blocks is far outside any world. NaN and Infinity fail the test too.
const placeable = (p: THREE.Vector3) => Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1e9;
const nowhere = (): PowerLandingPlan => ({ mode: "stop", take: STOP, from: new THREE.Vector3(), to: new THREE.Vector3(),
  dir: new THREE.Vector3(), length: 0, speed: 0, ticks: 0, cells: [] });
// A boolean world treats all solids as removable. Richer worlds can mark containers,
// claims and constructs protected, and bedrock unbreakable (halts the slide on it).
type Solid = (x: number, y: number, z: number) => boolean | "protected" | "unbreakable";
export type LandingCell = {
  at: Vec3;
  lit: number;
  cleared: number;
  side: number;
  /** PowerLandingFx velocity, blocks per tick. */
  throwVelocity?: THREE.Vector3;
};

type PowerLandingPlan = {
  mode: LandingMode; take: number; from: THREE.Vector3; to: THREE.Vector3; dir: THREE.Vector3;
  length: number; speed: number; ticks: number; cells: LandingCell[];
};

export function aboveLandingThreshold(speed: number, mode: LandingMode) {
  return mode === "stop" || speed > (mode === "plough" ? PLOUGH_ABOVE : DISSOLVE_ABOVE);
}

function reach(length: number, ticks: number, s: number) {
  if (s <= 0) return 0;
  if (s >= length) return ticks;
  return Math.ceil(ticks * (1 - Math.sqrt(1 - s / length)) - 1e-6);
}

/** Visit each successive centre column once. Keep Java's 0.1 step even at negative coordinates. */
function* columns(from: THREE.Vector3, dir: THREE.Vector3, length: number) {
  let lastX, lastZ;
  for (let s = 0; s <= length + 1e-6; s += .1) {
    const x = Math.floor(from.x + dir.x * s), z = Math.floor(from.z + dir.z * s);
    if (x !== lastX || z !== lastZ) {
      yield { x, z, s };
      lastX = x; lastZ = z;
    }
  }
}

function clip(from: THREE.Vector3, dir: THREE.Vector3, y: number, length: number, solid: Solid) {
  for (const { x, z, s } of columns(from, dir, length)) {
    if (!s) continue;
    const bump = solid(x, y + 1, z);
    if ((bump && bump !== true) || solid(x, y + 2, z)) return Math.max(0, s - .4);
    if (solid(x, y, z) === "unbreakable") return Math.min(length, s + .5);
  }
  return length;
}

/** Plan against the touchdown snapshot, before carving any cells. Origin is the feet. */
export function computePowerLanding(speed: number, dirXZ: Direction, origin: Point,
  preferred: LandingMode | typeof STOP | typeof DISSOLVE | typeof PLOUGH, isSolid: Solid): PowerLandingPlan {
  const from = vector(origin);
  if (!placeable(from)) return nowhere();
  const cx = Math.floor(from.x), cz = Math.floor(from.z);
  const dir = "x" in dirXZ ? new THREE.Vector3(dirXZ.x, 0, dirXZ.z)
    : new THREE.Vector3(dirXZ[0], 0, dirXZ.length === 2 ? dirXZ[1] : dirXZ[2]);
  let mode: LandingMode = (typeof preferred === "number" ? modes[preferred] : modes.find(m => m === preferred)) ?? "stop";
  const heading = dir.lengthSq();
  if (!Number.isFinite(speed)) { speed = 0; mode = "stop"; }
  for (let h = Math.floor(from.y + .2); h >= Math.floor(from.y) - 3; h--) {
    if (isSolid(cx, h, cz)) { from.y = h + 1; break; }
  }
  const y = Math.floor(from.y - .05);
  if (!aboveLandingThreshold(speed, mode) || !Number.isFinite(heading) || heading <= 1e-6) mode = "stop";
  if (mode === "stop") dir.setScalar(0);
  else dir.normalize();
  let length = mode === "stop" ? 0 : clip(from, dir, y, Math.min(MAX_SLIDE, MAX_SLIDE * speed / FULL_SPEED), isSolid);
  if (length < .3) { mode = "stop"; length = 0; dir.setScalar(0); }
  const ticks = length ? Math.max(1, Math.round(2 * length / speed * HZ)) : 0;
  const to = from.clone().addScaledVector(dir, length);
  const haltX = Math.floor(to.x), haltZ = Math.floor(to.z);
  const alongX = Math.abs(dir.x) >= Math.abs(dir.z);
  const seen = new Set<string>(), cells: LandingCell[] = [];
  // Repeatable variation for the client throws, independent of the world's RNG.
  const random = randomSource();
  function add(x: number, z: number, lit: number, cleared: number, side: number) {
    const key = x + "," + z;
    if ((x === haltX && z === haltZ) || seen.has(key)) return;
    seen.add(key);
    // FlightSlams.surface(column, 1) takes the highest exposed solid, never a buried layer.
    for (let h = y + 1; h >= y - 1; h--) {
      const block = isSolid(x, h, z);
      if (!block || isSolid(x, h + 1, z)) continue;
      if (block !== true) return;
      if (h > y) { lit = Math.max(-1, lit - BUMP_EARLY); cleared = Math.max(1, cleared - BUMP_EARLY); }
      const cell: LandingCell = { at: [x, h, z], lit, cleared, side };
      if (mode === "plough") {
        // The middle alternates. Orient the outer throws by their actual side of the
        // path so that reversing direction never throws both banks into the trench.
        const along = Math.floor((x + .5 - from.x) * dir.x + (z + .5 - from.z) * dir.z);
        const sign = side ? side * Math.sign(alongX ? dir.x : -dir.z) : (along & 1) ? -1 : 1;
        cell.throwVelocity = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(sign * (.24 + random() * .08))
          .addScaledVector(dir, speed / HZ * (.08 + random() * .08));
        cell.throwVelocity.y = .24 + random() * .06;
      }
      cells.push(cell);
      return;
    }
  }
  if (mode === "stop") {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const corner = dx !== 0 && dz !== 0;
      add(cx + dx, cz + dz, corner ? 1 : 0, corner ? STOP_CORNER : STOP_SIDE, 0);
    }
  } else {
    for (const { x, z, s } of columns(from, dir, length)) {
      if (x === haltX && z === haltZ) break;
      const cleared = Math.max(1, reach(length, ticks, s));
      const lit = s <= LIGHT_AHEAD ? -1 : reach(length, ticks, s - LIGHT_AHEAD);
      add(x, z, lit, cleared, 0);
      for (const side of [-1, 1]) add(alongX ? x : x + side, alongX ? z + side : z, lit + 1, cleared + 1, side);
    }
  }
  return { mode, take: takes[mode], from, to, dir, length, speed, ticks, cells };
}

/** FlightSlams.cells: the top block of each column goes, ring by ring outward, following the ground 2 blocks up and
 * down. The block under your feet stays. A flight slam clears the whole 7x7; other hard landings a round `radius`. */
export function computeSlamCrater(origin: Point, radius: number, square: boolean, isSolid: Solid): PowerLandingPlan {
  const from = vector(origin);
  if (!placeable(from) || !Number.isFinite(radius)) return nowhere();
  const cx = Math.floor(from.x), cz = Math.floor(from.z), y = Math.floor(from.y - .05);
  const cells: LandingCell[] = [], reach = square ? Math.floor(radius) : Math.ceil(radius);
  for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
    const d = Math.hypot(dx, dz), ring = Math.round(d);
    if (!ring || (!square && d > radius)) continue;
    for (let h = y + 2; h >= y - 2; h--) {
      const block = isSolid(cx + dx, h, cz + dz);
      if (!block || isSolid(cx + dx, h + 1, cz + dz)) continue;
      if (block === true) cells.push({ at: [cx + dx, h, cz + dz], lit: ring - 1, cleared: 4 + 2 * ring + SLAM_GLOW, side: 0 });
      break;
    }
  }
  return { mode: "stop", take: STOP, from, to: from.clone(), dir: new THREE.Vector3(), length: 0, speed: 0, ticks: 0, cells };
}
const SLAM_GLOW = 6;

function randomSource() {
  let seed = 400;
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

const MAX_FLIGHT = 600; // 30 seconds of ticks. A real throw lands in about one.
const WAVE = 7, WAVE_SPEED = .6;

/** FlightSlams.launch sets velocity on tick one. Shockwaves.SPEED controls the
 * visible wavefront. The caller supplies eligible targets and applies each impulse
 * once, in simulator units (blocks/s). Impact speed brightens the rings. */
export function computeSlamShockwave<T extends Point | { position: Point }>(
  origin: Point, impactSpeed: number, targets: readonly T[],
) {
  const centre = vector(origin), placed = placeable(centre);
  const hits: { target: T; impulse: THREE.Vector3 }[] = [];
  if (placed) for (const target of new Set(targets)) {
    const out = vector("position" in target ? target.position : target).sub(centre);
    if (!(Math.abs(out.y) <= 3)) continue; // written so that NaN is skipped as well
    out.y = 0;
    const d = out.length();
    if (!(d <= WAVE)) continue;
    if (d < .001) out.set(1, 0, 0);
    else out.divideScalar(d);
    out.multiplyScalar(Math.max(.15, .95 - .111 * d));
    out.y = Math.max(.35, .65 - .0344 * d);
    hits.push({ target, impulse: out.multiplyScalar(HZ) });
  }

  const geometry = new THREE.RingGeometry(.966, 1, 96).rotateX(-Math.PI / 2);
  const material = hardLight();
  const mesh = new THREE.Mesh(geometry, material);
  if (placed) mesh.position.copy(centre);
  mesh.position.y += .035;
  for (const scale of [.84, .7]) {
    const echo = new THREE.Mesh(geometry, material);
    echo.scale.setScalar(scale);
    mesh.add(echo);
  }
  const brightness = .5 + .5 * THREE.MathUtils.clamp(Number.isFinite(impactSpeed) ? impactSpeed / FULL_SPEED : 0, 0, 1);
  function update(seconds: number) {
    const radius = Math.min(WAVE, (Number.isFinite(seconds) ? Math.max(0, seconds) : 0) * HZ * WAVE_SPEED);
    mesh.scale.setScalar(radius);
    material.opacity = brightness * (1 - THREE.MathUtils.smoothstep(radius, WAVE * .72, WAVE));
    mesh.visible = placed && radius > 0 && radius < WAVE;
    return radius;
  }
  update(0);
  return {
    hits, launchTick: 1, radius: WAVE, mesh, update,
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

function hardLight() {
  return new THREE.MeshBasicMaterial({
    color: 0x52ffac, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

/** PowerLandingFx. Advance using elapsed seconds from touchdown. Each update
 * returns only newly cleared cells, ready for BlockEdits.carveCells. */
export function createLandingEffect(plan: PowerLandingPlan) {
  const { cells, from, dir, length, speed, ticks, mode } = plan;
  const group = new THREE.Group(), material = hardLight();
  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, Math.max(1, cells.length * 10));
  cubes.frustumCulled = false;
  cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(cubes);
  const blade = mode === "plough" && placeable(from) ? ploughBlade(material) : null;
  if (blade) {
    blade.rotation.y = Math.atan2(dir.x, dir.z);
    group.add(blade);
  }
  const random = randomSource();
  const pieces = cells.map(cell => {
    const centre = new THREE.Vector3(...cell.at).addScalar(.5);
    const rest = centre.clone();
    // A throw with no real speed or floor just crumbles where it is.
    const v = cell.throwVelocity && placeable(cell.throwVelocity) && placeable(from) ? cell.throwVelocity : null;
    let flight = 0;
    if (v) {
      const vel = v.clone();
      do {
        rest.add(vel);
        vel.y -= .045;
        flight++;
      } while (flight < MAX_FLIGHT && (vel.y >= 0 || rest.y > from.y + .5));
      rest.set(Math.floor(rest.x) + .5, from.y + .5, Math.floor(rest.z) + .5);
    }
    const burst = cell.cleared + (v ? flight + 12 : 0);
    const spread = v ? .06 : .08;
    const pixels = Array.from({ length: 10 }, () => ({
      pos: rest.clone().add(new THREE.Vector3(random() - .5, random() - .5, random() - .5).multiplyScalar(.8)),
      vel: new THREE.Vector3((random() - .5) * spread, .08 + random() * .16, (random() - .5) * spread)
        .addScaledVector(dir, v ? 0 : speed / HZ * .35),
      size: .09 + random() * .08, life: 12 + Math.floor(random() * 11),
    }));
    return { cell, v, centre, rest, flight, burst, pixels };
  });
  const matrix = new THREE.Matrix4(), pos = new THREE.Vector3();
  function cube(at: THREE.Vector3, size: number, turn = 0) {
    matrix.makeRotationZ(turn).scale(scale.setScalar(size)).setPosition(at);
    cubes.setMatrixAt(cubes.count++, matrix);
  }
  const scale = new THREE.Vector3();
  let previous = -1;
  function update(seconds: number) {
    const ticked = seconds * HZ, age = Number.isFinite(ticked) ? Math.max(0, ticked) : 0;
    const due: LandingCell[] = [];
    cubes.count = 0;
    for (const { cell, v, centre, rest, flight, burst, pixels } of pieces) {
      if (age < cell.lit) continue;
      const t = age - cell.cleared;
      if (t < 0) { cube(centre, 1.008); continue; }
      if (previous < cell.cleared) due.push(cell);
      if (v && age < burst) {
        if (t >= flight) cube(rest, .98);
        else {
          pos.copy(centre).addScaledVector(v, t);
          pos.y -= .045 * t * (t - 1) / 2;
          cube(pos, .98, t * .24);
        }
        continue;
      }
      const k = age - burst;
      for (const pixel of pixels) {
        if (k >= pixel.life) continue;
        // Sum of the per-tick .92 horizontal drag and .02 vertical acceleration.
        pos.copy(pixel.pos).addScaledVector(pixel.vel, (1 - .92 ** k) / .08);
        pos.y = pixel.pos.y + pixel.vel.y * k - .02 * k * (k - 1) / 2;
        cube(pos, pixel.size * (1 - k / pixel.life), k * .2);
      }
    }
    if (blade) {
      const after = Math.max(0, age - ticks);
      const forward = length * (1 - (1 - (ticks > 0 ? Math.min(1, age / ticks) : 1)) ** 2);
      blade.position.copy(from).addScaledVector(dir, forward + .65 + after * .25);
      blade.scale.y = Math.min(1, age / 1.5) * Math.max(0, 1 - after / 9);
      blade.visible = blade.scale.y > 0;
    }
    previous = Math.max(previous, age);
    cubes.instanceMatrix.needsUpdate = true;
    return due;
  }
  update(0);
  return {
    group, update,
    dispose() {
      group.removeFromParent(); cubes.dispose(); cubes.geometry.dispose();
      blade?.geometry.dispose(); material.dispose();
    },
  };
}

/** Two wings meet at a forward tip, with the top edge curled ahead. */
function ploughBlade(material: THREE.MeshBasicMaterial) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, 0, 0, .75, .25,
    -1.65, 0, -.45, -1.65, .75, -.2,
    1.65, 0, -.45, 1.65, .75, -.2,
  ], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3, 0, 4, 1, 4, 5, 1]);
  return new THREE.Mesh(geometry, material);
}
