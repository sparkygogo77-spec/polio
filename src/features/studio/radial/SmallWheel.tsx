"use client";
/**
 * 📝 NOTELINE (J, 11 Dec 2026: "stil dont have my right click wheel menu instead of another side panel"): the right-click
 * wheel for anything that is not a part on the board: one ring of keys round the pointer, in the part wheel's own pieces
 * and blue. A key acts, opens its few controls in a small tag beside the ring, or turns the ring into its own keys; the
 * middle goes back one step, then closes.
 *
 * Used by the C-Panel's words, notes and line (`agents/panel/fontboard/LookMenu.tsx`) and by Mark up's keys (`MarkWheel.tsx`).
 */
import * as React from "react";
import { ChevronLeft, X, type LucideIcon } from "lucide-react";
import { middleOf, piece, TURN, type Rings } from "../menuGeometry";
import { Ring } from "./ring";
import { BLUE_FACE, BLUE_RIM, frameStyle, placePopup } from "./popupPlace";

export interface WheelKey {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Does it and closes the wheel. */ act?: () => void;
  /** Its controls, in a tag beside the ring. */ panel?: () => React.ReactNode;
  /** Its own keys: the ring turns into them. */ keys?: WheelKey[];
}

const RINGS: Rings = { hole: 32, mid: 70, reach: 116 };
const TAG_W = 272;
const HUE = 205;

/** Where the ring's middle goes: at the pointer, whole inside the window. */
export function wheelSpot(p: { x: number; y: number }, win: { w: number; h: number }, reach = RINGS.reach): { x: number; y: number } {
  const keep = (v: number, size: number) => (size < 2 * (reach + 8) ? size / 2 : Math.max(reach + 8, Math.min(size - reach - 8, v)));
  return { x: Math.round(keep(p.x, win.w)), y: Math.round(keep(p.y, win.h)) };
}

export function SmallWheel({ at, keys, title, onClose, className, ...rest }: { at: { x: number; y: number }; keys: WheelKey[]; title: string; onClose: () => void; className?: string } & Record<`data-${string}`, string | undefined>) {
  const me = React.useRef<HTMLDivElement>(null);
  const tag = React.useRef<HTMLDivElement>(null);
  const [path, setPath] = React.useState<string[]>([]);
  const [open, setOpen] = React.useState<string | null>(null);
  const spot = React.useMemo(() => wheelSpot(at, { w: window.innerWidth, h: window.innerHeight }), [at]);
  const ring = path.reduce<WheelKey[]>((ks, id) => ks.find((k) => k.id === id)?.keys ?? ks, keys);
  const i = ring.findIndex((k) => k.id === open), shown = i >= 0 ? ring[i]! : null;
  const n = ring.length;
  const close = React.useRef(onClose); close.current = onClose;
  const back = () => { if (open) setOpen(null); else if (path.length) setPath((p) => p.slice(0, -1)); else onClose(); };
  React.useEffect(() => {
    const down = (e: PointerEvent) => { if (me.current && !me.current.contains(e.target as Node)) close.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); } };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, []);
  /* The tag stands beside the ring, on the side of its key; placed again when it grows. */
  const [place, setPlace] = React.useState<{ x: number; y: number } | null>(null);
  React.useLayoutEffect(() => {
    const el = tag.current;
    if (!el || i < 0) { setPlace(null); return; }
    const put = () => setPlace((was) => { const p = placePopup({ cx: spot.x, cy: spot.y, reach: RINGS.reach, top: spot.y - RINGS.reach }, TURN(i / n), el.offsetWidth, el.offsetHeight, window.innerWidth, window.innerHeight); return was && was.x === p.x && was.y === p.y ? was : { x: p.x, y: p.y }; });
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    return () => ro.disconnect();
  }, [i, n, spot, open]);
  const pieces = ring.map((k, j) => {
    const from = (j - 0.5) / n + 1, to = (j + 0.5) / n + 1;
    return {
      id: k.id, label: k.label, icon: k.icon, hue: HUE, on: open === k.id,
      d: piece(from, to, RINGS.hole, RINGS.reach, "round", RINGS), at: middleOf(from, to, RINGS.hole, RINGS.reach, "round", RINGS),
      onPick: () => {
        if (k.act) { onClose(); k.act(); return; }
        if (k.keys) { setOpen(null); setPath((p) => [...p, k.id]); return; }
        setOpen((o) => (o === k.id ? null : k.id));
      },
    };
  });
  const top = !open && !path.length;
  return (
    <div ref={me} {...rest} data-small-wheel={[...path, open].filter(Boolean).join("/")} role="dialog" aria-label={title} className={className} onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: spot.x - RINGS.reach, top: spot.y - RINGS.reach, width: 2 * RINGS.reach, height: 2 * RINGS.reach, pointerEvents: "none", zIndex: 2147483000, font: "12px system-ui, sans-serif" }}>
      <div style={{ position: "absolute", left: RINGS.reach, top: RINGS.reach, filter: "drop-shadow(0 10px 18px rgba(0,0,0,.55))" }}>
        <Ring key={path.join("/")} pieces={pieces} spin={0} shape="round" />
        <button type="button" data-small-wheel-middle="" aria-label={top ? "Close the wheel" : "Back"} title={top ? title : "Back"} onClick={back}
          style={{ pointerEvents: "auto", position: "absolute", left: -19, top: -19, width: 38, height: 38, borderRadius: 99, display: "grid", placeItems: "center", color: "#fff", background: "oklch(0.2 0.05 225)", border: `2px solid ${BLUE_RIM}`, outline: `1px solid ${BLUE_FACE}`, cursor: "pointer" }}>
          {top ? <X size={16} /> : <ChevronLeft size={18} />}
        </button>
      </div>
      {shown?.panel ? (
        <div ref={tag} data-small-wheel-tag={shown.id} role="group" aria-label={shown.label}
          style={{ ...frameStyle("main", TAG_W), boxSizing: "border-box", pointerEvents: "auto", position: "fixed", left: place?.x ?? 0, top: place?.y ?? 0, visibility: place ? "visible" : "hidden", maxHeight: "calc(100vh - 16px)", overflowY: "auto" }}>
          <b style={{ display: "block", padding: "7px 0 6px", fontSize: 12 }}>{shown.label}</b>
          {shown.panel()}
        </div>
      ) : null}
    </div>
  );
}
