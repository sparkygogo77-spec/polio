"use client";
/**
 * 🧰 SANDPANELS (J, 9 Dec: "OUR RAGE BULL LANTERN LAB SHOULD BE A NEW PANEL TOOL INTERFACE FOR OUR SANDBOX AND THE
 * ANIMATION AND EVERYTHING SHOULD BE PULLED UP in the sandbox only instead of home … another interface project that
 * pulls over the sandbox so i can view things doing things where they should be"): the two big tools open over the
 * sandbox's left side, right of the icons, leaving the middle of the sandbox and the right-hand panels in view.
 * The world keeps running underneath.
 */
import * as React from "react";
import { X } from "lucide-react";
import { useBarRoom, usePanels } from "./panels";
import { WIDE_TOOLS } from "./PaneLayout";

const ConstructLab = React.lazy(() => import("@/features/constructlab/ConstructLab"));
const MobPage = React.lazy(() => import("../mob/MobPage").then((m) => ({ default: m.MobPage })));
const AnimMapInSandbox = React.lazy(() => import("@/features/animmap/AnimMap").then((m) => ({ default: m.AnimMapInSandbox })));

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";

/** `right`: the pixels the right-hand column takes (its width and gap), so the tool never sits under it. */
export function WideTool({ right }: { right: number }) {
  const wide = usePanels((s) => s.wide), setWide = usePanels((s) => s.setWide);
  React.useEffect(() => { usePanels.getState().load(); }, []);
  const ref = React.useRef<HTMLDivElement>(null);
  const room = useBarRoom(ref);
  if (!wide) return <span ref={ref} hidden />;
  const tool = WIDE_TOOLS.find((w) => w.id === wide)!;
  return (
    <div ref={ref} data-sandbox-wide={wide} className="absolute flex flex-col" style={{ left: 50, top: 44, bottom: room, width: `min(${wide === "animmap" ? 600 : wide === "mob" ? 340 : 640}px, calc(100% - ${50 + right + 180}px))`, minWidth: 300, zIndex: 4, borderRadius: 10, background: wide === "mob" ? "rgba(10,8,26,0.42)" : "rgba(10,8,26,0.9)", backdropFilter: wide === "mob" ? "blur(3px)" : undefined, border: `1px solid ${EDGE}`, color: INK, font: "500 12px Inter, system-ui, sans-serif", overflow: "hidden" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2" style={{ padding: "6px 8px", borderBottom: `1px solid ${EDGE}` }}>
        {tool.mark}<b style={{ fontSize: 13 }}>{wide === "mob" ? "Every setting" : wide === "bull" ? "Rage Bull lab" : "Animation map"}</b>
        <span className="truncate" style={{ color: DIM }}>over the sandbox: it keeps running beside</span>
        <button type="button" data-sandbox-wide-close="" aria-label="Shut this tool" title="Shut it (its icon at the top left opens it again)" onClick={() => setWide(null)}
          className="tactile ml-auto grid place-items-center rounded-md" style={{ width: 26, height: 26, color: DIM, background: "transparent", border: `1px solid ${EDGE}` }}><X className="size-3.5" /></button>
      </div>
      <div data-wide-scroll="" className="min-h-0 flex-1" style={{ overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", padding: 10 }}>
        <React.Suspense fallback={<span style={{ color: DIM }}>Opening…</span>}>
          {wide === "mob" ? <MobPage /> : wide === "bull" ? <ConstructLab id="rage_bull" onBack={() => setWide(null)} compact /> : <AnimMapInSandbox />}
        </React.Suspense>
      </div>
    </div>
  );
}
