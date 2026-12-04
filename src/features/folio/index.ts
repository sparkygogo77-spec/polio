import { FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page loads with its own route (`tests/route-split.mjs`). */
const FolioPage = dynamic<RouteProps>(() => import("./FolioPage").then((m) => m.FolioPage));

/**
 * 📄 FOLIO (J, 3 Dec): one small paper file, read as a page, as slides, and as a
 * 3D object computed from its own structure.
 */
export const folio = defineFeature({
  id: "folio",
  name: "Folio",
  description: "One small paper file, read as a page, as slides, or as a 3D object.",
  icon: FileText,
  tags: ["folio", "paper", "document", "slides", "3d"],
  routes: [
    { path: "/folio", component: FolioPage, title: "Folio", fullBleed: true, workspace: true },
    { path: "/folio/:id", component: FolioPage, title: "Folio", fullBleed: true, workspace: true },
  ],
  nav: [{ label: "Folio", href: "/folio", icon: FileText, group: "Studio", placement: "top" }],
  commands: [
    { id: "folio.open", label: "Open Folio, the paper viewer", group: "Navigate", icon: FileText, keywords: ["folio", "paper", "slides", "3d"], run: (c) => c.navigate("/folio") },
  ],
});
