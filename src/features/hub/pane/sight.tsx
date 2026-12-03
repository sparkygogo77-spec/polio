"use client";
/**
 * 🗂 PANE3 · the slot kept for 👁 SIGHT (Creature tab): anything of the selected creature's sight that is not in
 * Senses. SIGHT owns this file: fill `shown` and `render`; nothing else in the pane needs to change.
 */
import { ScanEye } from "lucide-react";
import type { PaneSection } from "./types";

export const sightSection: PaneSection = {
  id: "sight", title: "Sight", tab: "creature", icon: ScanEye,
  shown: () => false,
  render: () => null,
};
