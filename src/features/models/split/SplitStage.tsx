"use client";
/**
 * 🔭 MODELFOCUS part 2: SIDE BY SIDE (J, 27 Nov 2026: "i want to be able to put interfaces side by side").
 *
 * What J picked from the C-Panel's Focus dropdown stands over the board in columns, above the console: a model as its
 * own live viewer (moved in whole, `FloatModels.tsx` Slot), an Interface's piece as a still of it (`PieceStill`).
 * Each column has its name and its own ×; the bar between two columns drags to size them.
 */
import { SandboxWork } from "@/features/agents/taskline/SandboxWork";
import { useSandbox } from "@/features/creatures/sandbox";
import { useMarkup } from "@/features/markup/store";
import { itemKind } from "../anvil/items";
import { plainName } from "../modelGrid";
import { plainName as noSandbox } from "@/features/creatures/scenefile";
import * as React from "react";
import { Box, Link2, Unlink2 } from "lucide-react";
import { setLinked, useCompare } from "./compare";
import { bringToCentre, centreOf, closeColumn, cycleColumns, focusOf, isSandbox, moveDivider, useFloatModels, type Column } from "../float/store";
import { CloseMenu } from "./CloseMenu";
import { ringShown, ringSpot, ringStyle, ringWheel, useRingKeys } from "@/core/ui/focusRing";
import { pick, usePicked } from "./picked";
import { PieceStill } from "./PieceStill";

const INK = "#f6f1ff";
const MODEL = "#ffb454";
const PIECE = "#a98bff";

