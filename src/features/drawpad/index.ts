import { Brush } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { DrawButton, DRAW_PATH, openDraw } from "./DrawButton";

const DrawPadPage = dynamic<RouteProps>(() => import("./DrawPadPage").then((m) => m.DrawPadPage), { ssr: false });
const onSiteRoutes = ["/builder", "/builder/*", "/studio", "/studio/*"];

/** ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one").
 *  🖼 PASTEPIC3 (11 Dec): Draw is the one picture editor on blank paper, over the page; /draw opens it and closes. */
export const drawpad = defineFeature({
  id: "drawpad",
  name: "Draw",
  description: "Draw over what is on screen: pen, colours, sizes, eraser, shapes, text and undo; Done puts the drawing in your prompt.",
  icon: Brush,
  hidden: true,
  routes: [{ path: DRAW_PATH, component: DrawPadPage, title: "Draw", fullBleed: true, workspace: true }],
  /* Beside Mark up's pencil (21.6). */
  topBarItems: [{ id: "drawpad.button", order: 21.61, component: DrawButton, routes: onSiteRoutes }],
  commands: [
    { id: "drawpad.open", label: "Draw: draw over the screen", group: "Builder", icon: Brush, keywords: ["draw", "sketch", "pad", "paint", "pen", "drawing"], run: (c) => openDraw((p) => c.navigate(p)) },
  ],
});
