"use client";

import React from "react";
import type { ModdableItemPack, TestBenchState } from "./types";

/**
 * Bottom bar of the Modification Workshop: what you can see (hood, see-through body, wet road,
 * camera) and what the vehicle is doing right now (throttle and the repeatable tests).
 * No Three.js, no Builder imports: the parent owns the bench state and gets patches back.
 */
export interface TestBenchBarProps {
  pack: ModdableItemPack;
  bench: TestBenchState;
  cameraPresetId: string;
  onBenchChange: (patch: Partial<TestBenchState>) => void;
  onSelectCamera: (cameraPresetId: string) => void;
  className?: string;
}

type TestId = TestBenchState["activeTest"];

interface TestMode {
  id: TestId;
  label: string;
  plain: string;
  forCars: boolean;
  forBoats: boolean;
}

const TEST_MODES: readonly TestMode[] = [
  { id: "idle", label: "Idle", plain: "Engine ticking over. Use the throttle slider to rev it by hand.", forCars: true, forBoats: true },
  { id: "pulls", label: "6 Pulls", plain: "Six full-throttle runs back to back, to see how much power is left once everything is hot.", forCars: true, forBoats: true },
  { id: "stops", label: "8 Hard Stops", plain: "Eight emergency stops in a row, to see when the brakes start to fade.", forCars: true, forBoats: false },
  { id: "launch-bump", label: "Launch & Bump", plain: "A hard launch, then a 3-inch bump, to see squat and how fast the body settles.", forCars: true, forBoats: false },
  { id: "plane-run", label: "Planing Run", plain: "From standstill until the hull lifts and skims on top of the water.", forCars: false, forBoats: true },
];

const PULL_COUNT = 6;
const STOP_COUNT = 8;

function stopWheel(e: React.WheelEvent) {
  e.stopPropagation();
}

