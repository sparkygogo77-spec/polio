"use client";
/** 🔨 ANVILFORGE: the sun's hour in the sandbox (an interface of its own: right click › Interfaces › Sun). */
import * as React from "react";
import { setDay, useDay } from "@/features/models/engine/day";
import { clockOf, daylight } from "@/features/models/engine/daylight";

const hex = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2) * 255)).join(",")})`;
export function DayPanel() {
  const { hour, run } = useDay(), d = daylight(hour);
  return (
    <div data-day-panel="" style={{ padding: 12, color: "#f6f1ff", font: "600 12.5px Inter, system-ui, sans-serif", display: "grid", gap: 10 }}>
      <div aria-hidden style={{ height: 46, borderRadius: 8, position: "relative", overflow: "hidden", background: `linear-gradient(${hex(d.top)}, ${hex(d.horizon)})` }}>
        <span style={{ position: "absolute", width: 16, height: 16, borderRadius: d.moon ? 2 : 8, background: hex(d.colour), boxShadow: `0 0 14px ${hex(d.colour)}`, left: `calc(${((((hour - 6) % 12) + 12) % 12) / 12 * 100}% - 8px)`, bottom: `${Math.max(0, Math.sin(((((hour - 6) % 12) + 12) % 12) / 12 * Math.PI)) * 26 + 2}px` }} />
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b data-day-clock="" style={{ minWidth: 42 }}>{clockOf(hour)}</b>
        <input type="range" data-day-hour="" aria-label="Time of day" min={0} max={23.95} step={0.05} value={hour} onChange={(e) => setDay({ hour: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: "#ffd166" }} />
      </label>
      <div style={{ display: "flex", gap: 6 }}>
        {([["Morning", 7], ["Day", 10.5], ["Evening", 17.4], ["Night", 22]] as const).map(([n, h]) => <button key={n} type="button" data-day-to={n} onClick={() => setDay({ hour: h })} className="tactile" style={btn(false)}>{n}</button>)}
        <button type="button" data-day-run="" aria-pressed={run} title="The sun goes round by itself: a day in 20 minutes, as in the game" onClick={() => setDay({ run: !run })} className="tactile" style={btn(run)}>{run ? "Moving" : "Move"}</button>
      </div>
    </div>
  );
}
const btn = (on: boolean): React.CSSProperties => ({ flex: 1, height: 26, borderRadius: 7, color: "#fff", background: on ? "rgba(255,209,102,.4)" : "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", font: "600 11.5px Inter, system-ui, sans-serif", cursor: "pointer" });
