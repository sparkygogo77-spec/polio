import { HeartPulse } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Lazy-load the 3D studio so other routes never bundle Three.js (`tests/route-split.mjs`). */
const AnatomyPage = dynamic<RouteProps>(
  () => import("./AnatomyPage").then((m) => m.AnatomyPage),
  { ssr: false }
);

export const anatomy = defineFeature({
  id: "anatomy",
  name: "Human Anatomy 3D",
  description:
    "Interactive multi-layer X-Ray & CT-slice 3D adult human body atlas covering all 11 standard human systems (skin, muscles, skeleton, arteries, veins, lungs, organs, lymphatics, CNS, PNS, autonomic) with live physiology and injury cascade inspection.",
  icon: HeartPulse,
  tags: [
    "anatomy",
    "3d",
    "xray",
    "ct slice",
    "layers",
    "skeleton",
    "muscles",
    "organs",
    "blood vessels",
    "nervous system",
    "lymphatic",
    "learning",
    "medical",
  ],
  routes: [
    {
      path: "/anatomy",
      component: AnatomyPage,
      title: "Human Anatomy 3D",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "Anatomy 3D",
      href: "/anatomy",
      icon: HeartPulse,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "anatomy.open",
      label: "Open Human Anatomy 3D (Multi-Layer X-Ray Atlas)",
      group: "Navigate",
      icon: HeartPulse,
      keywords: [
        "anatomy",
        "body",
        "xray",
        "ct",
        "slice",
        "layers",
        "skeleton",
        "bones",
        "muscles",
        "skin",
        "blood",
        "vessels",
        "arteries",
        "veins",
        "lungs",
        "respiratory",
        "digestive",
        "lymphatic",
        "nerves",
        "brain",
        "heart",
      ],
      run: (c) => c.navigate("/anatomy"),
    },
  ],
});
