/** Headless lab. Advance one tick at a time and consume each returned event batch once. */
const spec = {
  schema: "sim-spec",
  version: 1,
  targets: ["mc-allin", "Unreal.DataAsset"],
  units: { ticksPerSecond: 20, centimetersPerBlock: 100, angles: "degrees", up: "+Y", forward: "+X", right: "+Z" },
  heat: {
    stages: ["intact", "singed_glowing", "charred_ash"],
    coolingTicks: 120, peakEmission: 1, coolingPower: 2,
  },
  tree: {
    stages: ["intact", "burning", "charred"],
    ignitionHeat: 0.5, ticksPerLevel: 8, trunkBurnTicks: 48, canopyBurnTicks: 24,
    collapseIntegrity: 0.25, fallTicks: 16, fallDegrees: 90,
  },
  pig: {
    stages: ["alive", "singed", "crisp"],
    singedDose: 1, crispDose: 16, fireHeat: 1, doseUnit: "heat*tick",
    drops: [{ item: "cooked_pork", count: 1 }, { item: "bacon", count: 2 }],
    shape: "block",
  },
  gait: {
    model: "astra96_godzilla_furnace", stepTicks: 24, stepLength: 4, halfWidth: 2,
    doubleSupportTicks: 5, lift: 1.2, sway: 0.55, compression: 0.32,
    tailYaw: 18, braceDepth: 1.4, bracePitch: 12, braceTicks: 8,
    cameraImpulse: 0.65, groundImpulse: 1, footprintRadius: 1,
  },
} as const;

export function exportUnrealSimSpec() {
  return structuredClone(spec);
}

const { heat, tree, pig, gait } = spec;
type Cell = { x: number; z: number };
type Wood = Cell & { y: number; kind: "trunk" | "canopy" };
type Pig = Cell & { id: string; dose: number; stage: typeof pig.stages[number] };
type Strike = Cell & { foot: "left" | "right"; cameraImpulse: number; groundImpulse: number };
/** Joining to text writes -0 as "0", so both zeros share one cell. */
const key = (x: number, z: number) => Math.floor(x) + "," + Math.floor(z);
const real = (x: number, z: number) => Number.isFinite(x) && Number.isFinite(z);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Sparse map. Ash persists until the host unloads the cell or reheats it. */
export class ScorchMap {
  private lit = new Map<string, number>();
  private tick = 0;
  ignite(x: number, z: number) { if (real(x, z)) this.lit.set(key(x, z), this.tick); }
  unload(x: number, z: number) { if (real(x, z)) this.lit.delete(key(x, z)); }
  step() { this.tick++; }
  sample(x: number, z: number) {
    const start = real(x, z) ? this.lit.get(key(x, z)) : undefined;
    if (start === undefined) return { stage: heat.stages[0], emission: 0 };
    const remaining = 1 - (this.tick - start) / heat.coolingTicks;
    if (remaining <= 0) return { stage: heat.stages[2], emission: 0 };
    return { stage: heat.stages[1], emission: heat.peakEmission * remaining ** heat.coolingPower };
  }
}

/** One connected tree. The host rotates around the base, then removes the returned blocks once. */
export class BurningTree {
  readonly blocks: (Wood & { stage: typeof tree.stages[number] })[];
  readonly base: Wood;
  integrity = 1;
  fallDegrees = 0;
  private age = -1;
  private falling = 0;

  constructor(blocks: Wood[]) {
    const trunks = blocks.filter(b => b.kind === "trunk");
    if (!trunks.length) throw new Error("A tree needs a trunk");
    // The lowest trunk with a real place; a broken one is the base only when there is nothing else.
    const placed = trunks.filter(b => real(b.x, b.z) && Number.isFinite(b.y));
    this.base = { ...(placed.length ? placed : trunks).reduce((a, b) => a.y <= b.y ? a : b) };
    this.blocks = blocks.map(b => ({ ...b, stage: "intact" }));
  }

