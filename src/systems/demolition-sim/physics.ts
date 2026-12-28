/**
 * 💥 SIMULATED REAL-LIFE STRUCTURAL DEMOLITION PHYSICS ENGINE
 *
 * Pure deterministic structural load-path, compressive/buckling stress redistribution, sequential
 * millisecond blast charges, progressive collapse, and 3D rigid-body slab impact physics.
 * Zero Three.js / DOM imports so Node tests prove conservation, load redistribution, and collapse mechanics.
 */

export type DemoPresetId = "center-implosion" | "directional-topple" | "sequential-pancake";

export interface ColumnNode {
  id: string;
  floor: number;   // 0..FLOORS-1 (0 = ground floor)
  colX: number;    // 0..COLS_X-1
  colZ: number;    // 0..COLS_Z-1
  x: number;       // meters
  y: number;       // meters (base height)
  z: number;       // meters
  height: number;  // meters
  intact: boolean;
  failedBy: "none" | "blast" | "overload" | "impact";
  capacityKn: number;
  loadKn: number;
  stressRatio: number; // demand / capacity (>= 1.0 buckles!)
  chargeDelayMs: number | null;
}

export interface SlabBody {
  id: string;
  floor: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  omegaX: number;
  omegaZ: number;
  massTons: number;
  width: number;
  depth: number;
  thickness: number;
  grounded: boolean;
}

export interface DebrisChunk {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
}

export interface DemoWorld {
  preset: DemoPresetId;
  detonated: boolean;
  elapsedMs: number;
  gravity: number;         // m/s^2 (default 9.81)
  concreteStrength: number; // multiplier 0.5 .. 1.8
  columns: ColumnNode[];
  slabs: SlabBody[];
  debris: DebrisChunk[];
  peakStressRatio: number;
  kineticEnergyMj: number;
  footprintContainmentPct: number;
}

export const FLOORS = 6;
export const COLS_X = 4;
export const COLS_Z = 2;
export const FLOOR_HEIGHT = 3.6; // meters
export const BAY_X = 4.2;        // meters
export const BAY_Z = 4.6;        // meters
export const SLAB_MASS_TONS = 140;

export function createBuildingWorld(
  preset: DemoPresetId = "center-implosion",
  concreteStrength = 1.0,
): DemoWorld {
  if (!Number.isFinite(concreteStrength) || concreteStrength <= 0) concreteStrength = 1;
  const columns: ColumnNode[] = [];
  const slabs: SlabBody[] = [];

  for (let f = 0; f < FLOORS; f++) {
    const slabY = (f + 1) * FLOOR_HEIGHT;
    slabs.push({
      id: `slab-${f}`,
      floor: f,
      x: 0,
      y: slabY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      omegaX: 0,
      omegaZ: 0,
      massTons: SLAB_MASS_TONS,
      width: (COLS_X - 1) * BAY_X + 2.2,
      depth: (COLS_Z - 1) * BAY_Z + 2.2,
      thickness: 0.42,
      grounded: false,
    });

    // Lower floors have thicker columns designed for ~1.65x safety factor under normal gravity
    const floorsAbove = FLOORS - f;
    const baseDesignLoadPerColKn = ((floorsAbove * SLAB_MASS_TONS * 9.81) / (COLS_X * COLS_Z));
    const capacityKn = baseDesignLoadPerColKn * 1.65;

    for (let cx = 0; cx < COLS_X; cx++) {
      for (let cz = 0; cz < COLS_Z; cz++) {
        const x = (cx - (COLS_X - 1) / 2) * BAY_X;
        const z = (cz - (COLS_Z - 1) / 2) * BAY_Z;
        let chargeDelayMs: number | null = null;
        if (preset === "center-implosion") {
          if (f === 0 || f === 1) {
            if (cx === 1 || cx === 2) chargeDelayMs = f * 180;
            else chargeDelayMs = 260 + f * 180;
          } else if (f === 3 && (cx === 1 || cx === 2)) {
            chargeDelayMs = 450;
          }
        } else if (preset === "directional-topple") {
          // Blast East columns (cx=3) first, then cx=2, leaving West hinge intact -> tilts East (+X)!
          if (f === 0 || f === 1) {
            if (cx === 3) chargeDelayMs = 0;
            else if (cx === 2) chargeDelayMs = 190;
            else if (cx === 1 && f === 0) chargeDelayMs = 460;
          }
        } else if (preset === "sequential-pancake") {
          if (f === 0) chargeDelayMs = 0;
          else if (f === 2) chargeDelayMs = 340;
          else if (f === 4) chargeDelayMs = 680;
        }

        columns.push({
          id: `col-${f}-${cx}-${cz}`,
          floor: f,
          colX: cx,
          colZ: cz,
          x,
          y: f * FLOOR_HEIGHT,
          z,
          height: FLOOR_HEIGHT,
          intact: true,
          failedBy: "none",
          capacityKn,
          loadKn: baseDesignLoadPerColKn,
          stressRatio: baseDesignLoadPerColKn / capacityKn,
          chargeDelayMs,
        });
      }
    }
  }

  const world: DemoWorld = {
    preset,
    detonated: false,
    elapsedMs: 0,
    gravity: 9.81,
    concreteStrength,
    columns,
    slabs,
    debris: [],
    peakStressRatio: 0,
    kineticEnergyMj: 0,
    footprintContainmentPct: 100,
  };
  recomputeStructuralLoads(world);
  return world;
}

