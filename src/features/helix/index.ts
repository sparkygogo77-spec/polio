import { Dna } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Loads with its own route (`tests/route-split.mjs`): three.js stays out of the shell. */
const HelixPage = dynamic<RouteProps>(() => import("./HelixPage").then((m) => m.HelixPage), { ssr: false });

/** 🧬 HELIX (J, 3 Dec): a report's sources as rungs on a turning helix; press one and the view splits. */
export const helix = defineFeature({
  id: "helix",
  name: "Helix",
  description: "A research report's sources as rungs on a turning 3D helix.",
  icon: Dna,
  tags: ["research", "sources", "3d", "helix"],
  routes: [
    { path: "/helix", component: HelixPage, title: "Helix", fullBleed: true, workspace: true },
    { path: "/helix/:id", component: HelixPage, title: "Helix", fullBleed: true, workspace: true },
  ],
  nav: [{ label: "Helix", href: "/helix", icon: Dna, group: "Studio", placement: "top" }],
  settingGroups: [{ id: "helix", label: "Helix", icon: Dna, order: 300 }],
  settings: [
    { id: "helix.screens", group: "helix", label: "Drifting screens behind the helix", type: "toggle", default: true },
  ],
  commands: [
    { id: "helix.open", label: "Open the research helix", group: "Navigate", icon: Dna, keywords: ["research", "sources", "helix"], run: (c) => c.navigate("/helix") },
  ],
});
