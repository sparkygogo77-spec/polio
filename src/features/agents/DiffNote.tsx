"use client";
/**
 * 💬 QHUB6 (J, 29 Nov 19:02: "I need the differences between these moon landings exemplified better while im going
 * through a view, almost like how we have the updates on hover whenever i reload the builder and the outline new updates
 * glow and thers a small explanation, i want that for new models and the differences"): a small glowing note saying what
 * the option (or model take) in view does that the others don't. It glows again each time the option changes.
 */
import * as React from "react";

export const DIFF_GLOW_CSS = "@keyframes qhub6-diff-glow{0%,100%{box-shadow:0 0 0 1px #ffd47999,0 0 6px #ffd47966}50%{box-shadow:0 0 0 2px #ffd479,0 0 18px #ffd479cc}}.qhub6-diff-glow{animation:qhub6-diff-glow 1.6s ease-in-out 4}@media (prefers-reduced-motion: reduce){.qhub6-diff-glow{animation:none}}";

export function DiffNote({ what, says, attrs, style }: { what: string; says: string[]; attrs?: Record<string, string>; style?: React.CSSProperties }) {
  if (!says.length) return null;
  return (
    <div {...attrs} data-diff-note={says.length} className="qhub6-diff-glow" role="note"
      style={{ marginTop: 4, padding: "4px 9px", borderRadius: 7, border: "1px solid #ffd479", background: "rgba(255,212,121,.1)", color: "#ffe9b0", fontSize: 12.5, lineHeight: 1.35, ...style }}>
      <style>{DIFF_GLOW_CSS}</style>
      <b style={{ color: "#ffd479" }}>What {what} does differently</b>
      {says.map((s, i) => <span key={i} data-diff-line={i}>{" · "}{s}</span>)}
    </div>
  );
}
