/** No renderer, clocks or random numbers. One state per actor, in blocks and seconds.
 * A joint belongs to its child. Severing it leaves the child's subtree intact. */
export type Vector = [number, number, number];
export type WeaponKind = "bullet" | "sword" | "heavy" | "explosion" | "fire" | "pistol" | "smg";
export type Scenario = WeaponKind | "headshot" | "clean" | "wall-slam" | "fall";
export type Hit = {
  weaponKind?: WeaponKind; hitZone?: string; impact?: number; bulletMm?: number;
  direction?: Vector; impactSpeed?: number; normal?: Vector; canBurstHead?: boolean;
};

export const heavyThreshold = 5;
export const slamThreshold = 8;
const ribs = ["rib_l1", "rib_l2", "rib_l3", "rib_r1", "rib_r2", "rib_r3"] as const;
export type BoneId = typeof ribs[number] | "pelvis" | "spine_lower" | "spine_upper" | "neck" | "skull" | "jaw"
  | `${"arm" | "leg"}_${"l" | "r"}_${"upper" | "lower"}`;
type Bone = { parent: BoneId | null; hp: number; jointStrength: number };
export type SkeletonState = { bones: Record<BoneId, Bone>; collapsed: boolean };

function bone(parent: BoneId | null, hp: number, jointStrength: number): Bone {
  return { parent, hp, jointStrength };
}

export function createSkeleton(): SkeletonState {
  return { collapsed: false, bones: {
    pelvis: bone(null, 4, 4), spine_lower: bone("pelvis", 3.6, 3.2), spine_upper: bone("spine_lower", 2.5, 1.9),
    neck: bone("spine_upper", 1.2, .85), skull: bone("neck", 2, .75), jaw: bone("skull", .55, .42),
    rib_l1: bone("spine_upper", .5, .55), rib_l2: bone("spine_upper", .6, .62), rib_l3: bone("spine_upper", .48, .5),
    rib_r1: bone("spine_upper", .5, .55), rib_r2: bone("spine_upper", .6, .62), rib_r3: bone("spine_upper", .48, .5),
    arm_l_upper: bone("spine_upper", 1.6, .95), arm_l_lower: bone("arm_l_upper", .95, .8),
    arm_r_upper: bone("spine_upper", 1.6, .95), arm_r_lower: bone("arm_r_upper", .95, .8),
    leg_l_upper: bone("pelvis", 2.2, 1.45), leg_l_lower: bone("leg_l_upper", 1.3, 1),
    leg_r_upper: bone("pelvis", 2.2, 1.45), leg_r_lower: bone("leg_r_upper", 1.3, 1),
  } };
}
export const boneIds = Object.keys(createSkeleton().bones) as BoneId[];

export function boneClusters({ bones }: SkeletonState): BoneId[][] {
  const groups = new Map<BoneId, BoneId[]>();
  for (const id of boneIds) {
    let root = id;
    while (bones[root].parent && bones[root].jointStrength > 0) root = bones[root].parent!;
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(id);
  }
  return [...groups.values()];
}

/** Authored names first. For a solid chest box use the local hit row and side. */
export function boneForZone(zone: string, left = true, row = 2): BoneId {
  const n = zone.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const exact = boneIds.find(id => ("_" + n + "_").includes("_" + id + "_"));
  if (exact) return exact;
  const side = /right|_r(\d|_|$)|^r_/.test(n) ? "r" : /left|_l(\d|_|$)|^l_/.test(n) ? "l" : left ? "l" : "r";
  if (/jaw|mandible/.test(n)) return "jaw";
  if (/head|skull|eye/.test(n)) return "skull";
  if (/neck/.test(n)) return "neck";
  if (/pelvis|hips/.test(n)) return "pelvis";
  if (/spine|waist/.test(n)) return /lower|waist/.test(n) ? "spine_lower" : "spine_upper";
  if (/leg|calf|knee|shin|foot|thigh|ankle|hip/.test(n))
    return `leg_${side}_${/lower|calf|knee|shin|foot|ankle/.test(n) ? "lower" : "upper"}`;
  if (/arm|elbow|wrist|hand|shoulder|limb/.test(n))
    return `arm_${side}_${/lower|fore|elbow|wrist|hand/.test(n) ? "lower" : "upper"}`;
  return ribs[(side === "l" ? 0 : 3) + (Number(n.match(/rib.*?([123])/)?.[1]) || row) - 1] ?? "rib_l2";
}

