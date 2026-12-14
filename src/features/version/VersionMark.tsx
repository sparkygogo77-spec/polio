"use client";
/** 🪟 SANDFACE: the one version number, small, in the top bar (`version.ts` says how it counts). */
import * as React from "react";
import { useLive } from "@/features/agents/feed";
import { UPDATES } from "./updates";
import { builderNumber, projectNumber, versionOf } from "./version";

const NONE: string[] = [];
export function useVersion(): string {
  const times = useLive((s) => s.lanes.feed?.roundTimes) ?? NONE;
  return versionOf(UPDATES, times);
}
export function VersionMark() {
  const times = useLive((s) => s.lanes.feed?.roundTimes) ?? NONE, v = versionOf(UPDATES, times);
  return <span data-version={v} title={`Version ${v}: Builder update ${builderNumber(UPDATES)}, project round ${projectNumber(times)}`} className="shrink-0 whitespace-nowrap px-1 text-[11px] font-semibold tabular-nums text-fg-muted">{v}</span>;
}
