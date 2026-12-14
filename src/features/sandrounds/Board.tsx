"use client";
/**
 * 🎪 SANDSTAGE (J, 13 Dec 2026: "this will go into the sandbox in a better optimized grid depending on the amount of
 * questions they should all be icons that are consistent aross rounds"; "this is the only place i want to rate anything
 * else make it a floating image or infograph"): every open question as an icon, and a round without a model as a picture
 * that floats at the left, so the sandbox stays in view behind it.
 */
import * as React from "react";
import { Box, ChevronLeft, ChevronRight, Crosshair, Flame, LayoutPanelLeft, MessageCircle, Mountain, PawPrint, Puzzle, UserRound, Volume2, X, Zap } from "lucide-react";
import type { Slide } from "@/features/agents/manager";
import { aboutOf, optionsOf, rateKey, slideKind } from "@/features/agents/RoundSwap";
import { pictureUrl } from "@/features/agents/lanes";
import { SendRound } from "@/features/verdict/SendRound";
import { submitRound } from "@/features/models/deskstore";
import { chooseIn } from "@/features/hub/sandui/Questions";
import { RateRail, RAIL_W } from "@/features/rounds/RateRail";
import { rateByKey, rateKeyOf, keysTaken } from "@/features/rounds/rateKeys";
import { KIND } from "@/features/rounds/rateRules";
import { boardCols, subjectOf, wrap, type Subject } from "./rules";

const ICON: Record<Subject, React.ComponentType<{ size?: number }>> = { gun: Crosshair, person: UserRound, creature: PawPrint, power: Zap, light: Flame, sound: Volume2, land: Mountain, panel: LayoutPanelLeft, thing: Box, part: Puzzle, words: MessageCircle };
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", BG = "rgba(10,8,26,0.94)", FONT = "600 11.5px Inter, system-ui, sans-serif";
const btn: React.CSSProperties = { height: 26, minWidth: 26, padding: "0 6px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" };
const stop = { onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(), onPointerUp: (e: React.SyntheticEvent) => e.stopPropagation(), onWheel: (e: React.SyntheticEvent) => e.stopPropagation() };
export const subjectOfSlide = (s: Slide): Subject => { const o = optionsOf(s)[0]; return subjectOf(`${s.id} ${o?.model ?? ""} ${o?.glb ?? ""}`, s.title); };

/** The icons, in a grid sized by how many there are. */
export function IconGrid({ slides, on, room, onPick, style }: { slides: Slide[]; on: string | null; room: { w: number; h: number }; onPick: (s: Slide) => void; style: React.CSSProperties }) {
  const g = boardCols(slides.length, room.w - 14, room.h - 14);
  return (
    <div data-sandrounds-icons={slides.length} role="group" aria-label="Open questions" {...stop} style={{ position: "absolute", pointerEvents: "auto", zIndex: 6, padding: 6, borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, display: "grid", gridTemplateColumns: `repeat(${g.cols}, ${g.size}px)`, gap: 4, maxHeight: room.h, overflowY: "auto", ...style }}>
      {slides.map((s) => { const what = subjectOfSlide(s), I = ICON[what], k = slideKind(s); return (
        <button key={s.id} type="button" data-sandrounds-icon={what} data-id={s.id} aria-label={s.title} aria-pressed={on === s.id} title={s.title} onClick={() => onPick(s)} className="tactile" style={{ width: g.size, height: g.size, borderRadius: 8, display: "grid", placeItems: "center", cursor: "pointer", color: KIND[k]?.colour ?? "#fff", background: on === s.id ? "rgba(70,230,255,.3)" : "rgba(255,255,255,.07)", border: `1px solid ${on === s.id ? "#46e6ff" : EDGE}` }}><I size={Math.round(g.size * 0.52)} /></button>); })}
    </div>
  );
}

/** A round with no model: its picture, its options by arrows, the same rating and the same Send. */
export function PictureRound({ slide, base, box, onClose }: { slide: Slide; base: string; box: { left: number; top: number; width: number; height: number }; onClose: () => void }) {
  const opts = optionsOf(slide), [i, setI] = React.useState(0), [bad, setBad] = React.useState("");
  const o = opts[wrap(i, opts.length)], live = React.useRef({ go: (_: number) => {}, rate: (_: number) => {} });
  live.current = { go: (by) => setI((n) => wrap(n + by, opts.length)), rate: (n) => { if (o) rateByKey(rateKey(slide, o), o.key, n); } };
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if ((t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) || e.altKey || e.ctrlKey || e.metaKey || keysTaken()) return;
      const s = rateKeyOf(e), by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (s && "score" in s) live.current.rate(s.score); else if (by) live.current.go(by); else return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true);
  }, []);
  if (!o) return null;
  const src = o.picture ? (/^(https?:|data:|blob:|\/)/.test(o.picture) ? o.picture : pictureUrl(base, o.picture)) : "";
  const send = async (picks: Record<string, string[]>) => { const won = Object.values(picks).flat().join(", "); const why = slide.kind === "question" ? await chooseIn(slide, won) : await submitRound(slide.id, won, ""); return why && !/^Not/.test(why) ? `Not sent: ${why}` : why; };
  return (
    <>
      <div data-sandrounds-picture={o.key} {...stop} style={{ position: "absolute", pointerEvents: "auto", zIndex: 6, left: box.left, top: box.top, width: box.width - RAIL_W - 8, maxHeight: box.height, display: "flex", flexDirection: "column", gap: 6, padding: 8, borderRadius: 12, background: BG, border: `1px solid ${EDGE}`, color: INK, font: FONT, overflow: "auto" }}>
        <div className="flex items-center" style={{ gap: 4 }}>
          <button type="button" data-sandrounds-pic-step="-1" aria-label="The option before" style={btn} onClick={() => live.current.go(-1)}><ChevronLeft size={14} /></button>
          <b className="min-w-0 flex-1 truncate" title={o.label}>{o.label}</b><span style={{ color: DIM }}>{wrap(i, opts.length) + 1}/{opts.length}</span>
          <button type="button" data-sandrounds-pic-step="1" aria-label="The next option" style={btn} onClick={() => live.current.go(1)}><ChevronRight size={14} /></button>
          <button type="button" data-sandrounds-pic-close="" aria-label="Put it away" style={btn} onClick={onClose}><X size={14} /></button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && bad !== src ? <img src={src} alt={o.label} onError={() => setBad(src)} style={{ width: "100%", maxHeight: box.height - 120, objectFit: "contain", borderRadius: 8, background: "rgba(255,255,255,.03)" }} /> : <p style={{ margin: 0, lineHeight: "17px" }}>{o.desc || slide.title}</p>}
        {src && bad !== src && o.desc ? <p style={{ margin: 0, color: DIM, lineHeight: "15px", maxHeight: 45, overflow: "auto" }}>{o.desc}</p> : null}
        <SendRound id={slide.id} title={slide.title} several={slide.kind === "round" || slide.d.multi !== false} onPicks={send} />
      </div>
      <RateRail key={`${slide.id}:${o.key}`} question={rateKey(slide, o)} option={o.key} label={o.label} desc={o.desc} kind={slideKind(slide)} about={aboutOf(slide)} style={{ zIndex: 6, top: box.top, height: Math.min(box.height, 420), left: box.left + box.width - RAIL_W, right: "auto" }} />
    </>
  );
}
