"use client";
/**
 * 🏠 HUB 5 (J, 1 Dec: "add a pane in the top right for the animals behavior i should be able to open multiple or collapse
 * them all"): one section per animal in the simulation, each opens and folds on its own, several open at once, one key
 * folds them all. Each section shows what the animal is doing now in plain words and its behaviour as the file gives
 * it: its states with their clips, and each clip's length, measured speed and distance. Nothing here is editable yet
 * (the settings audit in the hub handover lists where each setting lives).
 */
import * as React from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { clipState, clipWords } from "./hubData";
import type { SimFor } from "./hubData";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";

type Animal = { sim: SimFor; stage: () => ModelStage | null };

export function BehaviourPane({ animals }: { animals: Animal[] }) {
  const [open, setOpen] = React.useState<Record<string, boolean>>(() => Object.fromEntries(animals.map((a) => [a.sim.id, true])));
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(tick, 400); return () => window.clearInterval(t); }, []);
  const any = animals.some((a) => open[a.sim.id]);
  return (
    <div data-behaviour-pane="" className="absolute right-2 flex flex-col gap-1.5" style={{ top: 44, zIndex: 4, width: 250, maxHeight: "calc(100% - 56px)", overflowY: "auto", padding: 8, borderRadius: 10, background: "rgba(10,8,26,0.78)", border: `1px solid ${EDGE}`, color: INK, font: "500 12px Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2">
        <b style={{ fontSize: 13 }}>Behaviour</b>
        <button type="button" data-behaviour-fold-all="" disabled={!any} title="Fold every animal" onClick={() => setOpen({})} className="tactile ml-auto inline-flex items-center gap-1 rounded-md px-1.5"
          style={{ height: 22, color: any ? INK : DIM, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}` }}><ChevronsDownUp className="size-3.5" />Fold all</button>
      </div>
      {animals.map(({ sim, stage }) => {
        const on = !!open[sim.id];
        const st = stage();
        const w = st?.worldState() ?? null;
        const clips = w?.clips ?? [];
        const now = clips.find((c) => c.running);
        const measured = st?.clipMoves?.() ?? {};
        return (
          <section key={sim.id} data-behaviour-animal={sim.id} data-open={on ? "" : undefined} className="flex flex-col gap-1 rounded-md" style={{ padding: "6px 8px", background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
            <button type="button" data-behaviour-toggle={sim.id} aria-expanded={on} onClick={() => setOpen((o) => ({ ...o, [sim.id]: !on }))} className="flex items-center gap-1 text-left" style={{ color: INK, background: "transparent", border: 0, padding: 0 }}>
              {on ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}<b style={{ fontSize: 13 }}>{sim.name}</b><span style={{ color: DIM }}>· {sim.label}</span>
            </button>
            {on ? (
              <div className="flex flex-col gap-1">
                <span data-behaviour-now="" style={{ color: INK }}>Doing now: <b>{now ? clipWords(now.name) : "nothing playing"}</b>{now && clipState(sim.id, now.name) ? <span style={{ color: DIM }}> ({clipState(sim.id, now.name)})</span> : null}</span>
                <span style={{ color: DIM }}>The person beside it is 1.8 blocks tall.</span>
                <div data-behaviour-clips="" className="flex flex-col" style={{ gap: 2 }}>
                  {clips.map((c) => {
                    const m = measured[c.name];
                    return (
                      <button type="button" key={c.name} data-behaviour-clip={c.name} aria-pressed={c.running} title="Play this" onClick={() => { st?.playOnly(c.name); tick(); }} className="text-left"
                        style={{ color: c.running ? INK : DIM, background: c.running ? "rgba(127,212,255,.16)" : "transparent", border: 0, borderRadius: 5, padding: "1px 4px", font: "inherit", cursor: "pointer" }}>
                        {c.running ? "▶ " : ""}{clipWords(c.name)}{clipState(sim.id, c.name) ? ` · ${clipState(sim.id, c.name)}` : ""} · {c.duration.toFixed(1)} s{m ? ` · ${m.speed.toFixed(1)} blocks/s, ${m.distance.toFixed(0)} blocks` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
