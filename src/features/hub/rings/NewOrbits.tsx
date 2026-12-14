"use client";
/** 🏠 HOMEFLOAT: New's choices fly out of the middle and slow into their own orbits (`orbitPlan.ts` has J's words). */
import * as React from "react";
import { watchInFrame } from "@/features/models/engine/sun";
import { atRest, onRest } from "@/core/lib/atRest";
import type { NewOption } from "../hubData";
import { NEW_ORBITS, SPREAD, choiceAt, reach } from "./orbitPlan";

const SANS = "Inter, system-ui, sans-serif";
const CW = 78, CH = 54;

export function NewOrbits({ options, pic, onPick, onClose, height }: { options: readonly NewOption[]; pic: (o: NewOption) => React.ReactNode; onPick: (o: NewOption) => void; onClose: () => void; height: number | string }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const keys = React.useRef(new Map<string, HTMLButtonElement>());
  const held = React.useRef(false);
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let raf = 0, t = 0, last = performance.now(), shown = true, gone = false;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) t = SPREAD;
    const frame = (now: number) => {
      raf = 0;
      if (gone) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      /* It holds still under the pointer, so a choice is never chased. */
      if (t < SPREAD || (!held.current && !still)) t += dt;
      const rx = el.clientWidth / 2 - CW / 2 - 4, ry = el.clientHeight / 2 - CH / 2 - 4;
      for (const [id, b] of keys.current) {
        const c = choiceAt(id, t);
        if (!c) continue;
        const k = reach(c.ring) * c.out;
        b.style.transform = `translate(-50%, -50%) translate(${(Math.cos(c.angle) * rx * k).toFixed(1)}px, ${(Math.sin(c.angle) * ry * k).toFixed(1)}px) scale(${(0.3 + 0.7 * c.out).toFixed(3)})`;
        b.style.opacity = String(Math.min(1, c.out * 1.6));
      }
      const set = t >= SPREAD ? "1" : "0";
      if (el.dataset.settled !== set) el.dataset.settled = set;
      if (shown && !document.hidden && !(t >= SPREAD && (still || atRest("calm")))) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && !gone && shown && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const unwatch = watchInFrame(el, (on) => { shown = on; wake(); });
    const unrest = onRest("calm", (r) => { if (!r) wake(); });
    wake();
    return () => { gone = true; cancelAnimationFrame(raf); unwatch(); unrest(); };
  }, []);
  return (
    <div ref={wrap} data-hub-new-sheet="" data-settled="0" onPointerOver={(e) => { held.current = !!(e.target as Element).closest("button"); }} onPointerLeave={() => { held.current = false; }}
      style={{ position: "relative", width: "100%", height, minHeight: 250, overflow: "hidden", fontFamily: SANS }}>
      {NEW_ORBITS.map((o, i) => <span key={o.name} aria-hidden title={o.name} style={{ position: "absolute", left: "50%", top: "50%", width: `calc((100% - ${CW + 8}px) * ${reach(i)})`, height: `calc((100% - ${CH + 8}px) * ${reach(i)})`, transform: "translate(-50%,-50%)", borderRadius: "50%", border: "1px solid rgba(190,200,255,0.14)", pointerEvents: "none" }} />)}
      {options.map((o) => (
        <button key={o.id} type="button" data-hub-new-option={o.id} data-asked={o.asked ? "" : undefined} title={`${o.label}: ${o.hint}`} onClick={() => onPick(o)}
          ref={(b) => { if (b) keys.current.set(o.id, b); else keys.current.delete(o.id); }}
          style={{ position: "absolute", left: "50%", top: "50%", width: CW, height: CH, opacity: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: 0, border: 0, background: "transparent", color: "#f6f1ff", cursor: "pointer" }}>
          <span style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 17, color: o.colour, background: "rgba(10,8,26,0.92)", border: `1px solid ${o.colour}aa` }}>{pic(o)}</span>
          <span style={{ font: `700 10.5px ${SANS}`, whiteSpace: "nowrap", textShadow: "0 1px 4px #000" }}>{o.label}</span>
        </button>
      ))}
      <button type="button" data-hub-new="" aria-expanded aria-label="Close New" title="Put the choices away" onClick={onClose}
        style={{ position: "absolute", left: "50%", top: "50%", width: 46, height: 46, transform: "translate(-50%,-50%)", borderRadius: 23, border: "1.5px solid #ffcf6a", background: "rgba(10,8,26,0.95)", color: "#ffcf6a", font: `700 11px ${SANS}`, cursor: "pointer" }}>New</button>
    </div>
  );
}
