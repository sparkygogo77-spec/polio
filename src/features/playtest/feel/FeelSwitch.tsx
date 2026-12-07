"use client";
/**
 * 🌪 PLAYFEEL2: the motion comfort switch, the Ring Lab's "Feel On / Calm / Off" in the Builder. One kept setting for
 * the play lab, the sandbox's Play and the first-person lab (comfort.ts).
 */
import * as React from "react";
import { comfort, onComfort, setComfort, type Comfort } from "./comfort";

const TIP: Record<Comfort, string> = {
  on: "Feel on: the view widens, nods, tilts and shakes, and wind streaks rush past, as in the game",
  calm: "Calm: every view motion at half",
  off: "Off (motion comfort): no widening, tilting, shaking or streaks",
};

export function useComfort(): Comfort {
  const [c, setC] = React.useState<Comfort>("on");
  React.useEffect(() => { setC(comfort()); return onComfort(setC); }, []);
  return c;
}

export function FeelSwitch({ size = 11 }: { size?: number }) {
  const c = useComfort();
  return (
    <span data-feel-switch="" role="group" aria-label="Feel" className="inline-flex items-center gap-1" style={{ fontSize: size, color: "#fff", whiteSpace: "nowrap" }}>
      Feel
      {(["on", "calm", "off"] as const).map((m) => (
        <button key={m} type="button" data-feel-comfort={m} aria-pressed={c === m} title={TIP[m]} className="tactile"
          onClick={() => setComfort(m)}
          style={{ padding: "2px 7px", borderRadius: 6, border: `1px solid ${c === m ? "rgba(93,255,168,.7)" : "rgba(255,255,255,.18)"}`, background: c === m ? "rgba(93,255,168,.25)" : "rgba(255,255,255,.08)", color: "#fff", fontSize: size, textTransform: "capitalize", cursor: "pointer" }}>
          {m}
        </button>
      ))}
    </span>
  );
}
