"use client";
/**
 * 🗂 PANE3 · the slot kept for 🗺 MINIMAP (World tab): who dominates the area. MINIMAP owns this file: fill `shown`
 * and `render`; nothing else in the pane needs to change.
 */
import { Crown } from "lucide-react";
import type { PaneSection } from "./types";

export const minimapSection: PaneSection = {
  id: "minimap", title: "Who rules here", tab: "world", icon: Crown,
  shown: () => false,
  render: () => null,
};
