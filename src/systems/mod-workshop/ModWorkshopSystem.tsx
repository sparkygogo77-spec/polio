"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { SystemMountProps } from "../types";
import { evaluateWorkshopBuild } from "./boatPhysics";
import { getDefaultSelections } from "./carPhysics";
import { CauseEffectPanel } from "./CauseEffectPanel";
import { CORVETTE_PACK } from "./corvettePack";
import { getWorkshopPackById, WORKSHOP_PACKS } from "./packs";
import { SlotInspectorPanel } from "./SlotInspectorPanel";
import { TestBenchBar } from "./TestBenchBar";
import type { BuildPreset, BuildSelections, ModdableItemPack, ModSlotId, TestBenchState } from "./types";
import { Workshop3DCanvas } from "./Workshop3DCanvas";

/**
 * The Modification Workshop studio: parts on the left, the 3D bay and its test bench in the middle, what changed and
 * why on the right. This file owns the state and nothing else: which vehicle is on the lift, each vehicle's own
 * build (kept in the browser), what is being looked at, and the bench switches.
 */

const STORAGE_KEY = "polio.mod-workshop.v1";

type Builds = Record<string, BuildSelections>;

interface Garage {
  packId: string;
  builds: Builds;
}

interface Focus {
  slotId: ModSlotId | null;
  cameraPresetId: string;
}

const START_BENCH: TestBenchState = {
  coverOpen: false,
  xrayShell: false,
  wetSurface: false,
  activeTest: "idle",
  throttle: 0,
  activePullIndex: 1,
  activeStopIndex: 1,
  compareStock: true,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Start from stock and copy over only what this vehicle really has, so old or damaged saves can never break it. */
function cleanBuild(pack: ModdableItemPack, slots: unknown, tuning: unknown): BuildSelections {
  const build = getDefaultSelections(pack);
  for (const slot of pack.slots) {
    const optionId = isRecord(slots) ? slots[slot.id] : undefined;
    if (typeof optionId === "string" && slot.options.some((o) => o.id === optionId)) build.slots[slot.id] = optionId;
    for (const knob of slot.knobs ?? []) {
      const value = isRecord(tuning) ? tuning[knob.id] : undefined;
      if (typeof value === "number" && Number.isFinite(value)) {
        build.tuning[knob.id] = Math.min(knob.max, Math.max(knob.min, value));
      }
    }
  }
  return build;
}

function loadGarage(): Garage {
  let saved: unknown = null;
  try {
    saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    // Blocked storage or a damaged save: open with everything stock.
  }
  const savedBuilds = isRecord(saved) && isRecord(saved.builds) ? saved.builds : {};
  const builds: Builds = {};
  for (const pack of WORKSHOP_PACKS) {
    const one = savedBuilds[pack.id];
    builds[pack.id] = isRecord(one) ? cleanBuild(pack, one.slots, one.tuning) : getDefaultSelections(pack);
  }
  const savedId = isRecord(saved) && typeof saved.packId === "string" ? saved.packId : "";
  return { packId: (getWorkshopPackById(savedId) ?? CORVETTE_PACK).id, builds };
}

function saveGarage(garage: Garage) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(garage));
  } catch {
    // Full or blocked storage: the workshop still works, it just will not remember.
  }
}

function sameBuild(a: BuildSelections, b: BuildSelections): boolean {
  return (
    Object.keys(b.slots).every((id) => a.slots[id] === b.slots[id]) &&
    Object.keys(b.tuning).every((id) => Math.abs((a.tuning[id] ?? 0) - (b.tuning[id] ?? 0)) < 1e-6)
  );
}

const homeCamera = (pack: ModdableItemPack) => pack.cameraPresets[0]?.id ?? "";

const HEADER_BUTTON =
  "shrink-0 rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-200 transition hover:border-slate-400 hover:text-white active:translate-y-px disabled:cursor-default disabled:border-slate-800 disabled:text-slate-600 disabled:active:translate-y-0";

/** On a narrow screen the page scrolls as one, so the panels must not trap the scroll inside themselves. */
const PANEL_FLOW = "@max-[960px]:[&_.overscroll-contain]:overflow-visible!";

