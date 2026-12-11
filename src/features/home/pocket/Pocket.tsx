"use client";
/**
 * 🏠 HOMEHUB5 (J, 11 Dec 2026: "allowing me to put settings into buttons from now on, take interfaces you create and
 * make them buttons or anything a button and i customize the icon of the button to hide the interface and i place it
 * somwherre and it opens in that place from then on").
 *
 * Any interface wrapped in a Pocket can be folded into one round button: the fold key sits in its corner. Folded, the
 * interface is hidden and its button stands where J drags it (kept in this browser); a press opens the interface next
 * to the button, in that place, every time; a second press puts it away. The open panel has the icon choice and Unfold
 * (the interface goes back where it was). Wrap an interface: `<Pocket id="helper" name="Polio Helper">…</Pocket>`.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { clampTo } from "./pocketPlace";
import { Archive, Bell, Bot, Box, Cog, Flame, Heart, Lamp, Minimize2, RefreshCw, Star, Wrench, X, Zap } from "lucide-react";

const SANS = "Inter, system-ui, sans-serif";
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
export const POCKETS_KEY = "polio.pockets";

export const POCKET_ICONS = { cog: Cog, wrench: Wrench, refresh: RefreshCw, bot: Bot, box: Box, lamp: Lamp, flame: Flame, zap: Zap, star: Star, heart: Heart, bell: Bell, archive: Archive } as const;
export type PocketIcon = keyof typeof POCKET_ICONS;
export type PocketState = { folded: boolean; icon: PocketIcon; x: number; y: number };

const read = (): Record<string, PocketState> => { try { const v = JSON.parse(localStorage.getItem(POCKETS_KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
export const usePockets = create<{ all: Record<string, PocketState>; open: string | null }>()(() => ({ all: typeof window === "undefined" ? {} : read(), open: null }));
export function setPocket(id: string, patch: Partial<PocketState>, base: PocketState) {
  const all = { ...usePockets.getState().all, [id]: { ...base, ...usePockets.getState().all[id], ...patch } };
  usePockets.setState({ all });
  try { localStorage.setItem(POCKETS_KEY, JSON.stringify(all)); } catch { /* this visit only */ }
}