export function SplitStage({ onHost }: { onHost: (id: string, el: HTMLDivElement | null) => void }) {
  const sandbox = useSandbox(s => s.view);
  const marking = useMarkup(s => s.on && s.mode === "builder");
  const columns = useFloatModels((s) => s.columns);
  const sizes = useFloatModels((s) => s.sizes);
  const models = useFloatModels((s) => s.models);
  const row = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ at: number; x: number; from: number[] } | null>(null);
  /* One ref callback per model column, kept, so React does not drop and re-give the host on every render. */
  const refs = React.useRef(new Map<string, (el: HTMLDivElement | null) => void>());
  const hostRef = (id: string) => {
    let f = refs.current.get(id);
    if (!f) { f = (el) => onHost(id, el); refs.current.set(id, f); }
    return f;
  };

  const down = (at: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { at, x: e.clientX, from: useFloatModels.getState().sizes };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, w = row.current?.clientWidth;
    if (!d || !w) return;
    moveDivider(d.at, (e.clientX - d.x) / w, d.from);
  };
  const up = () => { drag.current = null; };

  /*
   * 🔭 SIDEBYSIDE (J, 28 Nov 2026: "i cant back out of it"): Escape lets go of a pressed section; with nothing pressed
   * it puts the board back. Left alone while Mark up is open (Escape is Mark up's own there) or a list is open.
   */
  React.useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[data-markup-layer], [data-cpanel-cycler-list]")) return;
      const t = e.target as Element | null;
      if (t?.closest?.("input, textarea, [contenteditable=true]")) return;
      /* 🧭 ONEBAR (J, 2 Dec 2026: "not every option should be easily exitable with esc or with an x either"): Escape
         lets go of a pressed part and nothing more; the models stay until J closes one from its ⋯ menu. */
      if (usePicked.getState().part) pick(null, null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const many = columns.length > 1;
  /* 🪟 WORKSPACE5: three or more stand as a ring: one in front, two far back, the rest not drawn. */
  const focus = focusOf(columns);
  const ring = focus >= 0;
  /* Pages over the models (a workspace tab in front) have the keys while they show. */
  useRingKeys(ring, (by) => cycleColumns(by), "[data-workspace-pages]");
  React.useEffect(() => {
    const el = row.current;
    if (!el || !ring) return;
    const toward = ringWheel((by) => cycleColumns(by));
    /* Caught before the far take's own wheel (which would zoom or do nothing): over a far one it turns the ring. */
    const wheel = (e: WheelEvent) => {
      const at = (e.target as Element | null)?.closest?.("[data-ring-spot]") as HTMLElement | null;
      const spot = Number(at?.dataset.ringSpot ?? 0);
      if (!spot || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); e.stopPropagation();
      toward(spot);
    };
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => el.removeEventListener("wheel", wheel, { capture: true });
  }, [ring]);
  /* 🎞 VIEWER part 5: two takes or more play in step with linked cameras; one key on the first model's head lets them apart. */
  const linked = useCompare((s) => s.linked);
  const modelCount = columns.filter((c) => c.kind === "model").length;
  const firstModel = columns.findIndex((c) => c.kind === "model");
  return (
    <div ref={row} data-split-row={columns.length} data-ring={ring ? focus : undefined} className={ring ? "relative h-full w-full overflow-hidden" : "flex h-full w-full"} style={{ fontFamily: "Inter, system-ui, sans-serif" }}
      /* Its own space: a press here never reaches the board's listeners under it (which would take the pointer). */
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {columns.map((c, i) => {
        const of = c.kind === "model" ? models.find((m) => m.id === c.id) : null;
        const name = c.kind === "model" ? (of ? (itemKind(of.name, of.url ?? "") ? plainName(noSandbox(of.name)) : noSandbox(of.name)) : "Model") : c.name;
        const tint = c.kind === "model" ? MODEL : PIECE;
        const key = c.kind === "model" ? `m:${c.id}` : `p:${c.build}:${c.piece}`;
        const spot = ring ? ringSpot(i, focus, columns.length) : 0;
        const far = spot !== 0;
        return (
          <React.Fragment key={key}>
            {i > 0 && !ring ? (
              <div data-split-divider={i - 1} role="separator" aria-orientation="vertical" aria-label="Drag to size the columns" title="Drag to size the columns"
                className="relative shrink-0" style={{ width: 8, cursor: "col-resize", touchAction: "none" }}
                onPointerDown={down(i - 1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                <div className="absolute inset-y-2" style={{ left: 3, width: 2, borderRadius: 2, background: "rgba(200,190,255,.35)" }} />
              </div>
            ) : null}
            <section data-split-col={key} data-split-kind={c.kind} data-ring-spot={ring ? spot : undefined} data-ring-shown={ring ? (ringShown(spot) ? "" : undefined) : undefined}
              aria-hidden={ring && far ? true : undefined} {...(ring && !ringShown(spot) ? { inert: true } : {})}
              className={ring ? "absolute flex min-w-0 flex-col" : "relative flex min-w-0 flex-col"}
              style={ring ? { ...ringStyle(spot), borderRadius: 10, background: "rgba(10,6,20,.55)", boxShadow: far ? `inset 0 0 0 1px ${tint}33` : `inset 0 0 0 1px ${tint}66, 0 18px 60px rgba(0,0,0,.55)` } : { flex: `${sizes[i] ?? 1} 1 0`, borderRadius: many ? 8 : 0, boxShadow: many ? `inset 0 0 0 1px ${tint}44` : undefined }}>
              <header className="relative z-[2] flex shrink-0 items-center gap-1.5 px-2" style={{ height: 26, color: INK, fontSize: 12 }}>
                {c.kind === "model" ? <Box style={{ width: 12, height: 12, color: tint, flexShrink: 0 }} aria-label="Model" /> : <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: tint, flexShrink: 0 }} />}
                <span className="min-w-0 truncate font-semibold">{name}</span>
                {modelCount > 1 && i === firstModel && centreOf(columns) < 0 ? (
                  <button type="button" data-split-link={linked ? "on" : "off"} aria-pressed={linked} title={linked ? "In step: both play together and turn together. Press to let them go apart." : "Apart: each plays and turns on its own. Press to put them in step."}
                    className="tactile inline-flex shrink-0 items-center gap-1 rounded px-1.5" style={{ height: 20, fontSize: 11, color: INK, background: linked ? "rgba(63,182,255,.35)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
                    onClick={() => setLinked(!linked)}>
                    {linked ? <Link2 style={{ width: 12, height: 12 }} /> : <Unlink2 style={{ width: 12, height: 12 }} />}{linked ? "In step" : "Apart"}
                  </button>
                ) : null}
                {c.kind === "model" && c.id === sandbox && !marking ? <SandboxWork /> : null}
                <CloseMenu label={many || (c.kind === "model" && isSandbox(models.find((m) => m.id === c.id) ?? {})) ? `Close ${name}` : "Close, back to the board"} color={INK} onClose={() => closeColumn(i)} one={c.kind === "model"}
                  item={{ "data-split-close": String(i), ...(c.kind === "model" ? { "data-float-unfocus": "" } : {}) }} />
              </header>
              {ring && far && ringShown(spot) && c.kind !== "model" ? (
                /* 🪟 WORKSPACE5 (J: "to view or manipulate another you cycle to it"): a far one only comes to the front (a far take has its own, in FloatModels). */
                <button type="button" data-ring-bring={key} aria-label={`Bring ${name} to the front`} title={`${name}: press to bring it to the front (Alt + ← / → turns the ring)`}
                  className="absolute inset-0" style={{ zIndex: 6, background: "transparent", border: 0, cursor: "pointer" }}
                  onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); bringToCentre(i); }} />
              ) : null}
              <div className="relative min-h-0 flex-1">
                {c.kind === "model"
                  ? <div ref={hostRef(c.id)} data-split-host={c.id} className="absolute inset-0" />
                  : <PieceStill col={c as Extract<Column, { kind: "piece" }>} colKey={key} />}
              </div>
            </section>
          </React.Fragment>
        );
      })}
    </div>
  );
}
