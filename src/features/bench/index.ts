import { Gauge } from "lucide-react";
import { defineFeature } from "@/core/types";
import { BenchButton } from "./BenchButton";
import { toggleBench } from "./store";

const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*"];

/**
 * 📊 BENCH (J, 25 Nov 2026): a task manager in the Builder: what is using the PC and the Builder, and a
 * ring of what is most likely slowing it. Reading only. Every measurement is one probe in `probes.ts`:
 * a later benchmark adds a probe there, not a screen here.
 */
export const bench = defineFeature({
  id: "bench",
  name: "Bench",
  description: "What is using your PC and the Builder, and a ring of what is most likely slowing it.",
  icon: Gauge,
  hidden: true,
  topBarItems: [
    /* After Mark up (21.6): both are ways of saying what is wrong with the Builder. */
    { id: "bench.button", order: 21.7, component: BenchButton, routes: onSiteRoutes },
  ],
  commands: [
    { id: "bench.open", label: "Bench: what is slowing the Builder", group: "Builder", icon: Gauge, keywords: ["bench", "benchmark", "task manager", "slow", "ram", "cpu", "memory", "fps", "frames", "performance"], run: () => toggleBench() },
  ],
});
