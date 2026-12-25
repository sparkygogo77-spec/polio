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
    "Interactive 3D adult human body model with highlighted arterial, venous, pulmonary, central, peripheral, and autonomic nervous pathways plus floating research sources.",
  icon: HeartPulse,
  tags: ["anatomy", "3d", "blood vessels", "nervous system", "learning", "medical"],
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
      label: "Open Human Anatomy 3D (Vascular & Nervous)",
      group: "Navigate",
      icon: HeartPulse,
      keywords: [
        "anatomy",
        "body",
        "blood",
        "vessels",
        "arteries",
        "veins",
        "nerves",
        "brain",
        "heart",
      ],
      run: (c) => c.navigate("/anatomy"),
    },
  ],
});
