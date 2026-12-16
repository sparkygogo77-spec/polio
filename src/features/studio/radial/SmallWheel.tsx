"use client";
/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "i want the original wheel i had, the 4 quadrant wheel with another wheel as options within
 * those options … with the delete button maybe becoming the crosshair button? with its options opening after pressing it";
 * "I want my settings built into the wheel cleverly"): the right-click wheel for anything that is not a part on the board.
 *
 * Three quadrants of keys round the click and one left empty (`wheelLayout.ts` says which). A key acts, or turns the wheel into
 * its own options (green), or opens its controls in the empty quadrant, so they stand in the wheel, by the hand. A key with a
 * `dial` is a setting itself: scroll over it, or (with no controls of its own) press and drag along it. The middle goes back one
 * step, then closes.
 *
 * Used by the C-Panel's words, notes and line (`agents/panel/fontboard/LookMenu.tsx`), Mark up's keys (`MarkWheel.tsx`) and the
 * sandbox (`hub/sandui/SandWheel.tsx`). 📝 NOTELINE's ring of equal keys (11 Dec) stood here before.
 */
import * as React from "react";
import { ChevronLeft, X, type LucideIcon } from "lucide-react";
import { arcPath, EDGE, joinFor, middleOf, onCircle, piece, ROUND, SWELL, type Rings } from "../menuGeometry";
import { face, rim } from "./ring";
import { BLUE_FACE, BLUE_RIM, frameStyle } from "./popupPlace";
import { alongSlice, firstWheel, insideWheel, offSpot, plateOff, shareOf, valueAt, type Box, type Slice } from "./wheelLayout";
import { useWheelSet, wheelLook, type WheelLook } from "./wheelLooks";
import { useStudio } from "../board/store";

/** A setting a slice holds: its value in words, and what a scroll does. With a range, the slice shows it as an arc. */
export interface WheelDial {
  word: string;
  /** One notch, up (1) or down (-1). */ turn: (by: 1 | -1) => void;
  range?: { value: number; min: number; max: number; step: number; set: (v: number) => void };
}
export interface WheelKey {
  id: string;
  label: string;
  icon: LucideIcon;
  title?: string;
  /** Has the whole quadrant beside the empty one. */ whole?: boolean;
  /** A small key: the band by the middle. */ inner?: boolean;
  /** Does it and closes the wheel. */ act?: () => void;
  /** Its act leaves the wheel open. */ stay?: boolean;
  /** Its controls, in the empty quadrant. */ panel?: () => React.ReactNode;
  /** Its own options: the wheel inside. */ keys?: WheelKey[];
  dial?: WheelDial;
  /** A colour the slice shows as a dot. */ swatch?: string;
}
/** A setting with a range, as a dial. */
export function rangeDial(value: number, [min, max]: readonly [number, number], step: number, set: (v: number) => void, word: string): WheelDial {
  const notch = Math.max(step, (max - min) / 40);
  return { word, turn: (by) => set(valueAt(shareOf(value + by * notch, min, max), min, max, step)), range: { value, min, max, step, set } };
}

const TAG_W = 272;
const HUE = { first: 205, inside: 152 };
/* Colour for each quarter: the crosshair keeps the red Delete had. */
const QUAD_HUE = [205, 330, 62, 278], CROSS_HUE = 22;
const AROUND = { gap: 7, thick: 62 };

