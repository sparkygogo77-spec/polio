"use client";
/**
 * 🔀 STARTSWAP line 4 (J, 7 Dec 2026: "i want all the boxes from the builder that extend as information not to be that
 * black text on white box and insted make it look the same as the area it came from so it matches the builder and
 * doesnt feel retro"): one shared hover box in place of the browser's own `title` tooltip.
 *
 * It wears the ground of the part it opens from: the first ancestor with a colour of its own (the pane's dark fill, the
 * C-Panel's band), made opaque, with that part's edge and the Builder's white words with their dark edge. It is drawn
 * on the page's top layer (a portal, fixed) so no scrolling row or clipped pane cuts it off, and never takes the pointer.
 *
 * Use: `<InfoTip words="…"><button …/></InfoTip>`, or `useInfoTip(words)` for an element that cannot be wrapped (spread
 * its `host` props on it and put its `tip` anywhere). `aria-label` stays on the control for screen readers.
 */
import * as React from "react";
import { createPortal } from "react-dom";

export const TIP_INK = "#f6f1ff";
export const TIP_EDGE = "0 1px 2px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.7)";
/** The ground when nothing round the part has one: the C-Panel's own dark. */
export const TIP_GROUND = "rgb(12, 10, 24)";

const see = (c: string) => !!c && c !== "transparent" && !/rgba\([^)]*,\s*0\s*\)$/.test(c);
const alpha = (c: string) => { const m = /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)/.exec(c); return m ? Number(m[1]) : 1; };
/** "rgba(10, 20, 30, .4)" → "rgb(10, 20, 30)": the part's colour, solid, so the words read on it. */
export const solid = (c: string) => { const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(c); return m ? `rgb(${Math.round(+m[1]!)}, ${Math.round(+m[2]!)}, ${Math.round(+m[3]!)})` : c; };

/** The look of the part under `el`: its nearest coloured ground and edge. */
export function lookOf(el: Element | null): { ground: string; edge: string } {
  let ground = "", edge = "";
  for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
    const s = getComputedStyle(at);
    if (!edge && parseFloat(s.borderTopWidth) > 0 && see(s.borderTopColor)) edge = s.borderTopColor;
    /* a see-through tint over something else is not the area's colour: keep looking under it */
    if (see(s.backgroundColor) && alpha(s.backgroundColor) >= 0.6) { ground = s.backgroundColor; break; }
    /* a fill drawn as its own layer (a chat pane's `data-pane-fill`) */
    const fill = at.querySelector(":scope > [data-pane-fill]");
    if (fill && see(getComputedStyle(fill).backgroundColor)) { ground = getComputedStyle(fill).backgroundColor; break; }
  }
  return { ground: ground ? solid(ground) : TIP_GROUND, edge: edge || "rgba(255,255,255,.26)" };
}

type Shown = { x: number; y: number; below: boolean; ground: string; edge: string };

export function useInfoTip(words: React.ReactNode, o: { ground?: string; edge?: string } = {}) {
  const [shown, setShown] = React.useState<Shown | null>(null);
  const timer = React.useRef<number | null>(null);
  const show = (el: Element) => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = el.getBoundingClientRect(), look = lookOf(el);
      const below = r.top < 90;
      setShown({ x: Math.min(Math.max(8, r.left + r.width / 2), window.innerWidth - 8), y: below ? r.bottom + 6 : r.top - 6, below, ground: o.ground ?? look.ground, edge: o.edge ?? look.edge });
    }, 250);
  };
  const hide = () => { if (timer.current) window.clearTimeout(timer.current); timer.current = null; setShown(null); };
  React.useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const host = {
    onMouseEnter: (e: React.MouseEvent) => show(e.currentTarget),
    onMouseLeave: hide,
    onFocus: (e: React.FocusEvent) => show(e.currentTarget),
    onBlur: hide,
  };
  const tip = shown && words && typeof document !== "undefined" ? createPortal(
    <div role="tooltip" data-info-tip="" data-tip-ground={shown.ground}
      style={{ position: "fixed", left: shown.x, top: shown.y, transform: `translate(-50%, ${shown.below ? "0" : "-100%"})`, zIndex: 2147483000, pointerEvents: "none",
        maxWidth: 300, padding: "6px 9px", borderRadius: 8, background: shown.ground, border: `1px solid ${shown.edge}`, boxShadow: `0 4px 14px rgba(0,0,0,.55), 0 0 6px ${shown.edge}55`,
        color: TIP_INK, textShadow: TIP_EDGE, font: "600 11.5px/1.4 system-ui, sans-serif", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
      {words}
    </div>, document.body) : null;
  return { host, tip, shown: !!shown };
}

/** Wraps one element: its hover and focus open the box. */
export function InfoTip({ words, ground, edge, children }: { words: React.ReactNode; ground?: string; edge?: string; children: React.ReactElement<React.HTMLAttributes<HTMLElement>> }) {
  const { host, tip } = useInfoTip(words, { ground, edge });
  const p = children.props;
  const child = React.cloneElement(children, {
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => { p.onMouseEnter?.(e); host.onMouseEnter(e); },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => { p.onMouseLeave?.(e); host.onMouseLeave(); },
    onFocus: (e: React.FocusEvent<HTMLElement>) => { p.onFocus?.(e); host.onFocus(e); },
    onBlur: (e: React.FocusEvent<HTMLElement>) => { p.onBlur?.(e); host.onBlur(); },
  });
  return <>{child}{tip}</>;
}
