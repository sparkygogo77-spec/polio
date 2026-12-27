"use client";

import React from "react";
import type { Workshop3DCanvasProps } from "./types";

export function Workshop3DCanvas(props: Workshop3DCanvasProps) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#090d16] text-xs text-slate-400">
      3D Workshop Bay ({props.pack.name})
    </div>
  );
}
