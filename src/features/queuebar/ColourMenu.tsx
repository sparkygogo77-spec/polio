"use client";
/**
 * 📶 QBAR: EACH COORDINATOR'S COLOUR, FROM THE GREEN BUTTON (J, 18 Nov 2026: "then give me some options on the
 * coorinator button to assign the colors of my coorindators").
 *
 * A small menu off the coordinator button: every live coordinator (C15 …) with a row of swatches (green, blue, amber,
 * red, purple, pink, teal) and a picker for any other. A press saves it to that coordinator's lanes.json row as
 * `colour` through the Helper (`{kind: "colour", target, value}`), and this page takes it at once; a saved `colour`
 * wins over the place's colour (`rankColours` in manager.ts).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { play } from "@/core/audio/engine";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useLive } from "@/features/agents/feed";
import { coordLabel, type Column } from "@/features/agents/manager";
import { post } from "@/features/agents/panel/MessageVoid";
import { SWATCHES } from "./stage";

/** A swatch dark enough that a black check or ring would vanish on it. */
const isDark = (hex: string) => Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) < 110;

/** This page's feed with one coordinator's colour set, so the column, ring and button change before the next read. */
export function colourHere(id: string, value: string) {
  useLive.setState((s) => {
    const f = s.lanes.feed;
    if (!f) return {};
    const coordinators = f.coordinators.map((c) => ({ ...c, chats: c.chats.map((x) => (x.id === id ? { ...x, colour: value } : x)) }));
    return { lanes: { ...s.lanes, feed: { ...f, coordinators } } };
  });
}

export function ColourMenu({ cols, at, onClose }: { cols: Column[]; at: { x: number; y: number }; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => {
    const away = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [onClose]);
  const pick = async (c: Column, value: string) => {
    play("select");
    const before = c.coord?.colour;
    colourHere(c.id, value);
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "colour", target: c.id, value }, true);
    if (r.ok) setSaid(`${c.label} is ${SWATCHES.find((s) => s.hex === value)?.name ?? value} now.`);
    else { colourHere(c.id, before ?? ""); setSaid(r.says); }
  };
  const live = cols.filter((c) => c.coord);
  return createPortal(
    <div ref={ref} data-qbar-colours="" role="dialog" aria-label="Coordinator colours" className="fixed z-[80] w-[330px] rounded-lg border border-border bg-panel p-3 text-small text-fg shadow-xl" style={{ left: at.x, top: at.y }}>
      <div className="mb-2 flex items-center">
        <span className="font-semibold">Coordinator colours</span>
        <button type="button" aria-label="Close" onClick={onClose} className="tactile ml-auto rounded p-0.5 text-fg-muted hover:text-fg"><X className="size-3.5" /></button>
      </div>
      {live.length ? live.map((c) => (
        <div key={c.id} data-qbar-colour-row={c.id} className="mb-2 last:mb-0">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-full" style={{ background: c.colours.outer, boxShadow: `0 0 0 1.5px ${c.colours.inner}` }} />
            <span className="font-medium">{coordLabel(c)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {SWATCHES.map((s) => {
              const on = c.colours.outer.toLowerCase() === s.hex;
              const dark = isDark(s.hex);
              return (
                <button key={s.hex} type="button" data-swatch={s.name} title={s.name} aria-label={`${c.label} ${s.name}`} aria-pressed={on} onClick={() => void pick(c, s.hex)}
                  className="tactile grid size-6 place-items-center rounded-full" style={{ background: s.hex, boxShadow: on ? `0 0 0 2px ${dark ? "#9aa0aa" : "#fff"}` : `0 0 0 1px ${dark ? "#ffffff55" : "#0006"}` }}>
                  {on ? <Check className="size-3.5" style={{ color: dark ? "#fff" : "#000" }} /> : null}
                </button>
              );
            })}
            {/* 🧹 PANEL3 (J, 19 Nov: "make me color codes … or a slider"): any colour as a visible, labelled button. */}
            <label data-swatch-any="" className="tactile relative inline-flex h-6 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border border-border px-2 text-[11px] font-medium text-fg" title="Any colour: opens a picker">
              <span aria-hidden className="inline-block size-3.5 rounded-full" style={{ background: "conic-gradient(#ff4a3d, #f2c230, #2fd27a, #22d3c0, #2f7bff, #a06bff, #ff7ab8, #ff4a3d)" }} />
              Any colour
              <input type="color" data-swatch="own" aria-label={`${c.label} any colour`} defaultValue={c.colours.outer} onChange={(e) => void pick(c, e.target.value.toLowerCase())} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
          </div>
        </div>
      )) : <div className="text-fg-muted">No live coordinators yet.</div>}
      {said ? <div data-qbar-colour-said="" className="mt-2 text-fg-muted">{said}</div> : null}
    </div>,
    document.body,
  );
}
