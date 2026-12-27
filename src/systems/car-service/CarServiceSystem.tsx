"use client";
import * as React from "react";
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gauge,
  ShieldCheck,
  Thermometer,
  Wrench,
} from "lucide-react";
import type { SystemMountProps } from "../types";
import { VEHICLE_PACKS } from "./vehiclePacks";
import { evaluateZfFillTemp, findCrossVehicleLeaks, validateVehicleProcedure, type VehicleServicePack } from "./schema";
import { FordTempTrainer } from "./FordTempTrainer";
import { CarBay3DCanvas } from "./CarBay3DCanvas";

export function CarServiceSystem(_props: SystemMountProps) {
  const [vehicleId, setVehicleId] = React.useState(VEHICLE_PACKS[0]!.vehicle.vehicleId);
  // Ticks live up here so they survive switching cars. Keys are procedure ids, which are unique to one car.
  const [doneSteps, setDoneSteps] = React.useState<Record<string, boolean>>({});
  const pack = VEHICLE_PACKS.find((p) => p.vehicle.vehicleId === vehicleId) ?? VEHICLE_PACKS[0]!;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      <div role="group" aria-label="Choose a car" className="flex flex-wrap gap-2">
        {VEHICLE_PACKS.map(({ vehicle }) => {
          const active = vehicle.vehicleId === pack.vehicle.vehicleId;
          return (
            <button
              key={vehicle.vehicleId}
              type="button"
              data-car-vehicle={vehicle.vehicleId}
              aria-pressed={active}
              onClick={() => setVehicleId(vehicle.vehicleId)}
              className={`rounded-xl border px-4 py-2 text-left transition active:translate-y-px ${
                active
                  ? "border-sky-400 bg-sky-500/20 text-white"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
              }`}
            >
              <span className="block text-sm font-bold">{vehicle.year} {vehicle.make} {vehicle.model}</span>
              <span className="block text-[11px] text-slate-400">{vehicle.engineCode.split(" (")[0]} · {vehicle.transmissionCode}</span>
            </button>
          );
        })}
      </div>
      {/* The key gives each car a fresh bay: no step, procedure or temperature carries over. */}
      <VehicleBay key={pack.vehicle.vehicleId} pack={pack} doneSteps={doneSteps} setDoneSteps={setDoneSteps} />
    </div>
  );
}

