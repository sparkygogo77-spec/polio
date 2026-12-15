"use client";
import * as React from "react";
import { askFor } from "@/features/home/place";
import { WORKSPACE_PATH, nameOf, queueModel } from "./float/open";

/**
 * 🧭 ONEBAR step 0: the old STUDIO › Models page is gone. An old address (`/models?model=<url>&name=<name>`, a
 * bookmark, `/studio/models`) writes the model down and opens the Builder, where it opens inside the workspace.
 * 🧯 AUDITFIX: with no model in the address it asks for every model's card (it landed on plain Home).
 */
export function ModelsRedirect() {
  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const url = q.get("model");
    /* 🪟 SANDFACE2: a model named in the address opens on the board, not under Home (Home opens on every load since HOMEHUB). */
    if (url) { queueModel({ name: q.get("name") || nameOf(url), url }); askFor("board"); }
    else askFor("models");
    window.location.replace(WORKSPACE_PATH);
  }, []);
  return <div data-models-redirect="" style={{ padding: 24, color: "var(--fg-muted)" }}>Opening in your workspace…</div>;
}
