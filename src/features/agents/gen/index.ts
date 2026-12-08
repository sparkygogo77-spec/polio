import { Film } from "lucide-react";
import { defineFeature } from "@/core/types";

/** The switch that hides the Builder's Draw tab now that chats' panes carry the generation feed (J, 8 Dec). */
export const HIDE_DRAW = "behaviour.genfeedHidesDraw";

/**
 * 🎞 GENFEED (J, 8 Dec: "as we have our draw feature i want that phased out and replaced with the in pane feeds"):
 * chats ask for pictures, animations and 3D models; J queues and runs them in the chat's pane (GenFeed.tsx). Draw is
 * hidden behind a switch, not deleted: Settings › Behaviour › "Hide Draw", or the command "Draw: bring it back".
 */
export const genfeed = defineFeature({
  id: "genfeed",
  name: "Generate from chats",
  description: "Chats ask for pictures, animations and 3D models; you queue and run them in the chat's pane, on your Replicate key.",
  icon: Film,
  hidden: true,
  settings: [
    {
      id: HIDE_DRAW,
      group: "behaviour",
      label: "Hide Draw (chats' panes generate now)",
      description: "On, the Draw tab is hidden: pictures, animations and 3D models come through the chats' panes instead. Off brings Draw back exactly as it was.",
      type: "toggle",
      default: true,
      order: 40,
    },
  ],
  commands: [
    {
      id: "genfeed.draw",
      label: "Draw: bring it back (or hide it again)",
      group: "Builder",
      icon: Film,
      keywords: ["draw", "pictures", "generate", "replicate", "genfeed", "image"],
      run: async () => {
        const { useSettings } = await import("@/core/settings/store");
        const s = useSettings.getState();
        const now = HIDE_DRAW in s.values ? s.values[HIDE_DRAW] !== false : true;
        s.set(HIDE_DRAW, !now);
      },
    },
  ],
});
