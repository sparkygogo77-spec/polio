"use client";
/**
 * 🗂 QCARDS round `queuebars-1` (J, 28 Nov 2026: "the queue bars we should have near the coordinator tabs but they look
 * awful get me 5 new iterations please"): five new looks for one waiting change, beside the old candy bar.
 *
 *   ring      a small ring that fills round the chat's emoji, rainbow, turning while its chat works
 *   chip      the emoji and a two-word stage ("building 3/9") on a pill in the stage's colour
 *   steps     four short steps (took it · building · merging · live), lit up to where it is
 *   beam      a thin glowing line with a bright head where it has got to, the head pulsing while it works
 *   orbs      four small orbs, lit ones glowing in the stage's colour
 *
 * Every look reads the same `Stage` (stage.ts); only the drawing differs. The look is kept in this browser
 * (`polio.qbar.look`); `?qbar=<look>` in the address shows one for a picture. A press on the count turns to the next.
 */
import * as React from "react";
import { RAINBOW, type Stage } from "./stage";
import { STAGE_COLOUR, stageShort, type Look } from "./look";
export * from "./look";

export const LOOKS_CSS = `@keyframes qbar-pulse { 0%,100% { opacity: 1; } 50% { opacity: .45; } }
[data-qbar-look][data-moving="1"] [data-qbar-beat] { animation: qbar-pulse 1.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { [data-qbar-look] [data-qbar-beat] { animation: none !important; } }`;

const ink = { color: "#fff", textShadow: "0 0 2px #000, 0 0 2px #000" } as const;
const rainbowConic = `conic-gradient(${RAINBOW.map((c, i) => `${c} ${Math.round((i / RAINBOW.length) * 100)}%`).join(", ")}, ${RAINBOW[0]} 100%)`;

/** One waiting change in the look asked for (the old candy bar is drawn by QueueBars itself). */
export function LookMark({ look, st, emoji, many }: { look: Exclude<Look, "candy">; st: Stage; emoji: string; many: number }) {
  const c = st.held ? "#ff7a59" : STAGE_COLOUR[st.stage]!;
  const times = many > 1 ? <span data-qbar-times="" className="text-[10px] font-black leading-none" style={ink}>×{many}</span> : null;
  const moving = st.moving ? "1" : "0";
  if (look === "ring") {
    const pct = Math.round(st.fill * 100);
    return (
      <span data-qbar-look="ring" data-moving={moving} className="relative flex items-center gap-0.5">
        <span className="relative block" style={{ width: 24, height: 24 }}>
          <span aria-hidden className="absolute inset-0 block rounded-full" style={{ background: "#232836" }} />
          <span aria-hidden data-qbar-ring={pct} {...(st.moving ? { "data-qbar-beat": "" } : {})} className="absolute inset-0 block rounded-full" style={{ background: rainbowConic, WebkitMaskImage: `conic-gradient(#000 ${pct}%, transparent ${pct}%)`, maskImage: `conic-gradient(#000 ${pct}%, transparent ${pct}%)`, filter: st.held ? "saturate(.4)" : st.moving ? "drop-shadow(0 0 3px rgba(255,255,255,.5))" : undefined }} />
          <span aria-hidden className="absolute block rounded-full" style={{ inset: 4, background: "#0b0d14" }} />
          <span aria-hidden className="absolute inset-0 flex items-center justify-center text-[11px] leading-none">{emoji}</span>
        </span>
        {times}
      </span>
    );
  }
  if (look === "chip") {
    return (
      <span data-qbar-look="chip" data-moving={moving} className="flex items-center gap-1 rounded-full" style={{ height: 20, padding: "0 7px 0 4px", background: `${c}26`, border: `1px solid ${c}`, boxShadow: st.moving ? `0 0 8px ${c}88` : undefined }}>
        <span aria-hidden className="text-[11px] leading-none">{emoji}</span>
        <span data-qbar-beat="" className="text-[11px] font-bold leading-none" style={{ color: c }}>{stageShort(st)}</span>
        {times}
      </span>
    );
  }
  if (look === "steps") {
    return (
      <span data-qbar-look="steps" data-moving={moving} className="flex items-center gap-1">
        <span aria-hidden className="text-[12px] leading-none">{emoji}</span>
        <span className="flex items-center gap-[3px]">
          {[1, 2, 3, 4].map((i) => {
            const lit = i <= st.stage, now = i === Math.max(1, st.stage) && st.stage < 4;
            return <span key={i} {...(now ? { "data-qbar-beat": "" } : {})} className="block rounded-[3px]" style={{ width: 9, height: 14, background: lit || now ? STAGE_COLOUR[i] : "#232836", boxShadow: lit ? `0 0 5px ${STAGE_COLOUR[i]}aa` : undefined, opacity: now && !lit ? 0.55 : 1 }} />;
          })}
        </span>
        {times}
      </span>
    );
  }
  if (look === "beam") {
    const w = 46, x = Math.max(4, Math.round(st.fill * w));
    return (
      <span data-qbar-look="beam" data-moving={moving} className="flex items-center gap-1">
        <span aria-hidden className="text-[12px] leading-none">{emoji}</span>
        <span className="relative block" style={{ width: w, height: 12 }}>
          <span aria-hidden className="absolute left-0 right-0 top-1/2 block -translate-y-1/2 rounded-full" style={{ height: 2, background: "#232836" }} />
          <span aria-hidden className="absolute left-0 top-1/2 block -translate-y-1/2 rounded-full" style={{ width: x, height: 3, background: `linear-gradient(90deg, ${RAINBOW.join(", ")})`, boxShadow: `0 0 6px ${c}` }} />
          <span aria-hidden data-qbar-beat="" className="absolute top-1/2 block -translate-y-1/2 rounded-full" style={{ left: x - 4, width: 8, height: 8, background: "#fff", boxShadow: `0 0 8px 2px ${c}` }} />
        </span>
        {times}
      </span>
    );
  }
  return (
    <span data-qbar-look="orbs" data-moving={moving} className="flex items-center gap-1">
      <span aria-hidden className="text-[12px] leading-none">{emoji}</span>
      <span className="flex items-center gap-[4px]">
        {[1, 2, 3, 4].map((i) => {
          const lit = i <= st.stage, now = i === st.stage + 1 && st.stage < 4;
          return <span key={i} {...(now ? { "data-qbar-beat": "" } : {})} className="block rounded-full" style={{ width: 9, height: 9, background: lit ? `radial-gradient(circle at 35% 35%, #fff, ${STAGE_COLOUR[i]} 55%)` : now ? `${STAGE_COLOUR[i]}55` : "#232836", boxShadow: lit ? `0 0 6px ${STAGE_COLOUR[i]}` : undefined }} />;
        })}
      </span>
      {times}
    </span>
  );
}
