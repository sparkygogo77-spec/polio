"use client";

import React from "react";
import type { SystemMountProps } from "../types";

export function ModWorkshopSystem(_props: SystemMountProps) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0b101d] p-8 text-slate-200">
      <div className="max-w-lg rounded-2xl border border-slate-700/70 bg-slate-900/80 p-6 text-center">
        <div className="text-lg font-semibold text-white">Universal Modification Workshop</div>
        <p className="mt-2 text-sm text-slate-400">
          Interactive 3D workshop bay (Corvette V8, Civic Type R, 2011 Red BMW 335i &amp; Speedboat) is staged for build.
        </p>
      </div>
    </div>
  );
}
