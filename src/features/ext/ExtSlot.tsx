"use client";
/**
 * 🛰 EXTPANEL: where the outside models sit in the C-Panel.
 *
 * Whole screen (the manager): one column per model beside the coordinators' columns, and the benchmark as one wide
 * column in their place while it is open.
 * Docked (the panel beside the board, what J uses): one small chip per model on the nebula just right of the panel:
 * its colour, name, state and step. A press opens that model's whole panel on the nebula over the board (the stage
 * rounds use), a second press or × puts it away. Nothing opens by itself (J, 18 Nov).
 *
 * Drawn only once the Helper answers GET /ext, so an older Helper shows nothing new.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { ExtBench } from "./ExtBench";
import { useHeadSlot } from "@/features/studio/page/headSlots";
import { ExtPanel } from "./ExtPanel";
import { GeminiDoor } from "./GeminiDoor";
import { NanoPanel } from "./NanoPanel";
import { isConnected, lookOf, SIZE_W, STATE_COLOUR, useExt, useExtPoll, useLooks, type ExtAgent } from "./extData";

export function ExtColumns({ stacked }: { stacked?: boolean }) {
  useExtPoll();
  const agents = useExt((s) => s.agents).filter(isConnected);
  const reached = useExt((s) => s.reached);
  const looks = useLooks((s) => s.looks);
  const [bench, setBench] = React.useState(false);
  const [door, setDoor] = React.useState(false); // 🔌 GEMINIDOOR: ＋ Models, here as a column of its own
  const [nano, setNano] = React.useState(false); // 🍌 NANOLINK: Nano Banana, a column of its own too
  if (!reached) return null;
  if (nano) return <div data-ext-columns="nano" className="flex min-h-0 shrink-0 flex-col" style={{ width: stacked ? "100%" : 760, minHeight: 420 }}><NanoPanel onClose={() => setNano(false)} /></div>;
  if (door) return <div data-ext-columns="door" className="flex min-h-0 shrink-0 flex-col" style={{ width: stacked ? "100%" : 760, minHeight: 420 }}><GeminiDoor onClose={() => setDoor(false)} /></div>;
  if (!agents.length) return <span className="flex shrink-0 flex-row gap-1.5 self-start"><DoorChip onClick={() => setDoor(true)} /><NanoChip onClick={() => setNano(true)} /></span>;
  if (bench) return <div data-ext-columns="bench" className="flex min-h-0 shrink-0 flex-col" style={{ width: stacked ? "100%" : 760, border: "1px solid rgba(255,255,255,.3)", borderRadius: 12 }}><ExtBench onClose={() => setBench(false)} /></div>;
  return (
    <div data-ext-columns={agents.length} className={stacked ? "flex flex-col gap-2" : "flex min-h-0 shrink-0 flex-row gap-2"}>
      <span className="flex shrink-0 flex-col gap-1.5 self-start"><DoorChip onClick={() => setDoor(true)} /><NanoChip onClick={() => setNano(true)} /></span>
      {agents.map((a) => <ExtPanel key={a.agent} a={a} width={stacked ? undefined : SIZE_W[lookOf(looks, a).size]} onBench={() => setBench(true)} />)}
    </div>
  );
}

/** 🔌 GEMINIDOOR: the door to plug in Google AI Studio models (GeminiDoor.tsx). */
function DoorChip({ onClick, on }: { onClick: () => void; on?: boolean }) {
  return (
    <button type="button" data-ext-door-chip="" aria-pressed={!!on} title="AI models: plug in your Google AI Studio models (Gemini, Neon, Hydrogen…) as agents. Not 3D models: those come in through the cube and Models here" onClick={onClick}
      className="tactile flex shrink-0 items-center gap-1 self-start rounded-full px-2.5" style={{ height: 26, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : "#f6f1ff", background: on ? "#22d3ee" : "rgba(6,3,14,.82)", border: "1px dashed #22d3ee" }}>
      ＋ AI models
    </button>
  );
}

/** 🍌 NANOLINK: Nano Banana 3 on J's own Gemini plan (NanoPanel.tsx). */
function NanoChip({ onClick, on }: { onClick: () => void; on?: boolean }) {
  const waits = useExt((s) => s.geminiWaits);
  return (
    <button type="button" data-ext-nano-chip="" aria-pressed={!!on} title="Nano Banana 3: make and edit pictures on your own Gemini plan, with pictures in the prompt" onClick={onClick}
      className="tactile flex shrink-0 items-center gap-1 self-start rounded-full px-2.5" style={{ height: 26, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : "#f6f1ff", background: on ? "#facc15" : "rgba(6,3,14,.82)", border: "1px solid #facc15" }}>
      🍌 Nano Banana{waits ? <span data-gemini-waits={waits} title={`${waits} prompt${waits > 1 ? "s" : ""} for Gemini waiting for your yes`} className="rounded-full px-1.5" style={{ fontSize: 10.5, color: "#04121c", background: on ? "#fff" : "#facc15" }}>{waits}</span> : null}
    </button>
  );
}

