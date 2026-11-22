"use client";
/**
 * 🏷️ KINDS: every way a thing can be run or installed (J, 22 Nov: "Id want the options of every way it can be ran
 * or installed"). Each way is what to do in plain words and, when there is one, the exact line: shown whole (it
 * wraps, never cut) and selected with one press so it copies clean.
 */
import * as React from "react";
import type { Way } from "./kinds";

export function Ways({ ways, open = false, heading = "Ways to run or install it" }: { ways: readonly Way[]; open?: boolean; heading?: string }) {
  if (!ways.length) return null;
  return (
    <details data-kind-ways={ways.length} open={open} onClick={(e) => e.stopPropagation()} style={{ fontSize: 11.5 }}>
      <summary style={{ cursor: "pointer", opacity: 0.85 }}>{heading} · {ways.length}</summary>
      <ol style={{ margin: "4px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, listStyle: "decimal" }}>
        {ways.map((w, i) => (
          <li key={i} data-kind-way={i + 1}>
            <span data-kind-way-label="">{w.label}</span>
            {w.line ? <code data-kind-way-line="" style={{ display: "block", marginTop: 2, padding: "4px 6px", borderRadius: 4, background: "rgba(0,0,0,.6)", fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 10.5, userSelect: "all", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{w.line}</code> : null}
          </li>
        ))}
      </ol>
    </details>
  );
}