export function ModWorkshopSystem({ systemId }: SystemMountProps) {
  // The host only mounts this in the browser, so the saved garage can be read straight away.
  const [garage, setGarage] = useState<Garage>(loadGarage);
  const pack = getWorkshopPackById(garage.packId) ?? CORVETTE_PACK;
  const [focus, setFocus] = useState<Focus>(() => ({ slotId: null, cameraPresetId: homeCamera(pack) }));
  const [bench, setBench] = useState<TestBenchState>(START_BENCH);
  /** The build as it was just before a preset or full reset, so a hand-tuned build is never lost to one click. */
  const [undo, setUndo] = useState<{ packId: string; build: BuildSelections } | null>(null);
  /** Narrow screens show one panel at a time under the 3D bay. */
  const [pane, setPane] = useState<"parts" | "why">("parts");

  useEffect(() => saveGarage(garage), [garage]);

  const stockBuild = useMemo(() => getDefaultSelections(pack), [pack]);
  const selections = garage.builds[pack.id] ?? stockBuild;
  const report = useMemo(
    () => evaluateWorkshopBuild(pack, selections, bench.wetSurface),
    [pack, selections, bench.wetSurface],
  );
  // Stock is tested on the same road, so the ghost lines only ever show what the parts did.
  const stockReport = useMemo(
    () => evaluateWorkshopBuild(pack, stockBuild, bench.wetSurface),
    [pack, stockBuild, bench.wetSurface],
  );
  const isStock = sameBuild(selections, stockBuild);
  const canUndo = undo?.packId === pack.id;

  const patchBench = useCallback((patch: Partial<TestBenchState>) => setBench((b) => ({ ...b, ...patch })), []);

  const editBuild = useCallback(
    (change: (build: BuildSelections) => BuildSelections) =>
      setGarage((g) => {
        const current = g.builds[pack.id] ?? getDefaultSelections(pack);
        return { ...g, builds: { ...g.builds, [pack.id]: change(current) } };
      }),
    [pack],
  );

  const selectPack = (packId: string) => {
    const next = getWorkshopPackById(packId);
    if (!next || next.id === pack.id) return;
    setGarage((g) => ({ ...g, packId: next.id }));
    setFocus({ slotId: null, cameraPresetId: homeCamera(next) });
    // Boats have no brake test and cars have no planing run, so every vehicle arrives idling with its cover shut.
    patchBench({ activeTest: "idle", coverOpen: false, throttle: 0, activePullIndex: 1, activeStopIndex: 1 });
  };

  /** One way in for a click on the 3D model, a tab, a part card or a "what changed" note. */
  const selectSlot = (slotId: ModSlotId) => {
    const slot = pack.slots.find((s) => s.id === slotId);
    if (!slot) return;
    const camera = pack.cameraPresets.find((c) => c.id === slot.cameraPresetId);
    setFocus({ slotId: slot.id, cameraPresetId: camera?.id ?? homeCamera(pack) });
    if (slot.needsCoverOpen || camera?.openCover) patchBench({ coverOpen: true });
    setPane("parts");
  };

  const selectOption = (slotId: ModSlotId, optionId: string) => {
    setUndo(null);
    editBuild((b) => ({ ...b, slots: { ...b.slots, [slotId]: optionId } }));
  };

  const tune = (knobId: string, value: number) => {
    setUndo(null);
    editBuild((b) => ({ ...b, tuning: { ...b.tuning, [knobId]: value } }));
  };

  const resetSlot = (slotId: ModSlotId) => {
    const slot = pack.slots.find((s) => s.id === slotId);
    if (!slot) return;
    setUndo(null);
    editBuild((b) => {
      const tuning = { ...b.tuning };
      for (const knob of slot.knobs ?? []) tuning[knob.id] = stockBuild.tuning[knob.id] ?? knob.defaultValue;
      return { slots: { ...b.slots, [slot.id]: stockBuild.slots[slot.id] ?? slot.defaultOptionId }, tuning };
    });
  };

  const replaceBuild = (build: BuildSelections) => {
    if (sameBuild(selections, build)) return;
    setUndo({ packId: pack.id, build: selections });
    editBuild(() => build);
  };

  const applyPreset = (preset: BuildPreset) => replaceBuild(cleanBuild(pack, preset.selections, preset.tuning));

  const undoReplace = () => {
    if (!undo || undo.packId !== pack.id) return;
    editBuild(() => undo.build);
    setUndo(null);
  };

  return (
    <div
      data-mod-workshop={systemId}
      className="@container h-[calc(100dvh-88px)] min-h-[480px] w-full overflow-hidden bg-[#070a11] text-slate-200"
    >
      <div className="flex h-full flex-col overflow-y-auto @min-[960px]:grid @min-[960px]:grid-cols-[300px_minmax(0,1fr)_300px] @min-[960px]:grid-rows-[minmax(0,1fr)] @min-[960px]:overflow-hidden @min-[1400px]:grid-cols-[340px_minmax(0,1fr)_380px]">
        {/* Middle column. On a narrow screen its pieces join the page, so the 3D bay can stay pinned while you scroll. */}
        <main
          data-workshop-column="bay"
          className="contents @min-[960px]:order-2 @min-[960px]:flex @min-[960px]:min-h-0 @min-[960px]:min-w-0 @min-[960px]:flex-col"
        >
          <header className="flex shrink-0 items-center gap-2 border-b border-slate-800 bg-[#0b101d] px-3 py-2">
            <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: pack.accent }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-semibold text-white">{pack.name}</h1>
              <p className="truncate text-[11px] text-slate-400">{pack.subtitle}</p>
            </div>
            {canUndo && (
              <button type="button" data-workshop-undo="" onClick={undoReplace} className={HEADER_BUTTON}>
                Undo
              </button>
            )}
            <button
              type="button"
              data-workshop-reset-all=""
              onClick={() => replaceBuild(stockBuild)}
              disabled={isStock}
              title={isStock ? "Everything is already stock" : `Put every part and slider on the ${pack.name} back to stock`}
              className={HEADER_BUTTON}
            >
              Reset whole build
            </button>
          </header>
          <div className="sticky top-0 z-20 h-[38dvh] min-h-[220px] shrink-0 border-b border-slate-800 @min-[960px]:static @min-[960px]:h-auto @min-[960px]:min-h-0 @min-[960px]:flex-1 @min-[960px]:shrink @min-[960px]:border-b-0">
            <Workshop3DCanvas
              pack={pack}
              selections={selections}
              report={report}
              bench={bench}
              activeSlotId={focus.slotId}
              cameraPresetId={focus.cameraPresetId}
              onSelectSlot={selectSlot}
            />
          </div>
          <TestBenchBar
            pack={pack}
            bench={bench}
            cameraPresetId={focus.cameraPresetId}
            onBenchChange={patchBench}
            onSelectCamera={(cameraPresetId) => setFocus((f) => ({ ...f, cameraPresetId }))}
            className="shrink-0"
          />
        </main>

        <div className="flex shrink-0 gap-1.5 border-y border-slate-800 bg-[#0b101d] p-2 @min-[960px]:hidden" role="group" aria-label="Which panel to show">
          {(
            [
              ["parts", "Parts"],
              ["why", "What changed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-workshop-pane={id}
              aria-pressed={pane === id}
              onClick={() => setPane(id)}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition active:translate-y-px ${
                pane === id ? "text-slate-950" : "bg-slate-800/70 text-slate-300 hover:text-white"
              }`}
              style={pane === id ? { backgroundColor: pack.accent } : undefined}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          data-workshop-column="parts"
          className={`${pane === "parts" ? "block" : "hidden"} ${PANEL_FLOW} shrink-0 @min-[960px]:order-1 @min-[960px]:block @min-[960px]:min-h-0 @min-[960px]:overflow-y-auto @min-[960px]:border-r @min-[960px]:border-slate-800`}
        >
          {/* A new vehicle gets a fresh panel, so a search typed for the last one does not hide its parts. */}
          <SlotInspectorPanel
            key={pack.id}
            packs={WORKSHOP_PACKS}
            pack={pack}
            selections={selections}
            activeSlotId={focus.slotId}
            compareStock={bench.compareStock}
            onSelectPack={selectPack}
            onSelectSlot={selectSlot}
            onSelectOption={selectOption}
            onTune={tune}
            onApplyPreset={applyPreset}
            onResetSlot={resetSlot}
            onToggleCompareStock={(compareStock) => patchBench({ compareStock })}
            className="@min-[960px]:min-h-[720px]"
          />
        </div>

        {/* This column stays slim however wide the screen is, so its charts always stack instead of pairing up. */}
        <div
          data-workshop-column="why"
          className={`${pane === "why" ? "block" : "hidden"} ${PANEL_FLOW} shrink-0 [&_[class*='2xl:grid-cols-2']]:grid-cols-1! @min-[960px]:order-3 @min-[960px]:block @min-[960px]:min-h-0 @min-[960px]:border-l @min-[960px]:border-slate-800`}
        >
          <CauseEffectPanel
            pack={pack}
            report={report}
            stockReport={stockReport}
            bench={bench}
            activeSlotId={focus.slotId}
            onSelectSlot={selectSlot}
          />
        </div>
      </div>
    </div>
  );
}
