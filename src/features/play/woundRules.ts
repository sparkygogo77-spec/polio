/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "i want to be able to blow brains out that come out as little blocks (not too little we need the game to
 * be able to run) and there being actual matter inside depending where i shot and wounds depend on the size of what i shot"):
 * the sandbox's wounds in numbers, the same as the game's (WOUNDSALL: lanternring/creatures.json and WoundRules): the force a
 * round has, the hide that stops it, what a creature is made of. Zombies, bones and golems never bleed.
 */
import { classifyMobKind, type WeaponKind } from "../creatures/boneBreak.ts";

export type Round = {
  weaponKind?: WeaponKind;
  impact?: number;
  hitZone?: string;
  /** 1 is a 1911 up close */ force: number;
  /** the hole, blocks across */ hole: number;
  /** Optional bullet caliber in mm (4-25) from the Ballistics panel */ bulletMm?: number;
  /** Optional explicit head-burst permission (pistols NEVER burst heads!) */ canBurstHead?: boolean;
};
/** A round by the gun's name: the game's own forces. */
export function roundOf(gun: string, quiet = false): Round {
  const g = gun.toLowerCase();
  const r: Round = /awm|sniper|barrett|railgun/.test(g)
    ? { force: 17, hole: 0.15, bulletMm: 14.5, canBurstHead: true }
    : /shotgun|spas|olympia/.test(g)
      ? { force: 3.4, hole: 0.2, bulletMm: 18.5, canBurstHead: true }
      : /deagle|eagle|magnum|revolver/.test(g)
        ? { force: 2.8, hole: 0.11, bulletMm: 11.0, canBurstHead: false }
        : /an-?94|ak|rifle|m4|m16|m14/.test(g)
          ? { force: 2.4, hole: 0.09, bulletMm: 7.62, canBurstHead: false }
          : { force: 1, hole: 0.075, bulletMm: 9.0, canBurstHead: false };
  if (/sword|katana|sabre/.test(g)) return { weaponKind: "sword", force: 1.6, hole: .12, canBurstHead: false };
  if (/explosion|grenade|tnt/.test(g)) return { weaponKind: "explosion", force: 6, hole: .25, canBurstHead: false };
  if (/smg|mp[- ]?(5|40)|thompson|vector|uzi|p90/.test(g)) r.weaponKind = "smg";
  else if (/pistol|1911|glock|deagle|eagle|magnum|revolver/.test(g)) r.weaponKind = "pistol";
  return quiet ? { ...r, force: r.force * 0.8 } : r;
}
/** Realistic head-burst rule (J): pistols/SMGs NEVER blow heads off — ONLY heavy shotguns, snipers, or large high-power calibers! */
export function allowsHeadBurst(round: Round): boolean {
  if (round.weaponKind && ["sword", "pistol", "smg", "fire"].includes(round.weaponKind)) return false;
  if (round.bulletMm !== undefined && round.bulletMm < 11.5) return false;
  if (typeof round.canBurstHead === "boolean") return round.canBurstHead;
  if (typeof round.bulletMm === "number") return round.bulletMm >= 12.0 && round.force >= 3.0;
  return round.force >= 10 || (round.force >= 3.0 && round.hole >= 0.16);
}
export type Stuff = "flesh" | "dry" | "bone" | "stone" | "wood";
/** What it is made of, and its blood's colour (null: none). */
export function madeOf(name: string): { stuff: Stuff; blood: string | null } {
  const n = name.toLowerCase();
  if (classifyMobKind(n) === "skeleton") return { stuff: "bone", blood: null };
  if (/zombi|husk|drowned|rot|undead|mummy/.test(n)) return { stuff: "dry", blood: null };
  if (/skelet|bone|stray|wither/.test(n)) return { stuff: "bone", blood: null };
  if (/golem|construct|mech|robot|statue|stone|gargoyle/.test(n)) return { stuff: "stone", blood: null };
  if (/anvil|stand|crate|target|dummy|carriage/.test(n)) return { stuff: "wood", blood: null };
  return { stuff: "flesh", blood: /ender/.test(n) ? "#7a2fb0" : /spider|wasp|bug/.test(n) ? "#6f8f2a" : /squid|kraken/.test(n) ? "#27406e" : /creeper/.test(n) ? "#4f9a3d" : "#a3161b" };
}
/** The force its hide stops: a person 0, a bull 1, an elephant 4, a giant 8. `tall`: blocks. */
export const hideOf = (tall: number, stuff: Stuff) => Math.round(Math.max(0, Math.min(8, (tall - 2.2) * 0.75 + (stuff === "stone" ? 1.5 : 0))) * 100) / 100;

