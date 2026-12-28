import { CircuitBoard } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Route page and Three.js bench load strictly on demand (`tests/route-split.mjs`). */
const CircuitsPage = dynamic<RouteProps>(
  () => import("./CircuitsPage").then((m) => m.CircuitsPage),
  { ssr: false },
);

export const circuits = defineFeature({
  id: "circuits",
  name: "Circuits & Radio Waves 3D",
  description:
    "A small 3D circuit bench with live volts and amps: voltage divider, capacitor charging, a radio tuning circuit, and the waves leaving a half-wave antenna.",
  icon: CircuitBoard,
  tags: ["circuits", "electronics", "radio", "antenna", "physics", "learning", "3d"],
  routes: [
    {
      path: "/circuits",
      component: CircuitsPage,
      title: "Circuits & Radio Waves 3D",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "Circuits & Radio 3D",
      href: "/circuits",
      icon: CircuitBoard,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "circuits.open",
      label: "Open Circuits & Radio Waves 3D",
      group: "Navigate",
      icon: CircuitBoard,
      keywords: ["circuit", "electronics", "ohm", "kirchhoff", "capacitor", "inductor", "resonance", "radio", "antenna", "dipole", "wavelength"],
      run: (c) => c.navigate("/circuits"),
    },
  ],
});
