import { ListChecks } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page loads with its route (`tests/route-split.mjs`). */
const ChoicesLab = dynamic<RouteProps>(() => import("./ChoicesLab").then((m) => m.ChoicesLab));

/**
 * Choices lab (🍓 FRUITPICK): nine ways to see options and pick from them,
 * each a working prototype on the same six example options (fruits). The
 * ones J keeps get built into the real questions and rounds.
 */
export const choices = defineFeature({
  id: "choices",
  name: "Choices lab",
  description: "Nine ways to see options and pick from them, tried on example fruits.",
  icon: ListChecks,
  tags: ["choices", "options", "pick", "lab"],
  hidden: true,
  routes: [
    { path: "/choices-lab", component: ChoicesLab, title: "Choices lab", workspace: true }, /* 🪟 WORKSPACE4: opens beside the coordinator */
    { path: "/choices-lab/:way", component: ChoicesLab, title: "Choices lab", workspace: true },
  ],
  commands: [
    {
      id: "choices.lab",
      label: "Choices lab: nine ways to pick",
      group: "Help",
      icon: ListChecks,
      keywords: ["choices", "options", "pick", "fruit", "lab", "iterations"],
      run: (ctx) => ctx.navigate("/choices-lab"),
    },
  ],
});
