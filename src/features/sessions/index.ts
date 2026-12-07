import { Clapperboard } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

const SessionPage = dynamic<RouteProps>(() => import("./SessionPage").then((m) => m.SessionPage));

/**
 * 🎬 SESSIONS (J, 6 Dec 2026): J starts a session from Home; at the end the coordinator closes it
 * (`node agents/session-close.mjs <id> --apply`), which closes every finished task and writes the record this
 * page draws: everything new, created, animated and learned, on one screen. A workspace page, so J can mark it up.
 */
export const sessions = defineFeature({
  id: "sessions",
  name: "Sessions",
  description: "Start a working session from Home; when the coordinator closes it, one summary page of everything made.",
  icon: Clapperboard,
  tags: ["session", "summary", "close", "recap"],
  routes: [
    { path: "/session", component: SessionPage, title: "Session", fullBleed: true, workspace: true },
    { path: "/session/:id", component: SessionPage, title: "Session", fullBleed: true, workspace: true },
  ],
  /* Its one entry point is Home's Start session. */
  nav: [],
  commands: [
    { id: "sessions.open", label: "Open the session summary", group: "Navigate", icon: Clapperboard, keywords: ["session", "summary", "recap"], run: (c) => c.navigate("/session") },
  ],
});
