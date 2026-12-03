"use client";
/**
 * 👁 SENSES (J, 2 Dec: "I should b able to DRAG the size of the rings as well as the width and distance of the vision
 * cones"): the creature's own senses as sliders, the same values the handles in the view drag. Under "Senses" in its
 * pane: how far it sees, how wide each eye's cone is, how far it hears, its strike reach; what leads its senses in plain
 * words (a snake: smell and the ground, not its eyes), and where the numbers come from.
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";

const INK = "#e8f1ff", DIM = "#9fb0c8", EDGE = "rgba(255,255,255,.14)";
type SS = NonNullable<ReturnType<ModelStage["senseState"]>>;
type Key = "see" | "width" | "hear" | "reach";
const ROWS: { k: Key; label: string; unit: string; max: number; step: number; color: string }[] = [
  { k: "see", label: "Sees", unit: "blocks", max: 120, step: 0.5, color: "#7fd4ff" },
  { k: "width", label: "Cone width", unit: "°", max: 175, step: 1, color: "#7fd4ff" },
  { k: "hear", label: "Hears", unit: "blocks", max: 120, step: 0.5, color: "#5dffa8" },
  { k: "reach", label: "Strike reach", unit: "blocks", max: 6, step: 0.05, color: "#ff5a5a" },
];

export function SensesPane({ stage, id }: { stage: () => ModelStage | null; id: string }) {
  const [open, setOpen] = React.useState(false);
  const [ss, setSs] = React.useState<SS | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const read = () => setSs(stage()?.senseState(id) ?? null);
    read();
    const t = window.setInterval(read, 400);
    return () => window.clearInterval(t);
  }, [stage, id, open]);
  const st = stage();
  if (!st?.senseState) return null;
  const value = (k: Key) => !ss ? 0 : k === "see" ? ss.see : k === "width" ? ss.half : k === "hear" ? ss.hear : ss.reach;
  const set = (k: Key, v: number) => {
    /* 👁 SIGHT: J's own values are kept at Size 1 (they grow with the Size slider). */
    const t = ss?.tune, by = (!t ? 1 : k === "see" ? t.sight : k === "hear" ? t.hearing : k === "reach" ? t.reach : 1) * (k === "width" ? 1 : ss?.size ?? 1);
    st.setSense(id, { [k]: Math.round((v / Math.max(0.01, by)) * 100) / 100 });
    setSs(st.senseState(id));
  };
  return (
    <div data-senses={id} className="flex flex-col gap-1 rounded-md" style={{ padding: "5px 6px", background: "rgba(127,212,255,.05)", border: "1px solid " + EDGE }}>
      <button type="button" data-senses-open="" aria-expanded={open} onClick={() => setOpen(!open)} className="tactile flex items-center justify-between" style={{ color: INK, fontWeight: 700, background: "none", border: "none", font: "inherit", padding: 0 }}>
        <span>👁 Senses{ss ? <span style={{ color: DIM, fontWeight: 500 }}> · {ss.species}</span> : null}</span><span style={{ color: DIM }}>{open ? "▾" : "▸"}</span>
      </button>
      {open && ss ? (
        <>
          <span data-senses-note="" style={{ color: DIM, lineHeight: 1.3 }}>{ss.note}{ss.thin ? " (Real data is thin here: these are a reasoned guess.)" : ""}</span>
          {ROWS.map((r) => (
            <label key={r.k} className="grid items-center gap-1" style={{ gridTemplateColumns: "78px 1fr 64px", color: DIM }}>
              <span><span style={{ color: r.color }}>●</span> {r.label}</span>
              <input type="range" data-sense={r.k} min={r.k === "width" ? 2 : 0} max={r.max} step={r.step} value={Math.min(r.max, value(r.k))} onChange={(e) => set(r.k, Number(e.target.value))} />
              <span style={{ color: INK, textAlign: "right" }}>{r.k === "width" ? `${Math.round(value(r.k))}°` : `${value(r.k)} ${r.unit === "blocks" ? "bl" : r.unit}`}</span>
            </label>
          ))}
          <span style={{ color: DIM }}>Both eyes overlap {Math.max(0, Math.round(2 * (ss.half - ss.axis)))}° in front. Drag the round handles in the view to change them there.</span>
          <div className="flex items-center justify-between gap-1">
            <span style={{ color: DIM, fontSize: 11 }} title={ss.source}>Source: {ss.source}</span>
            <button type="button" data-senses-reset="" onClick={() => { st.setSense(id, null); setSs(st.senseState(id)); }} className="tactile" style={{ flex: "none", minHeight: 22, padding: "1px 6px", color: INK, background: "rgba(255,255,255,.06)", border: "1px solid " + EDGE, borderRadius: 6, font: "inherit" }}>Reset</button>
          </div>
        </>
      ) : null}
    </div>
  );
}