function stress(state: SkeletonState, id: BoneId, amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const b = state.bones[id];
  b.hp = Math.max(0, b.hp - amount);
  b.jointStrength = b.hp ? Math.max(0, b.jointStrength - amount) : 0;
  if (id === "pelvis" && !b.hp) {
    for (const child of boneIds) if (state.bones[child].parent === id) state.bones[child].jointStrength = 0;
  }
}

/** Death releases load-bearing joints. Elbows, knees and the lumbar section can still hold. */
export function collapseSkeleton(state: SkeletonState) {
  if (!state.collapsed) {
    state.collapsed = true;
    for (const id of ["spine_upper", "neck", "arm_l_upper", "arm_r_upper", "leg_l_upper", "leg_r_upper"] as const)
      state.bones[id].jointStrength = 0;
  }
  return boneClusters(state);
}

export function applySkeletonHit(state: SkeletonState, hit: Hit) {
  const rawPower = hit.impact ?? (hit.bulletMm ?? 9) / 9;
  const power = Number.isFinite(rawPower) ? Math.max(0, rawPower) : 0;
  const zone = hit.hitZone ?? "chest";
  let id = boneForZone(zone);
  const sword = hit.weaponKind === "sword";
  const critical = id === "skull" || id === "neck";
  const heavy = power >= heavyThreshold || hit.weaponKind === "heavy" || hit.weaponKind === "explosion";
  const hits: BoneId[] = [];
  const strike = (target: BoneId, force: number) => { stress(state, target, force); hits.push(target); };
  if (heavy) {
    const farKnee = id.includes("_r") ? "leg_l_lower" : "leg_r_lower";
    for (const part of boneIds) {
      // Pressure reaches the far side, but a protected knee and the lumbar joint can survive.
      if (part === "pelvis" || part === "spine_lower" || part === farKnee) continue;
      strike(part, 2.6);
    }
    if (!hits.includes(id)) strike(id, power || heavyThreshold);
    collapseSkeleton(state);
  } else if (id.startsWith("rib")) {
    if (!/rib.*\d/i.test(zone) && !state.bones[id].jointStrength)
      id = ribs.find(r => r[4] === id[4] && state.bones[r].jointStrength) ?? id;
    const adjacent = ribs.filter(r => r[4] === id[4]).sort((a,b) =>
      Math.abs(+a[5]! - +id[5]!) - Math.abs(+b[5]! - +id[5]!));
    const count = sword ? (power >= 1.5 ? 3 : 2) : (hit.bulletMm ?? 9) > 9 && power >= 3 ? 2 : 1;
    for (const rib of adjacent.slice(0, count)) strike(rib, power * (sword ? 1.2 : 1));
  } else {
    strike(id, power * (sword ? critical ? 2.8 : 1.65 : 1));
  }
  return { id, critical, heavy, hits, clusters: boneClusters(state) };
}

export function applySkeletonImpact(state: SkeletonState, impactSpeed: number, normal: Vector, hitZone: string) {
  if (impactSpeed < slamThreshold) return boneClusters(state);
  const struck = boneForZone(hitZone, normal[0] <= 0);
  const load = Math.min(2, impactSpeed / slamThreshold);
  stress(state, "skull", load);
  stress(state, "arm_l_upper", load);
  stress(state, "arm_r_upper", load);
  for (const rib of ribs) if (rib[4] === struck[4] || rib.endsWith("3") || load >= 1.6) stress(state, rib, load);
  stress(state, struck, load * 1.25);
  return collapseSkeleton(state);
}

export type Fragment = {
  position: Vector; velocity: Vector; rotation: Vector; spin: Vector; settled: boolean; bounces: number;
};
export function launchFragment(position: Vector, direction: Vector, index: number, power: number): Fragment {
  const a = index * 2.39996, spread = Math.min(3, .42 + power * .3);
  const scale = Math.min(2, .45 + power * .2) / (Math.hypot(...direction) || 1);
  return { position: [...position], rotation: [0,0,0], settled: false, bounces: 0,
    velocity: [direction[0]*scale + Math.cos(a)*spread, Math.max(.3, direction[1]*scale + spread*(1.1 + .4*Math.sin(a))), direction[2]*scale + Math.sin(a)*spread],
    spin: [4 + Math.sin(a)*3, Math.cos(a)*4, Math.sin(a)*6] };
}

