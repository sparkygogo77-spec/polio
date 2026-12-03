"use client";
/** 🗂 PANE3 section · World tab: how far the generated world reaches, and the thoughts over every creature. */
import * as React from "react";
import { Globe } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import type { PaneSection } from "./types";

const INK = "#f6f1ff", DIM = "#a9b6c8";

/** J (2 Dec: "generate as big of an area as i need"): how far the generated world reaches, built in chunks round the view. */
function WorldSize({ stage }: { stage: () => ModelStage | null }) {
  const st = stage();
  const now = st?.worldSize?.() ?? null;
  const [r, setR] = React.useState(now ?? 2);
  React.useEffect(() => { if (now !== null) setR(now); }, [now]);
  const [labels, setLabels] = React.useState(() => st?.thoughtsOn?.() ?? true);
  if (now === null) return null;
  return (
    <>
      <label className="flex items-center gap-2" style={{ color: DIM }} title="How big an area is generated round the view (built in chunks, so far ground costs only while you are near it)">
        <span style={{ width: 62, flex: "none" }}>World size</span>
        <input type="range" data-world-size={r} min={1} max={12} step={1} value={r} onChange={(e) => { const v = Number(e.target.value); setR(v); stage()?.setWorldSize(v); }} className="min-w-0 flex-1" />
        <span style={{ width: 58, flex: "none", textAlign: "right", color: INK }}>{(r * 2 + 1) * 32} blocks</span>
      </label>
      {/* 🌊 SIMVIEW3 (J, 03:32: "i want to see the status of what its thinking"): a label over each creature. */}
      <label className="flex items-center gap-2" style={{ color: DIM }} title="A small label over every creature with what it is thinking now">
        <input type="checkbox" data-thought-labels="" checked={labels} onChange={(e) => { setLabels(e.target.checked); stage()?.setThoughts(e.target.checked); }} />Thoughts over them
      </label>
    </>
  );
}

export const worldSection: PaneSection = {
  id: "world", title: "World", tab: "world", icon: Globe,
  shown: (c) => c.world,
  note: (c) => { const n = c.stage()?.worldSize?.(); return n ? `${(n * 2 + 1) * 32} blocks` : undefined; },
  render: (c) => <WorldSize stage={c.stage} />,
};
