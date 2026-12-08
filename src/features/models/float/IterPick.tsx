"use client";
/**
 * 🧊 ONESANDBOX (J, 8 Dec 2026: "i should be able to request iteration count from this prompt im using"): the
 * sandbox's prompt lines ask for a number of attempts, the same choices as the coordinator panel's Iterations
 * (QHUB6: off, 3, 6 or 9). The words sent carry `iterLine` under them, so the coordinator reads one form everywhere.
 */
import * as React from "react";
import { ITERATIONS, type Iterations } from "@/features/markup/store";

export function IterPick({ value, set, where }: { value: Iterations; set: (n: Iterations) => void; where: string }) {
  return (
    <div data-iter-pick={where} data-iter-value={value} role="radiogroup" aria-label="Iterations: how many attempts to ask for" className="flex items-center gap-1" style={{ fontSize: 11 }}>
      <span style={{ color: "#a9b6c8" }}>Iterations</span>
      {ITERATIONS.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} data-iter-n={n} title={n ? `Ask for ${n} attempts, from close to bold` : "One answer, no iterations"}
          className="tactile rounded px-1.5" onClick={() => set(n)}
          style={{ height: 20, color: value === n ? "#04121c" : "#f6f1ff", background: value === n ? "#9b6bff" : "rgba(255,255,255,.06)", border: `1px solid ${value === n ? "#9b6bff" : "rgba(190,200,255,0.2)"}`, font: "inherit", fontWeight: 700 }}>
          {n || "off"}
        </button>
      ))}
    </div>
  );
}
