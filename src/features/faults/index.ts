import { Activity } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Route page and Three.js subsurface cutaway load strictly on demand (`tests/route-split.mjs`). */
const FaultsPage = dynamic<RouteProps>(
  () => import("./FaultsPage").then((m) => m.FaultsPage),
  { ssr: false },
);

export const faults = defineFeature({
  id: "faults",
  name: "SoCal Faults 3D",
  description:
    "Interactive 3D Southern California & Orange County earthquake faults cutaway with slipping fault ribbons, P/S seismic waves, 0–20 km brittle/ductile depth slice, and city MMI shaking simulator.",
  icon: Activity,
  tags: [
    "earthquakes",
    "faults",
    "seismic",
    "socal",
    "orange-county",
    "geology",
    "learning",
    "3d",
  ],
  routes: [
    {
      path: "/faults",
      component: FaultsPage,
      title: "SoCal Faults 3D",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "SoCal Faults 3D",
      href: "/faults",
      icon: Activity,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "faults.open",
      label: "Open SoCal Earthquake Faults 3D Cutaway",
      group: "Navigate",
      icon: Activity,
      keywords: [
        "earthquake",
        "fault",
        "san andreas",
        "newport inglewood",
        "puente hills",
        "seismic",
        "p wave",
        "s wave",
      ],
      run: (c) => c.navigate("/faults"),
    },
  ],
});
