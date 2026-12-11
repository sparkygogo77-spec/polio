import { Globe2 } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

const EnvironmentsPage = dynamic<RouteProps>(() => import("./EnvironmentsPage").then((m) => m.EnvironmentsPage), { ssr: false });

export const ENVIRONMENTS_HREF = "/builder/environments";

/**
 * 🗂 ENVSPACES (J, 11 Dec 2026: "dynamic environments and workspaces as another subsection under the builder itself"):
 * workspaces that each generate a world holding the dynamics J names (a spider and villagers → a desert village with
 * the spider in the cave nearest under it). A Builder page, opened as a workspace tab.
 */
export const environments = defineFeature({
  id: "environments",
  name: "Environments",
  description: "Workspaces that generate a world holding what you ask for: a village over a spider's cave, say.",
  icon: Globe2,
  hidden: true,
  routes: [{ path: ENVIRONMENTS_HREF, component: EnvironmentsPage, title: "Environments", workspace: true }],
  nav: [{ label: "Environments", href: ENVIRONMENTS_HREF, icon: Globe2, group: "Builder", placement: "top" }],
  commands: [
    {
      id: "environments.open",
      label: "Environments: generate a world with what you ask for",
      group: "Navigate",
      icon: Globe2,
      keywords: ["environment", "environments", "workspace", "workspaces", "world", "generate", "village", "spider", "cave", "biome", "dynamics"],
      run: (c) => c.navigate(ENVIRONMENTS_HREF),
    },
  ],
});
