/**
 * 👁️ WATCH: one drawn mark per kind of agent (inline SVG, no emoji), in the kind's own tint.
 *   coordinator  a hub with three spokes: it runs the others
 *   chat         a speech box with a line of work in it: its own session, one job
 *   helper       a small box hanging off a bigger one: a subagent inside a chat
 *   job          a cog-like ring with a play mark: a script or server left running
 */
import * as React from "react";
import { TYPE_TINT, type AgentType } from "./watch";

export function TypeMark({ type, size = 13 }: { type: AgentType; size?: number }) {
  const c = TYPE_TINT[type];
  const p = { fill: "none", stroke: c, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg data-watch-mark={type} aria-hidden width={size} height={size} viewBox="0 0 16 16" className="shrink-0">
      {type === "coordinator" ? (
        <>
          <circle cx="8" cy="8" r="2.4" fill={c} stroke="none" />
          <path {...p} d="M8 5.6V2.2M5.9 9.2 3 10.9M10.1 9.2 13 10.9" />
          <circle {...p} cx="8" cy="1.9" r="1.1" /><circle {...p} cx="2.4" cy="11.3" r="1.1" /><circle {...p} cx="13.6" cy="11.3" r="1.1" />
        </>
      ) : type === "chat" ? (
        <>
          <path {...p} d="M2.2 3.2h11.6v7.4H7.4L4.4 13.4v-2.8H2.2z" />
          <path {...p} d="M5 6.9h6" />
        </>
      ) : type === "helper" ? (
        <>
          <rect {...p} x="1.8" y="1.8" width="8" height="6.4" rx="1.2" />
          <path {...p} d="M5.8 8.2v3.4h2.6" />
          <rect x="8.6" y="9.2" width="5.6" height="4.8" rx="1" fill={c} stroke="none" />
        </>
      ) : (
        <>
          <circle {...p} cx="8" cy="8" r="5.6" strokeDasharray="2.6 1.8" />
          <path d="M6.6 5.4v5.2L11 8z" fill={c} stroke="none" />
        </>
      )}
    </svg>
  );
}