/** A step word: "3/40", or the state. */
const stepWord = (a: ExtAgent) => (a.state === "working" && a.steps ? `${a.step}/${a.steps}` : a.state === "working" ? `step ${a.step}` : a.state === "blocked" ? "waits" : a.state === "done" ? "done" : "rests");

export function ExtDock({ Stage }: { Stage: React.ComponentType<{ wide: boolean; children: React.ReactNode }> }) {
  useExtPoll();
  const agents = useExt((s) => s.agents).filter(isConnected);
  const reached = useExt((s) => s.reached);
  const looks = useLooks((s) => s.looks);
  const [open, setOpen] = React.useState<string | null>(null);
  const [at, setAt] = React.useState<{ left: number; top: number } | null>(null);
  /* 🏠 HOMEHUB2 (J's drag mode, 10 Dec, moves 6-7): the keys stand in the top bar, before the build cycle; with
     no top bar place they float at the C-Panel's top right as before. */
  const head = useHeadSlot("before");
  React.useEffect(() => {
    const panel = document.querySelector<HTMLElement>("[data-agents-left]");
    if (!panel) return;
    const fit = () => { const p = panel.getBoundingClientRect(); setAt({ left: Math.round(p.right + 8), top: Math.round(p.top + 8) }); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(panel);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, [reached]);
  if (!reached) return null;
  const shown = open === "bench" || open === "door" || open === "nano" ? null : agents.find((a) => a.agent === open) ?? null;
  return (
    <>
      {head || at ? createPortal(
        <nav data-ext-dock={agents.length} data-ext-dock-at={head ? "head" : "panel"} aria-label="Outside models" className={head ? "flex shrink-0 flex-row flex-nowrap items-center gap-1.5" : "fixed z-[47] flex flex-row flex-wrap gap-1.5"} style={head ? undefined : { left: at!.left, top: at!.top }}>
          <DoorChip on={open === "door"} onClick={() => setOpen((o) => (o === "door" ? null : "door"))} />
          <NanoChip on={open === "nano"} onClick={() => setOpen((o) => (o === "nano" ? null : "nano"))} />
          {agents.map((a) => {
            const c = lookOf(looks, a).colour, on = open === a.agent;
            return (
              <button key={a.agent} type="button" data-ext-chip={a.agent} data-ext-chip-state={a.state} aria-pressed={on} title={`${a.name} · ${a.model || "no model set"} · ${a.state}${a.task ? ` · ${a.task}` : ""}`}
                onClick={() => setOpen((o) => (o === a.agent ? null : a.agent))}
                className="tactile flex items-center gap-1.5 rounded-full px-2.5" style={{ height: 26, fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 11.5, fontWeight: 800, color: on ? "#04121c" : "#f6f1ff", background: on ? c : "rgba(6,3,14,.82)", border: `1px solid ${c}`, boxShadow: `0 0 10px ${c}88` }}>
                <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: STATE_COLOUR[a.state], boxShadow: a.state === "working" ? `0 0 6px ${STATE_COLOUR.working}` : undefined }} />
                {a.name}<span style={{ fontWeight: 600, opacity: 0.8 }}>{stepWord(a)}</span>
              </button>
            );
          })}
        </nav>, head ?? document.body) : null}
      {open ? (
        <Stage wide={false}>
          <div data-ext-stage={open} className="flex h-full min-h-0 justify-center gap-3 p-3" style={{ paddingTop: 44 }}>
            {open === "door" ? <GeminiDoor onClose={() => setOpen(null)} /> : open === "nano" ? <div className="h-full w-full" style={{ maxWidth: 900 }}><NanoPanel onClose={() => setOpen(null)} /></div> : shown ? <ExtPanel a={shown} fill onBench={() => setOpen("bench")} onClose={() => setOpen(null)} /> : <div className="h-full w-full" style={{ border: "1px solid rgba(255,255,255,.3)", borderRadius: 12 }}><ExtBench onClose={() => setOpen(null)} /></div>}
          </div>
        </Stage>
      ) : null}
    </>
  );
}
