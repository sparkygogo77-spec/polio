import { Clapperboard } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { openLiveRenders } from "./open";

/* Loads with its own route (`tests/route-split.mjs`). */
const LiveRendersPage = dynamic<RouteProps>(() => import("./LiveRenders").then((m) => m.LiveRendersPage));

/**
 * 🎬 LIVE RENDERS (J, 1 Dec: "can you make the render live viewable and happening through the helper visually into my
 * builder workspace?"): each running Blender job's newest frame, as a tab beside the coordinator (🪟 WORKSPACE4's host).
 * Opens only when J asks: the side nav or the command.
 */
export const liveRenders = defineFeature({
  id: "live-renders",
  name: "Live renders",
  description: "The newest frame of every Blender job a modelling chat is running, with frame n of m and minutes.",
  icon: Clapperboard,
  tags: ["render", "blender", "live", "model"],
  routes: [{ path: "/renders", component: LiveRendersPage, title: "Live renders", workspace: true }],
  nav: [{ label: "Live renders", href: "/renders", icon: Clapperboard, group: "Studio", placement: "side" }],
  commands: [
    { id: "live-renders.open", label: "Live renders: watch the modelling chats' Blender jobs", group: "Navigate", icon: Clapperboard, keywords: ["render", "blender", "live", "frame", "model"], run: () => openLiveRenders() },
  ],
});
