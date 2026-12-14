"use client";
/**
 * 💡 RIMLIGHT: the light ring on a chat pane's edge. It is an overlay drawn inside the pane (inset 0, the pane clips it),
 * so it never moves the pane's own border. State comes from the row: red blinks, blue breathes, green counts down its
 * time, grey sits. A new ring (or a new state) loads in as a sweep from the settings' start points. Pure parts and the
 * defaults live in `rim.ts`; the settings page is `RimSettings.tsx`.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { create } from "zustand";
import { DEFAULT_RIM, RIM_COLOUR, RIM_KEY, RIM_KIND, cleanRim, idleMinutes, runsOf, takeOf, waitLeft, type RimPrefs, type RimState } from "./rim";

export const useRim = create<RimPrefs>(() => ({ ...DEFAULT_RIM }));

let loaded = false;
/** Read the kept setting once, and follow it when another tab changes it. */
export function loadRim() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { useRim.setState(cleanRim(JSON.parse(window.localStorage.getItem(RIM_KEY) ?? "null"))); } catch { /* defaults */ }
  window.addEventListener("storage", (e) => { if (e.key === RIM_KEY) try { useRim.setState(cleanRim(JSON.parse(e.newValue ?? "null"))); } catch { /* keep */ } });
}
export function setRim(patch: Partial<RimPrefs>) {
  const next = cleanRim({ ...useRim.getState(), ...patch });
  useRim.setState(next);
  try { window.localStorage.setItem(RIM_KEY, JSON.stringify(next)); } catch { /* still live */ }
}
export const resetRim = () => setRim({ ...DEFAULT_RIM });

/** The prefs, loaded on first use. */
export function useRimPrefs(): RimPrefs {
  React.useEffect(() => { loadRim(); }, []);
  return useRim();
}

/** A minute-ticking clock, so green's time runs down and a timed-out chat hides without a feed change. */
export function useMinute(): number {
  const [n, setN] = React.useState(() => Date.now());
  React.useEffect(() => { const t = shownInterval(() => setN(Date.now()), 20_000); return () => window.clearInterval(t); }, []);
  return n;
}

const SEG = (w: number, h: number, dir: "cw" | "ccw") => (dir === "cw" ? `M0 0H${w}V${h}H0Z` : `M0 0V${h}H${w}V0H0Z`);

