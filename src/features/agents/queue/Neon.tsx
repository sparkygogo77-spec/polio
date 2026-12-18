"use client";
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { neonClient } from "./neonRoute";

const client = neonClient(HELPER_ORIGIN, (...args) => fetch(...args));
const changed = "builder-neon-queued";
export async function queueNeon(text: string) {
  const result = await client.queue(text);
  if (result.ok) window.dispatchEvent(new Event(changed));
  return result;
}

export function NeonStatus() {
  const [words, set] = React.useState("Checking Helper…");
  const seq = React.useRef(0);
  const refresh = React.useCallback(() => {
    const n = ++seq.current;
    void client.status().then(value => { if (seq.current === n) set(value); });
  }, []);
  React.useEffect(() => {
    refresh();
    window.addEventListener(changed, refresh);
    return () => { window.removeEventListener(changed, refresh); seq.current++; };
  }, [refresh]);
  return <div data-neon-status="" role="status" style={{ margin: "5px 0", color: "#92eadb" }}>
    Neon · {words} <button type="button" className="underline" onClick={refresh}>Refresh</button>
  </div>;
}

export function BriefPreview({ text }: { text: string }) {
  const [message, set] = React.useState("");
  return <details style={{ padding: "3px 9px", color: "#c5daee", font: "12px/1.45 system-ui", overflowWrap: "anywhere" }}>
    <summary style={{ cursor: "pointer" }}>View brief · {text.length} characters</summary>
    <div style={{ whiteSpace: "pre-wrap", userSelect: "text" }}>{text}</div>
    <button type="button" className="underline" onClick={async () => {
      try { await navigator.clipboard.writeText(text); set("Copied"); }
      catch { set("Select the text above to copy"); }
    }}>Copy brief</button> <span role="status">{message}</span>
  </details>;
}
