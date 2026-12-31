import { Box } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { openHome } from "@/features/home/store";
import { defaultsFor, useBallistics } from "../play/ballistics";

const ModelsRedirect = dynamic<RouteProps>(() => import("./ModelsRedirect").then((m) => m.ModelsRedirect));

/** 🧯 AUDITFIX: these opened the Builder, which is Home: every model's card now, in place when the Builder is up. */
function goModels(ctx: { navigate: (path: string) => void }) {
  if (!document.querySelector("[data-studio-root]")) { ctx.navigate("/models"); return; }
  openHome();
  void import("@/features/home/AllPages").then((m) => m.openBuilderPage({ view: "models" }));
}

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
  contextMenus: [{
    scope: "ballistics",
    items: ({ id, data }) => [{
      id: "reset", label: "Reset this gun’s ballistics",
      onSelect: () => useBallistics.getState().update(id, String(data), defaultsFor(String(data))),
    }],
  }],
  commands: [
    {
      id: "models.ballistics", label: "Toggle ballistics and fire control", group: "Sandbox",
      keywords: ["gun", "burst", "auto", "rpm"],
      when: () => typeof document !== "undefined" && !!document.querySelector("[data-ballistics-toggle]"),
      run: () => document.querySelector<HTMLButtonElement>("[data-ballistics-toggle]")?.click(),
    },
    {
      id: "models.open",
      label: "Models (in the workspace)",
      group: "Builds",
      icon: Box,
      keywords: ["3d", "glb", "gltf", "blender", "model", "orbit", "turntable", "viewer"],
      run: goModels,
    },
  ],
  shortcuts: [{ keys: "g m", label: "Go to the workspace (models)", group: "Navigate", run: goModels }],
});
