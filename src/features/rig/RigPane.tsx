"use client";
/**
 * 🦀 RIGSCROLL (J, 3 Dec: "while im in rigging mode i shouldnt be able to ping this its unnecessary I only really want to
 * see the rigging settings"): in Rig, the sandbox's right pane is this one. It holds the rig's own settings (the same
 * ones the Tune panel lists under "Rig") and nothing else: no World, Creature or Fight, no moods, Thinking or clips.
 */
import * as React from "react";
import { settings, subscribe, type Setting } from "@/features/tune/registry";
import { rigHint } from "./rigHint";
import { paneWidth } from "@/features/hub/simRules";

const INK = "#f6f1ff", DIM = "rgba(246,241,255,.62)", EDGE = "rgba(255,255,255,.14)", BG = "rgba(10,6,20,.9)";

export function RigPane({ name, gun = false }: { name: string; gun?: boolean }) {
  const [, setTick] = React.useState(0);
  const tick = React.useCallback(() => setTick((n) => n + 1), []);
  React.useEffect(() => subscribe(tick), [tick]);
  /* The Rig view binds a moment after the pane shows: look again until its settings read. */
  React.useEffect(() => { const t = window.setInterval(tick, 500); return () => window.clearInterval(t); }, [tick]);
  const list = settings().filter((s) => s.group === "Rig");
  const put = (s: Setting, v: number | boolean) => { try { s.set(v); } catch { /* Rig is closing */ } tick(); };
  return (
    <div data-rig-pane="" data-model-pane="" className="absolute right-2 flex flex-col gap-1.5" style={{ top: 44, zIndex: 4, width: paneWidth, maxHeight: "calc(100% - 52px)", overflowY: "auto", overflowX: "hidden", padding: 8, borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, color: INK, font: "500 12px Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <b className="truncate" style={{ fontSize: 13 }} title={name}>Rig · {name}</b>
      {/* 🖼 SANDFRAME (🧫 SIMTEST bug 13: "Place and the creature's settings cannot be reached until Rig is pressed again"): one press back to them. */}
      <button type="button" data-rig-pane-leave="" title="Leave Rig: the World, Place and creature settings come back here" className="tactile self-start rounded-md px-2"
        style={{ height: 24, color: INK, background: "rgba(127,212,255,.18)", border: "1px solid rgba(127,212,255,.5)", fontWeight: 600 }}
        onClick={(e) => e.currentTarget.closest("[data-float-model]")?.querySelector<HTMLElement>("[data-model-rig]")?.click()}>← Back to the world</button>
      <span data-rig-pane-hint={gun ? "gun" : "body"} style={{ color: DIM }}>{rigHint(gun)}</span>
      {list.map((s) => {
        const v = s.get();
        return s.kind === "toggle" ? (
          <label key={s.key} data-rig-setting={s.key} title={s.hint} className="flex items-center gap-2" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={!!v} disabled={v === null} onChange={(e) => put(s, e.target.checked)} />
            <span>{s.label}</span>
          </label>
        ) : s.kind === "number" ? (
          <label key={s.key} data-rig-setting={s.key} title={s.hint} className="flex flex-col" style={{ gap: 1 }}>
            <span className="flex"><span>{s.label}</span><span className="ml-auto" style={{ color: DIM }}>{typeof v === "number" ? `${+v.toFixed(2)}${s.unit ?? ""}` : "–"}</span></span>
            <input type="range" min={s.min} max={s.max} step={s.step} value={typeof v === "number" ? v : Number(s.def)} disabled={v === null} onChange={(e) => put(s, Number(e.target.value))} />
          </label>
        ) : null;
      })}
    </div>
  );
}