export type Zone = "head" | "body" | "limb" | "tusk";
export type LimbJoint = "elbow" | "shoulder" | "knee" | "hip";
export function allowsLimbSever(round: Round): boolean {
  if (round.weaponKind === "sword") return (round.impact ?? round.force) >= .85;
  return round.force >= 2.2 || (round.bulletMm ?? 0) >= 12;
}

/** Names run from the triangle up to the root. Stop before a torso's ancestors. */
export function limbJointOf(names: readonly string[]): LimbJoint | null {
  for (const name of names) {
    const n = name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ");
    if (/\b(body|torso|chest|robe|spine|pelvis|belly|neck|head)\b/.test(n)) return null;
    if (/\barm (l |r |left |right )?lower\b/.test(n)) return "elbow";
    if (/\bleg (l |r |left |right )?lower\b/.test(n)) return "knee";
    if (/\b(fore ?arm|lower ?arm|elbow|wrist|hand|fist)\b/.test(n)) return "elbow";
    if (/\b(shin|calf|lower ?leg|knee|foot|feet|ankle)\b/.test(n)) return "knee";
    if (/\b((left|right|upper)?arm|shoulder)\b/.test(n)) return "shoulder";
    if (/\b((left|right|upper)?leg|thigh|hip)\b/.test(n)) return "hip";
  }
  return null;
}
/** Where it struck: tusks/horns first (damageable/chippable!), then head/limb/body. */
export function zoneOf(names: readonly string[], share: number, tall: boolean): Zone {
  for (const n of names) {
    if (/tusk|horn|antler|ivory|fang/i.test(n)) return "tusk";
    if (/head|skull|brain|jaw|snout|muzzle|(^|[^a-z])(eye|ear|hat|hair|nose)/i.test(n)) return "head";
    if (limbJointOf([n])) return "limb";
    if (/body|torso|chest|rib|spine|pelvis|belly|neck|robe/i.test(n)) return "body";
    if (/arm|leg|hand|foot|feet|thigh|shin|calf|claw|tail|wing|paw/i.test(n)) return "limb";
  }
  return tall && share > 0.8 ? "head" : share < 0.4 ? "limb" : "body";
}
/** What is inside there, from the skin in: colours of the blocks that come out. */
export function matterOf(zone: Zone, stuff: Stuff): string[] {
  if (zone === "tusk") return ["#ece6d4", "#cfc7ae", "#8c7f68"];
  if (stuff === "bone") return ["#e6e0cd", "#cfc7ae"];
  if (stuff === "stone") return ["#8b8b88", "#6f6f6c"];
  if (stuff === "wood") return ["#b08a55", "#8c6a3c"];
  if (stuff === "dry") return zone === "head" ? ["#5d6b45", "#cfc7ae", "#6b5a4a"] : ["#5d6b45", "#4d4436", "#b9b096"];
  return zone === "head" ? ["#8e2320", "#e9e2cf", "#d98f97"] : zone === "body" ? ["#a02a26", "#6e1518", "#e9e2cf"] : ["#a02a26", "#e9e2cf"];
}
/** Shots a head takes before it comes apart: fewer for a stronger round, more for a bigger head. `big`: the head, blocks across. */
export const headShots = (force: number, big: number) => Math.max(1, Math.min(12, Math.ceil((1.6 * Math.max(0.5, big / 0.5)) / Math.max(0.1, force))));
/** Most loose blocks and holes at once, so the game keeps its pace (the game's own cap is 160). */
export const LOOSE = 160, HOLES = 48;
/** A head's blocks: 4 by 4 by 4, the outside skin, then bone, the middle brain. Never smaller than 1/16 of a block. */
export function headBlocks(size: readonly [number, number, number]): { at: [number, number, number]; s: number; layer: 0 | 1 | 2 }[] {
  const n = size.map((v) => Math.max(1, Math.min(4, Math.floor(v / 0.0625)))), out: { at: [number, number, number]; s: number; layer: 0 | 1 | 2 }[] = [], s = Math.max(0.0625, Math.min(...size.map((v, i) => v / n[i]!)));
  for (let x = 0; x < n[0]!; x++) for (let y = 0; y < n[1]!; y++) for (let z = 0; z < n[2]!; z++) {
    const edge = [x === 0 || x === n[0]! - 1, y === 0 || y === n[1]! - 1, z === 0 || z === n[2]! - 1].filter(Boolean).length;
    out.push({ at: [((x + 0.5) / n[0]! - 0.5) * size[0], ((y + 0.5) / n[1]! - 0.5) * size[1], ((z + 0.5) / n[2]! - 0.5) * size[2]], s, layer: edge >= 2 ? 0 : edge === 1 ? 1 : 2 });
  }
  return out;
}
