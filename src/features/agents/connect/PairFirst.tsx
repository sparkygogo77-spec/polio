"use client";
/**
 * 🔐 PAIRLOCK: the one plain line a refused write leaves where its button was, "Pair the Helper first", with the
 * pairing J already knows. Pair opens the panel's own pairing (`startPairing`, the Helper's page in the left panel);
 * where that panel is not on screen, the same Helper page opens here, under the line. Once the Helper's page says this
 * browser is paired (`hearPairing`), the line goes and the next press goes through, no reload.
 */
import * as React from "react";
import { DOCK_URL } from "../context";
import { hearPairing, startPairing, stopPairing, useConnect } from "../panel/connect";

export const PAIR_FIRST_WORDS = "Pair the Helper first";

export function PairFirst({ where }: { where: string }) {
  const refused = useConnect((c) => c.refused);
  const pairing = useConnect((c) => c.pairing);
  const [here, setHere] = React.useState(false);
  const frame = React.useRef<HTMLIFrameElement>(null);
  React.useEffect(() => { if (here && frame.current) return hearPairing(frame.current); }, [here]);
  React.useEffect(() => { if (!pairing) setHere(false); }, [pairing]);
  if (!refused) return null;
  const pair = () => {
    if (pairing) { stopPairing(); return; }
    startPairing();
    /* The left panel's Helper frame shows the pairing when it is on screen; otherwise it opens here. */
    if (!document.querySelector("[data-agents-frame]")) setHere(true);
  };
  return (
    <div data-pair-first={where} role="status" className="pointer-events-auto flex flex-col gap-1 text-[12px]">
      <span className="inline-flex items-center gap-2">
        <span>{PAIR_FIRST_WORDS}</span>
        <button type="button" data-pair-first-press="" aria-pressed={pairing} onClick={pair}
          className="inline-flex h-6 items-center rounded-md px-2 font-bold" style={{ background: "#fff", color: "#04121c" }}>{pairing ? "Hide" : "Pair"}</button>
      </span>
      {here ? <iframe ref={frame} data-pair-first-frame="" title="Pair the Helper" src={DOCK_URL} className="h-[320px] w-full max-w-[420px] rounded-md border-0 bg-white" /> : null}
    </div>
  );
}
