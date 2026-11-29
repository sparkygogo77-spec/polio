"use client";
/**
 * 👾 LIVEWORK 2 (J, 28 Nov: "i need to be able to turn them off though"): one key in the C-Panel's head, beside
 * Settings, that turns the live cursors and their cards off and on. Remembered in this browser across reloads
 * (`polio.livework.on`); on by default. 🛞 DRIVE's cursors use the same switch (`useLiveOn`).
 */
import * as React from "react";
import { create } from "zustand";
import { Ghost, MousePointer2 } from "lucide-react";
import { pickedOnce } from "../picks";

const KEY = "polio.livework.on";
const read = () => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
export const useLiveOn = create<{ on: boolean }>(() => ({ on: typeof window === "undefined" ? true : read() }));
export function setLiveOn(on: boolean) {
  useLiveOn.setState({ on });
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private window: this page still has it */ }
}

/* 🎯 PANELPICKS (J picked C, "Ghost outline", in the livework-1 round, 29 Nov): a chat's change shows as a dashed
   outline round the part that fills from the bottom as lines land, the cursor inside; "card" is the old look (a card
   beside the cursor where the new lines type in). The ghost key beside the cursor key swaps them; kept in this browser. */
export type LiveLook = "ghost" | "card";
const LOOK_KEY = "polio.livework.look";
const readLook = (): LiveLook => {
  try {
    if (pickedOnce("livework-1")) { localStorage.setItem(LOOK_KEY, "ghost"); return "ghost"; }
    return localStorage.getItem(LOOK_KEY) === "card" ? "card" : "ghost";
  } catch { return "ghost"; }
};
export const useLiveLook = create<{ look: LiveLook }>(() => ({ look: "ghost" }));
export function setLiveLook(look: LiveLook) {
  useLiveLook.setState({ look });
  try { localStorage.setItem(LOOK_KEY, look); } catch { /* this page only */ }
}

/** The key: lit while the cursors show; the ghost key beside it swaps the outline and the typing card. */
export function LiveSwitch({ style }: { style: (on: boolean) => React.CSSProperties }) {
  const on = useLiveOn((s) => s.on);
  /* Read again once mounted: the server drew it "on". */
  const look = useLiveLook((s) => s.look);
  React.useEffect(() => { useLiveOn.setState({ on: read() }); useLiveLook.setState({ look: readLook() }); }, []);
  return (
    <>
    <button type="button" data-livework-switch="" data-panel-icon="livework" aria-pressed={on} aria-label={on ? "Chat cursors on" : "Chat cursors off"}
      title={on ? "Chat cursors on: a chat shows on the part you marked while it changes it. Press to turn them off" : "Chat cursors off. Press to show them again"}
      onClick={() => setLiveOn(!on)} style={{ ...style(on), opacity: on ? 1 : 0.55 }}>
      <MousePointer2 aria-hidden style={{ width: 14, height: 14 }} />
    </button>
    {on ? (
      <button type="button" data-livework-look={look} data-panel-icon="livework-look" aria-pressed={look === "ghost"} aria-label={look === "ghost" ? "Changes show as a ghost outline" : "Changes show as a typing card"}
        title={look === "ghost" ? "Ghost outline: a dashed outline round the part fills as the chat changes it. Press for the typing card" : "Typing card: the new lines type in beside the cursor. Press for the ghost outline"}
        onClick={() => setLiveLook(look === "ghost" ? "card" : "ghost")} style={{ ...style(look === "ghost"), opacity: look === "ghost" ? 1 : 0.7 }}>
        <Ghost aria-hidden style={{ width: 14, height: 14 }} />
      </button>
    ) : null}
    </>
  );
}
