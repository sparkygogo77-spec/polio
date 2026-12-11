import { Brush } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { openPage } from "@/core/shell/workspacePages";
import { DRAW_PATH } from "./DrawButton";

const DrawPadPage = dynamic<RouteProps>(() => import("./DrawPadPage").then((m) => m.DrawPadPage), { ssr: false });

/** ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one"). */
export const drawpad = defineFeature({
  id: "drawpad",
  name: "Draw",
  description: "A drawing pad in the workspace: pen, colours, sizes, eraser, shapes, text and undo; save a drawing or send it to a chat.",
  icon: Brush,
  hidden: true,
  routes: [{ path: DRAW_PATH, component: DrawPadPage, title: "Draw", fullBleed: true, workspace: true }],
  /* 🧩 PANELCLICK (J, 11 Dec 08:57): no top-bar button of its own; the pad is a key in Mark up's bar (and this command). */
  commands: [
    { id: "drawpad.open", label: "Draw: open the drawing pad", group: "Builder", icon: Brush, keywords: ["draw", "sketch", "pad", "paint", "pen", "drawing"], run: (c) => { openPage(DRAW_PATH, "Draw"); if (!window.location.pathname.startsWith("/builder")) c.navigate("/builder"); } },
  ],
});
