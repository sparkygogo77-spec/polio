"use client";
import * as React from "react";
import { AlertTriangle, Check, RotateCcw } from "lucide-react";
import {
  checkScrewFit,
  findScrewGroup,
  SCREW_MAPS,
  screwLengthLabel,
  totalScrews,
  type PhoneId,
  type ScrewFitStatus,
} from "./specs";

const FIT_STYLE: Record<ScrewFitStatus, string> = {
  ok: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  "too-long": "border-red-500/60 bg-red-500/15 text-red-200",
  "too-short": "border-amber-500/50 bg-amber-500/10 text-amber-200",
  "wrong-type": "border-amber-500/50 bg-amber-500/10 text-amber-200",
  unknown: "border-slate-600 bg-slate-800/60 text-slate-200",
};

export interface ScrewMatPanelProps {
  phoneId: PhoneId;
  completed: number;
  onCompleted: (n: number) => void;
  onSelectLayer: (id: string) => void;
}

export function ScrewMatPanel({ phoneId, completed, onCompleted, onSelectLayer }: ScrewMatPanelProps) {
  const map = SCREW_MAPS[phoneId];
  // Opens on the mistake worth seeing: the longest screw in the shortest hole.
  const [screwId, setScrewId] = React.useState(phoneId === "iphone-17" ? "ip17-p2" : "s24-speaker");
  const [holeId, setHoleId] = React.useState(phoneId === "iphone-17" ? "ip17-connector" : "s24-antenna");
  const screw = findScrewGroup(phoneId, screwId) ?? map.groups[0]!;
  const hole = findScrewGroup(phoneId, holeId) ?? map.groups[0]!;
  const fit = checkScrewFit(screw, hole);
  const next = map.steps[completed];
  const verified = totalScrews(phoneId, true);
  const estimated = totalScrews(phoneId) - verified;

  const goTo = (n: number) => {
    onCompleted(Math.max(0, Math.min(map.steps.length, n)));
    const layer = findScrewGroup(phoneId, map.steps[Math.max(0, n - 1)]?.screwGroupId)?.layerId;
    if (layer) onSelectLayer(layer);
  };

  return (
    <div data-screw-mat={phoneId} data-screw-steps-done={completed} className="flex-1 space-y-3 overflow-auto pr-1 text-xs">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-screw-next=""
          disabled={!next}
          onClick={() => goTo(completed + 1)}
          className="flex-1 rounded-lg border border-sky-400/70 bg-sky-500/20 px-3 py-2 text-left font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-60"
        >
          {next ? `Do step ${completed + 1}: ${next.title}` : "Teardown finished"}
        </button>
        <button type="button" disabled={completed === 0} onClick={() => goTo(completed - 1)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40">
          Undo
        </button>
        <button type="button" aria-label="Put everything back" title="Put everything back" disabled={completed === 0} onClick={() => goTo(0)} className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40">
          <RotateCcw className="size-4" />
        </button>
      </div>

      <ol className="space-y-1">
        {map.steps.map((step, i) => {
          const done = i < completed;
          const current = i === completed;
          const group = findScrewGroup(phoneId, step.screwGroupId);
          return (
            <li key={step.id}>
              <button
                type="button"
                data-screw-step={step.id}
                aria-current={current ? "step" : undefined}
                onClick={() => goTo(i + 1)}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                  current ? "border-sky-400/70 bg-slate-950" : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] ${done ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-300"}`}>
                    {done ? <Check className="size-3" /> : i + 1}
                  </span>
                  <span className={`flex-1 font-medium ${done ? "text-slate-400" : "text-slate-100"}`}>{step.title}</span>
                  {group && <span className="size-2.5 rounded-full" style={{ background: group.color }} />}
                </span>
                {current && (
                  <span className="mt-1 block pl-6 text-[11px] text-slate-300">
                    {step.detail}
                    {step.caution && <span className="mt-1 block text-amber-300">{step.caution}</span>}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
        <div className="font-semibold text-white">What if a screw goes back in the wrong hole?</div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["Take this screw", screw.id, setScrewId, "screw"],
              ["Put it in this hole", hole.id, setHoleId, "hole"],
            ] as const
          ).map(([label, value, set, kind]) => (
            <label key={kind} className="space-y-1 text-[11px] text-slate-400">
              <span>{label}</span>
              <select
                data-screw-fit-pick={kind}
                value={value}
                onChange={(e) => set(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                {map.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} ({g.lengthMm === null ? "?" : g.lengthMm} mm)
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div role="status" data-screw-fit={fit.status} className={`flex gap-2 rounded-lg border p-2.5 text-[11px] ${FIT_STYLE[fit.status]}`}>
          {fit.status === "ok" ? <Check className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
          {fit.message}
        </div>
      </div>

      <ul className="space-y-1 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-[11px]">
        {map.groups.map((g) => (
          <li key={g.id} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: g.color }} />
            <span className="flex-1 text-slate-200">{g.label}</span>
            <span className="font-mono text-slate-400">
              {g.verified ? "" : "about "}{g.holesMm.length}× {g.driver} · {screwLengthLabel(g)}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-slate-500">
        {verified} screws from {map.source}.{estimated > 0 ? ` About ${estimated} more are estimates.` : ""} Hole positions are approximate, and screws are drawn about twice real size.
      </p>
    </div>
  );
}