function Toggle(props: {
  on: boolean;
  label: string;
  title: string;
  accent: string;
  onClick: () => void;
}) {
  const { on, label, title, accent, onClick } = props;
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition active:translate-y-px active:scale-[0.98] ${
        on
          ? "border-transparent bg-slate-800 font-semibold text-white"
          : "border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white"
      }`}
      style={on ? { boxShadow: `0 0 0 1.5px ${accent}` } : undefined}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: on ? accent : "#475569" }}
        aria-hidden="true"
      />
      {label}
    </button>
  );
}

function StepPills(props: {
  count: number;
  active: number;
  noun: string;
  accent: string;
  onPick: (index: number) => void;
}) {
  const { count, active, noun, accent, onPick } = props;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`Which ${noun.toLowerCase()} to look at`}>
      <span className="mr-1 text-[10px] uppercase tracking-wide text-slate-400">
        {noun} {Math.min(Math.max(active, 1), count)} of {count}
      </span>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
        const on = n === active;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(n)}
            className={`h-6 w-6 rounded-md text-[11px] tabular-nums transition active:translate-y-px ${
              on ? "font-semibold text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
            style={on ? { backgroundColor: accent } : undefined}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

export function TestBenchBar(props: TestBenchBarProps) {
  const { pack, bench, cameraPresetId, onBenchChange, onSelectCamera, className } = props;
  const isBoat = pack.specs.kind === "boat";
  const coverName = isBoat ? "Hatch" : "Hood";
  const modes = TEST_MODES.filter((m) => (isBoat ? m.forBoats : m.forCars));
  const activeMode = modes.find((m) => m.id === bench.activeTest) ?? modes[0];
  const throttlePct = Math.round(Math.min(Math.max(bench.throttle, 0), 1) * 100);
  const throttleLocked = bench.activeTest !== "idle";

  return (
    <div
      className={`w-full border-t border-slate-800 bg-[#0b101d]/95 text-slate-200 ${className ?? ""}`}
      aria-label="Test bench controls"
    >
      {/* Row 1: what you see */}
      <div className="flex items-center gap-2 overflow-x-auto px-3 py-2" onWheel={stopWheel}>
        <Toggle
          on={bench.coverOpen}
          label={bench.coverOpen ? `${coverName} open` : `Open ${coverName.toLowerCase()}`}
          title={`Lift the ${coverName.toLowerCase()} to see and click the engine parts`}
          accent={pack.accent}
          onClick={() => onBenchChange({ coverOpen: !bench.coverOpen })}
        />
        <Toggle
          on={bench.xrayShell}
          label="See-through shell"
          title="Make the body see-through so the parts underneath show"
          accent={pack.accent}
          onClick={() => onBenchChange({ xrayShell: !bench.xrayShell })}
        />
        {!isBoat && (
          <div
            className="flex shrink-0 overflow-hidden rounded-lg border border-slate-700"
            role="group"
            aria-label="Road surface"
          >
            {[
              { wet: false, label: "Dry", title: "Dry road: the most grip the tyres can give" },
              { wet: true, label: "Wet", title: "Wet road: less grip, longer stops, easier wheelspin" },
            ].map((opt) => {
              const on = bench.wetSurface === opt.wet;
              return (
                <button
                  key={opt.label}
                  type="button"
                  aria-pressed={on}
                  title={opt.title}
                  onClick={() => onBenchChange({ wetSurface: opt.wet })}
                  className={`px-3 py-1.5 text-xs transition active:translate-y-px ${
                    on ? "font-semibold text-slate-950" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                  style={on ? { backgroundColor: opt.wet ? "#7dd3fc" : pack.accent } : undefined}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        <span className="mx-1 h-5 w-px shrink-0 bg-slate-700" aria-hidden="true" />

        <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-400">Look at</span>
        <div className="flex shrink-0 gap-1" role="group" aria-label="Camera view">
          {pack.cameraPresets.map((cam) => {
            const on = cam.id === cameraPresetId;
            return (
              <button
                key={cam.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onSelectCamera(cam.id);
                  if (cam.openCover && !bench.coverOpen) onBenchChange({ coverOpen: true });
                }}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs transition active:translate-y-px ${
                  on
                    ? "border-transparent font-semibold text-slate-950"
                    : "border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
                style={on ? { backgroundColor: pack.accent } : undefined}
              >
                {cam.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: what it's doing */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-800/70 px-3 py-2">
        <div
          className="flex min-w-0 items-center gap-1 overflow-x-auto"
          onWheel={stopWheel}
          role="group"
          aria-label="Test to run"
        >
          {modes.map((mode) => {
            const on = mode.id === bench.activeTest;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={on}
                title={mode.plain}
                onClick={() =>
                  onBenchChange(
                    mode.id === "pulls"
                      ? { activeTest: mode.id, activePullIndex: 1 }
                      : mode.id === "stops"
                        ? { activeTest: mode.id, activeStopIndex: 1 }
                        : { activeTest: mode.id },
                  )
                }
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs transition active:translate-y-px active:scale-[0.98] ${
                  on
                    ? "border-transparent font-semibold text-slate-950"
                    : "border-slate-700 bg-slate-900/60 text-slate-200 hover:border-slate-500 hover:text-white"
                }`}
                style={on ? { backgroundColor: pack.accent } : undefined}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {bench.activeTest === "pulls" && (
          <StepPills
            count={PULL_COUNT}
            active={bench.activePullIndex}
            noun="Pull"
            accent={pack.accent}
            onPick={(n) => onBenchChange({ activePullIndex: n })}
          />
        )}
        {bench.activeTest === "stops" && (
          <StepPills
            count={STOP_COUNT}
            active={bench.activeStopIndex}
            noun="Stop"
            accent={pack.accent}
            onPick={(n) => onBenchChange({ activeStopIndex: n })}
          />
        )}

        <label
          className={`ml-auto flex min-w-[200px] flex-1 items-center gap-2 sm:max-w-xs ${throttleLocked ? "opacity-50" : ""}`}
          title={
            throttleLocked
              ? "The test is driving the throttle. Switch to Idle to rev it yourself."
              : "Drag to rev the engine"
          }
        >
          <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-400">Throttle</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={throttlePct}
            disabled={throttleLocked}
            onChange={(e) => onBenchChange({ throttle: Number(e.target.value) / 100 })}
            aria-label="Throttle"
            className="h-2 w-full cursor-pointer disabled:cursor-default"
            style={{ accentColor: pack.accent }}
          />
          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-200">{throttlePct}%</span>
        </label>
      </div>

      {activeMode && (
        <p className="border-t border-slate-800/70 px-3 py-1.5 text-[11px] text-slate-400">{activeMode.plain}</p>
      )}
    </div>
  );
}
