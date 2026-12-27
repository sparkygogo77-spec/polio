/**
 * Universal Modification Workshop — every vehicle you can work on, in the order the picker shows them.
 * Add a new vehicle by writing one more pack file and listing it here.
 */
import { BMW_335I_PACK } from "./bmw335iPack.ts";
import { CIVIC_TYPE_R_PACK } from "./civicTypeRPack.ts";
import { CORVETTE_PACK } from "./corvettePack.ts";
import { SPEEDBOAT_PACK } from "./speedboatPack.ts";
import type { ModdableItemPack } from "./types.ts";

export const WORKSHOP_PACKS: readonly ModdableItemPack[] = [CORVETTE_PACK, CIVIC_TYPE_R_PACK, BMW_335I_PACK, SPEEDBOAT_PACK];

export function getWorkshopPackById(id: string): ModdableItemPack | undefined {
  return WORKSHOP_PACKS.find((pack) => pack.id === id);
}
