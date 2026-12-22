"use client";
/** ⚡ ROWSONLY: the floating 3D layer (3.6 MB of source with the sandbox), loaded right after the board draws instead of before it. */
import * as React from "react";
import type { FloatModels as View } from "./FloatModels";
import { layerComing } from "./open";

const Loaded = React.lazy(() => import("./FloatModels").then((m) => ({ default: m.FloatModels })));
export function FloatModels(p: React.ComponentProps<typeof View>) {
  React.useLayoutEffect(() => { layerComing(true); return () => layerComing(false); }, []);
  return <React.Suspense fallback={null}><Loaded {...p} /></React.Suspense>;
}
