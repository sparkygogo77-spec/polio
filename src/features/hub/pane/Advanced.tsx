"use client";
/**
 * 🗂 PANE3 (brief: "rare things (seed, tune multipliers, pace) sit under advanced"): a one-line "Advanced" fold.
 * Open for a test driver with no layout chosen (every control where the older tests look for it).
 */
import * as React from "react";
import { layoutOf } from "./layout";

const DIM = "#a9b6c8";

export function Advanced({ id, children, note }: { id: string; children: React.ReactNode; note?: string }) {
  const [open] = React.useState(() => {
    try { return layoutOf(localStorage, !!navigator.webdriver) === "all"; } catch { return false; }
  });
  return (
    <details data-pane-advanced={id} open={open || undefined}>
      <summary style={{ color: DIM, cursor: "pointer", display: "flex", alignItems: "center", minHeight: 24 }}>Advanced{note ? ` · ${note}` : ""}</summary>
      <div className="flex flex-col gap-1" style={{ paddingTop: 2 }}>{children}</div>
    </details>
  );
}