interface VehicleBayProps {
  pack: VehicleServicePack;
  doneSteps: Record<string, boolean>;
  setDoneSteps: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

function VehicleBay({ pack, doneSteps, setDoneSteps }: VehicleBayProps) {
  const [procId, setProcId] = React.useState(pack.procedures[0]!.id);
  const procedure = pack.procedures.find((p) => p.id === procId) ?? pack.procedures[0]!;
  const [stepIdx, setStepIdx] = React.useState(0);
  const [zfTempC, setZfTempC] = React.useState(35);

  const step = procedure.steps[Math.min(stepIdx, procedure.steps.length - 1)]!;
  const validationErrors = React.useMemo(
    () => [...validateVehicleProcedure(pack.vehicle, procedure), ...findCrossVehicleLeaks(pack, VEHICLE_PACKS)],
    [pack, procedure],
  );
  const zfEval = evaluateZfFillTemp(zfTempC);
  const stepKey = `${procedure.id}:${step.stepNumber}`;

  if (validationErrors.length > 0) {
    return (
      <div data-car-service-blocked="" className="mx-auto flex max-w-2xl flex-col gap-3 p-6 text-xs text-rose-200">
        <div className="rounded-xl border border-rose-500/60 bg-rose-500/15 p-4">
          <div className="font-bold text-rose-100">Procedure Blocked — Vehicle-Specific Validation Failed</div>
          <p className="mt-1 text-rose-200/90">
            This guide refused to render because one or more steps failed strict chassis/powertrain binding checks:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 font-mono text-[11px]">
            {validationErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div data-car-service={pack.vehicle.vehicleId} className="flex flex-col gap-4">
      {/* Strict Vehicle-Locked Banner */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/35 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/35 p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-200">
              <Car className="size-3.5" />
              {pack.vehicle.year} {pack.vehicle.make} {pack.vehicle.model} ({pack.vehicle.chassisCode})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="size-3.5" />
              Chassis-Locked Schema · {pack.vehicle.drivetrain}
            </span>
            {!procedure.specVerifiedAgainstOemDoc && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                <AlertTriangle className="size-3.5" />
                Unverified Draft — Confirm vs {pack.vehicle.oemDocName}
              </span>
            )}
          </div>
          {!procedure.specVerifiedAgainstOemDoc && (
            <p className="text-[11px] text-amber-200/90">{procedure.verificationNote}</p>
          )}
          <p className="text-xs text-slate-300">
            <strong>Engine:</strong> {pack.vehicle.engineCode} ({pack.vehicle.engineSummary}) ·{" "}
            <strong>Trans:</strong> {pack.vehicle.transmissionCode} ·{" "}
            <strong>Oil level:</strong> {pack.vehicle.oilLevelMethod}
          </p>
          <p data-firing-order="" className="text-xs text-slate-300">
            <strong>Firing order:</strong> <span className="font-mono">{pack.vehicle.firingOrder.join("-")}</span> · {pack.vehicle.cylinderLayout}
          </p>
        </div>

        {/* Procedure Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {pack.procedures.map((p) => {
            const active = p.id === procedure.id;
            return (
              <button
                key={p.id}
                type="button"
                data-car-proc={p.id}
                onClick={() => { setProcId(p.id); setStepIdx(0); }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-sky-400 bg-sky-500/20 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                }`}
              >
                {p.shortTitle}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Split: 3D Visual Bay + ZF Temp Sim (left) | Step-by-Step Torque & Measurement Card (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-6">
          <CarBay3DCanvas
            vehicleId={pack.vehicle.vehicleId}
            procedureId={procedure.id}
            stepNumber={step.stepNumber}
            bayZone={step.bayZone}
            highlightPartId={step.highlightPartId}
            stepLabel={`Step ${step.stepNumber}/${procedure.steps.length}: ${step.title}`}
          />

          {/* Interactive ZF 8HP51 Fill-Temperature Window Simulator */}
          {procedure.fluidTempSim === "zf-8hp51-fill" && (
            <div
              data-zf-temp-sim=""
              className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <Thermometer className="size-4 text-sky-400" />
                  Live ZF 8HP51 Fill-Temperature Window Simulator
                </div>
                <span className="font-mono text-sm font-bold text-sky-300">
                  {zfEval.tempC}°C ({zfEval.tempF}°F)
                </span>
              </div>
              <input
                type="range"
                min={18}
                max={65}
                value={zfTempC}
                onChange={(e) => setZfTempC(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>18°C Cold</span>
                <span className="font-bold text-emerald-300">30°C – 40°C OPTIMAL</span>
                <span>50°C+ Abort</span>
              </div>
              <div
                className={`rounded-lg border p-2.5 ${
                  zfEval.status === "optimal-fill"
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-100"
                    : zfEval.status === "too-hot-abort"
                      ? "border-rose-500/50 bg-rose-500/15 text-rose-100"
                      : "border-amber-500/50 bg-amber-500/15 text-amber-100"
                }`}
              >
                <div className="font-bold">{zfEval.headline}</div>
                <p className="mt-0.5 text-[11px] opacity-90">{zfEval.action}</p>
                {zfEval.estimatedLevelErrorMl !== 0 && (
                  <div className="mt-1 font-mono text-[10px]">
                    Estimated thermal volume error if sealed now:{" "}
                    {zfEval.estimatedLevelErrorMl > 0 ? `+${zfEval.estimatedLevelErrorMl}` : zfEval.estimatedLevelErrorMl} mL
                  </div>
                )}
              </div>
            </div>
          )}

          {procedure.fluidTempSim === "ford-10r80-hot-check" && <FordTempTrainer />}

          {/* OEM Parts & Fluid Spec Sheet */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Parts &amp; Fluids ({procedure.engineOrTransCode})</span>
              <span className="font-mono text-[10px] text-slate-400">
                ~{procedure.estMinutes} min · {procedure.intervalMiles}
              </span>
            </div>
            <div className="space-y-2">
              {procedure.partsAndFluids.map((item) => (
                <div key={item.name} className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sky-200">{item.name}</span>
                    <span className="font-mono text-[11px] font-bold text-emerald-300">{item.quantity}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-200">{item.oemSpec}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{item.notes}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Step-by-Step Procedure Navigator & Measurements */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-6">
          {/* Step Progress Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                Step {step.stepNumber} of {procedure.steps.length} · {procedure.difficulty}
              </div>
              <h2 className="text-base font-bold text-white">{step.title}</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={stepIdx >= procedure.steps.length - 1}
                onClick={() => setStepIdx((i) => Math.min(procedure.steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
              >
                Next
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Clickable Step Pills */}
          <div className="flex flex-wrap gap-1.5">
            {procedure.steps.map((s, idx) => {
              const checked = !!doneSteps[`${procedure.id}:${s.stepNumber}`];
              const active = idx === stepIdx;
              return (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                    active
                      ? "border-sky-400 bg-sky-500/25 text-white"
                      : checked
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {checked && <CheckCircle2 className="size-3" />}
                  #{s.stepNumber}
                </button>
              );
            })}
          </div>

          {/* Step Action */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
            <p className="leading-relaxed text-slate-200">{step.actionSummary}</p>

            {/* Torque & Measurement Highlight Boxes */}
            {(step.torque || step.measurement) && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {step.torque && (
                  <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <Gauge className="size-3.5" />
                      {procedure.specVerifiedAgainstOemDoc ? "Torque" : "Draft Torque — Confirm First"}
                    </div>
                    <div className="mt-1 font-mono text-base font-bold text-white">
                      {step.torque.nm} Nm <span className="text-xs font-normal text-amber-200">({step.torque.ftLb} ft-lb)</span>
                    </div>
                    <div className="text-[11px] text-amber-100/90">{step.torque.fastener}</div>
                    {step.torque.sequenceNote && (
                      <div className="mt-1 text-[10px] text-amber-200/80">{step.torque.sequenceNote}</div>
                    )}
                  </div>
                )}
                {step.measurement && (
                  <div className="rounded-lg border border-sky-400/35 bg-sky-500/10 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {step.measurement.label}
                    </div>
                    <div className="mt-1 font-mono text-base font-bold text-white">
                      {step.measurement.target} <span className="text-xs font-normal text-sky-200">{step.measurement.unit}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Required Exact Tools */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Wrench className="size-3.5 text-sky-400" />
                Tools Needed
              </div>
              <div className="flex flex-wrap gap-1.5">
                {step.tools.map((tool) => (
                  <span key={tool} className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-200">
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Why Cross-Car Demonstrations Fail Here */}
            <div className="rounded-lg border border-indigo-400/35 bg-indigo-500/10 p-2.5 text-[11px] text-indigo-100">
              <div className="mb-0.5 font-bold text-indigo-300">
                Why This Step Is Specific to the {pack.vehicle.year} {pack.vehicle.model} ({pack.vehicle.chassisCode})
              </div>
              {step.whyCarSpecific}
            </div>

            {step.criticalWarning && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-500/15 p-2.5 text-[11px] text-rose-100">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-400" />
                <span>
                  <strong>Critical Warning:</strong> {step.criticalWarning}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setDoneSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }))}
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition ${
                doneSteps[stepKey]
                  ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              <CheckCircle2 className="size-4" />
              {doneSteps[stepKey] ? "Step Completed (Click to Uncheck)" : `Mark Step ${step.stepNumber} Complete`}
            </button>
          </div>

          <div className="mt-auto rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
            These numbers are for the {pack.vehicle.year} {pack.vehicle.make} {pack.vehicle.model} ({pack.vehicle.chassisCode}) only. Do not use them on another car.
          </div>
        </div>
      </div>
    </div>
  );
}
