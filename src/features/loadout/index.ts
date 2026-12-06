import { Crosshair } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page loads with its route (`tests/route-split.mjs`). */
const LoadoutPage = dynamic<RouteProps>(() => import("./LoadoutPage").then((m) => m.LoadoutPage));

/**
 * 🎒 LOADOUT: a "create a class" menu as a reusable pattern (`menu.ts` + `LoadoutMenu.tsx`), shown on a demo page
 * with a floating item on a workbench. Made-up data only.
 */
export const loadout = defineFeature({
  id: "loadout",
  name: "Loadout",
  description: "A create-a-class menu with the chosen item floating over a workbench.",
  icon: Crosshair,
  tags: ["loadout", "class", "menu", "demo"],
  hidden: true,
  routes: [{ path: "/loadout", component: LoadoutPage, title: "🎒 Loadout", workspace: true }],
  settingGroups: [{ id: "loadout", label: "Loadout", icon: Crosshair, order: 300 }],
  settings: [
    {
      id: "loadout.benchSide", group: "loadout", label: "Workbench side", type: "select", default: "left",
      description: "Which side of the class menu the workbench stands on.",
      options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }],
    },
  ],
  commands: [
    { id: "loadout.open", label: "Open Loadout", group: "Create", icon: Crosshair, keywords: ["loadout", "class", "workbench"], run: (ctx) => ctx.navigate("/loadout") },
  ],
});
