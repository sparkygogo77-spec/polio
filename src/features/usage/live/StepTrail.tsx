"use client";
/**
 * 🏷 ICONS3 (J, 16 Dec 2026, note 150): a turn's step trail ("Bash › Read › Bash ×23 …") he can read. Hover a step for what
 * that tool is and why a chat uses it, with the commands or files it ran; press it for each of its events on its own row:
 * what it did, its tokens and how long it took.
 */
import * as React from "react";
import { tok } from "../../agents/graph/tokenLay";
import { toolColour, toolOf, turnGroups, type FactStep } from "../usageFacts";
import { msWords, stepMs, toolWords } from "./toolWords";

const INK = "#ece6ff", MUTED = "#b9b0d6";

export function StepTrail({ steps }: { steps: FactStep[] }) {
  const [open, setOpen] = React.useState<number | null>(null);
  const groups = React.useMemo(() => turnGroups(steps), [steps]);
  if (!steps.length) return null;
  /* Where each group's steps sit in the turn, for their rows. */
  let k = 0;
  const spans = groups.map((g) => { const from = k; k += g.n; return { from, to: k }; });
  const shut = open !== null && open < groups.length ? spans[open]! : null;
  return (
    <div data-step-trail={groups.length} style={{ fontSize: 12, lineHeight: 1.5, color: INK }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 0" }}>
        {groups.map((g, i) => {
          const said = g.names.length ? `\n${g.names.map((n) => `• ${n}`).join("\n")}${g.n > g.names.length ? `\n… ${g.n} in all` : ""}` : "";
          return (
            <React.Fragment key={i}>
              {i ? <span aria-hidden style={{ color: MUTED, padding: "0 4px" }}>›</span> : null}
              <button type="button" data-step-group={g.tool} aria-pressed={open === i} title={`${toolWords(g.tool)}${said}\nPress for each step, what it did and how long it took.`}
                onClick={() => setOpen(open === i ? null : i)}
                style={{ border: 0, borderRadius: 5, padding: "0 4px", background: open === i ? `${toolColour(g.tool)}2e` : "transparent", color: toolColour(g.tool), font: "inherit", fontWeight: open === i ? 800 : 600, cursor: "pointer", textDecoration: "underline dotted", textUnderlineOffset: 3 }}>
                {g.tool}{g.n > 1 ? ` ×${g.n}` : ""}
              </button>
            </React.Fragment>
          );
        })}
      </div>
      {shut && open !== null ? (
        <div data-step-rows={groups[open]!.tool} style={{ marginTop: 4, padding: "4px 6px", borderRadius: 8, background: "rgba(8,4,16,.72)", borderLeft: `3px solid ${toolColour(groups[open]!.tool)}` }}>
          <div style={{ color: MUTED, marginBottom: 2 }}>{toolWords(groups[open]!.tool)}</div>
          {steps.slice(shut.from, shut.to).map((s, j) => {
            const i = shut.from + j, what = (s.what || "").slice(toolOf(s).length).replace(/^[:\s]+/, "") || (s.kind === "think" ? "thinking" : "");
            return (
              <div key={i} data-step-row={i} style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                <span style={{ color: MUTED, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{new Date(s.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                <span style={{ flex: "1 1 0", minWidth: 0, overflowWrap: "anywhere" }}>{what || <span style={{ color: MUTED }}>(no words kept for this step)</span>}</span>
                <b style={{ whiteSpace: "nowrap" }}>{tok(s.tokens)}</b>
                <span style={{ color: MUTED, whiteSpace: "nowrap" }}>{msWords(stepMs(steps, i))}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
