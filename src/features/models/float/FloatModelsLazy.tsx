"use client";
/** ⚡ ROWSONLY: the floating 3D layer (3.6 MB of source with the sandbox), out of the page's first load and fetched ahead once the page is quiet. */
import * as React from "react";
import type { FloatModels as View } from "./FloatModels";
import { layerComing } from "./open";

/* Already here when the board mounts: drawn at once, with no turn of the fallback first. */
let ready: typeof View | null = null;
let pending: Promise<{ default: typeof View }> | null = null;
let asked = false;
function load() {
  return pending ??= import("./FloatModels").then((m) => {
    ready = m.FloatModels;
    return { default: ready };
  }).catch((error) => {
    pending = null;
    asked = false;
    // React.lazy also caches the rejection. Give the next mount a fresh wrapper.
    Loaded = React.lazy(load);
    throw error;
  });
}
let Loaded = React.lazy(load);
/** Fetch it while Home is up, so going into the workspace does not wait for it. */
export function warmFloat() {
  if (asked || typeof window === "undefined") return;
  asked = true;
  const go = () => { void load().catch(() => {}); };
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 600);
}
export function FloatModels(p: React.ComponentProps<typeof View>) {
  React.useLayoutEffect(() => { layerComing(true); return () => layerComing(false); }, []);
  /* the same one for as long as this board is up: swapping it would start the layer over */
  const [Now] = React.useState(() => ({ view: ready, Lazy: Loaded }));
  if (Now.view) return <Now.view {...p} />;
  return <React.Suspense fallback={null}><Now.Lazy {...p} /></React.Suspense>;
}
