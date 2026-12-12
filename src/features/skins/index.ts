import { Shirt } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

const SkinEditor = dynamic<RouteProps>(() => import("./SkinEditor").then((m) => m.SkinEditor), { ssr: false });

export const SKINS_HREF = "/builder/skins";

/** 🎭 DOOMSKIN: the skin editor. Open a Minecraft skin, paint it on the body or laid flat, save the file you wear. */
export const skins = defineFeature({
  id: "skins",
  name: "Skins",
  description: "Open, paint and save Minecraft skins, on the body or laid flat.",
  icon: Shirt,
  hidden: true,
  routes: [{ path: SKINS_HREF, component: SkinEditor, title: "Skins", workspace: true }],
  nav: [{ label: "Skins", href: SKINS_HREF, icon: Shirt, group: "Builder", placement: "top" }],
  commands: [
    {
      id: "skins.open",
      label: "Skins: paint your own Minecraft skin",
      group: "Navigate",
      icon: Shirt,
      keywords: ["skin", "skins", "minecraft", "mask", "doom", "hood", "cape", "paint", "editor"],
      run: (c) => c.navigate(SKINS_HREF),
    },
  ],
});
