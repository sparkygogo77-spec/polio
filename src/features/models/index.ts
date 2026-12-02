import { Box } from "lucide-react";
import { defineFeature } from "@/core/types";
import { ModelsRedirect } from "./ModelsRedirect";
import { WORKSPACE_PATH } from "./float/open";

/**
 * Models: a Blender-like 360° viewer for .glb / .gltf passes, with markup for the modeller. 🧭 ONEBAR (J, 2 Dec
 * 2026): it lives only in the workspace now (`float/FloatModels.tsx`); the old full-page view is gone and its
 * addresses (`/models`, `/studio/models`) open the Builder with the model inside the workspace.
 */
export const models = defineFeature({
  id: "models",
  name: "Models",
  description: "Look at a 3D model from every side, Blender's way, and mark it up for the modeller.",
  icon: Box,
  hidden: true,
  routes: [
    { path: "/models", component: ModelsRedirect, title: "Models" },
    { path: "/studio/models", component: ModelsRedirect, title: "Models" },
  ],
  nav: [],
  commands: [
    {
      id: "models.open",
      label: "Models (in the workspace)",
      group: "Builds",
      icon: Box,
      keywords: ["3d", "glb", "gltf", "blender", "model", "orbit", "turntable", "viewer"],
      run: (ctx) => ctx.navigate(WORKSPACE_PATH),
    },
  ],
  shortcuts: [{ keys: "g m", label: "Go to the workspace (models)", group: "Navigate", run: (c) => c.navigate(WORKSPACE_PATH) }],
});
