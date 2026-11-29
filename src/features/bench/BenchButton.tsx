"use client";
/** 📊 BENCH: the top-bar gauge. A press opens the Bench in place; the view (and its reading) exists only while open. */
import * as React from "react";
import { Gauge } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Popover } from "@/core/ui/popover";
import { Tooltip } from "@/core/ui/tooltip";
import { BenchPanel } from "./BenchPanel";
import { useBench } from "./store";

export function BenchButton() {
  const open = useBench((s) => s.open);
  return (
    <Popover open={open} onOpenChange={(v) => useBench.setState({ open: v })} align="end" className="w-auto p-3" content={open ? <BenchPanel /> : null}>
      <span className="inline-flex">
        <Tooltip content={open ? "Close the Bench" : "Bench: what is using your PC, and what is most likely slowing the Builder"}>
          <Button variant={open ? "subtle" : "ghost"} size="sm" aria-pressed={open} aria-label="Bench" data-bench-button="">
            <Gauge />
          </Button>
        </Tooltip>
      </span>
    </Popover>
  );
}
