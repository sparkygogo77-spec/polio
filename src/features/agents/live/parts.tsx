"use client";
/**
 * 🧩 SETPICK 4 item 8: the live parts this Builder has. A lane adds its own registration here (or imports its file
 * from here). Each is inert until a round names it in `live.part`.
 */
import * as React from "react";
import { registerLivePart, type LivePartProps } from "./registry";

/**
 * "sample": a small card in the panel's own make, its colour and corners by variant ("green", "amber", "round", …).
 * The pattern for a lane's own part, and what the round-view test draws.
 */
const SAMPLE: Record<string, { tint: string; radius: number }> = {
  green: { tint: "#3dffae", radius: 6 }, amber: { tint: "#ffb547", radius: 6 }, blue: { tint: "#35c8ff", radius: 6 }, round: { tint: "#c084fc", radius: 18 },
};
function SamplePart({ variant, width, height }: LivePartProps) {
  const v = SAMPLE[variant] ?? { tint: "#e8e2f5", radius: 6 };
  return (
    <div data-live-sample={variant} style={{ width, height, display: "grid", placeItems: "center", background: "#07040d", borderRadius: v.radius, border: `1px solid ${v.tint}`, boxShadow: `0 0 8px ${v.tint}55`, color: "#f6f1ff", fontFamily: "ui-monospace, Menlo, Consolas, monospace" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: Math.max(11, Math.min(22, height / 8)), fontWeight: 800 }}>
        <i style={{ width: 12, height: 12, borderRadius: 999, background: v.tint, boxShadow: `0 0 8px ${v.tint}` }} />{variant}
      </span>
    </div>
  );
}
registerLivePart("sample", SamplePart);
