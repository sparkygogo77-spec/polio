"use client";
/** 🎚 EQUALIZER: floating overlay mount (AppShell). Zero heavy bytes load until opened via /equalizer, ?equalizer, or Float button. */
import { useEffect } from "react";
import dynamic from "next/dynamic";
import { openEqualizer, useEq } from "./store";

const EqualizerBox = dynamic(() => import("./EqualizerBox").then((m) => m.EqualizerBox), { ssr: false });

export function EqualizerMount() {
  const open = useEq((s) => s.open);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("equalizer")) openEqualizer();
  }, []);
  return open ? <EqualizerBox /> : null;
}
