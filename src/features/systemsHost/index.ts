import { Blocks } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/**
 * Single thin host feature inside core Builder.
 *
 * Notice: ZERO references to any specific system folder (`equalizer`, `aero-sim`, etc.)!
 * All system metadata, lazy loaders, and route aliases live strictly inside `src/systems/registry.ts`.
 */
const SystemsHostPage = dynamic<RouteProps>(
  () => import("@/systems/SystemsHostPage").then((m) => m.SystemsHostPage),
  { ssr: false },
);

export const systemsHost = defineFeature({
  id: "systemsHost",
  name: "Systems & Simulators",
  description:
    "Thin host shelf & displayer for optional isolated information systems and simulators.",
  icon: Blocks,
  tags: ["systems", "simulators", "modules", "host"],
  routes: [
    {
      path: "/systems",
      component: SystemsHostPage,
      title: "Systems & Simulators",
      fullBleed: true,
      workspace: true,
    },
    {
      path: "/systems/:id",
      component: SystemsHostPage,
      title: "System Displayer",
      fullBleed: true,
      workspace: true,
    },
    {
      path: "/equalizer",
      component: SystemsHostPage,
      title: "Systems Displayer",
      fullBleed: true,
    },
  ],
  nav: [
    {
      label: "Systems Host",
      href: "/systems",
      icon: Blocks,
      group: "Studio",
      placement: "top",
      order: 15,
    },
  ],
  commands: [
    {
      id: "systemsHost.open",
      label: "Open Modular Systems & Simulators Shelf",
      group: "Navigate",
      icon: Blocks,
      keywords: ["systems", "simulators", "equalizer", "nano banana", "s24", "iphone", "bmw", "m340i", "vfx", "demolition", "aero"],
      run: (c) => c.navigate("/systems"),
    },
  ],
});