  step(ground: ScorchMap, fire = false): Wood[] {
    if (!this.blocks.length) return [];
    const { x, y, z } = this.base;
    if (this.age < 0 && !fire && ground.sample(x, z).emission < tree.ignitionHeat) return [];
    this.age++;
    let support = 0, trunks = 0;
    for (const b of this.blocks) {
      // A block with a broken height burns along with the base.
      const rise = Number.isFinite(b.y - y) ? Math.max(0, b.y - y) : 0;
      const elapsed = this.age - rise * tree.ticksPerLevel;
      const duration = b.kind === "trunk" ? tree.trunkBurnTicks : tree.canopyBurnTicks;
      b.stage = elapsed < 0 ? "intact" : elapsed < duration ? "burning" : "charred";
      if (b.kind === "trunk") {
        trunks++;
        support += 1 - Math.min(1, Math.max(0, elapsed / duration));
      }
    }
    this.integrity = trunks ? Math.min(1, Math.max(0, support / trunks)) : 0;
    if (!(Number.isFinite(this.integrity) && this.integrity <= tree.collapseIntegrity)) return [];
    this.falling++;
    this.fallDegrees = tree.fallDegrees * (this.falling / tree.fallTicks) ** 2;
    return this.falling === tree.fallTicks ? this.blocks.splice(0) : [];
  }
}

export function createPig(id: string, x: number, z: number): Pig {
  return { id, x, z, dose: 0, stage: "alive" };
}

/** Crisp is terminal. Remove the actor on receipt of its drop. */
export function cookPig(actor: Pig, ground: ScorchMap, fire = false, drop: "cooked_pork" | "bacon" = "cooked_pork") {
  if (actor.stage === "crisp") return [];
  if (!Number.isFinite(actor.dose)) actor.dose = 0;
  actor.dose += fire ? pig.fireHeat : ground.sample(actor.x, actor.z).emission;
  if (actor.dose >= pig.singedDose) actor.stage = "singed";
  if (actor.dose < pig.crispDose) return [];
  actor.stage = "crisp";
  const loot = drop === "bacon" ? pig.drops[1] : pig.drops[0];
  return [{ ...loot, shape: pig.shape, x: actor.x, z: actor.z, source: actor.id }];
}

/** Straight travel along +X. Start just after a right plant. Only the swing foot moves. */
export class FurnaceGait {
  private ticks = 0;
  private brace = 0;

  pose() {
    const step = Math.floor(this.ticks / gait.stepTicks);
    const elapsed = this.ticks % gait.stepTicks;
    const phase = elapsed / gait.stepTicks;
    const side = step % 2 === 0 ? 1 : -1;
    const swing = Math.max(0, elapsed - gait.doubleSupportTicks) / (gait.stepTicks - gait.doubleSupportTicks);
    const lean = side * Math.sin(Math.PI * phase) * (1 - this.brace);
    const anchor = step * gait.stepLength;
    const planted = { x: anchor, y: 0, z: side * gait.halfWidth };
    const moving = {
      x: anchor + gait.stepLength * (2 * smooth(swing) - 1),
      y: gait.lift * Math.sin(Math.PI * swing) * (1 - this.brace),
      z: -side * gait.halfWidth,
    };
    return {
      stance: this.brace > 0 ? "crouch_brace" : "walk",
      left: side === 1 ? moving : planted, right: side === 1 ? planted : moving,
      x: anchor + gait.stepLength * (smooth(phase) - 0.5),
      z: gait.sway * lean,
      y: -gait.compression * Math.cos(Math.PI * phase) ** 2 - gait.braceDepth * this.brace,
      tailYaw: -gait.tailYaw * lean, pitch: gait.bracePitch * this.brace,
    };
  }

  step(ground: ScorchMap, charging = false): Strike | undefined {
    this.brace = Math.max(0, Math.min(1, this.brace + (charging ? 1 : -1) / gait.braceTicks));
    if (charging || this.brace > 0) return;
    this.ticks++;
    if (this.ticks % gait.stepTicks !== 0) return;
    const foot = this.ticks % (2 * gait.stepTicks) === 0 ? "right" : "left";
    const { x, z } = this.pose()[foot];
    const r = gait.footprintRadius;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) ground.ignite(x + dx, z + dz);
    }
    return { foot, x, z, cameraImpulse: gait.cameraImpulse, groundImpulse: gait.groundImpulse };
  }
}
