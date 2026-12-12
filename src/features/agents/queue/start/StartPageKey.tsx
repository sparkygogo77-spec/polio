"use client";
/** 🚀 STARTPAGE (J, 11 Dec 2026: "put all my start cards in its own page away from chat panes … maybe make it a key within the coordinator + key"): the key in the coordinator's +. It shuts the send screen and opens the Start page in the chats' place. */
import * as React from "react";
import { Rocket } from "lucide-react";
import { InfoTip } from "../InfoTip";
import { setStartSwap } from "./swap";

export function StartPageKey({ tone, ink, edge, onOpened }: { tone: string; ink: string; edge: string; onOpened?: () => void }) {
  return (
    <InfoTip words="Start page: a new coordinator, the merge, and every start card">
      <button type="button" data-start-page-key="" aria-label="Open the Start page" onClick={() => { setStartSwap(true); onOpened?.(); }}
        style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 22, padding: "0 8px", borderRadius: 6, fontSize: 10.5, fontWeight: 800, color: ink, background: "transparent", border: `1px solid ${tone}`, textShadow: edge, cursor: "pointer" }}>
        <Rocket aria-hidden style={{ width: 12, height: 12, color: tone }} />Start
      </button>
    </InfoTip>
  );
}
