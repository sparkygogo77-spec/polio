"use client";
/**
 * 👾 LIVEWORK 2 (J, 28 Nov: "i need to be able to turn them off though"): one key in the C-Panel's head, beside
 * Settings, that turns the live cursors and their cards off and on. Remembered in this browser across reloads
 * (`polio.livework.on`); on by default. 🛞 DRIVE's cursors use the same switch (`useLiveOn`).
 */
import * as React from "react";
import { create } from "zustand";
import { MousePointer2 } from "lucide-react";

const KEY = "polio.livework.on";
const read = () => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
export const useLiveOn = create<{ on: boolean }>(() => ({ on: typeof window === "undefined" ? true : read() }));
export function setLiveOn(on: boolean) {
  useLiveOn.setState({ on });
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private window: this page still has it */ }
}

/** The key: lit while the cursors show. */
export function LiveSwitch({ style }: { style: (on: boolean) => React.CSSProperties }) {
  const on = useLiveOn((s) => s.on);
  /* Read again once mounted: the server drew it "on". */
  React.useEffect(() => { useLiveOn.setState({ on: read() }); }, []);
  return (
    <button type="button" data-livework-switch="" data-panel-icon="livework" aria-pressed={on} aria-label={on ? "Chat cursors on" : "Chat cursors off"}
      title={on ? "Chat cursors on: a chat shows on the part you marked while it changes it. Press to turn them off" : "Chat cursors off. Press to show them again"}
      onClick={() => setLiveOn(!on)} style={{ ...style(on), opacity: on ? 1 : 0.55 }}>
      <MousePointer2 aria-hidden style={{ width: 14, height: 14 }} />
    </button>
  );
}