export function RimLight({ state, lastSeen, sentAt, prefs, now, size: fixed, id }: {
  state: RimState; lastSeen?: string; sentAt?: number | null; prefs?: RimPrefs; now?: number; size?: { w: number; h: number }; id?: string;
}) {
  const stored = useRimPrefs();
  const p = prefs ?? stored;
  const box = React.useRef<HTMLSpanElement>(null);
  const [size, setSize] = React.useState({ w: fixed?.w ?? 300, h: fixed?.h ?? 90 });
  React.useEffect(() => {
    if (fixed || !box.current || typeof ResizeObserver === "undefined") return;
    const el = box.current;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); if (r.width > 4 && r.height > 4) setSize((s) => (Math.abs(s.w - r.width) > 1 || Math.abs(s.h - r.height) > 1 ? { w: Math.round(r.width), h: Math.round(r.height) } : s)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixed]);

  const kind = RIM_KIND[state], colour = RIM_COLOUR[state], take = takeOf(p.take);
  const left = kind === "wait" ? waitLeft(idleMinutes(lastSeen, sentAt, now ?? Date.now()), p) : 1;
  const { w, h } = size;
  const runs = React.useMemo(() => runsOf(p.starts, w, h), [p.starts, w, h]);
  const rest = React.useMemo(() => runsOf([{ at: "top-left", dir: "cw" }], w, h, left)[0]!, [w, h, left]);
  const group = React.useRef<SVGGElement>(null);
  const settled = React.useRef<SVGPathElement>(null);
  const segs = React.useRef<(SVGPathElement | null)[]>([]);
  const sweepKey = `${state}|${take.key}|${p.loadSec}|${JSON.stringify(p.starts)}|${p.on}`;

  /* The sweep: each start draws its run from nothing to its length; then the settled ring fades up under it. */
  React.useEffect(() => {
    if (!p.on) return;
    const ms = Math.max(200, p.loadSec * 1000);
    const anims: Animation[] = [];
    segs.current.forEach((el, i) => {
      const r = runs[i];
      if (!el || !r || !el.animate) return;
      el.setAttribute("stroke-dashoffset", String(-r.start));
      anims.push(el.animate([{ strokeDasharray: "0 100", opacity: 1 }, { strokeDasharray: `${r.len} ${100 - r.len}`, opacity: 1, offset: 0.82 }, { strokeDasharray: `${r.len} ${100 - r.len}`, opacity: 0 }], { duration: ms * 1.25, easing: "cubic-bezier(.3,.1,.3,1)", fill: "forwards" }));
    });
    if (settled.current?.animate) anims.push(settled.current.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: ms * 1.25, fill: "forwards" }));
    return () => anims.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweepKey, runs]);

  /* The state's own motion on the whole ring: a blink, a breath, or nothing. */
  React.useEffect(() => {
    const el = group.current;
    if (!el || !p.on || !el.animate) return;
    let a: Animation | null = null;
    if (kind === "blink") a = el.animate([{ opacity: p.blinkLow }, { opacity: p.blinkHigh, offset: 0.25 }, { opacity: p.blinkLow, offset: 0.5 }, { opacity: p.blinkLow }], { duration: p.blinkSec * 1000, iterations: Infinity, easing: "ease-in-out", delay: p.loadSec * 1000 });
    else if (kind === "breathe") a = el.animate([{ opacity: p.breathLow }, { opacity: 1 }, { opacity: p.breathLow }], { duration: p.breathSec * 1000, iterations: Infinity, easing: "ease-in-out", delay: p.loadSec * 1000 });
    return () => a?.cancel();
  }, [kind, p.on, p.blinkSec, p.blinkLow, p.blinkHigh, p.breathSec, p.breathLow, p.loadSec, take.key]);

  if (!p.on) return null;
  const stroke = take.thick * 2;
  const glow = take.glow ? `drop-shadow(0 0 ${take.glow / 2}px ${colour}) drop-shadow(0 0 ${take.glow}px ${colour}88)` : undefined;
  return (
    <span ref={box} aria-hidden data-rim={state} data-rim-kind={kind} data-rim-take={take.key} data-rim-left={left.toFixed(2)} data-rim-id={id}
      style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none", borderRadius: "inherit", overflow: "hidden" }}>
      {take.wash ? <span style={{ position: "absolute", inset: 0, boxShadow: `inset 0 0 ${8 + take.glow}px ${colour}`, opacity: take.wash * (kind === "still" ? 0.6 : 1) * 2.4 }} /> : null}
      <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <g ref={group} style={{ filter: glow }}>
          {/* The settled ring: lit through green's time left, the whole ring otherwise. */}
          <path ref={settled} d={SEG(w, h, "cw")} pathLength={100} fill="none" stroke={kind === "wait" ? "#d8ffee" : colour} strokeWidth={stroke} strokeDasharray={`${rest.len} ${100 - rest.len}`} strokeDashoffset={0} strokeLinecap="butt" opacity={0} />
          {/* The sweep, one run per start point (a bright head when the take has one). */}
          {runs.map((r, i) => (
            <path key={i} ref={(el) => { segs.current[i] = el; }} d={SEG(w, h, r.dir)} pathLength={100} fill="none" stroke={take.head ? "#fff" : colour} strokeOpacity={take.head ? 0.9 : 1} strokeWidth={stroke} strokeDasharray="0 100" strokeDashoffset={-r.start} strokeLinecap="round" opacity={0} />
          ))}
        </g>
      </svg>
    </span>
  );
}
