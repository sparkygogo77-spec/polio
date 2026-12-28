import { HeartPulse } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Lazy-load the 3D Heart Hemodynamics studio so other routes never bundle Three.js (`tests/route-split.mjs`). */
const HeartPage = dynamic<RouteProps>(
  () => import("./HeartPage").then((m) => m.HeartPage),
  { ssr: false }
);

export const heart = defineFeature({
  id: "heart",
  name: "Heart Hemodynamics 3D",
  description:
    "Interactive 4-chamber cutaway human heart synced in real time to a 7-phase Wiggers pressure-volume curve, Lead II ECG P-QRS-T trace, animated valves, oxygenated/deoxygenated blood flow particles, and SA→AV→His→Purkinje conduction wave.",
  icon: HeartPulse,
  tags: [
    "heart",
    "cardiac",
    "hemodynamics",
    "wiggers",
    "ecg",
    "valves",
    "3d",
    "physiology",
    "learning",
    "medical",
  ],
  routes: [
    {
      path: "/heart",
      component: HeartPage,
      title: "Heart Hemodynamics 3D",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "Heart 3D",
      href: "/heart",
      icon: HeartPulse,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "heart.open",
      label: "Open Heart Hemodynamics 3D (Wiggers + ECG Cutaway)",
      group: "Navigate",
      icon: HeartPulse,
      keywords: [
        "heart",
        "cardiac",
        "wiggers",
        "ecg",
        "ekg",
        "valves",
        "systole",
        "diastole",
        "aortic stenosis",
        "mitral regurgitation",
        "afib",
      ],
      run: (c) => c.navigate("/heart"),
    },
  ],
});
