"use client";
/**
 * 🗺 MINIMAP (J, 3 Dec 00:21: "my markup shouldnt hid the behaviour pane but USE the status i have enabled in it when its
 * relevant so i could mark some thing for the prompt maybe when im in markup mode"): in Mark up, each creature's status
 * as set in the behaviour pane (its mood, its health, dead) is a small chip in its status colour. A lit chip goes with the
 * markup as one line of words; a press leaves that one out. All are lit to start with.
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import { minimapNow, statusTint } from "@/features/models/stage/outline";
import { nameWords, type Dot } from "./power";
import { marksFor, type Mark } from "./modelMark";

/** 🔷 BOXEDIT: a model's own mark, drawn as blocks (rules in `modelMark.ts`). */
export function ModelMark({ mark, size = 18, dim = false }: { mark: Mark; size?: number; dim?: boolean }) {
  const fill = `hsl(${mark.hue} ${dim ? 25 : 78}% ${dim ? 55 : 62}%)`;
  return (
    <svg data-model-mark={mark.kind} width={size} height={size} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden style={{ display: "block", flex: "none" }}>
      {mark.cells.map((on, i) => (on ? <rect key={i} x={i % 5} y={Math.floor(i / 5)} width={1} height={1} fill={fill} /> : null))}
    </svg>
  );
}

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";

/** One creature's status in words, as it goes with the markup. */
export const statusWords = (d: Pick<Dot, "name" | "mood" | "hp" | "maxHp" | "dead">) => `${nameWords(d.name)} ${d.dead ? "dead" : d.mood}, ${d.hp}/${d.maxHp} health`;
/** The line that goes with the markup: the lit creatures' statuses, or "" when none. */
export const statusLine = (dots: readonly Dot[], off: ReadonlySet<string>) => {
  const on = dots.filter((d) => !off.has(d.id));
  return on.length ? `Statuses in the sandbox now (from the behaviour pane): ${on.map(statusWords).join("; ")}.` : "";
};

export function MarkStatuses({ stage, onLine }: { stage: () => ModelStage | null; onLine: (line: string) => void }) {
  const [dots, setDots] = React.useState<Dot[]>([]);
  const [off, setOff] = React.useState<Set<string>>(() => new Set());
  React.useEffect(() => {
    const step = () => { const st = stage(); const n = st ? minimapNow(st) : null; setDots(n ? n.dots : []); };
    step();
    const t = window.setInterval(step, 500);
    return () => window.clearInterval(t);
  }, [stage]);
  const marks = React.useMemo(() => marksFor(dots.map((d) => d.name)), [dots]);
  const line = statusLine(dots, off);
  React.useEffect(() => { onLine(line); }, [line, onLine]);
  if (!dots.length) return null;
  return (
    <div data-mark-statuses="" className="flex min-w-0 flex-none items-center gap-1" title="Statuses that go with the markup: press one to leave it out">
      {dots.map((d, i) => {
        const lit = !off.has(d.id), t = statusTint({ mood: d.mood, hp: d.hp, maxHp: d.maxHp, dead: d.dead });
        return (
          <button type="button" key={d.id} data-mark-status={d.id} aria-pressed={lit} title={`${statusWords(d)}: ${lit ? "goes with the markup (press to leave it out)" : "left out (press to send it)"}`}
            onClick={() => setOff((s) => { const n = new Set(s); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })}
            data-model-mark-for={d.name} aria-label={statusWords(d)}
            className="tactile inline-flex items-center justify-center rounded-md"
            style={{ width: 26, height: 26, padding: 0, color: lit ? INK : DIM, background: lit ? "rgba(255,255,255,.08)" : "transparent", border: `1px solid ${lit ? t ?? EDGE : EDGE}`, boxShadow: lit && t ? `0 0 6px ${t}44` : undefined, font: "500 11px Inter, system-ui, sans-serif", opacity: lit ? 1 : 0.55 }}>
            {/* 🔷 BOXEDIT: one icon per model, its own; the name and status are in its title, its status in the ring's colour. */}
            <ModelMark mark={marks[i]!} dim={!lit || d.dead} />
          </button>
        );
      })}
    </div>
  );
}
