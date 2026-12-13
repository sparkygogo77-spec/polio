import { Ruler } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page loads with its route (`tests/route-split.mjs`). */
const SizeChartPage = dynamic<RouteProps>(() => import("./SizeChart").then((m) => m.SizeChartPage));

/**
 * 📏 SIZECHART (J, 12 Dec 2026: "i need a way to create the size chart which should be side be side with the apex chart
 * saying what kills what"): every mob at true size on one ground line, beside who kills whom. A workspace tab, and a
 * pop-up over the sandbox (`hub/sandui/interfaces.tsx`).
 */
export const sizechart = defineFeature({
  id: "sizechart",
  name: "Size chart",
  description: "Every mob at true size beside who kills whom: drag one taller, change who wins, stand two together.",
  icon: Ruler,
  tags: ["mob", "creature", "size", "apex", "kills"],
  hidden: true,
  routes: [{ path: "/mobs", component: SizeChartPage, title: "📏 Size chart", workspace: true }],
  commands: [
    { id: "sizechart.open", label: "Size chart and who kills whom", group: "Create", icon: Ruler, keywords: ["mob", "size", "scale", "apex", "kills", "ladder", "height"], run: (ctx) => ctx.navigate("/mobs") },
  ],
});
