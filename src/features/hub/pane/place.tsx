"use client";
/** 🗂 PANE3 section · World tab: Load place (a seed's places, its map; the seed itself under Advanced). */
import { Map as MapIcon } from "lucide-react";
import { PlacePicker } from "@/features/creatures/PlacePicker";
import type { PaneSection } from "./types";

export const placeSection: PaneSection = {
  id: "place", title: "Place", tab: "world", icon: MapIcon,
  shown: (c) => c.world,
  note: (c) => c.stage()?.placeNow?.()?.split(":").pop()?.replace(/_/g, " ") ?? "generated",
  render: (c) => <PlacePicker stage={c.stage} />,
};