/**
 * Computes realistic axial + eccentric bending load demand on every surviving column on every floor.
 * When columns on one side disappear, the centroid of support shifts, creating overturning moment
 * that sharply amplifies compressive stress on the nearest surviving columns!
 */
export function recomputeStructuralLoads(world: DemoWorld): void {
  let peak = 0;
  for (let f = 0; f < FLOORS; f++) {
    const floorCols = world.columns.filter((c) => c.floor === f);
    const alive = floorCols.filter((c) => c.intact);
    const floorsSupported = FLOORS - f;
    const totalWeightKn = floorsSupported * SLAB_MASS_TONS * world.gravity;

    if (alive.length === 0) {
      for (const c of floorCols) {
        c.loadKn = 0;
        c.stressRatio = 0;
      }
      continue;
    }

    const avgX = alive.reduce((s, c) => s + c.x, 0) / alive.length;
    const avgZ = alive.reduce((s, c) => s + c.z, 0) / alive.length;
    const sumDx2 = alive.reduce((s, c) => s + (c.x - avgX) ** 2, 0);
    const sumDz2 = alive.reduce((s, c) => s + (c.z - avgZ) ** 2, 0);
    const basePerCol = totalWeightKn / alive.length;

    // Exact static beam-bending equilibrium: axial load + overturning moment M = W * (0 - avg)
    // distributes compression linearly across surviving columns while conserving total vertical weight!
    for (const c of floorCols) {
      if (!c.intact) {
        c.loadKn = 0;
        c.stressRatio = 0;
        continue;
      }
      const bendX = sumDx2 > 1e-4 ? (totalWeightKn * (0 - avgX) * (c.x - avgX)) / sumDx2 : 0;
      const bendZ = sumDz2 > 1e-4 ? (totalWeightKn * (0 - avgZ) * (c.z - avgZ)) / sumDz2 : 0;
      c.loadKn = Math.max(0, basePerCol + bendX + bendZ);
      c.stressRatio = c.loadKn / Math.max(1, c.capacityKn * world.concreteStrength);
      if (c.stressRatio > peak) peak = c.stressRatio;
    }
  }
  world.peakStressRatio = peak;
}

function spawnColumnDebris(world: DemoWorld, col: ColumnNode, blastBoost: number) {
  const pullIn = world.preset === "center-implosion" ? -Math.sign(col.x) * 1.6 : 0;
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + col.floor * 0.7;
    world.debris.push({
      x: col.x,
      y: col.y + col.height * 0.5,
      z: col.z,
      vx: Math.cos(ang) * (1.2 + blastBoost * 2.2) + pullIn,
      vy: 1.0 + blastBoost * 1.8,
      vz: Math.sin(ang) * (1.1 + blastBoost * 1.8),
      size: 0.35 + (k % 2) * 0.2,
      age: 0,
    });
  }
  if (world.debris.length > 260) world.debris.splice(0, world.debris.length - 260);
}

