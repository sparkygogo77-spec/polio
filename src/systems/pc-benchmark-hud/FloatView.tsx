"use client";
import * as React from "react";
import type { SystemMountProps } from "../types";
import { HudInfographic } from "./HudInfographic";
import { usePcHudFeed } from "./store";

export function PcBenchmarkHudFloatView({ onExit }: SystemMountProps) {
  const { config, updateConfig, feed, cpuHistory, ramHistory } = usePcHudFeed();
  return (
    <HudInfographic
      feed={feed}
      config={config}
      cpuHistory={cpuHistory}
      ramHistory={ramHistory}
      onChangeConfig={updateConfig}
      floating
      onClose={onExit}
    />
  );
}