interface Skin { fill: string; rim: string; ink: string; line?: boolean }
function skinOf(look: WheelLook, s: Slice, inside: boolean, lit: boolean, cross = false): Skin {
  const hue = look.face === "quads" ? (cross ? CROSS_HUE : QUAD_HUE[s.quad]!) : look.face === "molten" ? (inside ? 62 : 32) : inside ? HUE.inside : HUE.first;
  if (look.face === "glass") return { fill: `oklch(${lit ? 0.34 : 0.2} ${lit ? 0.09 : 0.035} ${hue} / .93)`, rim: `oklch(${lit ? 0.82 : 0.62} 0.15 ${hue})`, ink: "#fff" };
  if (look.face === "line") return { fill: `oklch(0.14 0.02 ${hue} / ${lit ? 0.96 : 0.82})`, rim: `oklch(${lit ? 0.9 : 0.72} 0.15 ${hue})`, ink: `oklch(${lit ? 0.98 : 0.86} 0.1 ${hue})`, line: true };
  if (look.face === "molten") return { fill: `oklch(${lit ? 0.62 : 0.4} ${lit ? 0.2 : 0.15} ${hue})`, rim: `oklch(${lit ? 0.88 : 0.74} 0.17 ${hue + 28})`, ink: "#fff" };
  return { fill: face(hue, lit), rim: rim(hue, lit), ink: "#fff" };
}

/** ⭐ RATEPANEL (J, 15 Dec, note 14: "the right click menu needs to open up decently further away in the direction its in"): how far the wheel stands off what was right-clicked (was 12). */
export const WHEEL_GAP = 44;

