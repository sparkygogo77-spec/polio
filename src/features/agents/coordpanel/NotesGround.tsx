"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 07:44: "lets make the panel the notes sits on a littlebetter of a color or it should be right click
 * customizable"; 07:46: "notes here are not right click editable as should be the green panel its on"): the notes' ground
 * on their right-click menu: its colour (a row of good darks, or any colour) and how solid it is.
 */
import * as React from "react";
import { loadNoteBox, setNoteBox, useNoteBox, BOX_LIMITS } from "./noteBox";

const DARKS = ["#0b1020", "#000000", "#101418", "#14101f", "#0d1a14", "#1a0f12", "#22252b"];

export function NotesGround({ accent }: { accent: string }) {
  React.useEffect(() => loadNoteBox(), []);
  const box = useNoteBox((s) => s.box);
  return (
    <div data-notes-ground="" style={{ display: "flex", flexDirection: "column", gap: 5, padding: "6px 8px", borderRadius: 8, background: "rgba(0,0,0,.25)", border: "1px solid rgba(255,255,255,.14)" }}>
      <span style={{ fontSize: 11, color: "#cfe9f5" }}>The notes&apos; ground</span>
      <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
        {DARKS.map((c) => (
          <button key={c} type="button" data-notes-ground-pick={c} aria-pressed={!box.paint && box.ground === c} title={c} onClick={() => setNoteBox({ ground: c, paint: null, solid: box.solid > 0 ? box.solid : 0.9 })}
            style={{ width: 20, height: 20, borderRadius: 5, background: c, border: `2px solid ${!box.paint && box.ground === c ? accent : "rgba(255,255,255,.25)"}`, cursor: "pointer" }} />
        ))}
        <input type="color" data-notes-ground-any="" aria-label="Any colour for the notes' ground" value={box.ground} onChange={(e) => setNoteBox({ ground: e.target.value, paint: null, solid: box.solid > 0 ? box.solid : 0.9 })}
          style={{ width: 26, height: 20, padding: 0, border: 0, background: "transparent", cursor: "pointer" }} />
      </div>
      <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#cfe9f5" }}>Solid
        <input type="range" data-notes-ground-solid="" min={BOX_LIMITS.solid[0]} max={BOX_LIMITS.solid[1]} step={0.05} value={box.solid} onChange={(e) => setNoteBox({ solid: Number(e.target.value) })} style={{ width: 130, accentColor: accent }} />
      </label>
    </div>
  );
}
