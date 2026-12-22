"use client";
/** ⚡ ROWSONLY: a clip option's 3D view, loaded the first time one shows; its picture stands there while it comes. The file list needs no 3D. */
import * as React from "react";
import { readModelList, useModelList } from "../coordpanel/files/data";
import type { PictureRound } from "../lanes";
import type { ClipOption as View } from "./ClipOption";
import { clipFiles, type ClipFile } from "./clips";

const Loaded = React.lazy(() => import("./ClipOption").then((m) => ({ default: m.ClipOption })));
export function ClipOption(p: React.ComponentProps<typeof View>) {
  return <React.Suspense fallback={p.fallback ?? null}><Loaded {...p} /></React.Suspense>;
}

/** The round's option files, once the Helper's model list is read (asked for once when a clip round shows). */
export function useClipFiles(round: PictureRound | null): Record<string, ClipFile> {
  const list = useModelList((s) => s.list);
  React.useEffect(() => { if (round) void readModelList(); }, [round]);
  return React.useMemo(() => (round ? clipFiles(round, list) : {}), [round, list]);
}
