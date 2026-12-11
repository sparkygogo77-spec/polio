import { ChartLine, LayoutGrid } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Each page loads with its own route (`tests/route-split.mjs`). */
const UsageRoute = dynamic<RouteProps>(() => import("./UsageRoutes").then((m) => m.UsageRoute));
const PagesRoute = dynamic<RouteProps>(() => import("./UsageRoutes").then((m) => m.PagesRoute));

/**
 * 📈 USAGEGRAPH (J, 11 Dec 2026: "i need every page in the builder to be accessible in a grid of buttons so i can
 * manage the builder itself better, put them all under builder tho"): the Builder pages grid, a key in the bar's ⋯,
 * and the Usage page as a workspace tab of its own.
 */
export const usage = defineFeature({
  id: "usage",
  name: "Usage and Builder pages",
  description: "Every chat's usage on one graph, and every Builder page as a grid of keys.",
  icon: LayoutGrid,
  hidden: true,
  routes: [
    { path: "/builder/usage", component: UsageRoute, title: "Usage", workspace: true },
    { path: "/builder/pages", component: PagesRoute, title: "Builder pages", workspace: true },
  ],
  nav: [{ label: "Builder pages", href: "/builder/pages", icon: LayoutGrid, group: "Builder", placement: "top" }],
  commands: [
    { id: "usage.pages", label: "Builder pages: every page as a key", group: "Navigate", icon: LayoutGrid, keywords: ["pages", "grid", "builder", "every page", "manage"], run: (c) => c.navigate("/builder/pages") },
    { id: "usage.open", label: "Usage: every chat on one graph", group: "Navigate", icon: ChartLine, keywords: ["usage", "tokens", "graph", "graphs", "model", "effort"], run: (c) => c.navigate("/builder/usage") },
  ],
});
