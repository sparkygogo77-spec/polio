"use client";
/** 🗂 PANE3 section · Fight tab (⚔ FIGHTS): sides, Brawl, camera shake, rings, slow motion, replay, the multipliers. */
import { Swords } from "lucide-react";
import { FightPane } from "@/features/creatures/FightPane";
import type { PaneSection } from "./types";

export const fightsSection: PaneSection = {
  id: "fights", title: "Fights", tab: "fight", icon: Swords,
  shown: (c) => c.world && !!c.sandbox && c.sandbox.members.length > 1,
  /* 🦖 C129FIGHT: "fighting" only while blows are landing */
  note: (c) => { const n = c.stage()?.fightState?.().fighters.filter((f) => f.fighting).length ?? 0; return n ? `${n} fighting` : `${c.sandbox?.members.length ?? 0} here`; },
  render: (c) => <FightPane stage={c.stage} members={c.sandbox!.members} />,
};
