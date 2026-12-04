import { BookOpen } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* Each page loads with its own route (`tests/route-split.mjs`). */
const ResearchHome = dynamic<RouteProps>(() => import("./ResearchHome").then((m) => m.ResearchHome));
const ReportPage = dynamic<RouteProps>(() => import("./ReportPage").then((m) => m.ReportPage));
const TimelinePage = dynamic<RouteProps>(() => import("./TimelinePage").then((m) => m.TimelinePage));

/**
 * 📚 RESEARCH (J, 29 Nov): research chats write a live report, timeline chats
 * a live timeline, one JSON file each under handovers/open/research/; these
 * pages read it every 2 s, so the thinking fills the document as he watches.
 */
export const research = defineFeature({
  id: "research",
  name: "Research",
  description: "Live reports and timelines that research chats compile as they think.",
  icon: BookOpen,
  tags: ["research", "report", "timeline", "sources"],
  /* 🪟 WORKSPACE4 (J, 1 Dec): all three open as tabs beside the coordinator, closable, Mark up on them (`workspace`). */
  routes: [
    { path: "/research", component: ResearchHome, title: "Library", workspace: true },
    { path: "/research/:id", component: ReportPage, title: "Report", fullBleed: true, workspace: true },
    { path: "/timeline/:id", component: TimelinePage, title: "Timeline", fullBleed: true, workspace: true },
  ],
  /* 🏛 LIBRARY (J, 4 Dec): no nav entry of its own; it opens from its project card on Home. */
  nav: [],
  commands: [
    { id: "research.open", label: "Open research reports and timelines", group: "Navigate", icon: BookOpen, keywords: ["research", "report", "timeline", "sources"], run: (c) => c.navigate("/research") },
  ],
});
