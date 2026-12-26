"use client";
/**
 * 🎪 SANDSTAGE (J, 13 Dec 2026: "this will go into the sandbox in a better optimized grid depending on the amount of
 * questions they should all be icons that are consistent aross rounds"; "this is the only place i want to rate anything
 * else make it a floating image or infograph"): every open question as an icon, and a round without a model as a picture
 * that floats at the left, so the sandbox stays in view behind it.
 */
import * as React from "react";
import { Box, ChevronLeft, ChevronRight, Crosshair, Flame, LayoutPanelLeft, MessageCircle, Mountain, PawPrint, PenLine, Puzzle, UserRound, Volume2, X, Zap } from "lucide-react";
import type { Slide } from "@/features/agents/manager";
import { aboutOf, isRated, optionsOf, rateKey, setsOf, slideKind } from "@/features/agents/RoundSwap";
import { pictureKind, pictureUrl } from "@/features/agents/lanes";
import { SendRound } from "@/features/verdict/SendRound";
import { submitRound } from "@/features/models/deskstore";
import { chooseIn } from "@/features/hub/sandui/Questions";
import { RateRail, RAIL_W } from "@/features/rounds/RateRail";
import { rateByKey, rateKeyOf, keysTaken } from "@/features/rounds/rateKeys";
import { KIND, bareLabel } from "@/features/rounds/rateRules";
import { iconCols, iconWindow, subjectOf, wrap, type Subject } from "./rules";

const ICON: Record<Subject, React.ComponentType<{ size?: number }>> = { gun: Crosshair, person: UserRound, creature: PawPrint, power: Zap, light: Flame, sound: Volume2, land: Mountain, panel: LayoutPanelLeft, thing: Box, part: Puzzle, words: MessageCircle };
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", BG = "rgba(10,8,26,0.94)", FONT = "600 11.5px Inter, system-ui, sans-serif";
const btn: React.CSSProperties = { height: 26, minWidth: 26, padding: "0 6px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" };
const stop = { onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(), onPointerUp: (e: React.SyntheticEvent) => e.stopPropagation(), onWheel: (e: React.SyntheticEvent) => e.stopPropagation() };
export const subjectOfSlide = (s: Slide): Subject => { const o = optionsOf(s)[0]; return subjectOf(`${s.id} ${o?.model ?? ""} ${o?.glb ?? ""}`, s.title); };

const GAP = 4, ICONS_MAX = 340;
/** One round's icon. Memoed: with 213 of them, moving the pointer drew every one again. */
const RoundIcon = React.memo(function RoundIcon({ s, what, size, on, pick, look }: { s: Slide; what: Subject; size: number; on: boolean; pick: (s: Slide) => void; look: (s: Slide | null) => void }) {
  const I = ICON[what];
  return (
    <button type="button" data-sandrounds-icon={what} data-id={s.id} aria-label={s.title} aria-pressed={on} title={s.title} onClick={() => pick(s)} onPointerEnter={() => look(s)} onPointerLeave={() => look(null)} onFocus={() => look(s)} onBlur={() => look(null)}
      className="tactile" style={{ width: size, height: size, borderRadius: 8, display: "grid", placeItems: "center", cursor: "pointer", color: KIND[slideKind(s)]?.colour ?? "#fff", background: on ? "rgba(70,230,255,.3)" : "rgba(255,255,255,.07)", border: `1px solid ${on ? "#46e6ff" : EDGE}` }}><I size={Math.round(size * 0.52)} /></button>
  );
});