export function Pocket({ id, name, icon = "cog", children }: { id: string; name: string; icon?: PocketIcon; children: React.ReactNode }) {
  const here = React.useRef<HTMLDivElement>(null);
  const st = usePockets((s) => s.all[id]);
  const open = usePockets((s) => s.open === id);
  const [mounted, setMounted] = React.useState(false);
  const [, redraw] = React.useState(0);
  React.useEffect(() => { setMounted(true); const r = () => redraw((n) => n + 1); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);
  const base: PocketState = { folded: false, icon, x: 0, y: 0 };
  const fold = () => {
    const r = here.current?.getBoundingClientRect();
    setPocket(id, { folded: true, ...(st?.x || st?.y ? {} : clampTo((r?.right ?? 200) - 44, r?.top ?? 60, window.innerWidth, window.innerHeight)) }, base);
    usePockets.setState({ open: null });
  };
  if (!st?.folded) {
    return (
      <div ref={here} data-pocket={id} style={{ position: "relative" }} className="pocket-host">
        <style>{".pocket-host:hover>[data-pocket-fold],[data-pocket-fold]:focus-visible{opacity:1!important}"}</style>
        {children}
        <button type="button" data-pocket-fold={id} aria-label={`Fold ${name} into a button`} title={`Fold ${name} into a button you place anywhere`} onClick={fold}
          style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: 9, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.92)", color: DIM, display: "grid", placeItems: "center", padding: 0, cursor: "pointer", opacity: 0.35, transition: "opacity 120ms ease" }}>
          <Minimize2 size={10} />
        </button>
      </div>
    );
  }
  if (!mounted) return null;
  const Icon = POCKET_ICONS[st.icon] ?? Cog;
  const at = clampTo(st.x, st.y, window.innerWidth, window.innerHeight);
  const drag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = { x: e.clientX, y: e.clientY, bx: at.x, by: at.y };
    let moved = false;
    const btn = e.currentTarget;
    btn.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      const p = clampTo(start.bx + dx, start.by + dy, window.innerWidth, window.innerHeight);
      btn.style.left = `${p.x}px`; btn.style.top = `${p.y}px`;
    };
    const up = (ev: PointerEvent) => {
      btn.removeEventListener("pointermove", move); btn.removeEventListener("pointerup", up);
      if (moved) setPocket(id, clampTo(start.bx + ev.clientX - start.x, start.by + ev.clientY - start.y, window.innerWidth, window.innerHeight), base);
      else usePockets.setState({ open: open ? null : id });
    };
    btn.addEventListener("pointermove", move); btn.addEventListener("pointerup", up);
  };
  /* The panel opens beside the button, on the side with room. */
  const right = at.x > window.innerWidth / 2, below = at.y < window.innerHeight / 2;
  const panel: React.CSSProperties = { position: "fixed", zIndex: 81, maxWidth: Math.min(560, window.innerWidth - 16), ...(right ? { right: window.innerWidth - at.x - 40 } : { left: at.x }), ...(below ? { top: at.y + 46 } : { bottom: window.innerHeight - at.y + 6 }) };
  return createPortal(
    <>
      <button type="button" data-pocket-button={id} aria-label={name} aria-expanded={open} title={`${name} · press to open, drag to move`} onPointerDown={drag}
        style={{ position: "fixed", left: at.x, top: at.y, zIndex: 82, width: 40, height: 40, borderRadius: 20, border: `1px solid ${open ? "#ffcf6a" : EDGE}`, background: "rgba(14,10,30,0.95)", color: open ? "#ffcf6a" : INK, display: "grid", placeItems: "center", padding: 0, cursor: "pointer", touchAction: "none", boxShadow: "0 4px 14px rgba(0,0,0,0.45)" }}>
        <Icon size={18} />
      </button>
      {open ? (
        <div data-pocket-panel={id} style={{ ...panel, display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(12,9,26,0.97)", boxShadow: "0 10px 30px rgba(0,0,0,0.5)", fontFamily: SANS }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: INK, font: `700 12px ${SANS}`, marginRight: 4 }}>{name}</span>
            <span data-pocket-icons="" style={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              {(Object.keys(POCKET_ICONS) as PocketIcon[]).map((k) => { const I = POCKET_ICONS[k]; return (
                <button key={k} type="button" data-pocket-icon={k} aria-pressed={st.icon === k} title={`Use this icon for ${name}`} onClick={() => setPocket(id, { icon: k }, base)}
                  style={{ width: 22, height: 22, borderRadius: 6, border: `1px solid ${st.icon === k ? "#ffcf6a" : "transparent"}`, background: "transparent", color: st.icon === k ? "#ffcf6a" : DIM, display: "grid", placeItems: "center", padding: 0, cursor: "pointer" }}><I size={12} /></button>
              ); })}
            </span>
            <button type="button" data-pocket-unfold={id} title={`Put ${name} back where it was`} onClick={() => { setPocket(id, { folded: false }, base); usePockets.setState({ open: null }); }}
              style={{ marginLeft: "auto", height: 22, padding: "0 8px", borderRadius: 6, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `600 11px ${SANS}`, cursor: "pointer" }}>Unfold</button>
            <button type="button" aria-label="Close" onClick={() => usePockets.setState({ open: null })} style={{ width: 22, height: 22, borderRadius: 6, border: "none", background: "transparent", color: DIM, display: "grid", placeItems: "center", padding: 0, cursor: "pointer" }}><X size={13} /></button>
          </div>
          {children}
        </div>
      ) : null}
    </>,
    document.body,
  );
}
