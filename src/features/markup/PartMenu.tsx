"use client";
/**
 * 🎯 CROSSCHIP (J, 11 Dec 2026 19:16: "right click gives me settings to delete options or move buttons maybe like markup does, i
 * think we can merge the buttons somehow?"): one list of what can be done with a part, the same in the same order for the
 * crosshair and for Mark up. Each tool does the work its own way (the crosshair into the prompt, Mark up as a mark); one press
 * goes over to the other.
 */
import * as React from "react";

export type PartAct = "note" | "chip" | "remove" | "edit" | "bigger" | "board" | "other" | "stop";
export type PartTool = "crosshair" | "markup";

const ACTS: [PartAct, string, string][] = [
  ["note", "✎ Say what to change", "The caret goes where you type about this part"],
  ["remove", "✕ Remove it", "Asks for it to be taken out of the Builder"],
  ["edit", "✥ Move or draw on it", "Its picture opens over the workspace, its parts there to move"],
  ["chip", "⌖ Into the prompt", "Its picture as a chip; you stay in this tool"],
  ["bigger", "↑ The part around it", "Take the next bigger part; this list stays open"],
  ["board", "▦ Onto a board", "Cut into its parts on an Interface board"],
];

export function PartMenu({ at, name, tool, run }: { at: { x: number; y: number }; name: string; tool: PartTool; run: (what: PartAct) => void }) {
  const rows: [PartAct, string, string][] = [...ACTS,
    ["other", tool === "crosshair" ? "✍ Mark up instead" : "⌖ Crosshair instead", "The other tool, with the same list"],
    ["stop", tool === "crosshair" ? "Stop picking" : "Leave Mark up", "Esc"]];
  return (
    <div data-dissect-ui="" data-markup-ui="menu" data-part-menu={tool} data-part-menu-name={name} role="menu" aria-label={name} className="pointer-events-auto fixed flex flex-col"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ zIndex: 2147483001, left: Math.max(4, Math.min(at.x, window.innerWidth - 198)), top: Math.max(4, Math.min(at.y, window.innerHeight - 244)), width: 190, padding: 4, borderRadius: 8, background: "#1d1530", border: "1px solid #7c5cff", boxShadow: "0 10px 30px rgba(0,0,0,.6)", cursor: "default" }}>
      <span className="truncate px-2 py-0.5 text-[10.5px] font-bold" style={{ color: "#c9c6d6" }}>{name}</span>
      {rows.map(([id, label, title]) => (
        <button key={id} type="button" role="menuitem" data-part-act={id} title={title} onClick={(e) => { e.stopPropagation(); run(id); }} className="rounded px-2 py-1 text-left text-[12px] font-semibold text-white hover:bg-white/15" style={{ cursor: "pointer" }}>{label}</button>
      ))}
    </div>
  );
}