/** The icons, in a grid sized by how many there are: a filter over them, the title of the one pointed at, and only the rows in view drawn. */
export function IconGrid({ slides, on, room, onPick, onClose, style }: { slides: Slide[]; on: string | null; room: { w: number; h: number }; onPick: (s: Slide) => void; onClose: () => void; style: React.CSSProperties }) {
  const [find, setFind] = React.useState(""), [seen, setSeen] = React.useState<Slide | null>(null), [top, setTop] = React.useState(0);
  const list = React.useRef<HTMLDivElement>(null), picking = React.useRef(onPick); picking.current = onPick;
  const pick = React.useCallback((s: Slide) => picking.current(s), []);
  const all = React.useMemo(() => slides.map((s) => { const what = subjectOfSlide(s); return { s, what, text: `${s.title} ${s.id} ${what}`.toLowerCase() }; }), [slides]);
  const shown = React.useMemo(() => { const words = find.toLowerCase().split(/\s+/).filter(Boolean); return words.length ? all.filter((x) => words.every((w) => x.text.includes(w))) : all; }, [all, find]);
  /* sized by all of them, so the icons keep their size and the box its width while he types */
  const h = Math.max(40, Math.min(room.h - 66, ICONS_MAX)), g = iconCols(slides.length, room.w - 24, h), pitch = g.size + GAP;
  const win = iconWindow(shown.length, g.cols, pitch, top, h), tall = Math.max(0, win.rows * pitch - GAP);
  React.useEffect(() => { if (list.current) list.current.scrollTop = 0; setTop(0); setSeen(null); }, [find]);
  const title = (seen ?? all.find((x) => x.s.id === on)?.s)?.title;
  return (
    <div data-sandrounds-icons={slides.length} role="group" aria-label="Open questions" {...stop} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); if (find) setFind(""); else onClose(); } }} style={{ position: "absolute", pointerEvents: "auto", zIndex: 6, padding: 6, borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, display: "flex", flexDirection: "column", gap: 5, width: Math.min(room.w, Math.max(200, g.cols * pitch - GAP + 22)), maxHeight: room.h, color: INK, font: FONT, ...style }}>
      <div className="flex items-center" style={{ gap: 6, flex: "none" }}>
        <input data-sandrounds-icons-find="" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Filter rounds…" aria-label="Filter rounds"
          style={{ flex: 1, minWidth: 0, height: 26, borderRadius: 6, padding: "0 8px", background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, color: INK, font: FONT }} />
        <span data-sandrounds-icons-count="" style={{ color: DIM, fontVariantNumeric: "tabular-nums" }}>{find ? `${shown.length} of ${slides.length}` : slides.length}</span>
      </div>
      <div data-sandrounds-icons-title="" className="truncate" title={title} style={{ flex: "none", height: 16, lineHeight: "16px", color: title ? INK : DIM }}>{title ?? "Point at one to see its name"}</div>
      <div ref={list} data-sandrounds-icons-list="" onScroll={(e) => setTop(e.currentTarget.scrollTop)} style={{ position: "relative", maxHeight: h, minHeight: 0, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", scrollbarWidth: "thin" }}>
        {shown.length ? <div style={{ height: tall, paddingTop: win.first * pitch, boxSizing: "border-box" }}>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${g.cols}, ${g.size}px)`, gap: GAP }}>
            {shown.slice(win.from, win.to).map((x) => <RoundIcon key={x.s.id} s={x.s} what={x.what} size={g.size} on={on === x.s.id} pick={pick} look={setSeen} />)}
          </div>
        </div> : <span data-sandrounds-icons-none="" style={{ color: DIM }}>No round has that in its name</span>}
      </div>
    </div>
  );
}

type Crop = { x: number; y: number; w: number; h: number };
/** J's drawing for a round: its own `drawing`, else the other half of a half `crop` of the first picture (as the old view showed it). */
function drawingOf(s: Slide): { picture: string; crop: Crop } | null {
  if (s.kind !== "round") return null;
  if (s.r.drawing) return { picture: s.r.drawing, crop: { x: 0, y: 0, w: 1, h: 1 } };
  const c = s.r.crop, first = s.r.options.find((o) => pictureKind(o.picture ?? "") === "image");
  if (!c || !first?.picture) return null;
  const other: Crop | null = c.w === 0.5 && c.h === 1 ? { x: c.x === 0 ? 0.5 : 0, y: 0, w: 0.5, h: 1 } : c.h === 0.5 && c.w === 1 ? { x: 0, y: c.y === 0 ? 0.5 : 0, w: 1, h: 0.5 } : null;
  return other ? { picture: first.picture, crop: other } : null;
}

/**
 * A round with no model: its picture, its options by arrows, the same rating and the same Send.
 * 🎪 SANDSTAGE2: everything the old round view (agents/RoundSwap) answered is answered here too, so it can go: a picture
 * shows only its crop (a drawing-loop result), a page option is the page itself, 1-9 go to that option, Space held shows
 * the one seen before (let go to come back), a set round sends each set's own pick, a plain word question is answered
 * with Choose (it is not rated), and a Tweak line ("new options, because…") goes with the Send or alone.
 */
export function PictureRound({ slide, base, box, onClose }: { slide: Slide; base: string; box: { left: number; top: number; width: number; height: number }; onClose: () => void }) {
  const opts = optionsOf(slide), [i, setI] = React.useState(0), [bad, setBad] = React.useState(""), [blink, setBlink] = React.useState<number | null>(null), [tweak, setTweak] = React.useState(""), [said, setSaid] = React.useState("");
  const was = React.useRef(0), rated = isRated(slide), [mine, setMine] = React.useState(false), drawing = React.useMemo(() => drawingOf(slide), [slide]);
  const shown = blink ?? wrap(i, opts.length), o = opts[shown], live = React.useRef({ go: (_: number) => {}, to: (_: number) => {}, rate: (_: number) => {}, blink: (_: boolean) => {} });
  const to = (n: number) => setI((cur) => { const now = wrap(cur, opts.length), next = wrap(n, opts.length); if (next !== now) was.current = now; return next; });
  live.current = { go: (by) => to(wrap(i, opts.length) + by), to, rate: (n) => { if (o && rated) rateByKey(rateKey(slide, o), o.key, n); }, blink: (on) => setBlink(on && was.current !== wrap(i, opts.length) ? was.current : null) };
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if ((t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) || e.altKey || e.ctrlKey || e.metaKey || keysTaken()) return;
      if (e.key === " ") { if (!e.repeat) live.current.blink(true); e.preventDefault(); e.stopImmediatePropagation(); return; }
      const s = rated ? rateKeyOf(e) : null, by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], num = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
      if (s && "score" in s) live.current.rate(s.score); else if (by) live.current.go(by); else if (num >= 0 && num < opts.length) live.current.to(num); else return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    const up = (e: KeyboardEvent) => { if (e.key === " ") live.current.blink(false); };
    window.addEventListener("keydown", k, true); window.addEventListener("keyup", up, true);
    return () => { window.removeEventListener("keydown", k, true); window.removeEventListener("keyup", up, true); };
  }, [rated, opts.length]);
  if (!o) return null;
  /* his own drawing, once, behind "Your drawing": the round's own, else the other half of a half-cropped first picture */
  const pic = mine && drawing ? drawing : { picture: o.picture, crop: o.crop };
  const kind = pictureKind(pic.picture) ?? (/\.(png|jpe?g|gif|webp|svg)$/i.test(pic.picture) ? "image" : null);
  const src = pic.picture ? (/^(https?:|data:|blob:|\/)/.test(pic.picture) ? pic.picture : pictureUrl(base, pic.picture)) : "";
  const crop = pic.crop ?? { x: 0, y: 0, w: 1, h: 1 }, whole = crop.w >= 0.999 && crop.h >= 0.999;
  const say = (why: string) => (why && !/^Not/.test(why) ? `Not sent: ${why}` : why);
  const send = async (picks: Record<string, string[]>) => {
    const keys = Object.values(picks).flat(), won = keys.join(", "), note = tweak.trim();
    let why: string;
    if (slide.kind === "question") why = await chooseIn(slide, won ? (note ? `${won}: ${note}` : won) : `Tweak: ${note}`);
    else if (setsOf(slide).length) { why = ""; for (const k of keys) { const w = await chooseIn(slide, k); if (w) why = w; } if (note) why = (await submitRound(slide.id, won, note)) || why; }
    else why = await submitRound(slide.id, won, note);
    if (!why) setTweak("");
    return say(why);
  };
  const choose = async (key: string) => setSaid(say(await chooseIn(slide, tweak.trim() ? `${key}: ${tweak.trim()}` : key)) || `Sent: ${key}`);
  const pw = box.width - (rated ? RAIL_W + 8 : 0), ph = Math.max(120, box.height - 150);
  return (
    <>
      <div data-sandrounds-picture={o.key} data-sandrounds-blink={blink === null ? undefined : ""} {...stop} style={{ position: "absolute", pointerEvents: "auto", zIndex: 6, left: box.left, top: box.top, width: pw, maxHeight: box.height, display: "flex", flexDirection: "column", gap: 6, padding: 8, borderRadius: 12, background: BG, border: `1px solid ${blink === null ? EDGE : "#ffd166"}`, color: INK, font: FONT, overflow: "auto" }}>
        <div className="flex items-center" style={{ gap: 4 }}>
          <button type="button" data-sandrounds-pic-step="-1" aria-label="The option before" style={btn} onClick={() => live.current.go(-1)}><ChevronLeft size={14} /></button>
          <b className="min-w-0 flex-1 truncate" title={o.label}>{o.label}</b><span style={{ color: DIM }} title="1-9: that option · Space held: the one before">{shown + 1}/{opts.length}</span>
          <button type="button" data-sandrounds-pic-step="1" aria-label="The next option" style={btn} onClick={() => live.current.go(1)}><ChevronRight size={14} /></button>
          {drawing ? <button type="button" data-sandrounds-pic-drawing={mine ? "1" : "0"} aria-pressed={mine} title="Your drawing" aria-label="Your drawing" style={{ ...btn, background: mine ? "rgba(255,209,102,.3)" : btn.background }} onClick={() => setMine(!mine)}><PenLine size={14} /></button> : null}
          <button type="button" data-sandrounds-pic-close="" aria-label="Put it away" style={btn} onClick={onClose}><X size={14} /></button>
        </div>
        {src && kind && bad !== src ? (
          kind === "page" ? <iframe data-sandrounds-pic-page="" src={src} title={o.label} sandbox="allow-scripts allow-same-origin" style={{ width: "100%", height: ph, border: 0, borderRadius: 8, background: "#fff" }} />
          : whole ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt={o.label} onError={() => setBad(src)} style={{ width: "100%", maxHeight: ph, objectFit: "contain", borderRadius: 8, background: "rgba(255,255,255,.03)" }} />
          : <div data-sandrounds-pic-crop="" style={{ position: "relative", width: "100%", aspectRatio: `${crop.w} / ${crop.h}`, maxHeight: ph, overflow: "hidden", borderRadius: 8 }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt={o.label} onError={() => setBad(src)} style={{ position: "absolute", left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%`, width: `${100 / crop.w}%`, height: `${100 / crop.h}%`, maxWidth: "none" }} /></div>
        ) : <p style={{ margin: 0, lineHeight: "17px" }}>{o.desc || slide.title}</p>}
        {src && bad !== src && o.desc ? <p style={{ margin: 0, color: DIM, lineHeight: "15px", maxHeight: 45, overflow: "auto" }}>{o.desc}</p> : null}
        {/* a plain word question: each answer by name, as its card asks */}
        {!rated ? <div data-sandrounds-pic-answers="" className="flex flex-wrap" style={{ gap: 4 }}>{opts.map((x, n) => <button key={x.key} type="button" data-sandrounds-pic-choose={x.key} title={x.desc || x.label} className="tactile" style={{ ...btn, maxWidth: "100%", background: n === shown ? "rgba(70,230,255,.3)" : btn.background }} onClick={() => { to(n); void choose(x.key); }}><span className="truncate">{x.key}: {bareLabel(x)}</span></button>)}</div> : null}
        <input data-sandrounds-pic-tweak="" value={tweak} onChange={(e) => setTweak(e.target.value)} placeholder="Tweak: new options, because…" aria-label="Tweak" style={{ height: 26, borderRadius: 6, padding: "0 8px", background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, color: INK, font: FONT }} />
        {said ? <span data-sandrounds-pic-said="" style={{ color: DIM }}>{said}</span> : null}
        {rated ? <SendRound id={slide.id} title={slide.title} several={slide.kind === "round" || slide.d.multi !== false} note={tweak} onPicks={send} /> : null}
      </div>
      {rated ? <RateRail key={`${slide.id}:${o.key}`} question={rateKey(slide, o)} option={o.key} label={o.label} desc={o.desc} kind={slideKind(slide)} about={aboutOf(slide)} style={{ zIndex: 6, top: box.top, height: Math.min(box.height, 420), left: box.left + box.width - RAIL_W, right: "auto" }} /> : null}
    </>
  );
}
