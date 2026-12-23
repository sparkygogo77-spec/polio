"use client";
/** C123: what the phone's pages say when the PC stays silent, with a way to ask again and what to check. */
import * as React from "react";

import { PC_OFF } from "./offline";

export function PcOffline({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="status" data-pc-offline="" style={{ margin: "4px 0 12px", padding: 12, borderRadius: 14, border: "1px solid rgba(255,138,150,0.4)", background: "rgba(255,90,110,0.08)", color: "#eef1ff", fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <b style={{ flex: 1, color: "#ff8a96" }}>{PC_OFF}</b>
        <button type="button" data-pc-retry="" onClick={onRetry} style={{ minHeight: 44, padding: "0 18px", borderRadius: 12, border: "1px solid rgba(150,170,255,0.3)", background: "linear-gradient(180deg,#4d7bff,#2f55e6)", color: "#fff", font: "700 15px/1 inherit" }}>Retry</button>
      </div>
      <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
        <li>On this phone: open Tailscale and check it says Connected.</li>
        <li>On your PC: check it is awake and Polio Helper is running.</li>
        <li>Use the address your PC shows under &ldquo;Your phone&rdquo;. The public website can&rsquo;t reach your PC from a phone.</li>
      </ul>
    </div>
  );
}
