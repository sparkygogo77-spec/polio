import { AppWindow, Bot, Flag, LineChart, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { openPage } from "@/core/shell/workspacePages";
import { defineFeature, type MenuEntry } from "@/core/types";
import { useStudio } from "@/features/studio/board/store";
import dynamic from "next/dynamic";
import { ACTION_ICONS } from "./actionIcons";
import { ACTION_WORDS, PART_ACTIONS } from "./context";
import { closeDock, openDock, useAgents } from "./store";
import { toggleFloat } from "./FloatPanel";
import { leadSetting } from "@/features/ext/leadSwitch";
import { neonSetting } from "@/features/ext/neonSwitch";

/* The board's own pieces load with the board, not with every page (`tests/route-split.mjs`). */
const AgentsHost = dynamic(() => import("./AgentsLeft").then((m) => m.AgentsHost));
const NamingLayer = dynamic(() => import("./naming/NamingLayer").then((m) => m.NamingLayer));

const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*"];

/** Ask agents, as a submenu of a part's right-click menu. */
function askMenu(partId: string): MenuEntry {
  return {
    id: "agents.ask",
    label: "Ask agents",
    icon: Bot,
    children: PART_ACTIONS.map((a) => ({ id: `agents.ask.${a}`, label: ACTION_WORDS[a], icon: ACTION_ICONS[a], onSelect: () => openDock(a, partId) })),
  };
}

export const agents = defineFeature({
  id: "agents",
  name: "Agents",
  description: "The coordinator panel on the left of the board (the green key at the end of the tool row), and Ask agents on a part.",
  icon: Bot,
  hidden: true,
  /* ♊ GEMREVIEW2 (J, 16 Dec): who plans for the coordinator, Claude or Gemini; saved by the Helper (ext/leadSwitch.ts). */
  settingGroups: [{ id: "coordinator", label: "Coordinator", icon: Bot, order: 230, description: "Who makes the coordinator's plans." }],
  settings: [leadSetting, neonSetting],
  topBarItems: [
    /* LEFTDOCK (J, 2026-11-15): no Agents button and no question ball in the top bar; the green key on the board's tool
       row is the Agents button (`AgentsLeft.tsx#AgentsKey`). This draws nothing: the whole-screen manager and the chooser. */
    { id: "agents.host", order: 98.7, component: AgentsHost, routes: onSiteRoutes },
    /* 🏷️ NAMETAG (J, 17 Nov 2026): the naming card every new chat opens with; draws nothing until one is open.
       🧱 LAYERS: mounted here for its routes only; it draws into the bottom-right stack at the page root (`core/layers.ts`). */
    { id: "agents.naming", order: 98.8, component: NamingLayer, routes: onSiteRoutes },
  ],
  contextMenus: [
    /* 🧯 AUDITFIX: the coordinator key on the bar had the board's wheel (Add a part here, Strip the background). Its own now. */
    { scope: "agents-key", order: 10, items: () => {
      const a = useAgents.getState();
      return [
        { type: "label", label: "Coordinator panel" },
        a.open && !a.manager
          ? { id: "agents.key.close", label: "Close the panel", icon: PanelLeftClose, onSelect: () => closeDock() }
          : { id: "agents.key.open", label: "Open the panel", icon: PanelLeftOpen, onSelect: () => openDock() },
        { id: "agents.key.float", label: "Float it over the board", icon: AppWindow, onSelect: () => toggleFloat() },
        { id: "agents.key.usage", label: "Every chat's usage", icon: LineChart, onSelect: () => openPage("/builder/usage") },
      ];
    } },
    /* A part in Live: its right-click is the list menu, not the wheel. On the board the wheel's tray has it (RadialMenu.tsx). */
    { scope: "studio-live-node", order: 50, items: (target) => (target.data && typeof (target.data as { id?: unknown }).id === "string" ? [{ type: "separator" }, askMenu((target.data as { id: string }).id)] : []) },
  ],
  commands: [
    { id: "agents.open", label: "Agents: open the coordinator panel", group: "Builder", icon: Bot, keywords: ["agents", "claude", "helper", "ask", "coordinator"], run: () => openDock() },
    /* 🪟 FLOAT (J's mark 4): the panel's live twin over the board's nebula. */
    { id: "agents.float", label: "Agents: float the coordinator panel over the board", group: "Builder", icon: Bot, keywords: ["agents", "float", "twin", "coordinator", "panel"], run: () => toggleFloat() },
    /* The green key was Finish, the way into the timeline; the timeline is still one command away (LEFTDOCK). */
    { id: "studio.timeline", label: "Finish: the timeline, the brief and everything asked of Claude", group: "Builder", icon: Flag, keywords: ["finish", "timeline", "book", "brief", "queue"],
      run: () => { const s = useStudio.getState(); s.setMode(s.mode === "book" ? "design" : "book"); } },
  ],
});
