import { PenLine } from "lucide-react";
import { defineFeature } from "@/core/types";
import { MarkupButton } from "./MarkupButton";
import dynamic from "next/dynamic";
import { RemovedMarks } from "./RemovedMarks";
import { DrawboxButton } from "@/features/drawbox/DrawboxButton";
import { toggleDrawbox } from "@/features/drawbox/store";
import { openMarkup } from "./store";
import { FREEZE_SETTING } from "./freeze";
import { MARKUP_KEY, PICK_KEY } from "./startKeys";
import { readKept, universalEntries } from "./menu";
import { togglePick } from "@/features/studio/interface/pick/PickMode";
import { promptEntries } from "@/features/studio/interface/pick/toPrompt";

/* Loads with the board, not with every page (`tests/route-split.mjs`). */
const MarkupLayer = dynamic(() => import("./MarkupLayer").then((m) => m.MarkupLayer));

const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*"];

/** ✍️ Mark up: J draws on the Builder; every stroke registers what it touches; Send and Snapshot save presses for the coordinator. */
export const markup = defineFeature({
  id: "markup",
  name: "Mark up",
  description: "Draw on the Builder to show the coordinator what is wrong; each stroke names the elements it touches.",
  icon: PenLine,
  hidden: true,
  /* ⌨️ START KEYS and 🧊 FREEZE (J, 27 Nov 2026): reach a popup that only shows on hover, and keep it while drawing on it. */
  settingGroups: [{ id: "markup", label: "Mark up", icon: PenLine, order: 240, description: "Start Mark up without moving the pointer, and keep what is under it." }],
  settings: [
    { id: FREEZE_SETTING, group: "markup", label: "Freeze the page when Mark up starts", description: "Popups, tooltips and menus under the pointer stay while you draw on them, until Mark up closes.", type: "toggle", default: true, order: 1, tags: ["hover", "popup", "tooltip", "freeze"] },
    { id: MARKUP_KEY, group: "markup", label: "Key that starts Mark up", description: "Press it with the pointer still on a popup. Never fires while typing in a box. Empty turns it off.", type: "text", default: "alt+m", order: 2, tags: ["shortcut", "key", "hover"] },
    { id: PICK_KEY, group: "markup", label: "Key that starts the crosshair", description: "Picks the part under the pointer onto a board. Empty turns it off.", type: "text", default: "alt+x", order: 3, tags: ["shortcut", "key", "crosshair", "pick"] },
  ],
  topBarItems: [
    /* Beside Agents (21.5): it is a message to the agents, drawn. */
    { id: "markup.button", order: 21.6, component: MarkupButton, routes: onSiteRoutes },
    /* 🔲 DRAWBOX (J, 6 Dec 2026): drag a box where an interface or icon should live and prompt inside it. */
    { id: "markup.drawbox", order: 21.65, component: DrawboxButton, routes: onSiteRoutes },
    { id: "markup.layer", order: 98.8, component: MarkupLayer, routes: onSiteRoutes },
    /* 🖍 MARKNOTES: a removed part is crossed on the part itself, with Mark up open or shut. */
    { id: "markup.removed", order: 98.9, component: RemovedMarks, routes: onSiteRoutes },
    /* 🖍️ MARKUP4 Part 5 (J, 25 Nov 2026: "delete the changes live building not started floating thing entirely"): the
       sent edits' floating Queued changes box and its ghosts are gone; the queue data (pending.ts) stays. */
  ],
  /* ✏️ MARKUP3: the one right-click menu ends, everywhere, with Mark up, the crosshair and J's kept controls (menu.ts). */
  contextMenus: [
    /* 📝 NOTES4 (J, 11 Dec 08:39): any part into the prompt as a chip, or with a thumbs up or down. */
    { scope: "*", order: 890, items: () => promptEntries() },
    { scope: "*", order: 900, items: () => universalEntries(readKept(), { markup: () => openMarkup(), pick: togglePick }) },
  ],
  commands: [
    { id: "markup.drawbox", label: "Draw a box: prompt inside it", group: "Builder", icon: PenLine, keywords: ["drawbox", "box", "draw"], run: () => toggleDrawbox() },
    { id: "markup.open", label: "Mark up: draw what is wrong", group: "Builder", icon: PenLine, keywords: ["mark", "draw", "snapshot", "annotate", "coordinator"], run: () => openMarkup() },
  ],
});
