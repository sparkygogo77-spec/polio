"use client";
/**
 * 🎨 HUEFONT (J, 7 Dec 06:00: "it only should [change where it comes from] once i confirm changes after seeing it in the
 * interface"): while a look made on the Interface board waits for the live C-Panel, one small bar says so, with Confirm
 * (the live parts take it) and Not yet (the board keeps it; the live parts stay as they are).
 */
import * as React from "react";
import { confirmStaged, dropStaged, useStaged } from "../partLook";

const NAME_WORDS = (n: string) => n.replace(/^[a-z]+:/, (m) => `${m.slice(0, -1)} `).replace(/local_[0-9a-f-]+/, "chat");

export function ConfirmBar() {
  const waiting = useStaged();
  const names = Object.keys(waiting);
  if (!names.length) return null;
  return (
    <div data-huefont-confirm="" role="status"
      style={{ position: "fixed", left: "50%", bottom: 14, transform: "translateX(-50%)", zIndex: 2147482990, display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", borderRadius: 10, background: "rgba(14,9,26,.96)", border: "1px solid rgba(159,227,255,.55)", boxShadow: "0 8px 24px rgba(0,0,0,.5)", color: "#f6f1ff", font: "12px system-ui, sans-serif" }}>
      <span title={names.map(NAME_WORDS).join(", ")}>New look on the board for {names.length === 1 ? NAME_WORDS(names[0]!) : `${names.length} parts`}: put it on the live panel?</span>
      <button type="button" data-huefont-confirm-yes="" onClick={() => confirmStaged()} style={{ fontSize: 12, fontWeight: 700, padding: "2px 10px", borderRadius: 7, background: "#9fe3ff", color: "#04121c" }}>Confirm</button>
      <button type="button" data-huefont-confirm-no="" onClick={dropStaged} style={{ fontSize: 12, padding: "2px 8px", borderRadius: 7, border: "1px solid rgba(255,255,255,.3)", color: "#cfc8e6" }}>Not yet</button>
    </div>
  );
}
