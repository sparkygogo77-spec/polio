import { Images } from "lucide-react";
import { defineFeature } from "@/core/types";
import { PasteLayer } from "./PasteLayer";
import { toggleShown } from "./store";
import { PastePic } from "@/features/studio/pastepic/PastePic";
import { ChipLayer } from "@/features/studio/interface/pick/ChipLayer";

/* 🎯 CROSSCHIP (J, 11 Dec 21:53: "my ctrl v paste is not pulling a editable port over the screen here, it should do it where ever i am"):
   no list of pages any more: wherever the top bar is, a paste opens the editor. */

/** 🧩 Paste up: J's snips pasted over any screen, arranged, and sent to the coordinator as one look. */
export const pasteup = defineFeature({
  id: "pasteup",
  name: "Paste up",
  description: "Paste pictures over the Builder, arrange them, and send the look to the coordinator in one press.",
  icon: Images,
  hidden: true,
  topBarItems: [
    { id: "pasteup.layer", order: 98.6, component: PasteLayer },
    /* 🖼 PASTEPIC: the one picture open over the workspace (dark behind, editable, in the prompt). */
    { id: "pasteup.open", order: 98.61, component: PastePic },
    /* 🎯 CROSSCHIP: the prompt's chips: hover, open, take out. */
    { id: "pasteup.chips", order: 98.62, component: ChipLayer },
  ],
  commands: [
    { id: "pasteup.toggle", label: "Paste up: show or hide pasted pictures", group: "Builder", icon: Images, keywords: ["paste", "snip", "picture", "overlay", "hide", "show", "look"], run: () => toggleShown() },
  ],
});
