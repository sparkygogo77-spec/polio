"use client";
/**
 * ⚡ ROWSONLY: the locked model view, loaded the first time one shows. Imported straight, it brought the 3D engine into
 * every page of the site with the coordinator panel. Its place is held at its own size while it comes.
 */
import * as React from "react";
import type { LockedView as View } from "./LockedView";

const Loaded = React.lazy(() => import("./LockedView").then((m) => ({ default: m.LockedView })));
type Props = React.ComponentProps<typeof View>;
export function LockedView(p: Props) {
  return <React.Suspense fallback={<span aria-hidden data-locked-coming="" style={{ display: "block", width: p.w, height: p.h }} />}><Loaded {...p} /></React.Suspense>;
}
