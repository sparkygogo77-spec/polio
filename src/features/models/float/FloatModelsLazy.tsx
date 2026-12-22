"use client";
/** ⚡ ROWSONLY: the floating 3D layer (3.6 MB of source with the sandbox), out of the page's first load and fetched ahead once the page is quiet. */
import * as React from "react";
import type { FloatModels as View } from "./FloatModels";
import { layerComing } from "./open";

/* Already here when the board mounts: drawn at once, with no turn of the fallback first. */
let ready: typeof View | null = null;
const load = () => import("./FloatModels").then((m) => { ready = m.FloatModels; return { default: m.FloatModels }; });
const Loaded = React.lazy(load);
let asked = false;
/** Fetch it while Home is up, so going into the workspace does not wait for it. */
export function warmFloat() {
  if (asked || typeof window === "undefined") return;
  asked = true;
  const go = () => { void load().catch(() => { asked = false; }); };
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 600);
}
export function FloatModels(p: React.ComponentProps<typeof View>) {
  React.useLayoutEffect(() => { layerComing(true); return () => layerComing(false); }, []);
  /* the same one for as long as this board is up: swapping it would start the layer over */
  const [Now] = React.useState<{ view: typeof View | null }>(() => ({ view: ready }));
  if (Now.view) return <Now.view {...p} />;
  return <React.Suspense fallback={null}><Loaded {...p} /></React.Suspense>;
}
