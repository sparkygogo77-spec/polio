"use client";
/** ⭐ RATEPLUS (J, 12 Dec 2026: "put an indicator of how many of the questions of a chat are answered"): a ring that fills, and "3/13". */
import * as React from "react";

export function ChatDone({ done, of, tone }: { done: number; of: number; tone: string }) {
  const r = 6, c = 2 * Math.PI * r, k = of ? done / of : 0, colour = k >= 1 ? "#3dffae" : tone;
  return (
    <span data-chat-done={`${done}/${of}`} className="inline-flex shrink-0 items-center" style={{ gap: 4, fontSize: 11, fontWeight: 800, color: k >= 1 ? "#3dffae" : "#f6f1ff" }}>
      <svg aria-hidden width={16} height={16} viewBox="0 0 16 16"><circle cx={8} cy={8} r={r} fill="none" stroke="#ffffff2e" strokeWidth={2.4} />{k ? <circle cx={8} cy={8} r={r} fill="none" stroke={colour} strokeWidth={2.4} strokeDasharray={`${c * k} ${c}`} transform="rotate(-90 8 8)" /> : null}</svg>
      {done}/{of}
    </span>
  );
}
