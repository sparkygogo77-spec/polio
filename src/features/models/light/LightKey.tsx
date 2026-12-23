"use client";
/** 💎 LIGHTLAB: the light workshop's key in the sandbox's bar: opens its panel at the right, and puts the light on.
 * 🧹 C117: it is lit while its panel is open, so the panel's own × clears it too (it used to stay blue with the light). */
import { useSandUi } from "@/features/hub/sandui/sandStore";
import { setLab, useLab } from "./store";

export function LightKey() {
  const on = useLab((s) => s.on), open = useSandUi((s) => s.windows.some((w) => w.id === "light"));
  return (
    <button type="button" data-light-key="" aria-pressed={open} aria-expanded={open} title={open ? "Close the Light panel (the light stays as you set it)" : "Light: traced light in this world, lamps and lava to move, the new blocks"}
      className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: open ? "rgba(127,232,255,.3)" : "rgba(255,255,255,.08)", border: `1px solid ${open ? "#7fe8ff" : "rgba(255,255,255,.2)"}` }}
      onClick={() => { const ui = useSandUi.getState(); if (open) { ui.close("light"); return; } if (!on) setLab({ on: true }); ui.open("light", "sandbox", { x: Math.max(8, window.innerWidth - 470), y: 60, w: 430, h: 640 }); }}><span aria-hidden>💎</span>Light</button>
  );
}
