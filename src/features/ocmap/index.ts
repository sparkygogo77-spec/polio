import { Mountain } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Route page and Three.js stage load strictly on demand (`tests/route-split.mjs`). */
const OcMapPage = dynamic<RouteProps>(
  () => import("./OcMapPage").then((m) => m.OcMapPage),
  { ssr: false },
);

export const ocmap = defineFeature({
  id: "ocmap",
  name: "Orange County 3D Map",
  description:
    "Interactive 3D Orange County terrain & elevation relief, hyperlocal area weather & rainstorms on high, and population by city or ZIP code.",
  icon: Mountain,
  tags: [
    "map",
    "terrain",
    "elevation",
    "weather",
    "rain",
    "population",
    "orange-county",
    "learning",
    "3d",
  ],
  routes: [
    {
      path: "/oc-map",
      component: OcMapPage,
      title: "Orange County 3D Map",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "OC 3D Map",
      href: "/oc-map",
      icon: Mountain,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "ocmap.open",
      label: "Open Orange County 3D Terrain, Weather & Population Map",
      group: "Navigate",
      icon: Mountain,
      keywords: [
        "orange county",
        "map",
        "terrain",
        "elevation",
        "weather",
        "rain",
        "zip",
        "population",
      ],
      run: (c) => c.navigate("/oc-map"),
    },
  ],
});