/** Each substep samples the support height of the rotating cluster. */
export function stepFragment(f: Fragment, dt: number, support: (pose: Fragment) => number) {
  if (!Number.isFinite(dt) || dt <= 0 || f.settled) return 0;
  const capped = Math.min(dt, 4); // 480 substeps at most: enough to settle a fragment in one call, never a runaway
  let contactSpeed = 0;
  for (let left = capped; left > 1e-9 && !f.settled; left -= 1/120) {
    const h = Math.min(left, 1/120);
    f.velocity[1] -= 14*h;
    for (const k of [0,1,2] as const) {
      f.position[k] += f.velocity[k]*h;
      f.rotation[k] += f.spin[k]*h;
    }
    const floor = support(f);
    if (f.position[1] > floor) continue;
    f.position[1] = floor;
    if (f.velocity[1] > 0) continue;
    contactSpeed = Math.max(contactSpeed,-f.velocity[1]);
    f.bounces++;
    if (f.velocity[1] > -1 || f.bounces >= 5) {
      f.settled = true;
      f.velocity = [0,0,0]; f.spin = [0,0,0];
    } else {
      f.velocity[1] *= -.31; f.velocity[0] *= .48; f.velocity[2] *= .48;
      f.spin = [f.spin[0]*.4, f.spin[1]*.4, f.spin[2]*.4];
    }
  }
  return contactSpeed;
}

export function classifyMobKind(name: string) {
  const n = name.toLowerCase();
  if (/skeleton|stray|skelebones|bogged/.test(n)) return "skeleton";
  if (/zombi|husk|drowned|undead|mummy/.test(n)) return "zombie";
  if (/spider/.test(n) && !/crab/.test(n)) return "spider";
  if (/creeper/.test(n)) return "creeper";
  if (/ender[ _-]?man/.test(n)) return "enderman";
  if (/mammoth|elephant/.test(n)) return "mammoth";
  if (/golem/.test(n)) return "golem";
  if (/villager|trader|pillager/.test(n)) return "villager";
  if (/animal|wolf|pig|cow|sheep|horse|goat|llama|fox|bear|rabbit|chicken|cat\b|dog\b|donkey|mooshroom|bull/.test(n)) return "animal";
  return "humanoid";
}
export type MobKind = ReturnType<typeof classifyMobKind>;

export function solveMobDeath(kind: MobKind, scenario: Scenario, hit: Hit = {}) {
  const direction: Vector = hit.direction ?? [0,0,1];
  const zone = hit.hitZone ?? (scenario === "headshot" ? "skull" : "body");
  const blast = scenario === "explosion" || hit.weaponKind === "explosion";
  const weapon = blast ? "explosion" : hit.weaponKind ?? scenario;
  switch (kind) {
    case "skeleton": {
      const state = createSkeleton();
      if (scenario === "wall-slam" || scenario === "fall")
        applySkeletonImpact(state, hit.impactSpeed ?? slamThreshold, hit.normal ?? direction, zone);
      else if (weapon !== "clean") {
        const hitWeapon: WeaponKind = weapon === "headshot" || weapon === "wall-slam" || weapon === "fall" ? "bullet" : weapon;
        applySkeletonHit(state, { ...hit, hitZone: zone, weaponKind: hitWeapon });
      }
      return { motion: "bones", state, clusters: collapseSkeleton(state), direction: hit.normal ?? direction } as const;
    }
    case "spider": return { motion: "curl", roll: Math.PI, twitch: 14 } as const;
    case "creeper": return blast || scenario === "fire" || hit.weaponKind === "fire"
      ? { motion: "ash", swell: .32 } as const : { motion: "slump", puff: true } as const;
    case "animal": case "golem": case "mammoth":
      return { motion: "topple", duration: kind === "mammoth" ? 1.15 : kind === "golem" ? .87 : .68,
        crack: kind === "golem", thud: kind === "mammoth", side: direction[0] < 0 ? -1 : 1 } as const;
    default:
      return { motion: "limp", density: kind === "zombie" ? 1.55 : .95, direction, dissolve: kind === "enderman",
        burst: kind === "zombie" && /head|skull/i.test(zone) && scenario !== "pistol" && scenario !== "smg" &&
          weapon !== "pistol" && weapon !== "smg" && weapon !== "sword" && (hit.bulletMm ?? 12) >= 11.5 &&
          (hit.canBurstHead ?? ((hit.bulletMm ?? 0) >= 12 && (hit.impact ?? 0) >= 3)) } as const;
  }
}
export type DeathPlan = ReturnType<typeof solveMobDeath>;
