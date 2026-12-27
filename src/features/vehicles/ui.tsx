"use client";

/** Small pieces every section of /vehicles shares. */
import * as React from "react";
import type { Fact, Spec } from "./types";

/** The small mark beside anything that is our estimate rather than a published figure. */
export function Est({ of }: { of: Spec | Fact }) {
  if (of.status === "sourced") return null;
  return <span title={of.source} className="ml-1 rounded bg-amber-400/15 px-1 text-[11px] font-normal text-amber-200">est.</span>;
}

export function EstMark() {
  return <span className="ml-1 rounded bg-amber-400/15 px-1 text-[11px] font-normal text-amber-200">est.</span>;
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-white/8 px-3.5 py-3">
      <h3 className="mb-1.5 text-xs font-semibold text-slate-300">{title}</h3>
      {children}
    </section>
  );
}

/** A value longer than this gives up its one line and wraps to the right, so its label keeps its room. */
export const LONG_VALUE = 24;

export function Row({ label, value, est, warn }: { label: string; value: string; est?: boolean; warn?: boolean }) {
  const long = value.length > LONG_VALUE;
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
      <span className={`${long ? "max-w-[50%] shrink-0" : "min-w-0"} text-slate-400`}>{label}</span>
      <span className={`${long ? "min-w-0 text-right" : "shrink-0"} font-medium tabular-nums ${warn ? "text-amber-200" : "text-slate-100"}`}>
        {value}
        {est && <span title="Uses at least one estimated number" className="ml-1 rounded bg-amber-400/15 px-1 text-[11px] font-normal text-amber-200">est.</span>}
      </span>
    </div>
  );
}
