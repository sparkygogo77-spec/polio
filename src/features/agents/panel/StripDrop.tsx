"use client";
/**
 * 🔤 CHATTEXT Part 2, P2.2 (J, 27 Nov 2026: "remove the queue line of images/questions to the very top of the black
 * terminal box in the coordinator and make it a collapsible dropdown from the top that floats over the terminal instead
 * of shoving space for it"): the strip of pictures and rounds, at the top of the coordinator's black box. Shut, a slim
 * tab that floats at the top edge; open, the strip floats over the messages. Open or shut is kept in this browser.
 */
import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

export const STRIP_KEY = "polio.void.strip.v1";
const INK = "#f6f1ff";

export function StripDrop({ count, tone, children }: { count: number; tone: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { try { setOpen(localStorage.getItem(STRIP_KEY) === "open"); } catch { /* shut */ } }, []);
  const flip = () => setOpen((v) => { try { localStorage.setItem(STRIP_KEY, v ? "shut" : "open"); } catch { /* not kept */ } return !v; });
  const tab = (
    <button type="button" data-strip-toggle={open ? "open" : "shut"} aria-expanded={open} onClick={flip}
      title={open ? "Fold the pictures and rounds away" : "Show the pictures and rounds waiting for you"}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 20, padding: "0 9px", borderRadius: "0 0 8px 8px", fontSize: 10.5, fontWeight: 800, color: count ? "#04121c" : INK, background: count ? tone : "rgba(20,16,30,.92)", border: `1px solid ${count ? tone : "rgba(255,255,255,.22)"}`, borderTop: "none", boxShadow: "0 2px 8px rgba(0,0,0,.6)", cursor: "pointer" }}>
      {count ? `${count} to look at` : "Pictures & rounds"}
      {open ? <ChevronUp style={{ width: 12, height: 12 }} /> : <ChevronDown style={{ width: 12, height: 12 }} />}
    </button>
  );
  return (
    <div data-strip-drop={open ? "open" : "shut"} data-strip-count={count}
      style={{ position: "absolute", zIndex: 4, top: 0, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" }}>
      {open ? (
        <div data-strip-panel="" style={{ boxSizing: "border-box", width: "100%", padding: "6px 10px 4px", background: "rgba(0,0,0,.94)", borderBottom: `1px solid ${tone}66`, boxShadow: "0 6px 16px rgba(0,0,0,.7)", pointerEvents: "auto" }}>
          {children}
        </div>
      ) : null}
      <span style={{ pointerEvents: "auto" }}>{tab}</span>
    </div>
  );
}
