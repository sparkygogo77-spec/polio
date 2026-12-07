import { MonitorPlay } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";
import { openTestBox } from "./store";

const TestBoxPage = dynamic<RouteProps>(() => import("./TestBoxPage").then((m) => m.TestBoxPage), { ssr: false });

export const TESTBOX_HREF = "/testbox";

/**
 * 📺 TESTBOX: a box over any Builder page that plays a game test (a recording, or the test replayed from its script),
 * with freeze, step, scrub and Mark up. Opened from the command menu ("Test box") on the page J is on, so it sits over the
 * sandbox; `/testbox` (or `?testbox=<test>` on any page) opens it too.
 */
export const testbox = defineFeature({
  id: "testbox",
  name: "Test box",
  description: "Watch a game test: resize, full screen, freeze, step tick by tick, mark up.",
  icon: MonitorPlay,
  hidden: true,
  routes: [{ path: TESTBOX_HREF, component: TestBoxPage, title: "Test box" }],
  nav: [],
  commands: [
    {
      id: "testbox.open",
      label: "Test box (watch a game test, freeze, mark up)",
      group: "Builds",
      icon: MonitorPlay,
      keywords: ["test", "tests", "game test", "replay", "watch", "freeze", "tick", "testview", "lrtest", "recording"],
      run: () => openTestBox(),
    },
  ],
});
