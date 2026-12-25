import { GraduationCap } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

const LearningHubPage = dynamic<RouteProps>(
  () => import("./LearningHubPage").then((m) => m.LearningHubPage),
  { ssr: false }
);

export const learning = defineFeature({
  id: "learning",
  name: "Learning Studio",
  description:
    "Interactive 3D learning models, live sourced research papers, and the next-gen learning model conceptualizer.",
  icon: GraduationCap,
  tags: ["learning", "anatomy", "map", "research", "3d", "concepts"],
  routes: [
    {
      path: "/learn",
      component: LearningHubPage,
      title: "Learning Studio",
      fullBleed: true,
      workspace: true,
    },
  ],
  nav: [
    {
      label: "Learning Studio",
      href: "/learn",
      icon: GraduationCap,
      group: "Studio",
      placement: "top",
    },
  ],
  commands: [
    {
      id: "learning.open",
      label: "Open Learning Studio & Conceptualizer",
      group: "Navigate",
      icon: GraduationCap,
      keywords: ["learn", "learning", "anatomy", "orange county", "concepts", "models"],
      run: (c) => c.navigate("/learn"),
    },
  ],
});
