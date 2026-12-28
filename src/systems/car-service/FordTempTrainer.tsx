"use client";
import * as React from "react";
import { Thermometer } from "lucide-react";
import { evaluateFord10R80CheckTemp } from "./schema";

const TONE = {
  "too-cold": "border-amber-500/50 bg-amber-500/15 text-amber-100",
  "optimal-check": "border-emerald-500/50 bg-emerald-500/15 text-emerald-100",
  "too-hot": "border-rose-500/50 bg-rose-500/15 text-rose-100",
} as const;

/** Slide the fluid temperature and see whether the Ford 10R80 dipstick can be trusted yet. */
export function FordTempTrainer() {
  const [tempC, setTempC] = React.useState(70);
  const result = evaluateFord10R80CheckTemp(tempC);
  return (
    <div data-ford-temp-sim={result.status} className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-xs">
      <label htmlFor="ford-10r80-temp" className="flex items-center justify-between gap-2 font-bold text-white">
        <span className="flex items-center gap-1.5">
          <Thermometer className="size-4 text-sky-400" />
          10R80 fluid temperature trainer
        </span>
        <span className="font-mono text-sm text-sky-300">{result.tempC}°C ({result.tempF}°F)</span>
      </label>
      <input
        id="ford-10r80-temp"
        type="range"
        min={20}
        max={120}
        value={tempC}
        onChange={(e) => setTempC(Number(e.target.value))}
        className="w-full accent-sky-400"
      />
      <div className="flex justify-between font-mono text-[10px] text-slate-400">
        <span>20°C cold</span>
        <span className="font-bold text-emerald-300">Read at 96–101°C</span>
        <span>120°C</span>
      </div>
      <div className={`rounded-lg border p-2.5 ${TONE[result.status]}`}>
        <div className="font-bold">{result.headline}</div>
        <p className="mt-0.5 text-[11px]">{result.action}</p>
      </div>
    </div>
  );
}
