"use client";
/**
 * 🏘 The village building rules J set (how often each building comes, how many at most), kept in this browser by building.
 * Only a building he changed is kept; a change in one tab leaves what another tab set on the other buildings.
 */
import { create } from "zustand";
import { keptEntries } from "@/core/otherTabs";

export type SpawnTier = "mandatory" | "common" | "rare" | "off";

export type VillageBuildingRule = {
  id: string;
  label: string;
  tier: SpawnTier;
  rate: number; // 0..100 %
  maxCount: number;
  w: number;
  d: number;
  color: string;
  riverSnap?: boolean;
  model?: string;
};

export const DEFAULT_VILLAGE_RULES: VillageBuildingRule[] = [
  { id: "fountain", label: "Fountain Square", tier: "mandatory", rate: 100, maxCount: 1, w: 13, d: 13, color: "#4cc9f0", model: "neon_village_fountain_v1" },
  { id: "smithy", label: "Open Forge Smithy", tier: "mandatory", rate: 100, maxCount: 1, w: 12, d: 10, color: "#ff8c42", model: "neon_village_smithy_v1" },
  { id: "guildhall", label: "Grand Guild Hall", tier: "mandatory", rate: 100, maxCount: 1, w: 14, d: 11, color: "#c792ea", model: "neon_village_guildhall_v1" },
  { id: "aqueduct", label: "Stone Aqueduct Bridge", tier: "rare", rate: 45, maxCount: 2, w: 22, d: 7, color: "#6be5ff", riverSnap: true, model: "neon_village_aqueduct_v1" },
  { id: "cottage", label: "Timber Cottage", tier: "common", rate: 85, maxCount: 5, w: 8, d: 7, color: "#a7c957" },
  { id: "well", label: "Stone Well", tier: "common", rate: 65, maxCount: 2, w: 5, d: 5, color: "#80ed99" },
  { id: "bakery", label: "Stone Oven Bakery", tier: "common", rate: 60, maxCount: 1, w: 9, d: 8, color: "#f4d35e" },
  { id: "watchtower", label: "Stone Watchtower", tier: "rare", rate: 30, maxCount: 2, w: 7, d: 7, color: "#a0a8c0" },
  { id: "barn", label: "Granary Barn", tier: "rare", rate: 35, maxCount: 1, w: 11, d: 8, color: "#d4a373" },
];

const STORE_KEY = "polio.village.spawn.v1";
type KeptRule = { tier: SpawnTier; rate: number; maxCount: number };
type Kept = Record<string, KeptRule>;

const keptRules = keptEntries<KeptRule>(STORE_KEY, (): Kept => useVillageRules.getState().kept, (kept): void => useVillageRules.setState({ kept }));
export const useVillageRules = create<{ kept: Kept }>()(() => ({ kept: keptRules.load() }));

const TIERS: readonly unknown[] = ["mandatory", "common", "rare", "off"];
/** Every building's rule: J's where he set one, else its own. */
export function rulesFrom(kept: Readonly<Record<string, Partial<KeptRule> | null | undefined>>): VillageBuildingRule[] {
  return DEFAULT_VILLAGE_RULES.map((b) => {
    const saved = kept[b.id];
    if (!saved) return b;
    const tier = TIERS.includes(saved.tier) ? saved.tier! : b.tier;
    const rate = tier === "mandatory" ? 100 : tier === "off" ? 0 : Math.max(0, Math.min(100, Number(saved.rate ?? b.rate) || 0));
    const maxCount = Math.max(1, Math.min(8, Math.round(Number(saved.maxCount ?? b.maxCount) || b.maxCount)));
    return { ...b, tier, rate, maxCount };
  });
}

/** J changes one building's rule. */
export function changeRule(id: string, patch: Partial<KeptRule>) {
  const r = rulesFrom(keptRules.latest()).find((x) => x.id === id);
  if (!r) return;
  const tier = patch.tier ?? r.tier;
  const rate = tier === "mandatory" ? 100 : tier === "off" ? 0 : Math.max(0, Math.min(100, patch.rate ?? r.rate));
  keptRules.save({ ...useVillageRules.getState().kept, [id]: { tier, rate, maxCount: patch.maxCount ?? r.maxCount } });
}
