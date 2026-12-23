"use client";
/** ⚡ ROWSONLY: the coordinator panel (1.3 MB of source), loaded when it first shows and fetched ahead once the page is quiet. */
import * as React from "react";
import type { AgentsManager as View } from "./AgentsManager";
import { PanelGuard } from "./cpages/PanelGuard";

const load = () => import("./AgentsManager").then((m) => ({ default: m.AgentsManager }));
const Loaded = React.lazy(load);
let asked = false;
/** Fetch it before it is pressed, so the first press opens at once. */
export function warmManager() {
  if (asked || typeof window === "undefined") return;
  asked = true;
  const go = () => { void load().catch(() => { asked = false; }); };
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 6000 }); else setTimeout(go, 3000);
}
export function AgentsManager(p: React.ComponentProps<typeof View>) {
  return <PanelGuard id="panel" whole><React.Suspense fallback={<p data-manager-coming="" role="status" style={{ margin: "auto", padding: 12, fontSize: 13, color: "#9db0c4" }}>Opening the chats…</p>}><Loaded {...p} /></React.Suspense></PanelGuard>;
}
