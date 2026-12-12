"use client";
/** ⭐ RATEPLUS: a round's types of thing (Sight, Light, Magazine …), one row of keys with how many each has. */
import * as React from "react";

export function TypeTabs({ groups, on, onPick, style }: { groups: readonly { name: string; options: readonly unknown[] }[]; on: string; onPick: (name: string) => void; style?: React.CSSProperties }) {
  return (
    <div data-round-types={groups.length} role="group" aria-label="The types of thing in this round" className="flex min-w-0 items-center" style={{ gap: 4, overflowX: "auto", scrollbarWidth: "thin", ...style }}>
      {groups.map((g) => (
        <button key={g.name} type="button" data-round-type={g.name} aria-pressed={g.name === on} onClick={() => onPick(g.name)} className="tactile shrink-0"
          style={{ height: 24, padding: "0 9px", borderRadius: 999, fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap", cursor: "pointer", color: g.name === on ? "#04121c" : "#ffd23f", background: g.name === on ? "#ffd23f" : "rgba(255,210,63,.1)", border: "1px solid rgba(255,210,63,.55)" }}>{g.name} <span style={{ opacity: 0.7 }}>{g.options.length}</span></button>
      ))}
    </div>
  );
}
