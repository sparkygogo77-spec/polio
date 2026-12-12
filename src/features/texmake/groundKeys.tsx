"use client";
/**
 * 🎨 TEXMAKE: the wheel's Ground key turns into its own ring: Plain (the colour row it had), Spectrum, Texture, Mine.
 */
import type * as React from "react";
import { Blend, Grid2x2, LibraryBig, PaintBucket } from "lucide-react";
import type { WheelKey } from "@/features/studio/radial/SmallWheel";
import { MineGrid, SpectrumMaker, TextureMaker } from "./Maker";

export function groundKeys(plain: () => React.ReactNode): WheelKey[] {
  return [
    { id: "plain", label: "Plain", icon: PaintBucket, panel: plain },
    { id: "spectrum", label: "Spectrum", icon: Blend, panel: () => <SpectrumMaker /> },
    { id: "texture", label: "Texture", icon: Grid2x2, panel: () => <TextureMaker /> },
    { id: "mine", label: "Mine", icon: LibraryBig, panel: () => <MineGrid /> },
  ];
}
