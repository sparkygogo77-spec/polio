import { SquareTerminal } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { openStudioLive } from "./open";

/* Loads with its own route (`tests/route-split.mjs`). */
const StudioLivePage = dynamic<RouteProps>(() => import("./StudioLive").then((m) => m.StudioLivePage));

/**
 * 🎛 STUDIO (J, 10 Dec: "if i can see iterations and the agent looking at parts of model i want to see it in my builder,
 * i want terminals opened in my builder too so if the program does that and acts like a studio so be it"): a modelling
 * chat's iterations and the part it is looking at, live, beside J's own terminals on this PC, as a tab beside the
 * coordinator (🪟 WORKSPACE4's host). Opens only when J asks: the side nav or the command.
 */
export const studioLive = defineFeature({
  id: "studio-live",
  name: "Studio",
  description: "Watch a modelling chat's iterations and the part it is looking at as it works, beside your own terminals on this PC.",
  icon: SquareTerminal,
  tags: ["studio", "terminal", "model", "iterations", "live", "blender"],
  routes: [{ path: "/live-studio", component: StudioLivePage, title: "Studio", workspace: true }],
  nav: [{ label: "Studio", href: "/live-studio", icon: SquareTerminal, group: "Studio", placement: "top" }],
  commands: [
    { id: "studio-live.open", label: "Studio: watch a modelling chat work and open terminals", group: "Navigate", icon: SquareTerminal, keywords: ["studio", "terminal", "shell", "powershell", "iterations", "model", "watch"], run: () => openStudioLive() },
  ],
});
