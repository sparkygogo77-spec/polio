"use client";
/**
 * 🏠 HUB 5 (J, 1 Dec: "add a pane in the top right for the animals behavior i should be able to open multiple or collapse
 * them all"): one section per animal in the simulation, each opens and folds on its own, several open at once, one key
 * folds them all. Each section shows what the animal is doing now in plain words and its behaviour as the file gives
 * it: its states with their clips, and each clip's length, measured speed and distance. Nothing here is editable yet
 * (the settings audit in the hub handover lists where each setting lives).
 */
import * as React from "react";
import { Box, ChevronDown, ChevronRight, ChevronsDownUp } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { clipState, clipWords } from "./hubData";
import type { SimFor } from "./hubData";
import { previewUrl, readModelList, usePreview, useModelList } from "@/features/agents/coordpanel/files/data";
import { pathOf, swapChoices, withPath, type SwapChoice } from "./simStudio";
import { useScrapped } from "./scrap";
import { SourceLine } from "@/features/feed/SourceCard";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";

type Animal = { sim: SimFor; stage: () => ModelStage | null };
/** 🎬 SIMSTUDIO part 1: the model in the sim now, and how to put another in its place (same column, its own scene). */
export type Swap = { url: string; to: (src: { name: string; url: string; ext: "blend" | "glb" }) => void };

/**
 * 🎬 SIMSTUDIO (J, 1 Dec: "I can't swap the model in this screen … swap between all models"; ~20:35: "give me just a
 * thumbnail pic preview of the model I'm selecting, name them better"): the model in the sim as a picture and a plain
 * name; a press opens every creature's takes as pictures, by creature then life stage, newest first; the one under the
 * pointer shows big at the top; a press puts it in the sim at once.
 */
function Thumb({ url, size }: { url: string; size: number }) {
  const { box, src } = usePreview(url);
  return (
    <span ref={box as unknown as React.RefObject<HTMLSpanElement>} data-sim-thumb={src ? "1" : "0"} style={{ display: "grid", placeItems: "center", width: size, height: size, flex: "none", borderRadius: 6, overflow: "hidden", background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.1), rgba(0,0,0,.3))" }}>
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Box className="size-4" style={{ color: DIM }} />}
    </span>
  );
}

function ModelPick({ swap }: { swap: Swap }) {
  const list = useModelList((s) => s.list);
  const scrapped = useScrapped((s) => s.list);
  const [open, setOpen] = React.useState(false);
  const [hover, setHover] = React.useState<SwapChoice | null>(null);
  React.useEffect(() => { void readModelList(); }, []);
  const project = (() => { try { return new URL(swap.url).searchParams.get("project") ?? ""; } catch { return ""; } })();
  const groups = list?.projects.find((p) => p.id === project)?.groups ?? [];
  const now = pathOf(swap.url);
  const creatures = swapChoices(groups, scrapped.map((s) => s.id));
  const mine = creatures.find((c) => c.choices.some((x) => x.path === now));
  const cur = mine?.choices.find((x) => x.path === now) ?? null;
  const pic = (path: string) => previewUrl(project, path);
  const big = hover ?? cur;
  return (
    <div className="flex flex-col gap-1">
      <button type="button" data-sim-swap="" aria-expanded={open} title="Swap the model in this simulation" onClick={() => setOpen(!open)}
        className="tactile flex items-center gap-2 rounded-md text-left" style={{ padding: 4, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>
        <Thumb url={pic(now)} size={36} />
        <span className="flex min-w-0 flex-col"><b className="truncate">{mine?.name ?? "Model"}</b><span className="truncate" style={{ color: DIM }}>{cur?.label ?? now.split("/").at(-1)}</span></span>
        <span className="ml-auto" style={{ color: DIM }}>Swap</span>
      </button>
      {open ? (
        <div data-sim-swap-list="" className="flex flex-col gap-1.5" style={{ maxHeight: 360, overflowY: "auto", padding: 6, borderRadius: 8, background: "rgba(0,0,0,.35)", border: `1px solid ${EDGE}` }}>
          {big ? (
            <div data-sim-swap-big="" className="flex flex-col items-center gap-1" style={{ position: "sticky", top: -6, zIndex: 1, padding: 4, background: "rgba(10,8,26,.95)", borderRadius: 6 }}>
              <Thumb url={pic(big.path)} size={150} />
              <span style={{ color: INK }}>{big.label}</span>
            </div>
          ) : null}
          {creatures.map((c) => (
            <section key={c.id} data-sim-swap-creature={c.id} className="flex flex-col gap-1">
              <b style={{ fontSize: 13 }}>{c.name}</b>
              {c.stages.map((g) => (
                <div key={g.stage || "other"} className="flex flex-col gap-1">
                  {c.stages.length > 1 || g.stage ? <span style={{ color: DIM, textTransform: "capitalize" }}>{g.stage || "Other takes"}</span> : null}
                  <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
                    {g.choices.map((x) => (
                      <button type="button" key={x.path} data-sim-swap-to={x.path} aria-pressed={x.path === now} title={`${c.name} · ${x.label}`}
                        onPointerEnter={() => setHover(x)} onPointerLeave={() => setHover((h) => (h === x ? null : h))}
                        onClick={() => { setOpen(false); setHover(null); if (x.path !== now) swap.to({ name: x.name, url: withPath(swap.url, x.path), ext: x.ext }); }}
                        className="flex flex-col items-center gap-0.5 rounded-md" style={{ padding: 3, color: x.path === now ? INK : DIM, background: x.path === now ? "rgba(127,212,255,.18)" : "transparent", border: `1px solid ${x.path === now ? "rgba(127,212,255,.6)" : "transparent"}`, font: "500 10px Inter, system-ui, sans-serif", cursor: "pointer" }}>
                        <Thumb url={pic(x.path)} size={60} />
                        <span style={{ width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function BehaviourPane({ animals, swap }: { animals: Animal[]; swap?: Swap }) {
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
      {swap ? <ModelPick swap={swap} /> : null}
      {/* 📡 FEEDIN 5 (J, 1 Dec: the source as one line, the controls after it): what this take recreates, when it is in a round. */}
      {swap ? <SourceLine name={pathOf(swap.url)} style={{ flexWrap: "wrap" }} /> : null}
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
                {/* 🎬 SIMSTUDIO part 2 (J: "hurt = instant damage … with the red damage flash like in game"): at once, red for half a second, its hurt clip once. */}
                <button type="button" data-sim-hurt={sim.id} title="Hit it: it flashes red as in the game and plays its hurt reaction, then carries on" onClick={() => { st?.hurt(); tick(); }}
                  className="tactile self-start rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,60,60,.22)", border: "1px solid rgba(255,90,90,.6)", font: "inherit" }}>Hurt it</button>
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
