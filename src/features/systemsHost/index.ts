import { Blocks, SlidersVertical } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/**
 * Single thin host feature inside core Builder.
 *
 * Notice: ZERO imports of any simulator, Three.js scene, Web Audio graph, or shader!
 * Everything in `src/systems/*` stays strictly separated and lazy-loaded only on demand.
 */
const SystemsHostPage = dynamic<RouteProps>(
  () => import("@/systems/SystemsHostPage").then((m) => m.SystemsHostPage),
  { ssr: false },
);

const EqualizerDirectPage = dynamic<RouteProps>(
  () => import("@/systems/equalizer/EqualizerPage").then((m) => m.EqualizerPage),
  { ssr: false },
);

export const systemsHost = defineFeature({
  id: "systemsHost",
  name: "Systems & Simulators",
  description:
    "Thin host shelf & displayer for optional isolated systems (Equalizer, Nano Banana 3, Phone Teardown, Car Service, VFX Studio, Demolition & Aero Simulators).",
  icon: Blocks,
  tags: ["systems", "simulators", "equalizer", "nano banana", "phone", "bmw", "vfx", "demolition", "aero"],
  routes: [
    {
      path: "/systems",
      component: SystemsHostPage,
      title: "Systems & Simulators",
      fullBleed: true,
    },
    {
      path: "/systems/:id",
      component: SystemsHostPage,
      title: "System Displayer",
      fullBleed: true,
    },
    {
      path: "/equalizer",
      component: EqualizerDirectPage,
      title: "Equalizer",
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
    {
      id: "systemsHost.equalizer",
      label: "Open Floating Sony 10-Band Equalizer",
      group: "Audio",
      icon: SlidersVertical,
      keywords: ["equalizer", "eq", "sony", "bass", "audio", "music"],
      run: () => {
        void import("@/systems/equalizer/store").then((m) => m.openEqualizer());
      },
    },
  ],
});
