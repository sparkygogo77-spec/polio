"use client";
import type { SystemMountProps } from "../types";
import { useEq } from "./store";
import { EqualizerBox } from "./EqualizerBox";

export function EqualizerSystemView(_props: SystemMountProps) {
  const floating = useEq(s => s.open);
  return floating ? <p className="p-4">The equalizer is floating over Builder.</p> : <EqualizerBox embedded />;
}
