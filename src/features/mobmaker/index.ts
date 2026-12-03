import { Dna } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page loads with its route (`tests/route-split.mjs`). */
const MobPage = dynamic<RouteProps>(() => import("./MobPage").then((m) => m.MobPage));

/**
 * 🧬 MOBMAKER's New mob console as a workspace page (🧺 LEFTOVERS, from MOBMAKER's Not done: "not yet inside 🪟
 * WORKSPACE4's workspace host"). Home → New → Mob opens it as a tab beside the coordinator; its × or ← closes the tab.
 */
export const mobmaker = defineFeature({
  id: "mobmaker",
  name: "New mob",
  description: "Tick a new mob's kind, behaviour, look and style, then start its modelling chat.",
  icon: Dna,
  tags: ["mob", "creature", "new", "model"],
  hidden: true,
  routes: [{ path: "/mob", component: MobPage, title: "🧬 New mob", workspace: true }],
  commands: [
    {
      id: "mobmaker.new",
      label: "New mob",
      group: "Create",
      icon: Dna,
      keywords: ["mob", "creature", "new", "model", "mobmaker"],
      run: (ctx) => ctx.navigate("/mob"),
    },
  ],
});