/** Advances the structural demolition simulation by fixed dt seconds. */
export function stepDemolition(world: DemoWorld, dtRaw: number): void {
  if (!Number.isFinite(dtRaw)) return;
  const dt = Math.max(0, Math.min(0.033, dtRaw));
  if (!world.detonated || dt <= 0) return;

  world.elapsedMs += dt * 1000;

  // 1. Trigger timed explosive charges
  for (const col of world.columns) {
    if (col.intact && col.chargeDelayMs !== null && world.elapsedMs >= col.chargeDelayMs) {
      col.intact = false;
      col.failedBy = "blast";
      spawnColumnDebris(world, col, 1.0);
    }
  }

  // 2. Recompute load-path redistribution & buckle overloaded columns (DCR >= 1.0)
  recomputeStructuralLoads(world);
  // Single authoritative overturning-torque pass (measured about support hinge via parallel-axis inertia I = w^2/12 + lever^2)
  for (let f = 0; f < FLOORS; f++) {
    const slab = world.slabs[f]!;
    const alive = world.columns.filter((c) => c.floor === f && c.intact);
    if (alive.length > 0 && alive.length < COLS_X * COLS_Z) {
      const supportCentroidX = alive.reduce((s, c) => s + c.x, 0) / alive.length;
      const leverArm = slab.x - supportCentroidX;
      if (Math.abs(leverArm) > 0.65) {
        const inertiaAboutHinge = (slab.width * slab.width) / 12 + leverArm * leverArm;
        const alphaZ = -(world.gravity * leverArm) / inertiaAboutHinge;
        for (let up = f; up < FLOORS; up++) {
          const upper = world.slabs[up]!;
          const heightAboveHinge = Math.max(FLOOR_HEIGHT, upper.y - f * FLOOR_HEIGHT);
          upper.omegaZ += alphaZ * dt * 1.4;
          upper.vx += -alphaZ * heightAboveHinge * dt * 0.45;
        }
      }
    }
  }
  for (const col of world.columns) {
    if (col.intact && col.stressRatio >= 1.0) {
      col.intact = false;
      col.failedBy = "overload";
      spawnColumnDebris(world, col, 0.35);
    }
  }
  recomputeStructuralLoads(world);

  // 3. Integrate 3D rigid-body slab motion + progressive pancake impact crushing!
  let totalKeMj = 0;
  for (let f = 0; f < FLOORS; f++) {
    const slab = world.slabs[f]!;
    const supportCols = world.columns.filter((c) => c.floor === f && c.intact);

    // Rest height below this slab (ground or stacked lower slab)
    const lowerSlab = f > 0 ? world.slabs[f - 1]! : null;
    const minRestY = lowerSlab ? lowerSlab.y + lowerSlab.thickness + 0.22 : slab.thickness * 0.5;

    if (supportCols.length === 0) {
      slab.vy -= world.gravity * dt;
    } else {
      // Supported floor still drops proportionally if tilting hard over an asymmetric hinge
      const supportCentroidX = supportCols.reduce((s, c) => s + c.x, 0) / supportCols.length;
      const leverArm = slab.x - supportCentroidX;
      if (Math.abs(leverArm) > 0.65) {
        slab.vy -= world.gravity * Math.min(0.85, Math.abs(Math.sin(slab.rotZ)) * 1.35) * dt;
      } else {
        const targetY = (lowerSlab ? lowerSlab.y : 0) + FLOOR_HEIGHT;
        if (slab.y > targetY + 0.05) {
          slab.vy -= world.gravity * dt;
        } else {
          slab.vy *= 0.5;
        }
      }
    }

    slab.x += slab.vx * dt;
    slab.y += slab.vy * dt;
    slab.z += slab.vz * dt;
    slab.rotZ = Math.max(-1.35, Math.min(1.35, slab.rotZ + slab.omegaZ * dt));
    slab.rotX = Math.max(-0.6, Math.min(0.6, slab.rotX + slab.omegaX * dt));

    // Floor-on-floor pancake collision: heavy falling slab crushes intact columns directly beneath!
    if (lowerSlab && slab.y < lowerSlab.y + FLOOR_HEIGHT * 0.72 && slab.vy < -2.4) {
      for (const c of world.columns) {
        if (c.floor === f && c.intact) {
          c.intact = false;
          c.failedBy = "impact";
          spawnColumnDebris(world, c, 0.5);
        }
      }
      // Also transfer downward impact momentum to lower floor!
      if (f > 0) {
        for (const c of world.columns) {
          if (c.floor === f - 1 && c.intact && Math.abs(slab.vy) > 4.2) {
            c.intact = false;
            c.failedBy = "impact";
            spawnColumnDebris(world, c, 0.5);
          }
        }
      }
    }

    // Ground / lower-slab impact resolution using RELATIVE velocity so slabs never bounce upward off falling slabs!
    if (slab.y <= minRestY) {
      slab.y = minRestY;
      const lowerVy = lowerSlab ? lowerSlab.vy : 0;
      const relClosingSpeed = Math.max(0, lowerVy - slab.vy);
      if (relClosingSpeed > 1.8 && f + 1 < FLOORS) {
        const dynamicAmplifier = 1 + (relClosingSpeed * relClosingSpeed) / (world.gravity * 0.45);
        for (const c of world.columns) {
          if (c.floor === f + 1 && c.intact && c.stressRatio * dynamicAmplifier >= 1.0) {
            c.intact = false;
            c.failedBy = "impact";
            spawnColumnDebris(world, c, 0.45);
          }
        }
      }
      if (relClosingSpeed > 1.2) {
        slab.vy = lowerVy + relClosingSpeed * 0.12; // inelastic concrete crush relative to surface below
      } else {
        slab.vy = Math.min(0, lowerVy);
        if (!lowerSlab || lowerSlab.grounded) slab.grounded = true;
      }
      slab.vx *= Math.exp(-dt * 4.5);
      slab.vz *= Math.exp(-dt * 4.5);
      slab.omegaZ *= Math.exp(-dt * 5.0);
    }

    // Keep surviving columns visually anchored between slabs
    const speed2 = slab.vx * slab.vx + slab.vy * slab.vy + slab.vz * slab.vz;
    totalKeMj += (0.5 * (slab.massTons * 1000) * speed2) / 1_000_000;
  }

  // 4. Step debris chunks
  for (const d of world.debris) {
    d.age += dt;
    d.vy -= world.gravity * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;
    if (d.y < d.size * 0.5) {
      d.y = d.size * 0.5;
      d.vy *= -0.18;
      d.vx *= 0.82;
      d.vz *= 0.82;
    }
  }

  // 5. Mass-weighted footprint containment (% of total slab + debris mass inside safe X and Z blast perimeter)
  const safeHalfX = ((COLS_X - 1) * BAY_X) / 2 + 4.0;
  const safeHalfZ = ((COLS_Z - 1) * BAY_Z) / 2 + 4.0;
  let insideMass = 0;
  let totalMass = 0;
  for (const s of world.slabs) {
    totalMass += s.massTons;
    if (Math.abs(s.x) <= safeHalfX && Math.abs(s.z) <= safeHalfZ) insideMass += s.massTons;
  }
  for (const d of world.debris) {
    const m = 0.4; // metric tons per concrete spall chunk
    totalMass += m;
    if (Math.abs(d.x) <= safeHalfX && Math.abs(d.z) <= safeHalfZ) insideMass += m;
  }
  world.footprintContainmentPct = Math.round((insideMass / Math.max(1, totalMass)) * 100);
  world.kineticEnergyMj = Number(totalKeMj.toFixed(2));
}
