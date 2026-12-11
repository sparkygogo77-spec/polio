"use client";
/**
 * 🧭 SANDUI (J, 11 Dec: "for new features like this i should see where as a project it is accessed from like an interface
 * and a button should take me to it open in the sandbox like it would be used"): on a Builder page that is also a sandbox
 * interface, one line says where it lives in the sandbox and one button opens it there, over the world, as a pop-up.
 */
import * as React from "react";
import { useSandbox } from "@/features/creatures/sandbox";
import { toWorkspace } from "@/features/models/float/open";
import { ifaceOf } from "./interfaces";
import { useSandUi } from "./sandStore";

/** Open interface `id` in the sandbox. True when a sandbox is open to show it now (else it waits for the next one). */
export function openInSandbox(id: string): boolean {
  const f = ifaceOf(id);
  if (!f) return false;
  const ui = useSandUi.getState();
  ui.load();
  ui.open(id, null, { x: 60, y: 50, w: f.size?.w ?? 560, h: f.size?.h ?? 520 });
  toWorkspace();
  return !!useSandbox.getState().view;
}

export function OpenInSandbox({ id, onOpened, style, compact = false }: { id: string; /** the button alone (its title says where it lives) */ compact?: boolean; /** the Builder page steps aside (a tab closes) */ onOpened?: () => void; style?: React.CSSProperties }) {
  const f = ifaceOf(id);
  const [said, setSaid] = React.useState("");
  if (!f) return null;
  return (
    <span data-open-in-sandbox={id} className="inline-flex flex-wrap items-center gap-2" style={{ font: "500 11.5px Inter, system-ui, sans-serif", color: "#a9b6c8", ...style }}>
      {compact ? null : <span title={`In the Builder: ${f.builder}`}>🧭 Also in the sandbox: {f.sandbox}</span>}
      <button type="button" data-open-in-sandbox-go={id} className="tactile rounded-md px-2"
        style={{ height: 24, color: "#04121c", background: "#7fe8ff", border: 0, font: "800 11.5px Inter, system-ui, sans-serif", cursor: "pointer" }}
        title={`Open it in the sandbox as it would be used: a pop-up over the world, the world running under it (${f.sandbox})`}
        onClick={() => { const now = openInSandbox(id); if (now) onOpened?.(); else setSaid("It opens over the next sandbox you open (a creature's sandbox from the C-Panel or Home)."); }}>
        {compact ? "⤓ In the sandbox" : "Open in the sandbox ⤓"}
      </button>
      {said ? <span data-open-in-sandbox-said="">{said}</span> : null}
    </span>
  );
}
