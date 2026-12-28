"use client";
import * as React from "react";
import { BatteryCharging, Cpu, Flame, Layers, Smartphone, Waves, Wrench, Zap } from "lucide-react";
import type { SystemMountProps } from "../types";
import { comparePhones, findLayer, PHONES, SCREW_MAPS, totalThermalWatts, type PhoneId, type ViewMode } from "./specs";
import { HeatPathPanel, useLiveHeat } from "./HeatPathPanel";
import { ScrewMatPanel } from "./ScrewMatPanel";
import { PhoneTeardownCanvas } from "./PhoneTeardownCanvas";

export function PhoneTeardownSystem(_props: SystemMountProps) {
  const [phoneId, setPhoneId] = React.useState<PhoneId>("galaxy-s24-plus");
  const phone = PHONES[phoneId];
  const [explode, setExplode] = React.useState(0.68);
  const [viewMode, setViewMode] = React.useState<ViewMode>("hardware");
  const [selectedId, setSelectedId] = React.useState(phone.layers[3]!.id);
  const [tab, setTab] = React.useState<"inspect" | "screws" | "heat" | "compare">("inspect");
  const [completedSteps, setCompletedSteps] = React.useState(0);
  const [batteryReleased, setBatteryReleased] = React.useState(false);
  const heat = useLiveHeat(phoneId, viewMode === "heatpath");
  const [cameraPreset, setCameraPreset] = React.useState({ yaw: 1.06, pitch: 0.22, dist: 14.0, rev: 0 });

  React.useEffect(() => {
    setSelectedId(phone.layers[3]!.id);
    setCompletedSteps(0);
    setBatteryReleased(false);
  }, [phone]);

  const activeLayer = findLayer(phone, selectedId) ?? phone.layers[0]!;
  const diffRows = React.useMemo(() => comparePhones(), []);

  const setView = (yaw: number, pitch: number, dist: number, nextExplode?: number) => {
    setCameraPreset((p) => ({ yaw, pitch, dist, rev: p.rev + 1 }));
    if (typeof nextExplode === "number") setExplode(nextExplode);
  };

  const openTab = (next: typeof tab) => {
    if (next === tab) return;
    setTab(next);
    // The heat colours would hide the screw colours, so each panel brings its own view with it.
    if (next === "screws") {
      setViewMode("hardware");
      setView(Math.PI + 0.42, 0.16, 15.5, 0.3);
    } else if (next === "heat") {
      setViewMode("heatpath");
      setView(Math.PI - 0.95, 0.2, 14.5, 0.75);
    } else if (viewMode === "heatpath") {
      setViewMode("hardware");
    }
  };
  const pickView = (id: ViewMode) => {
    if (id === "heatpath") return openTab("heat");
    setViewMode(id);
    if (tab === "heat") setTab("inspect");
  };
  const release = SCREW_MAPS[phoneId].battery;
  const batteryStep = SCREW_MAPS[phoneId].steps.findIndex((s) => s.releasesBattery);
  const batteryOut = batteryReleased || (tab === "screws" && completedSteps > batteryStep);

  return (
    <div data-phone-teardown={phoneId} className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      {/* Top Phone Selector & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["galaxy-s24-plus", "iphone-17"] as const).map((id) => {
            const p = PHONES[id];
            const active = phoneId === id;
            return (
              <button
                key={id}
                type="button"
                data-phone-select={id}
                onClick={() => setPhoneId(id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-sky-400/70 bg-sky-500/20 text-sky-100"
                    : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                }`}
              >
                <Smartphone className="size-3.5" />
                {p.brand} {p.model}
                <span className="font-mono text-[10px] opacity-75">{p.modelCode.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "hardware", label: "Hardware", icon: Layers },
              { id: "thermal", label: "Thermal Map", icon: Flame },
              { id: "power", label: "Power Rails", icon: Zap },
              { id: "heatpath", label: "Live Heat Path", icon: Waves },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                data-phone-view={m.id}
                onClick={() => pickView(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition ${
                  viewMode === m.id
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                    : "border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="size-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: 3D Dissection Stage + Component Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="relative h-[470px]">
            <PhoneTeardownCanvas
              phone={phone}
              explode={explode}
              viewMode={viewMode}
              selectedLayerId={activeLayer.id}
              onSelectLayer={setSelectedId}
              cameraPreset={cameraPreset}
              completedSteps={tab === "screws" ? completedSteps : null}
              batteryReleased={batteryReleased}
              temps={heat.temps}
            />
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-200 backdrop-blur">
              <div className="font-semibold text-white">
                {phone.brand} {phone.model} · {phone.dimensionsMm.join(" × ")} mm · {phone.massG} g
              </div>
              <div className="text-[10px] text-slate-400">
                Drag to orbit · Scroll to zoom · Click any 3D layer to inspect
              </div>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded bg-slate-950/85 px-2 py-1 font-mono text-sky-300">
                Active Peak Sum: {totalThermalWatts(phone)} W (est.)
              </span>
              <span className="rounded bg-slate-950/85 px-2 py-1 font-mono text-emerald-300">
                Repairability: {phone.repairabilityScore}/10 (est.)
              </span>
              <span className="rounded bg-slate-950/85 px-2 py-1 font-mono text-amber-300">
                {phone.batteryMah} mAh ({phone.batteryWh} Wh)
              </span>
            </div>
          </div>

          {/* Explode Slider + Camera Angle Presets */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
            <div className="flex items-center gap-3">
              <label className="w-32 text-xs font-semibold text-slate-200">
                Z-Axis Dissection
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(explode * 100)}
                onChange={(e) => setExplode(Number(e.target.value) / 100)}
                className="flex-1 accent-sky-400"
              />
              <span className="w-12 text-right font-mono text-xs text-sky-300">
                {Math.round(explode * 100)}%
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button type="button" onClick={() => setView(0.45, 0.2, 11.5, 0)} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
                Assembled (0%)
              </button>
              <button type="button" onClick={() => setView(0.75, 0.28, 12.6, 0.68)} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
                Hero Split (68%)
              </button>
              <button type="button" onClick={() => setView(1.05, 0.22, 14.5, 1)} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
                Full Dissection (100%)
              </button>
              <button type="button" onClick={() => setView(1.56, 0.05, 13.5, 0.85)} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
                Side Stack Profile
              </button>
              <button type="button" onClick={() => setView(Math.PI + 0.4, 0.22, 12.5, 0.45)} className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
                Rear Glass / Cameras
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5 text-[11px]">
              <button
                type="button"
                data-battery-release={batteryOut ? "released" : "stuck"}
                aria-pressed={batteryOut}
                disabled={batteryOut && !batteryReleased}
                onClick={() => {
                  if (!batteryReleased) setView(Math.PI + 0.6, 0.24, tab === "screws" ? 15.5 : 12.5, 0.3);
                  setBatteryReleased(!batteryReleased);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold transition disabled:opacity-60 ${
                  batteryOut ? "border-sky-400/70 bg-sky-500/20 text-sky-100" : "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                }`}
              >
                <BatteryCharging className="size-3.5" />
                {batteryReleased ? "Put battery back" : batteryOut ? "Battery is out" : `Release battery: ${release.title}`}
              </button>
              <span className="text-slate-400">{batteryOut ? release.phases.join(" → ") : release.warning}</span>
            </div>
          </div>
        </div>

        {/* Right Inspector & Comparison Panel */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-5">
          <div className="flex items-center gap-1.5 flex-wrap border-b border-slate-800 pb-2.5 text-xs">
            <button
              type="button"
              onClick={() => openTab("inspect")}
              className={`rounded-md px-3 py-1.5 font-semibold ${
                tab === "inspect" ? "bg-sky-500/20 text-sky-200" : "text-slate-400 hover:text-white"
              }`}
            >
              Inspector
            </button>
            {([["screws", "Screw Mat"], ["heat", "Heat Path"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-phone-tab={id}
                onClick={() => openTab(id)}
                className={`rounded-md px-3 py-1.5 font-semibold ${
                  tab === id ? "bg-sky-500/20 text-sky-200" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => openTab("compare")}
              className={`rounded-md px-3 py-1.5 font-semibold ${
                tab === "compare" ? "bg-sky-500/20 text-sky-200" : "text-slate-400 hover:text-white"
              }`}
            >
              Compare
            </button>
          </div>

          {tab === "screws" ? (
            <ScrewMatPanel key={phoneId} phoneId={phoneId} completed={completedSteps} onCompleted={setCompletedSteps} onSelectLayer={setSelectedId} />
          ) : tab === "heat" ? (
            <HeatPathPanel phone={phone} heat={heat} />
          ) : tab === "inspect" ? (
            <>
              {/* Layer Stack Picker */}
              <div className="grid grid-cols-3 gap-1.5">
                {phone.layers.map((layer) => {
                  const sel = layer.id === activeLayer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setSelectedId(layer.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                        sel
                          ? "border-sky-400 bg-sky-500/20 text-white"
                          : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span className="size-2 shrink-0 rounded-full" style={{ background: layer.accentColor }} />
                      <span className="truncate">
                        {layer.order + 1}. {layer.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Layer Detail Card */}
              <div className="flex-1 space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                      Layer {activeLayer.order + 1} of {phone.layers.length} · {activeLayer.category}
                    </div>
                    <h3 className="text-sm font-bold text-white">{activeLayer.name}</h3>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                    {activeLayer.repairDifficulty}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="rounded-lg bg-slate-900/90 p-2">
                    <div className="text-[10px] text-slate-400">Physical Size (mm)</div>
                    <div className="text-slate-100">{activeLayer.dimsMm.join(" × ")}</div>
                  </div>
                  <div className="rounded-lg bg-slate-900/90 p-2">
                    <div className="text-[10px] text-slate-400">Thermal Peak / Load</div>
                    <div className="text-orange-300">
                      {activeLayer.peakTempC}°C · {activeLayer.thermalW} W
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div>
                    <span className="font-semibold text-slate-300">Fasteners: </span>
                    <span className="text-slate-400">{activeLayer.screws}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-300">Interconnect: </span>
                    <span className="text-slate-400">{activeLayer.connector}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-yellow-300">Power Rail: </span>
                    <span className="text-slate-300">{activeLayer.powerRail}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <Cpu className="size-3.5 text-sky-400" />
                    Real Engineering Specs
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                    {activeLayer.specs.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-200">
                  <div className="mb-0.5 flex items-center gap-1.5 font-semibold">
                    <Wrench className="size-3.5" />
                    Bench Teardown Tip
                  </div>
                  {activeLayer.teardownTip}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 space-y-2.5 overflow-auto pr-1 text-xs">
              <p className="text-[11px] text-slate-400">
                Real internal architecture comparison between J&apos;s Samsung Galaxy S24+ (US Snapdragon) and Apple iPhone 17:
              </p>
              {diffRows.map((row) => (
                <div key={row.metric} className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                  <div className="font-semibold text-white">{row.metric}</div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-md border border-sky-500/20 bg-sky-500/10 p-2">
                      <div className="text-[10px] font-semibold text-sky-300">Galaxy S24+</div>
                      <div className="text-slate-200">{row.s24Plus}</div>
                    </div>
                    <div className="rounded-md border border-indigo-500/20 bg-indigo-500/10 p-2">
                      <div className="text-[10px] font-semibold text-indigo-300">iPhone 17</div>
                      <div className="text-slate-200">{row.iphone17}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">{row.engineeringTakeaway}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
