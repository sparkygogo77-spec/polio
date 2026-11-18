"use client";
/**
 * ‹ name ›, at the head of the Builder's bar, just under the top bar's Builds
 * (J's Mark up, 17 Nov 2026: "Cycle back and forth between projects").
 *
 * A press opens the build before or after this one (`cycle.ts`). It goes
 * through the Builds store's own `open`, the same one the top bar's site list
 * uses, so the board is saved before the swap and comes back without a reload.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { Tooltip } from "@/core/ui/tooltip";
import { useBuilds } from "../store";
import { heldOrder, stepFrom } from "./cycle";

export function CycleSwitch({ name }: { name: string }) {
  const projects = useBuilds((s) => s.projects);
  const activeId = useBuilds((s) => s.activeId);
  const [busy, setBusy] = React.useState(false);
  const order = React.useMemo(() => heldOrder(projects, activeId), [projects, activeId]);
  const can = order.length > 1 && !busy;
  const nameOf = (id: string | null) => projects.find((p) => p.id === id)?.name ?? "";
  const prev = stepFrom(order, activeId, -1);
  const next = stepFrom(order, activeId, 1);
  const go = async (id: string | null) => {
    if (!id || busy) return;
    play("navigate");
    setBusy(true);
    try { await useBuilds.getState().open(id); } finally { setBusy(false); }
  };
  const at = activeId ? order.indexOf(activeId) : -1;
  const arrow = "tactile flex size-6 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-35";
  return (
    <span data-build-cycle="" data-cycle-count={order.length} data-cycle-at={at} className="flex min-w-0 shrink-0 items-center gap-0.5">
      <Tooltip content={can && prev ? `Back to ${nameOf(prev)}` : "No other build opens here"}>
        <button type="button" data-cycle-prev="" disabled={!can} aria-label={prev ? `Previous build: ${nameOf(prev)}` : "Previous build"} onClick={() => void go(prev)} className={arrow}>
          <ChevronLeft className="size-3.5" />
        </button>
      </Tooltip>
      {/*
       * `pr-0.5`: sized to its words, the box ends where the last letter's
       * advance does, and a bold R's leg reaches a third of a pixel past it
       * in Arial and Helvetica. Two pixels hold the ink; a name too long
       * still ends in an ellipsis (tests/site-picture.mjs).
       */}
      <span data-site-build="" className={cn("hidden max-w-[170px] truncate pr-0.5 text-large font-semibold text-fg sm:inline", busy && "opacity-60")} title={name}>
        {name}
      </span>
      <Tooltip content={can && next ? `On to ${nameOf(next)}` : "No other build opens here"}>
        <button type="button" data-cycle-next="" disabled={!can} aria-label={next ? `Next build: ${nameOf(next)}` : "Next build"} onClick={() => void go(next)} className={arrow}>
          <ChevronRight className="size-3.5" />
        </button>
      </Tooltip>
    </span>
  );
}
