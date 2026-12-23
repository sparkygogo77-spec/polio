import { Flashlight } from "lucide-react";
import dynamic from "next/dynamic";
import { LabComing } from "./LabNav";
import { defineFeature, type RouteProps } from "@/core/types";

const FpLab = dynamic<RouteProps>(() => import("./FpLab").then((m) => m.FpLab), { ssr: false, loading: LabComing });

export const FPLAB_HREF = "/fplab";

/**
 * 🔦 FPLAB: the first-person lab. Hold an item, play its 1st- and 3rd-person clips (the lantern's charge first), set
 * its grip and glow. Reached from the Lanterns page and the command menu.
 */
export const fplab = defineFeature({
  id: "fplab",
  name: "First-person lab",
  description: "Hold an item in 1st and 3rd person and play its animations: the Dark Lantern's charge first.",
  icon: Flashlight,
  hidden: true,
  routes: [{ path: FPLAB_HREF, component: FpLab, title: "First-person lab" }],
  nav: [],
  commands: [
    {
      id: "fplab.open",
      label: "First-person lab (held items, 1st / 3rd person clips)",
      group: "Builds",
      icon: Flashlight,
      keywords: ["first person", "1st person", "3rd person", "lab", "held item", "hand", "lantern", "charge", "animation", "fp"],
      run: (ctx) => ctx.navigate(FPLAB_HREF),
    },
  ],
});
