"use client";
/**
 * 🗂 PANE3 sections · Creature tab: the selected creature (its name, verdict, words, size, mood, health, thoughts,
 * scenes) and the behaviour list (its clips). Drawn by `BehaviourPane.tsx`, which keeps those parts.
 */
import { Boxes, Brain, ListTree, MessageSquare, PawPrint } from "lucide-react";
import type { PaneSection } from "./types";

/** 🧰 SANDPANELS: the models standing in the sandbox (pick, swap, add, remove) and what each plays, as a panel of its own. */
export const modelsSection: PaneSection = {
  id: "models", title: "Models here", tab: "creature", icon: Boxes,
  shown: (c) => !!c.parts.models,
  render: (c) => c.parts.models?.(),
};

export const creatureSection: PaneSection = {
  id: "creature", title: "This creature", tab: "creature", icon: PawPrint,
  shown: () => true,
  render: (c) => c.parts.creature(),
};

/** What the take recreates, J's verdict on it (Pick, Bad attempt, Try again), its Tweak and J's words for it. */
export const takeSection: PaneSection = {
  id: "take", title: "Verdict & words", tab: "creature", icon: MessageSquare,
  shown: () => true,
  render: (c) => c.parts.take(),
};

/** What it thinks now (needs, action, why) and the scenes to put it in (🌊 SIMVIEW3). */
export const mindSection: PaneSection = {
  id: "mind", title: "Thinking & scenes", tab: "creature", icon: Brain,
  shown: (c) => c.world && c.parts.mind() !== null,
  render: (c) => c.parts.mind(),
};

export const behaviourSection: PaneSection = {
  id: "behaviour", title: "Clips", tab: "creature", icon: ListTree,
  shown: (c) => c.parts.behaviour() !== null,
  render: (c) => c.parts.behaviour(),
};
