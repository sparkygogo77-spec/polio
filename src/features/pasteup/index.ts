import { Images } from "lucide-react";
import { defineFeature } from "@/core/types";
import { PasteLayer } from "./PasteLayer";
import { toggleShown } from "./store";
import { PastePic } from "@/features/studio/pastepic/PastePic";

/* "/home": Home is the Builder's own page with Home up; a reload there kept neither the pasted layers nor the open picture. */
const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*", "/home"];

/** 🧩 Paste up: J's snips pasted over any screen, arranged, and sent to the coordinator as one look. */
export const pasteup = defineFeature({
  id: "pasteup",
  name: "Paste up",
  description: "Paste pictures over the Builder, arrange them, and send the look to the coordinator in one press.",
  icon: Images,
  hidden: true,
  topBarItems: [
    { id: "pasteup.layer", order: 98.6, component: PasteLayer, routes: onSiteRoutes },
    /* 🖼 PASTEPIC: the one picture open over the workspace (dark behind, editable, in the prompt). */
    { id: "pasteup.open", order: 98.61, component: PastePic, routes: onSiteRoutes },
  ],
  commands: [
    { id: "pasteup.toggle", label: "Paste up: show or hide pasted pictures", group: "Builder", icon: Images, keywords: ["paste", "snip", "picture", "overlay", "hide", "show", "look"], run: () => toggleShown() },
  ],
});
