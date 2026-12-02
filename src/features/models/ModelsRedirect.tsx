"use client";
import * as React from "react";
import { WORKSPACE_PATH, nameOf, queueModel } from "./float/open";

/**
 * 🧭 ONEBAR step 0: the old STUDIO › Models page is gone. An old address (`/models?model=<url>&name=<name>`, a
 * bookmark, `/studio/models`) writes the model down and opens the Builder, where it opens inside the workspace.
 */
export function ModelsRedirect() {
  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const url = q.get("model");
    if (url) queueModel({ name: q.get("name") || nameOf(url), url });
    window.location.replace(WORKSPACE_PATH);
  }, []);
  return <div data-models-redirect="" style={{ padding: 24, color: "var(--fg-muted)" }}>Opening in your workspace…</div>;
}
