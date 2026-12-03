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
  const line = statusLine(dots, off);
  React.useEffect(() => { onLine(line); }, [line, onLine]);
  if (!dots.length) return null;
  return (
    <div data-mark-statuses="" className="flex min-w-0 flex-none items-center gap-1" title="Statuses that go with the markup: press one to leave it out">
      {dots.map((d) => {
        const lit = !off.has(d.id), t = statusTint({ mood: d.mood, hp: d.hp, maxHp: d.maxHp, dead: d.dead });
        return (
          <button type="button" key={d.id} data-mark-status={d.id} aria-pressed={lit} title={`${statusWords(d)}: ${lit ? "goes with the markup (press to leave it out)" : "left out (press to send it)"}`}
            onClick={() => setOff((s) => { const n = new Set(s); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })}
            className="tactile inline-flex items-center gap-1 rounded-md px-1"
            style={{ height: 24, color: lit ? INK : DIM, background: lit ? "rgba(255,255,255,.08)" : "transparent", border: `1px solid ${lit ? t ?? EDGE : EDGE}`, boxShadow: lit && t ? `0 0 6px ${t}44` : undefined, font: "500 11px Inter, system-ui, sans-serif", opacity: lit ? 1 : 0.55 }}>
            <span style={{ width: 8, height: 8, flex: "none", borderRadius: 8, border: `2px solid ${t ?? DIM}` }} />
            <span className="truncate" style={{ maxWidth: 58 }}>{nameWords(d.name)}</span>
            <b style={{ color: t ?? DIM, fontSize: 10 }}>{d.dead ? "dead" : d.mood}</b>
          </button>
        );
      })}
    </div>
  );
}
