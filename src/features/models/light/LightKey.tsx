"use client";
/** 💎 LIGHTLAB: the light workshop's key in the sandbox's bar: opens its panel at the right, and puts the light on. */
import * as React from "react";
import { useSandUi } from "@/features/hub/sandui/sandStore";
import { setLab, useLab } from "./store";

export function LightKey() {
  const on = useLab((s) => s.on), open = useSandUi((s) => s.windows.some((w) => w.id === "light"));
  return (
    <button type="button" data-light-key="" aria-pressed={on} title="Light: traced light in this world, lamps and lava to move, the new blocks"
      className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: on ? "rgba(127,232,255,.3)" : "rgba(255,255,255,.08)", border: `1px solid ${on ? "#7fe8ff" : "rgba(255,255,255,.2)"}` }}
      onClick={() => { const ui = useSandUi.getState(); if (open) { ui.close("light"); return; } if (!on) setLab({ on: true }); ui.open("light", "sandbox", { x: Math.max(8, window.innerWidth - 470), y: 60, w: 430, h: 640 }); }}><span aria-hidden>💎</span>Light</button>
  );
}
