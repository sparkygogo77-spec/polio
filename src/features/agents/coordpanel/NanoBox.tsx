"use client";
/**
 * 📝 NOTES (J, 10 Dec 2026, on "[iterations 9]": "i need iterations to maybe have a box open up that floats and doesnt
 * move anything but instead allows me to check an option that makes you prepare iterations from nano banana
 * subscription"): while the prompt carries an Iterations chip, a small box floats over the panel just above the line's
 * right end (it takes no room: nothing moves). Its one tick puts the Nano Banana chip in the prompt, which asks for the
 * iterations to be made first as pictures with Nano Banana; unticked, the chip goes.
 */
import * as React from "react";

export function NanoBox({ count, on, onToggle, tone }: { count: number; on: boolean; onToggle: (on: boolean) => void; tone: string }) {
  if (!count) return null;
  return (
    <label data-nano-box={on ? "on" : "off"} title="Ask for the iterations to be made first as pictures with Nano Banana (your subscription), then the best built"
      style={{ position: "absolute", right: 6, bottom: "calc(100% + 4px)", zIndex: 22, display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px", borderRadius: 8, whiteSpace: "nowrap",
        font: "700 11px ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace", color: "#fff6c8", background: "rgba(14,10,24,.95)", border: `1px solid ${on ? "#ffe066" : `${tone}88`}`, boxShadow: "0 4px 14px rgba(0,0,0,.5)", cursor: "pointer" }}>
      <input type="checkbox" data-nano-tick="" checked={on} onChange={(e) => onToggle(e.target.checked)} onKeyDown={(e) => e.stopPropagation()} style={{ accentColor: "#ffe066", margin: 0 }} />
      🍌 {count} iterations with Nano Banana first
    </label>
  );
}