export function SmallWheel({ at, about, keys, title, onClose, className, head, ...rest }: {
  at: { x: number; y: number }; /** the thing on the screen: the wheel stands off it */ about?: Box; keys: WheelKey[]; title: string; onClose: () => void; className?: string;
  /** What the wheel is about, in the empty quadrant until a setting opens there. */ head?: React.ReactNode;
} & Record<`data-${string}`, string | undefined>) {
  const me = React.useRef<HTMLDivElement>(null);
  const tag = React.useRef<HTMLDivElement>(null);
  const [worn] = React.useState(wheelLook), shapeSet = useStudio((s) => s.menuShape), lock = useWheelSet((s) => s.lock);
  const look = React.useMemo(() => ({ ...worn, shape: shapeSet }), [worn, shapeSet]);
  const [path, setPath] = React.useState<string[]>([]);
  const [open, setOpen] = React.useState<string | null>(null);
  const [hot, setHot] = React.useState<string | null>(null);
  const around = look.inside === "around";
  const reach = around ? look.reach + AROUND.gap + AROUND.thick : look.reach;
  const { x: ax, y: ay } = at;
  const { x: tx, y: ty, w: tw, h: th } = about ?? { x: ax - 12, y: ay - 12, w: 24, h: 24 };
  const thing = React.useMemo(() => ({ x: tx, y: ty, w: tw, h: th }), [tx, ty, tw, th]);
  const { spot, empty } = React.useMemo(() => offSpot(thing, { w: window.innerWidth, h: window.innerHeight }, reach, lock, WHEEL_GAP), [thing, reach, lock]);
  const rings: Rings = React.useMemo(() => ({ hole: look.hole, mid: look.mid, reach: look.reach }), [look]);
  const far: Rings = React.useMemo(() => ({ hole: look.reach + AROUND.gap, mid: reach, reach }), [look, reach]);

  const ringAt = (p: string[]) => p.reduce<WheelKey[]>((ks, id) => ks.find((k) => k.id === id)?.keys ?? ks, keys);
  const ring = ringAt(path);
  const shown = ring.find((k) => k.id === open) ?? null;
  const top = !open && !path.length;
  const back = () => { if (open) setOpen(null); else if (path.length) setPath((p) => p.slice(0, -1)); else onClose(); };
  const pick = (k: WheelKey, level: number) => {
    if (k.act) { if (!k.stay) onClose(); k.act(); return; }
    if (k.keys) { setOpen(null); setPath((p) => [...p.slice(0, level), k.id]); return; }
    if (k.panel) { setPath((p) => p.slice(0, level)); setOpen((o) => (o === k.id ? null : k.id)); }
  };

  const draw = (ks: WheelKey[], slices: Slice[], rg: Rings, inside: boolean, level: number) => slices.map((s) => {
    const k = ks.find((x) => x.id === s.id)!;
    const rIn = s.band === "outer" ? rg.mid : rg.hole, rOut = s.band === "inner" ? rg.mid : ("edge" as const);
    const shape = inside && around ? "round" : look.shape;
    return { k, s, level, inside, shape, d: piece(s.from, s.to, rIn, rOut, shape, rg), at: middleOf(s.from, s.to, rIn, rOut, shape, rg, s.band === "whole" ? 0.56 : k.dial ? 0.42 : 0.5), edge: rOut === "edge" ? rg.reach : rg.mid, small: s.band === "inner" };
  });
  const layers = around
    ? [...draw(keys, firstWheel(keys, empty), rings, false, 0), ...(path.length ? draw(ring, insideWheel(ring.map((k) => k.id), empty), far, true, path.length) : [])]
    : path.length ? draw(ring, insideWheel(ring.map((k) => k.id), empty), rings, true, path.length) : draw(keys, firstWheel(keys, empty), rings, false, 0);
  const live = React.useRef(layers); live.current = layers;
  const close = React.useRef(onClose); close.current = onClose;

  React.useEffect(() => {
    const down = (e: PointerEvent) => { if (me.current && !me.current.contains(e.target as Node)) close.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); } };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, []);

  /* Scroll over a setting's slice changes it: one notch at a time, small touchpad moves adding up. Not passive, so nothing under it scrolls. */
  React.useEffect(() => {
    const el = me.current;
    if (!el) return;
    let sum = 0;
    const wheel = (e: WheelEvent) => {
      const id = (e.target as Element).closest?.("[data-shard]")?.getAttribute("data-shard");
      if (!id) return;
      e.preventDefault(); e.stopPropagation();
      const dial = live.current.find((l) => l.k.id === id)?.k.dial;
      if (!dial) return;
      sum += e.deltaY;
      if (Math.abs(sum) < (e.deltaMode === 1 ? 1 : 50)) return;
      const by = sum > 0 ? -1 : 1; sum = 0;
      dial.turn(by);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  /* Press and drag along a slice that is only a dial. */
  const drag = (e: React.PointerEvent, s: Slice, r: NonNullable<WheelDial["range"]>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const put = (x: number, y: number) => r.set(valueAt(alongSlice(x - spot.x, y - spot.y, s.from, s.to), r.min, r.max, r.step));
    put(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => put(ev.clientX, ev.clientY);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };

  /* 🎡 PARTWHEEL: what he clicked is in the empty quadrant, so controls too big for a slice stand outside, clear of both. */
  const [place, setPlace] = React.useState<{ x: number; y: number; maxH: number; inWheel: boolean } | null>(null);
  React.useLayoutEffect(() => {
    const el = tag.current;
    if (!el || !open) { setPlace(null); return; }
    const put = () => setPlace((was) => {
      const win = { w: window.innerWidth, h: window.innerHeight }, h = el.scrollHeight + 4;
      const p = { ...plateOff(thing, spot, reach, TAG_W, h, win), inWheel: false };
      return was && was.x === p.x && was.y === p.y && was.maxH === p.maxH && was.inWheel === p.inWheel ? was : p;
    });
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [open, thing, spot, reach]);

  const right = empty < 2, down = empty === 1 || empty === 2;
  /* The plate's corner at the middle is cut round, so the middle button has its own space. */
  const bite = place?.inWheel ? `radial-gradient(circle at ${right ? "-9px" : "calc(100% + 9px)"} ${down ? "-9px" : "calc(100% + 9px)"}, transparent 28px, #000 29px)` : undefined;
  const lead = layers.find((l) => l.k.id === hot && l.k.dial?.range) ?? layers.find((l) => l.k.dial?.range);
  return (
    <div ref={me} {...rest} data-small-wheel={[...path, open].filter(Boolean).join("/")} data-wheel-look={look.id} data-wheel-empty={empty} role="dialog" aria-label={title} className={className} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      style={{ position: "fixed", left: spot.x - reach, top: spot.y - reach, width: 2 * reach, height: 2 * reach, pointerEvents: "none", zIndex: 2147483000, font: "12px system-ui, sans-serif" }}>
      <div style={{ position: "absolute", left: reach, top: reach, filter: "drop-shadow(0 8px 14px rgba(0,0,0,.55))" }}>
        <svg width={1} height={1} className="pointer-events-none absolute left-0 top-0 overflow-visible">
          {layers.map(({ k, s, d, at: [mx, my], level, inside, shape, edge, small }) => {
            const on = open === k.id || path[level] === k.id, lit = hot === k.id || on;
            const skin = skinOf(look, s, inside, lit, !!k.whole);
            const w = skin.line ? 2 * ROUND - 4 : 2 * (ROUND + (lit ? SWELL : 0));
            const petal = look.face === "petals";
            const [px, py] = petal ? onCircle((s.from + s.to) / 2, Math.hypot(mx, my)) : [mx, my];
            const pr = small ? 17 : Math.min(33, Math.PI * Math.hypot(mx, my) * (s.to - s.from) - 2);
            const shapeOf = petal ? { d: `M ${px - pr} ${py} a ${pr} ${pr} 0 1 0 ${2 * pr} 0 a ${pr} ${pr} 0 1 0 ${-2 * pr} 0 Z` } : { d };
            const join = joinFor(shape), r = k.dial?.range, only = !!r && !k.panel && !k.act && !k.keys;
            const share = r ? shareOf(r.value, r.min, r.max) : 0;
            const pad = 0.1 * (s.to - s.from), a0 = s.from + pad, a1 = s.to - pad;
            const Icon = k.icon, faded = !!open && !on;
            return (
              <g key={`${level}/${k.id}`} style={{ filter: faded ? "brightness(.62)" : undefined, transition: "filter 130ms" }}>
                <path role="button" tabIndex={0} aria-label={k.label} aria-pressed={on} data-shard={k.id} data-shard-band={s.band} {...shapeOf}
                  onClick={() => pick(k, level)} onPointerDown={only ? (e) => drag(e, s, r!) : undefined}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(k, level); }
                    if (k.dial && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); k.dial.turn(e.key === "ArrowUp" ? 1 : -1); }
                  }}
                  onPointerEnter={() => setHot(k.id)} onPointerLeave={() => setHot((h) => (h === k.id ? null : h))}
                  className="pointer-events-auto outline-none" fill={skin.rim} stroke={skin.rim} strokeWidth={(petal ? 2 : w) + EDGE * 2} strokeLinejoin={join} strokeMiterlimit={2}
                  style={{ cursor: only ? "grab" : "pointer", transition: "stroke-width 130ms ease-out, fill 130ms, stroke 130ms" }}>
                  <title>{k.title ?? (k.dial ? `${k.label}: ${k.dial.word}. Scroll to change it` : k.label)}</title>
                </path>
                <path {...shapeOf} className="pointer-events-none" fill={skin.fill} stroke={skin.fill} strokeWidth={petal ? 0 : w} strokeLinejoin={join} strokeMiterlimit={2} style={{ transition: "stroke-width 130ms ease-out, fill 130ms, stroke 130ms" }} />
                {r && !petal && shape === "round" ? (
                  <g className="pointer-events-none">
                    <path d={arcPath(a0, a1, edge - 8, edge - 4)} fill="rgba(0,0,0,.42)" />
                    <path data-shard-arc={k.id} d={arcPath(a0, a0 + Math.max(0.0015, (a1 - a0) * share), edge - 8, edge - 4)} fill="#fff" />
                  </g>
                ) : null}
                <foreignObject x={px - 42} y={py - 24} width={84} height={48} className="pointer-events-none overflow-visible">
                  <div style={{ width: 84, height: 48, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: k.dial ? 1 : 2, color: skin.ink, textAlign: "center", lineHeight: 1.1 }}>
                    <span style={{ position: "relative", display: "inline-flex" }}><Icon size={small ? 16 : k.dial ? 15 : 18} strokeWidth={2} />{k.swatch ? <i aria-hidden style={{ position: "absolute", right: -7, bottom: -3, width: 9, height: 9, borderRadius: 9, background: k.swatch, border: "1.5px solid #04121c" }} /> : null}</span>
                    {small || !look.words ? null : <span style={{ fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{k.label}</span>}
                    {small || !k.dial ? null : <span data-shard-word={k.id} style={{ fontSize: 10, fontWeight: 600, opacity: 0.92, maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{k.dial.word}</span>}
                  </div>
                </foreignObject>
              </g>
            );
          })}
          {look.rim && lead?.k.dial?.range ? (() => {
            const r = lead.k.dial!.range!, from = empty / 4 + 0.262, to = empty / 4 + 0.988, R = look.reach + 6;
            return <g data-wheel-rim={lead.k.id} className="pointer-events-none"><path d={arcPath(from, to, R, R + 5)} fill="rgba(0,0,0,.6)" /><path d={arcPath(from, from + (to - from) * Math.max(0.004, shareOf(r.value, r.min, r.max)), R, R + 5)} fill="oklch(0.86 0.15 88)" /></g>;
          })() : null}
        </svg>
        <button type="button" data-small-wheel-middle="" aria-label={top ? "Close the wheel" : "Back"} title={top ? title : "Back"} onClick={back}
          style={{ pointerEvents: "auto", position: "absolute", left: -17, top: -17, width: 34, height: 34, borderRadius: 99, display: "grid", placeItems: "center", color: "#fff", background: "oklch(0.2 0.05 225)", border: `2px solid ${BLUE_RIM}`, outline: `1px solid ${BLUE_FACE}`, cursor: "pointer" }}>
          {top ? <X size={16} /> : <ChevronLeft size={18} />}
        </button>
      </div>
      {/* What is under the hand, in the empty quadrant: the sandbox's thing, and the name of a small key. */}
      {!open && (head || hot) ? (
        <div data-small-wheel-head="" style={{ pointerEvents: "none", position: "absolute", display: "flex", flexDirection: "column", gap: 4, alignItems: right ? "flex-end" : "flex-start", width: 190, [right ? "right" : "left"]: 2 * reach + 8, [down ? "bottom" : "top"]: reach + 8 }}>
          {head ? <div style={{ ...frameStyle("main", 190), boxSizing: "border-box", width: "max-content", maxWidth: 190, pointerEvents: "auto", padding: "5px 8px" }}>{head}</div> : null}
          {layers.some((l) => l.k.id === hot && l.small) ? <span data-small-wheel-name="" style={{ background: "rgba(4,10,18,.94)", color: "#fff", borderRadius: 6, padding: "3px 8px", fontWeight: 700, whiteSpace: "nowrap" }}>{layers.find((l) => l.k.id === hot)!.k.label}</span> : null}
        </div>
      ) : null}
      {shown?.panel ? (
        <div ref={tag} data-small-wheel-tag={shown.id} data-in-wheel={place?.inWheel ? "" : undefined} role="group" aria-label={shown.label}
          style={{ ...frameStyle("main", TAG_W), boxSizing: "border-box", pointerEvents: "auto", position: "fixed", left: place?.x ?? 0, top: place?.y ?? 0, visibility: place ? "visible" : "hidden", maxHeight: place?.maxH ?? "calc(100vh - 16px)", overflowY: "auto", scrollbarWidth: "none", maskImage: bite, WebkitMaskImage: bite }}>
          <div style={{ paddingBottom: place?.inWheel && !down ? 24 : 0 }}>
            <b style={{ display: "block", padding: "7px 0 6px", fontSize: 12, textAlign: place?.inWheel && right && down ? "right" : "left" }}>{shown.label}</b>
            {shown.panel()}
          </div>
        </div>
      ) : null}
    </div>
  );
}
