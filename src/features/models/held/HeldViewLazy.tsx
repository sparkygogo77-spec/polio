"use client";
/** ⚡ ROWSONLY: the gun-in-hand view, loaded the first time one shows, not with every page (see hub/stage/LockedViewLazy.tsx). */
import * as React from "react";
import type { HeldView as View } from "./HeldView";

const Loaded = React.lazy(() => import("./HeldView").then((m) => ({ default: m.HeldView })));
export function HeldView(p: React.ComponentProps<typeof View>) {
  return <React.Suspense fallback={<span aria-hidden data-held-coming="" style={{ display: "block", width: "100%", height: "100%" }} />}><Loaded {...p} /></React.Suspense>;
}
