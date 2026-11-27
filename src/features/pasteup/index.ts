import { Images } from "lucide-react";
import { defineFeature } from "@/core/types";
import { PasteLayer } from "./PasteLayer";
import { toggleShown } from "./store";

const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*"];

/** 🧩 Paste up: J's snips pasted over any screen, arranged, and sent to the coordinator as one look. */
export const pasteup = defineFeature({
  id: "pasteup",
  name: "Paste up",
  description: "Paste pictures over the Builder, arrange them, and send the look to the coordinator in one press.",
  icon: Images,
  hidden: true,
  topBarItems: [
    { id: "pasteup.layer", order: 98.6, component: PasteLayer, routes: onSiteRoutes },
  ],
  commands: [
    { id: "pasteup.toggle", label: "Paste up: show or hide pasted pictures", group: "Builder", icon: Images, keywords: ["paste", "snip", "picture", "overlay", "hide", "show", "look"], run: () => toggleShown() },
  ],
});
