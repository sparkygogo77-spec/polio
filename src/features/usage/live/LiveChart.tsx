"use client";
/**
 * 📈 USAGELIVE (J, 11 Dec 2026, in his words; the maths is in liveMath.ts):
 *   · "instead of it being time in general we will put all active chats general uptime": x is uptime, so nothing is flat
 *     between prompts; "godzilla turn into gozilla 2 the same line": a chat's follow-on carries its line on;
 *   · "as tokens are costed the leading icon moves like an actual straight line smooth chart would … and stretches the chart
 *     smoothly in real time as well upward": the icon rides the line's end and the scale eases, both every frame;
 *   · "it should stay at its y level … make it fade slightly when its not running"; woken again it starts from the tokens it
 *     was at, with a ↩ that goes back to where it stopped;
 *   · "it should be an icon on the status line, and subsequent thinking status' should not create new dots": one icon where
 *     the work changes; 📊 USAGELINES (J, 12 Dec): the line itself is coloured in lengths by status, over a wide soft line in
 *     the chat's colour; each status' colour changes by right-click, on the line or on its key under the chart;
 *   · a turn of J's is a speech mark, a wake is an alarm: never the same;
 *   · "see live how the coordinator delegates my notes into the chats": a note flies from the chat that sent it to the one
 *     that took it, as it happens; press it to see it again;
 *   · drag to move, Ctrl + wheel to zoom, press a chat to have it fill the chart.
 * Drawn by hand each frame (about 30 a second, none while the tab is hidden): React draws only when the data or scale changes.
 */
import * as React from "react";
import { useLive, usePrivate } from "../../agents/feed";
import { pictureUrl } from "../../agents/lanes";
import { createPortal } from "react-dom";
import { AlarmClock, Bot, ChevronLeft, ChevronRight, CornerUpLeft, Eye, FilePen, FlaskConical, GitMerge, Hammer, Hourglass, Mail, MessageCircle, Play, X, MessageSquareText, Search, SquareTerminal, Wrench, type LucideIcon } from "lucide-react";
import { atRest, onRest } from "@/core/lib/atRest";
import { tok } from "../../agents/graph/tokenLay";
import { activeMs, modelName, perMinute, toolColour, turnGroups } from "../usageFacts";
import { WhatItDid } from "./Bars";
import { StepTrail } from "./StepTrail";
import { useInkMenu, useStatusInk, type InkOf } from "./StatusInk";
import { STATUS, STATUS_ORDER, spanOf, turnFacts, type LineStatus } from "./lineStatus";
import { at, clockOf, handoffs, lengthAt, linesOf, modelCode, roomy, stepAt, unshown, weekWords, type Handoff, type LiveChat, type LiveLine, type LiveMark, type WeekStep } from "./liveMath";
import { CAUSE, IDLE_WORDS, causeOf, costWords, isWake, whyOf, type Cause } from "./wakes";
import { erasOf, nameSpot, tiltAt, turnSpans, type TurnSpan } from "./chartEras";
import { CHART_FONTS, CHART_ICONS, CHART_LOOK, CHART_LOOK_KEY, cycled, fontCss, readChartLook, type ChartLook } from "./chartLook";

export type ChartChat = LiveChat & { model: string; effort: string; weekPct: number | null; mb?: number | null; notes?: { at: string; words: string }[] };

const INK = "#ece6ff", MUTED = "#b9b0d6", GRID = "rgba(190,170,255,0.13)", AMBER = "#ffc46b", WEEK = "#ff8ad8";
const PAD_R = 64, PAD_T = 22, PAD_B = 14;
const MIN_SPAN = 60_000, START_SPAN = 45 * 60_000, FLY_MS = 2600, FRAME_MS = 33;
/** Newer than this when the chart sees it, a hand-over flies on its own. */
const FRESH_MS = 60_000;

/** ⏰ WAKEWHY: a wake wears its cause. */
const WAKE_ICON: Record<Cause, LucideIcon> = { test: FlaskConical, build: Hammer, command: SquareTerminal, wait: Hourglass, watch: Eye, helper: Bot, report: CornerUpLeft, coordinator: Mail, message: Mail, alarm: AlarmClock, merge: GitMerge, app: AlarmClock };
function iconOf(m: LiveMark, cause: Cause | null): { Icon: LucideIcon; colour: string } {
  if (m.kind === "J") return { Icon: MessageCircle, colour: "#ffffff" };
  if (m.kind === "wake") return cause ? { Icon: WAKE_ICON[cause], colour: CAUSE[cause].ink } : { Icon: Play, colour: AMBER };
  const t = m.what.toLowerCase(), colour = toolColour(m.what);
  if (/^(read|grep|glob|ls|cat|find|web|get_page|read_)/.test(t)) return { Icon: Search, colour };
  if (/^(edit|write|multiedit|notebook)/.test(t)) return { Icon: FilePen, colour };
  if (/^(bash|powershell|monitor|run)/.test(t)) return { Icon: SquareTerminal, colour };
  if (/^(agent|task|skill|sendmessage|start_session|workflow)/.test(t)) return { Icon: Bot, colour };
  if (t === "reply") return { Icon: MessageSquareText, colour };
  return { Icon: Wrench, colour };
}
/** 🧭 FABLEPANEL: where each line's name stands (uptime), kept between visits so it never moves. */
const SPOTS_KEY = "polio.chartNameSpots.v1";
function keepSpots(m: Map<string, number>) { try { localStorage.setItem(SPOTS_KEY, JSON.stringify(Object.fromEntries([...m].slice(-200)))); } catch { /* private window */ } }
export const markWords = (m: LiveMark) => (m.kind === "week" ? `Pushed the week to ${m.what}%` : `${m.what}${m.n > 1 ? ` ×${m.n}` : ""}: ${tok(m.tokens)}`);

type View = { end: number; span: number; top: number; follow: boolean };
type Head = { cum: number; seen: { t: number; cum: number }[] };

export function LiveChart({ chats, now: readNow, week = [], height = 340, compact = false }: { chats: ChartChat[]; now: number; week?: WeekStep[]; height?: number; compact?: boolean }) {
  const rounds=useLive(s=>s.lanes.feed?.rounds);
  const base=useLive(s=>s.lanes.base);
  const privateView=usePrivate(s=>s.on);
  const previews=React.useMemo(()=>{
    const map=new Map<string,string>();
    for(const round of [...(rounds??[])].sort((a,b)=>(a.at??"").localeCompare(b.at??""))){
      const pic=round.options.find(o=>/\.(webp|png|jpg|jpeg)$/i.test(o.picture))?.picture;
      if(!pic)continue;
      const lane=round.id==="astra96-mammoth-4"?"MOTION96":round.id==="astra96-armory-4"?"ARMORY96":round.lane.toUpperCase();
      map.set(lane,pic);
    }
    for(const [code,pic] of Object.entries({PANEL96:"panel96/round-1/compact.png",BLAST96:"blast96/4-crater.png"}))if(!map.has(code))map.set(code,"open/"+pic);
    return map;
  },[rounds]);
  const box = React.useRef<HTMLDivElement>(null);
  const plot = React.useRef<SVGGElement>(null);
  const [w, setW] = React.useState(0);
  const [focus, setFocus] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<{ line: string; u: number; /** On a mark: its chat and turn, which start where the step before ended. */ mark?: { chat: string; i: number } } | null>(null);
  const [live, setLive] = React.useState(true);
  /* 🏷 ICONS3 (J, note 150): the names' font and the step icons' look, each cycled by one press and kept. */
  const [look, setLook] = React.useState<ChartLook>(CHART_LOOK);
  React.useEffect(() => { try { setLook(readChartLook(localStorage.getItem(CHART_LOOK_KEY))); } catch { /* private window */ } }, []);
  const keepLook = (next: ChartLook) => { setLook(next); try { localStorage.setItem(CHART_LOOK_KEY, JSON.stringify(next)); } catch { /* private window */ } };
  /* ⏰ WAKEWHY: the turn whose mark was pressed, open under the chart. */
  const [told, setTold] = React.useState<{ chat: string; turn: number } | null>(null);
  /* The scale React last drew marks for; frames in between only move them. */
  const [drawn, setDrawn] = React.useState({ start: 0, span: START_SPAN, top: 1 });
  const [fly, setFly] = React.useState<{ h: Handoff; n: number; t0: number } | null>(null);
  const v = React.useRef<View>({ end: 0, span: 0, top: 1, follow: true });
  const heads = React.useRef(new Map<string, Head>());
  const H = height - PAD_T - PAD_B, W = Math.max(1, w - PAD_R);

  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* 🏷 ICONS3 (J, note 112: "when i click on one it should expand and fill the frame of the chart and be brighter but the
     older ones should keep updating the same and it should be visible at least"): every line stays drawn and keeps rising;
     a chat in focus only sets the scale (its own start to its end, its own height) and is drawn brighter. */
  const data = React.useMemo(() => {
    const clock = clockOf(chats, readNow);
    return { clock, lines: linesOf(chats, clock, readNow, week), hands: handoffs(chats), readAt: Date.now(), eras: erasOf(chats, clock) };
  }, [chats, readNow, week]);
  const byId = React.useMemo(() => new Map(chats.map((c) => [c.id, c])), [chats]);
  /* 🧭 FABLEPANEL: each line's turns, for where its name stands; and the names' kept places (uptime), never moved once set. */
  const spans = React.useMemo(() => new Map(data.lines.map((l) => [l.id, turnSpans(l, (chat, i) => byId.get(chat)?.steps[i]?.turn)] as const)), [data, byId]);
  const spots = React.useRef(new Map<string, number>());
  React.useEffect(() => { try { for (const [k, u] of Object.entries(JSON.parse(localStorage.getItem(SPOTS_KEY) ?? "{}") as Record<string, number>)) if (Number.isFinite(u)) spots.current.set(k, u); } catch { /* private window */ } }, []);
  const lineOf = React.useMemo(() => new Map(data.lines.flatMap((l) => l.chats.map((c) => [c, l] as const))), [data]);
  const tail = (l: LiveLine) => byId.get(l.chats[l.chats.length - 1]!)!;

  /** The clock's end right now: it runs on between reads while a chat is running. */
  const endNow = React.useCallback(() => data.clock.end + (data.lines.some((l) => l.running) ? Math.min(60_000, Date.now() - data.readAt) : 0), [data]);
  const x = React.useCallback((u: number) => ((u - (v.current.end - v.current.span)) / v.current.span) * W, [W]);
  const y = React.useCallback((cum: number) => H - (cum / v.current.top) * H, [H]);

  /* Another chat in focus, or back to all: fit what is there, then follow. */
  React.useEffect(() => { v.current.follow = true; v.current.span = 0; heads.current.clear(); setLive(true); setHover(null); }, [focus]);

  /* A hand-over the chart has not shown yet flies once, if it is fresh. */
  const known = React.useRef<Set<string> | null>(null);
  React.useEffect(() => {
    const was = known.current;
    known.current = new Set(data.hands.map((h) => h.key));
    const fresh = data.hands.filter((h) => !was?.has(h.key) && readNow - h.at < FRESH_MS).pop();
    if (fresh) setFly({ h: fresh, n: 0, t0: Date.now() });
  }, [data, readNow]);

  React.useEffect(() => {
    if (!w) return;
    const g = plot.current!, root = box.current!;
    /* 🧭 FABLEPANEL (J: "line are stil hideously blurry … pixelated"): every path is written in screen pixels when the view
       moves, never a scaled group (a huge scale made the browser draw them soft and stepped). */
    const lineById = new Map(data.lines.map((l) => [l.id, l]));
    const segs = [...g.querySelectorAll<SVGPathElement>("[data-r]")].map((p) => ({ p, l: lineById.get(p.dataset.livePath!)!, r: p.dataset.r!.split(",").map((s) => s.split("-").map(Number) as [number, number]) })).filter((s) => s.l);
    const eraEls = [...root.querySelectorAll<HTMLElement>("[data-live-era]")].map((el) => ({ el, from: Number(el.dataset.from), to: Number(el.dataset.to) }));
    let viewKey = "";
    const paths = new Map<string, SVGPathElement[]>();
    for (const p of g.querySelectorAll<SVGPathElement>("[data-live-head-path]")) paths.set(p.dataset.liveHeadPath!, [...(paths.get(p.dataset.liveHeadPath!) ?? []), p]);
    const els = [...root.querySelectorAll<HTMLElement>("[data-u]")].map((el) => ({ el, u: Number(el.dataset.u), cum: Number(el.dataset.cum) }));
    const icons = new Map([...root.querySelectorAll<HTMLElement>("[data-live-head]")].map((el) => [el.dataset.liveHead!, el]));
    const starts = new Map([...root.querySelectorAll<HTMLElement>("[data-live-start]")].map((el) => [el.dataset.liveStart!, el]));
    const fl = focus ? data.lines.find((l) => l.id === focus) ?? null : null;
    const flEnd = () => (fl ? (fl.running ? endNow() : fl.pts[fl.pts.length - 1]!.u) : endNow());
    const ticks = [...root.querySelectorAll<HTMLElement>("[data-live-tick]")];
    const note = root.querySelector<HTMLElement>("[data-live-note]");
    let raf = 0, last = 0, drew = { ...drawn }, drewAt = 0;
    /* ⚡ BUILDERFAST: with nobody here, or folded out of sight, the lines hold (each new read still draws once); the first
       move lets them rise on to where the numbers are. */
    let seen = true;
    const wake = () => { if (!raf) raf = requestAnimationFrame(fr); };
    const unrest = onRest("calm", (rest) => { if (!rest) wake(); });
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => { for (const e of es) seen = e.isIntersecting; if (seen) wake(); }) : null;
    io?.observe(root);
    const fr = (ts: number) => {
      raf = last && (!seen || atRest("calm")) ? 0 : requestAnimationFrame(fr);
      if (ts - last < FRAME_MS || document.hidden) return;
      const dt = last ? Math.min(250, ts - last) : 1000;
      last = ts;
      const c = v.current, end = endNow();
      if (!c.span) {
        if (fl) { const a = fl.pts[0]!.u, z = flEnd(); c.span = Math.max(MIN_SPAN, (z - a) * 1.06); c.end = z + (z - a) * 0.03; }
        else { c.span = Math.max(MIN_SPAN, Math.min(START_SPAN, end * 1.02)); c.end = end; }
        c.top = 0;
      }
      if (c.follow) c.end += ((fl ? flEnd() + c.span * 0.03 : end) - c.end) * Math.min(1, dt / 400);
      /* Heads: each line's end rises to its real total, never jumps. */
      let most = 1;
      for (const l of data.lines) {
        let h = heads.current.get(l.id);
        if (!h) heads.current.set(l.id, (h = { cum: l.total, seen: [] }));
        h.cum += (l.total - h.cum) * Math.min(1, dt / 2600);
        if (l.total - h.cum < l.total * 0.0005) h.cum = l.total;
        const t = Date.now();
        if (l.running && (!h.seen.length || t - h.seen[h.seen.length - 1]!.t > 800)) { h.seen.push({ t, cum: h.cum }); while (h.seen.length > 90) h.seen.shift(); }
        if (!l.running) h.seen.length = 0;
        const lastU = l.pts[l.pts.length - 1]!.u;
        if (fl ? l === fl : l.pts[0]!.u <= c.end && lastU >= c.end - c.span || l.running) most = Math.max(most, l.running ? h.cum : at(l, Math.min(c.end, lastU)).cum);
      }
      const top = most * 1.08;
      c.top = c.top ? c.top + (top - c.top) * Math.min(1, dt / 700) : top;
      const sx = W / c.span, x0 = c.end - c.span;
      const PX = (u: number) => ((u - x0) * sx).toFixed(1), PY = (cum: number) => (H - (cum / c.top) * H).toFixed(1);
      const key = `${x0.toFixed(1)}|${c.span.toFixed(0)}|${c.top.toFixed(0)}|${W}|${H}`;
      if (key !== viewKey) {
        viewKey = key;
        for (const s of segs) {
          let d = "";
          for (const [a, b] of s.r) for (let k = a; k <= b; k++) { const q = s.l.pts[k]; if (q) d += `${k === a ? "M" : "L"}${PX(q.u)} ${PY(q.cum)}`; }
          s.p.setAttribute("d", d);
        }
        for (const e of eraEls) {
          const a = Math.max(0, (e.from - x0) * sx), b = Math.min(W, (e.to - x0) * sx);
          e.el.style.visibility = b - a < 1 ? "hidden" : "visible";
          e.el.style.transform = `translateX(${a.toFixed(1)}px)`;
          e.el.style.width = `${Math.max(0, b - a).toFixed(1)}px`;
        }
      }
      for (const l of data.lines) {
        const h = heads.current.get(l.id)!, ps = paths.get(l.id), lastPt = l.pts[l.pts.length - 1]!;
        const hu = l.running ? end : lastPt.u;
        /* The running end: what was really drawn these last seconds, then the icon. Older than that, the real points. */
        if (ps) {
          /* The head has one colour, its newest length's: what came before is already drawn in its own. */
          const start = Number(ps[0]!.dataset.from), p0 = l.pts[start]!;
          h.cum = Math.max(h.cum, p0.cum);
          const s = h.seen.map((q) => ({ u: end - (Date.now() - q.t), cum: q.cum })).filter((q) => q.u > p0.u);
          const from = s[0]?.u ?? hu;
          let k = l.pts.length - 1;
          while (k > start && l.pts[k]!.u > from) k--;
          const pts = [...l.pts.slice(start, k + 1), ...s, { u: hu, cum: h.cum }];
          let d = "", m = 0;
          for (const q of pts) { m = Math.max(m, Math.min(q.cum, h.cum)); d += `${d ? "L" : "M"}${PX(q.u)} ${PY(m)}`; }
          for (const p of ps) p.setAttribute("d", d);
        }
        const i = icons.get(l.id);
        if (i) {
          const px = (hu - x0) * sx, py = H - (h.cum / c.top) * H;
          i.style.transform = `translate(${px.toFixed(1)}px, ${(py + PAD_T).toFixed(1)}px)`;
          i.style.visibility = px < -8 || px > W + 8 || py < -12 ? "hidden" : "visible";
        }
        /* 🏷 ICONS3 (J, note 150: "put them at the very start of their line on top of their line"): each name stands on the
           first piece of its own line in view, not stacked at the front. */
        /* 🧭 FABLEPANEL (J: "find the best longest most consistent turn to put the name of the chat along the line … and dont
           change it"; "shouldnt all be aligned in the left"): the name stands on the middle of the line's longest turn, tilted
           along it, clear of the names placed before it; that place is kept. Out of view, it waits on the part that shows. */
        const st = starts.get(l.id), sp = spans.get(l.id) ?? [];
        if (st) {
          const vis0 = Math.max(l.pts[0]!.u, x0), vis1 = Math.min(hu, x0 + c.span);
          let u = spots.current.get(l.id);
          if (u === undefined && sp.length) {
            const taken = [...spots.current].filter(([id]) => id !== l.id && lineById.has(id)).map(([id, su]) => ({ x: (su - x0) * sx, y: H - (at(lineById.get(id)!, su).cum / c.top) * H }));
            const got = nameSpot(sp, (q) => (q - x0) * sx, (q) => H - (q / c.top) * H, taken);
            if (got !== null) { u = got; spots.current.set(l.id, got); keepSpots(spots.current); }
          }
          if (u !== undefined && (u < vis0 || u > vis1)) u = vis1 > vis0 ? (vis0 + vis1) / 2 : undefined;
          const off = u === undefined || vis1 <= vis0 || (!!fl && l !== fl && l.pts[l.pts.length - 1]!.u < x0);
          if (u !== undefined && !off) {
            const d = Math.max(c.span * 0.015, 1), a0 = at(l, Math.max(l.pts[0]!.u, u - d)), a1 = at(l, Math.min(hu, u + d));
            const tilt = tiltAt((a0.u - x0) * sx, H - (Math.min(h.cum, a0.cum) / c.top) * H, (a1.u - x0) * sx, H - (Math.min(h.cum, a1.cum) / c.top) * H);
            const px = (u - x0) * sx, py = H - (Math.min(h.cum, at(l, u).cum) / c.top) * H;
            st.style.transform = `translate(${px.toFixed(1)}px, ${(py + PAD_T).toFixed(1)}px) rotate(${tilt.toFixed(1)}deg)`;
          }
          st.style.visibility = off ? "hidden" : "visible";
          st.dataset.liveSpot = u === undefined ? "" : String(Math.round(u));
          const n = st.querySelector("[data-live-count]"), t = tok(h.cum);
          if (n && n.textContent !== t) n.textContent = t;
        }
      }
      for (const e of els) {
        const px = (e.u - x0) * sx, py = H - (e.cum / c.top) * H;
        e.el.style.transform = `translate(${px.toFixed(1)}px, ${(py + PAD_T).toFixed(1)}px)`;
        e.el.style.visibility = px < 0 || px > W ? "hidden" : "visible";
      }
      ticks.forEach((el, n) => { const t = tok((c.top * (n + 1)) / (ticks.length + 1)); if (el.textContent !== t) el.textContent = t; });
      if (note && fly) {
        const a = lineOf.get(fly.h.from), b = lineOf.get(fly.h.to), f = Math.min(1, (Date.now() - fly.t0) / FLY_MS), k = f * f * (3 - 2 * f);
        if (a && b) {
          const u = (l: LiveLine) => Math.min(l.running ? end : l.pts[l.pts.length - 1]!.u, c.end);
          const ax = (u(a) - x0) * sx, ay = H - (at(a, u(a)).cum / c.top) * H, bx = (u(b) - x0) * sx, by = H - (at(b, u(b)).cum / c.top) * H;
          note.style.transform = `translate(${(ax + (bx - ax) * k).toFixed(1)}px, ${(PAD_T + ay + (by - ay) * k - Math.sin(Math.PI * k) * 46).toFixed(1)}px)`;
          note.style.opacity = f < 1 ? "1" : "0";
        }
        if (f >= 1) setFly(null);
      }
      if (ts - drewAt > 500 && (Math.abs(c.span / drew.span - 1) > 0.08 || Math.abs(x0 - drew.start) > c.span * 0.08 || Math.abs(c.top / drew.top - 1) > 0.15)) {
        drewAt = ts; drew = { start: x0, span: c.span, top: c.top }; setDrawn(drew);
      }
    };
    raf = requestAnimationFrame(fr);
    return () => { cancelAnimationFrame(raf); unrest(); io?.disconnect(); };
  }, [data, w, W, H, drawn, focus, fly, endNow, lineOf, spans]);

  /* ── moving: drag, two-finger sideways, Ctrl + wheel ── */
  const drag = React.useRef<{ x: number; end: number; moved: boolean } | null>(null);
  const hold = React.useCallback(() => {
    const c = v.current, end = endNow();
    c.span = Math.max(MIN_SPAN, Math.min(Math.max(MIN_SPAN, end * 1.05), c.span));
    c.end = Math.min(end, Math.max(Math.min(end, c.span), c.end));
    c.follow = c.end >= end - c.span * 0.01;
    setLive(c.follow);
  }, [endNow]);
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      const c = v.current, side = e.shiftKey ? e.deltaY : e.deltaX;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const f = Math.max(0, Math.min(1, (e.clientX - el.getBoundingClientRect().left) / W)), u = c.end - c.span * (1 - f);
        c.span *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004);
        if (!c.follow) c.end = u + c.span * (1 - f);
      } else if (Math.abs(side) > Math.abs(e.shiftKey ? 0 : e.deltaY)) { e.preventDefault(); c.end += (side / W) * c.span; } else return;
      hold();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [W, hold]);
  const goTo = (u: number) => { v.current.follow = false; v.current.end = u + v.current.span * 0.15; hold(); };

  const nearest = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top - PAD_T;
    const u = v.current.end - v.current.span + (px / W) * v.current.span;
    let best: { line: string; u: number } | null = null, d = 22;
    for (const l of data.lines) {
      const z = l.running ? endNow() : l.pts[l.pts.length - 1]!.u;
      if (u < l.pts[0]!.u - 2000 || x(z) < px - 10) continue;
      const gap = Math.abs(y(at(l, u).cum) - py);
      if (gap < d) { d = gap; best = { line: l.id, u: Math.min(u, z) }; }
    }
    return best;
  };

  /* 📊 USAGELINES: a right-click on a length of a line recolours its status, as on its key. */
  const ink = useStatusInk(), root = React.useRef<HTMLDivElement>(null);
  const menu = useInkMenu(root, (e) => { const n = box.current?.contains(e.target as Node) ? nearest(e) : null, l = n && data.lines.find((q) => q.id === n.line); return l ? lengthAt(l, n.u)?.status ?? null : null; });
  const used = React.useMemo(() => { const on = new Set(data.lines.flatMap((l) => l.lengths.map((s) => s.status))); return STATUS_ORDER.filter((k) => on.has(k)); }, [data]);
  const scaleX = (u: number) => ((u - drawn.start) / drawn.span) * W;
  const hl = hover ? data.lines.find((l) => l.id === hover.line) : null;
  const focused = focus ? data.lines.find((l) => l.id === focus) ?? null : null;
  const few = data.lines.filter((l) => l.running).length <= 4 || !!focus;
  /* 🏷 ICONS3 (J, note 112: "the icons are too close"): icons keep a whole icon's room from each other, across every line;
     the line in focus or under the pointer places its own first. A turn's icon that would touch another shrinks to its dot;
     any other mark that would is left out. */
  const ROOM = 24, taken: [number, number][] = [];
  const order = [...data.lines].sort((a, b) => Number(b.id === focus || b.id === hover?.line) - Number(a.id === focus || a.id === hover?.line) || Number(b.running) - Number(a.running));
  const placed = new Map(order.map((l) => {
    const near = l.marks.filter((m) => { const px = scaleX(m.u); return px > -W * 0.1 && px < W * 1.1; });
    const kept = roomy(near, scaleX, few ? 34 : 52, few || hover?.line === l.id);
    const room = kept.filter((m) => {
      const px = scaleX(m.u), py = H - (m.cum / drawn.top) * H;
      if (taken.some(([a, b]) => Math.abs(a - px) < ROOM && Math.abs(b - py) < ROOM)) return false;
      taken.push([px, py]); return true;
    });
    return [l.id, { kept: room, small: unshown(near, room), crowded: new Set(kept.filter((m) => !room.includes(m))) }] as const;
  }));
  const iconBox = (colour: string, size: number): React.CSSProperties => look.icons === "disc"
    ? { width: size + 2, height: size + 2, borderRadius: "50%", background: colour, border: "1px solid #0d0620" }
    : look.icons === "bare" ? { width: size, height: size, borderRadius: 4, background: "transparent", border: 0, filter: `drop-shadow(0 0 3px ${colour}) drop-shadow(0 0 1px #000)` }
      : { width: size, height: size, borderRadius: 5, background: "#0d0620", border: `1px solid ${colour}` };
  const iconInk = (colour: string) => (look.icons === "disc" ? "#0d0620" : colour);
  const abs: React.CSSProperties = { position: "absolute", left: 0, top: 0, willChange: "transform" };
  const card = hl && hover ? <Card line={hl} u={hover.u} mark={hover.mark} who={(id) => byId.get(id)} ink={ink} chat={byId.get(hover.mark?.chat ?? stepAt(hl, hover.u)?.chat ?? hl.chats[0]!)!} /> : null;
  const side = compact && card && box.current ? box.current.closest("[data-agents-left], [data-agents-docked]")?.getBoundingClientRect() ?? box.current.getBoundingClientRect() : null;

  return (
    <div ref={root} data-live-chart="" data-live-lines={data.lines.length} data-live-focus={focus ?? ""} data-live-follow={live ? "1" : "0"} data-live-font={look.font} data-live-icons={look.icons} style={{ color: INK, fontFamily: fontCss(look.font) }}>
      <div ref={box} data-live-stage="" style={{ position: "relative", height, overflow: "hidden", touchAction: "pan-y", cursor: drag.current ? "grabbing" : hover ? "pointer" : "grab", userSelect: "none" }}
        onPointerDown={(e) => { if (e.button || (e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, end: v.current.end, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) { if ((e.target as HTMLElement).closest("[data-live-turn]")) return; const n = nearest(e); setHover((was) => was?.mark ? n : (was?.line === n?.line && was?.u === n?.u ? was : n)); return; }
          if (Math.abs(e.clientX - d.x) > 3) d.moved = true;
          if (d.moved) { v.current.end = d.end - ((e.clientX - d.x) / W) * v.current.span; hold(); }
        }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) { const n = nearest(e); setFocus((f) => (n && n.line !== f ? n.line : null)); } }}
        onPointerCancel={() => { drag.current = null; }} onPointerLeave={() => setHover(null)}>
        {[1, 2, 3].map((n) => (
          <React.Fragment key={n}>
            <span aria-hidden style={{ position: "absolute", left: 0, right: PAD_R, top: PAD_T + H - (H * n) / 4, height: 1, background: GRID }} />
            <span data-live-tick="" style={{ position: "absolute", right: 4, top: PAD_T + H - (H * n) / 4 - 7, fontSize: 10, color: MUTED }} />
          </React.Fragment>
        ))}
        {data.eras.map((e, k) => (
          <span key={e.id} data-live-era={e.label} data-gemini={e.gemini ? "1" : undefined} data-from={e.from} data-to={e.to} aria-hidden style={{ position: "absolute", left: 0, top: 0, bottom: PAD_B, width: 0, visibility: "hidden", background: `color-mix(in srgb, ${e.colour} ${k % 2 ? 7 : 11}%, #05020c)`, borderLeft: `1px solid color-mix(in srgb, ${e.colour} 35%, transparent)`, pointerEvents: "none" }}>
            <span style={{ position: "absolute", left: 5, top: 3, fontSize: 10, fontWeight: 800, letterSpacing: ".04em", color: e.colour, opacity: 0.75, whiteSpace: "nowrap" }}>{e.label}</span>
          </span>
        ))}
        <svg aria-hidden width={W} height={H} shapeRendering="geometricPrecision" style={{ position: "absolute", left: 0, top: PAD_T, overflow: "hidden" }}>
          <g ref={plot}>
            {data.lines.map((l) => {
              const c = tail(l), lit = focus === l.id, dim = hover && hover.line !== l.id && !lit ? 0.7 : 1;
              const d = (a: number, b: number) => `${a}-${b}`;
              const lastSeg = l.segs[l.segs.length - 1], lastLen = l.lengths[l.lengths.length - 1];
              /* The running end is the last length, unless the line rests there. */
              const tip = l.running && lastSeg && !lastSeg.rest && lastLen ? lastLen : null, headFrom = tip ? tip.from : l.pts.length - 1;
              const by = new Map<LineStatus, string>();
              for (const s of l.lengths) if (s !== tip) by.set(s.status, [by.get(s.status), d(s.from, s.to)].filter(Boolean).join(","));
              const tipInk = ink(lastLen?.status ?? "plan");
              return (
                <g key={l.id} data-live-line={l.id} data-running={l.running ? "1" : "0"} data-lit={lit ? "1" : undefined} opacity={(lit ? 1 : focus ? 0.62 : l.running ? 1 : 0.82) * dim} fill="none" stroke={c.colour} strokeLinejoin="round" strokeLinecap="round"
                  style={lit ? { filter: `drop-shadow(0 0 3px ${c.colour}) brightness(1.35)` } : undefined}>
                  {/* 🧭 FABLEPANEL: a dark casing, then the chat's own colour as a solid band, then the status as a thin stripe in it:
                      crossing lines stay apart and each chat reads by its colour. */}
                  {l.segs.filter((s) => !s.rest).map((s, k) => <path key={`c${k}`} data-live-path={l.id} data-r={d(s.from, s === lastSeg && tip ? tip.from : s.to)} stroke="#07030f" strokeWidth={lit ? 9 : 7.5} opacity={0.9} />)}
                  {l.segs.map((s, k) => <path key={k} data-live-path={l.id} data-r={d(s.from, s === lastSeg && tip ? tip.from : s.to)} strokeWidth={s.rest ? 1.2 : lit ? 6 : 4.5} strokeDasharray={s.rest ? "2 5" : undefined} opacity={s.rest ? 0.6 : 0.95} />)}
                  {l.running ? <path data-live-head-path={l.id} data-from={headFrom} strokeWidth={lit ? 6 : 4.5} opacity={0.95} /> : null}
                  {[...by].map(([k, path]) => <path key={k} data-live-length={k} data-live-path={l.id} data-r={path} stroke={ink(k)} strokeWidth={lit ? 2.2 : 1.6} strokeLinecap="butt" />)}
                  {l.running ? <path data-live-head-path={l.id} data-live-length={lastLen?.status} data-from={headFrom} stroke={tipInk} strokeWidth={lit ? 2.2 : 1.6} /> : null}
                </g>
              );
            })}
          </g>
        </svg>
        {data.lines.flatMap((l) => {
          const c = tail(l), dim = !!(hover && hover.line !== l.id) || !!(focus && focus !== l.id);
          const { kept, small, crowded } = placed.get(l.id)!;
          return [
            ...[...small, ...kept].map((m) => {
              if (crowded.has(m) && m.kind !== "wake" && m.kind !== "J") return null;
              const t = m.kind === "wake" || m.kind === "J" ? byId.get(m.chat)?.turns.find((q) => q.n === m.turn) : undefined;
              const { Icon, colour } = iconOf(m, isWake(t) ? causeOf(t!, (id) => byId.get(id)) : null);
              if (t) {
                const words = `${byId.get(m.chat)!.label}: ${m.kind === "J" ? "your message" : `woke, ${whyOf(t, (id) => byId.get(id))}`}`, dot = small.includes(m), on = told?.chat === m.chat && told.turn === m.turn;
                return (
                  <span key={`${l.id}:${m.kind}:${m.chat}:${m.i}`} data-live-mark={m.kind} data-cause={t.by === "J" ? "you" : isWake(t) ? causeOf(t, (id) => byId.get(id)) : "start"} data-u={m.u} data-cum={m.cum} style={{ ...abs, zIndex: dot ? 5 : 6, opacity: dim ? 0.5 : l.running ? 1 : 0.85 }}>
                    <button type="button" data-live-turn={m.turn} data-dot={dot ? "1" : undefined} aria-label={`${words}. Press for what it did.`} onPointerEnter={() => setHover({ line: l.id, u: m.u, mark: { chat: m.chat, i: m.i } })} onFocus={() => setHover({ line: l.id, u: m.u, mark: { chat: m.chat, i: m.i } })} onClick={() => setTold(on ? null : { chat: m.chat, turn: m.turn })}
                      style={{ position: "absolute", transform: "translate(-50%, -50%)", display: "grid", placeItems: "center", padding: 0, cursor: "pointer", ...(dot ? { width: 8, height: 8, borderRadius: "50%", background: colour, border: `1px solid ${on ? "#fff" : colour}` } : { ...iconBox(colour, 18), ...(look.icons === "bare" ? {} : { borderStyle: t.idle ? "dashed" : "solid" }), ...(on ? { outline: "1.5px solid #fff" } : {}) }) }}>{dot ? null : <Icon aria-hidden style={{ width: look.icons === "bare" ? 14 : 11, height: look.icons === "bare" ? 14 : 11, color: iconInk(colour) }} />}</button>
                  </span>
                );
              }
              return (
                <span key={`${l.id}:${m.kind}:${m.chat}:${m.i}:${m.what}`} data-live-mark={m.kind} data-u={m.u} data-cum={m.cum} title={markWords(m)} style={{ ...abs, zIndex: 5, opacity: dim ? 0.5 : l.running ? 1 : 0.85, pointerEvents: "none" }}>
                  {m.kind === "week"
                    ? <b style={{ position: "absolute", transform: "translate(-50%, -150%)", fontSize: 10, color: WEEK, whiteSpace: "nowrap" }}>{m.what}%</b>
                    : <span style={{ position: "absolute", transform: "translate(-50%, -50%)", display: "grid", placeItems: "center", ...iconBox(colour, 16) }}><Icon style={{ width: look.icons === "bare" ? 13 : 10, height: look.icons === "bare" ? 13 : 10, color: iconInk(colour) }} /></span>}
                </span>
              );
            }),
            ...l.pickups.filter((p) => { const px = scaleX(p.u); return px > -20 && px < W + 20; }).map((p, k) => (
              <span key={`${l.id}:back${k}`} data-u={p.u} data-cum={p.cum} style={{ ...abs, zIndex: 6, opacity: dim ? 0.5 : 1 }}>
                <button type="button" data-live-back={p.kind} aria-label={p.kind === "next" ? "Back to the chat it carries on" : "Back to where it stopped"} title={p.kind === "next" ? `${byId.get(p.chat)?.label} carries this on. Press for the chat before it.` : "Woken again here. Press for where it stopped."} onClick={() => goTo(p.back)}
                  style={{ position: "absolute", transform: "translate(-50%, 8px)", display: "grid", placeItems: "center", width: 18, height: 18, borderRadius: 6, padding: 0, background: "#0d0620", border: `1px solid ${c.colour}`, color: c.colour, cursor: "pointer" }}><CornerUpLeft style={{ width: 11, height: 11 }} /></button>
              </span>
            )),
          ];
        })}
        {data.lines.map((l) => {
          const c = tail(l), r = compact ? 9 : 10 + Math.min(6, Math.sqrt(c.mb ?? 0) / 8);
          return (
            <React.Fragment key={l.id}>
            <span data-live-head={l.id} style={{ ...abs, zIndex: l.running ? 4 : 3, opacity: (l.running || focus === l.id ? 1 : 0.8) * (hover && hover.line !== l.id && focus !== l.id ? 0.7 : 1), pointerEvents: "none" }}>
              <span style={{ position: "absolute", transform: "translate(-50%, -50%)", width: r * 2, height: r * 2, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: r, background: "#0d0620", border: `2px solid ${c.colour}`, boxShadow: l.running || focus === l.id ? `0 0 10px ${c.colour}` : "none" }}>{c.emoji}</span>
            </span>
            <span data-live-start={l.id} style={{ ...abs, zIndex: focus === l.id ? 4 : 3, opacity: focus && focus !== l.id ? 0.75 : 1, pointerEvents: "none" }}>
              {(() => {
                const pic=previews.get(c.label.toUpperCase().trim());
                if(!pic || privateView && !/^[A-Z0-9_-]+$/i.test(c.label))return null;
                return <img alt="" title={c.label+" · Latest preview"} loading="lazy" data-live-art="" src={pictureUrl(base,pic)}
                  onError={e=>{e.currentTarget.hidden=true}} onLoad={e=>{e.currentTarget.hidden=false}}
                  style={{position:"absolute",pointerEvents:"auto",bottom:23,left:-22,width:44,height:30,borderRadius:6,border:"1px solid "+c.colour,background:"#0b1426",objectFit:"contain",transition:"transform 180ms ease-out",transformOrigin:"center bottom"}}
                  onPointerEnter={e=>{e.currentTarget.style.transform="scale(1.85)"}}
                  onPointerLeave={e=>{e.currentTarget.style.transform=""}}/>;
              })()}
              <span data-live-name="" style={{ position: "absolute", left: 0, bottom: 4, transform: "translateX(-50%)", whiteSpace: "nowrap", fontSize: focus === l.id ? 12 : 10.5, fontWeight: 800, color: c.colour, textShadow: "0 0 4px #000, 0 0 4px #000" }}>
                {c.label} <span data-live-count="" style={{ color: INK }} /> <span data-live-model="" style={{ color: MUTED }}>{modelCode(c.model, c.effort)}</span>
              </span>
            </span>
            </React.Fragment>
          );
        })}
        {fly ? (
          <span data-live-note={fly.h.key} style={{ ...abs, zIndex: 6, pointerEvents: "none" }}>
            <span style={{ position: "absolute", transform: "translate(-50%, -50%)", maxWidth: 190, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "2px 7px", borderRadius: 7, background: "#fff7d6", color: "#2a1c00", fontSize: 11, fontWeight: 700, boxShadow: `0 0 12px ${byId.get(fly.h.from)?.colour ?? "#fff"}` }}>
              {byId.get(fly.h.to)?.notes?.[0]?.words || (fly.h.kind === "new" ? `new chat: ${byId.get(fly.h.to)?.label}` : "message")}
            </span>
          </span>
        ) : null}
        {!live ? <button type="button" data-live-follow-key="" onClick={() => { v.current.follow = true; setLive(true); }} style={{ position: "absolute", right: PAD_R + 6, bottom: PAD_B + 4, zIndex: 7, height: 22, padding: "0 9px", borderRadius: 7, border: "1px solid #7dffb0", background: "#0d0620", color: "#7dffb0", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>Live ▸</button> : null}
        {!data.lines.length ? <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: MUTED, fontSize: 12 }}>No chat did a step in the last day.</span> : null}
      </div>
      {(
        <div data-live-keys={used.length} className="flex flex-wrap items-center" style={{ gap: compact ? "2px 7px" : "3px 10px", padding: "3px 2px" }}>
          {used.map((k) => <span key={k} data-status={k} data-live-key={k} title="Right-click to change its colour" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: compact ? 10 : 11, color: ink(k), fontWeight: 700, cursor: "context-menu" }}><span aria-hidden style={{ width: 11, height: 4, borderRadius: 2, background: ink(k) }} />{STATUS[k].word}</span>)}
          <span style={{ marginLeft: "auto", display: "inline-flex", gap: 4 }}>
            <button type="button" data-live-font-key={look.font} title={`Names in ${CHART_FONTS.find((x) => x.id === look.font)?.name}: press for the next font (right-click goes back)`}
              onClick={() => keepLook({ ...look, font: cycled(CHART_FONTS, look.font) as ChartLook["font"] })} onContextMenu={(e) => { e.preventDefault(); keepLook({ ...look, font: cycled(CHART_FONTS, look.font, -1) as ChartLook["font"] }); }}
              style={{ height: 20, padding: "0 7px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "#0d0620", color: INK, fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: fontCss(look.font) }}>Aa</button>
            <button type="button" data-live-icons-key={look.icons} title={`Icons as ${CHART_ICONS.find((x) => x.id === look.icons)?.name}: press for the next look (right-click goes back)`}
              onClick={() => keepLook({ ...look, icons: cycled(CHART_ICONS, look.icons) as ChartLook["icons"] })} onContextMenu={(e) => { e.preventDefault(); keepLook({ ...look, icons: cycled(CHART_ICONS, look.icons, -1) as ChartLook["icons"] }); }}
              style={{ display: "grid", placeItems: "center", height: 20, width: 24, padding: 0, borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "#0d0620", cursor: "pointer" }}>
              <span style={{ display: "grid", placeItems: "center", ...iconBox("#7cc7ff", 14) }}><Hammer aria-hidden style={{ width: 9, height: 9, color: iconInk("#7cc7ff") }} /></span>
            </button>
          </span>
        </div>
      )}
      {menu}
      {compact
        ? side && card ? createPortal(<div data-live-card="" style={{ position: "fixed", zIndex: 90, left: Math.min(side.right + 8, window.innerWidth - 308), top: Math.max(8, Math.min(box.current!.getBoundingClientRect().top, window.innerHeight - 190)), width: 300, padding: "9px 11px", borderRadius: 10, background: "rgba(13,6,32,.97)", border: `1px solid ${tail(hl!).colour}`, pointerEvents: "none" }}>{card}</div>, document.body) : null
        : <div data-live-card="" style={{ height: 150, padding: "8px 2px", overflow: "hidden", borderTop: `1px solid ${GRID}` }}>{card ?? <span style={{ color: MUTED, fontSize: 12 }}>Point at a line for what it was doing. Press a line to fill the chart with it (the others keep going); press it again for all. Drag to move, Ctrl + wheel to zoom.</span>}</div>}
      {told && byId.get(told.chat) ? <TurnTold chat={byId.get(told.chat)!} turn={told.turn} who={(id) => byId.get(id)} onTurn={(n) => setTold(n === null ? null : { chat: told.chat, turn: n })} /> : null}
      {focused && compact ? <FocusTrail chat={byId.get(focused.chats[focused.chats.length - 1]!)!} /> : null}
      {focused && !compact ? <WhatItDid steps={byId.get(focused.chats[focused.chats.length - 1]!)!.steps} onPoint={(t) => { const p = t === null ? null : focused.pts.find((q) => q.at === t); setHover(p ? { line: focused.id, u: p.u } : null); }} /> : null}
    </div>
  );
}

/** 🏷 ICONS3: the chat in focus, its newest turn's steps to read (the card that follows the pointer cannot be pressed). */
function FocusTrail({ chat }: { chat: ChartChat }) {
  const last = chat.steps[chat.steps.length - 1];
  const steps = React.useMemo(() => (last ? chat.steps.filter((s) => s.turn === last.turn) : []), [chat.steps, last]);
  if (!steps.length) return null;
  return (
    <div data-live-focus-trail={chat.id} style={{ marginTop: 4, padding: "5px 8px", borderRadius: 9, border: `1px solid ${chat.colour}`, background: "rgba(8,4,16,.6)" }}>
      <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 2 }}><b style={{ color: chat.colour }}>{chat.emoji} {chat.label}</b>, its newest turn: point at a step for what it is, press it for each one</div>
      <StepTrail steps={steps} />
    </div>
  );
}

function handWords(h: Handoff, byId: Map<string, ChartChat>): string {
  const a = byId.get(h.from), b = byId.get(h.to), notes = b?.notes ?? [];
  return h.kind === "message" ? `${a?.label} sent ${b?.label} a message` : `${a?.label} started ${b?.label}${notes.length ? ` with ${notes.length} of your notes:\n${notes.slice(0, 6).map((n) => `• ${n.words}`).join("\n")}` : ""}`;
}

/** ⏰ WAKEWHY: one turn, opened by its mark: why it began, what it cost, what it did in order. The arrows go to the chat's other turns. */
function TurnTold({ chat, turn, who, onTurn }: { chat: ChartChat; turn: number; who: (id: string) => ChartChat | undefined; onTurn: (n: number | null) => void }) {
  const k = chat.turns.findIndex((t) => t.n === turn), t = chat.turns[k], steps = chat.steps.filter((s) => s.turn === turn);
  if (!t) return null;
  const key: React.CSSProperties = { flex: "none", display: "grid", placeItems: "center", width: 24, height: 24, padding: 0, borderRadius: 6, border: `1px solid ${GRID}`, background: "rgba(8,4,16,.6)", color: INK, cursor: "pointer" };
  const go = (d: number) => chat.turns[k + d]?.n;
  return (
    <div data-live-told={`${chat.id}:${turn}`} style={{ marginTop: 6, padding: "7px 9px", borderRadius: 10, border: `1px solid ${chat.colour}`, background: "rgba(8,4,16,.6)", fontSize: 12, lineHeight: 1.45, color: INK }}>
      <div style={{ display: "flex", gap: 5, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 0", minWidth: 0, overflowWrap: "anywhere" }}>
          <b style={{ color: chat.colour }}>{chat.emoji} {chat.label}</b> turn {k + 1} of {chat.turns.length}, {new Date(t.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }).replace(":", " ")}
          <div data-live-told-why=""><b style={{ color: isWake(t) ? CAUSE[causeOf(t, who)].ink : INK }}>{isWake(t) ? "Woke: " : "Began: "}{whyOf(t, who)}</b></div>
          <div data-live-told-cost="" style={{ color: MUTED }}>{costWords(chat, t)}{t.idle ? <span style={{ color: "#ff8a8a" }}> · not needed: it {IDLE_WORDS}</span> : null}</div>
        </div>
        <button type="button" aria-label="The turn before" disabled={k < 1} style={{ ...key, opacity: k < 1 ? 0.4 : 1 }} onClick={() => onTurn(go(-1)!)}><ChevronLeft aria-hidden style={{ width: 14, height: 14 }} /></button>
        <button type="button" aria-label="The next turn" disabled={k >= chat.turns.length - 1} style={{ ...key, opacity: k >= chat.turns.length - 1 ? 0.4 : 1 }} onClick={() => onTurn(go(1)!)}><ChevronRight aria-hidden style={{ width: 14, height: 14 }} /></button>
        <button type="button" data-live-told-shut="" aria-label="Close" style={key} onClick={() => onTurn(null)}><X aria-hidden style={{ width: 14, height: 14 }} /></button>
      </div>
      {steps.length ? <div style={{ margin: "4px 0 2px" }}><StepTrail steps={steps} /></div> : null}
      {steps.length ? <WhatItDid steps={steps} /> : null}
    </div>
  );
}

/** What a line was doing at one place: the chat, its model and effort, whose turn it was, the step and the thinking round it. */
function Card({ line, u, mark, chat, ink, who }: { line: LiveLine; u: number; mark?: { chat: string; i: number }; chat: ChartChat; ink: InkOf; who: (id: string) => ChartChat | undefined }) {
  const p = (mark && line.pts.findLast((q) => q.chat === mark.chat && q.i === mark.i)) || stepAt(line, u), s = p ? chat.steps[p.i] : undefined;
  const turn = s ? chat.turns.find((t) => t.n === s.turn) : undefined;
  const mine = s ? chat.steps.filter((q) => q.turn === s.turn) : [];
  const thought = mine.filter((q) => q.kind === "think");
  const rate = perMinute(chat.steps.reduce((a, q) => a + q.tokens, 0), activeMs(chat.steps.map((q) => q.at)));
  const facts = turnFacts(chat), len = lengthAt(line, mark && p ? p.u : u), from = len && line.pts[len.from]!, to = len && line.pts[len.to]!;
  const near = p && s ? thought.reduce<(typeof thought)[number] | null>((a, b) => (!a || Math.abs(b.at - s.at) < Math.abs(a.at - s.at) ? b : a), null) : null;
  return (
    <div data-live-card-of={chat.id} style={{ fontSize: 12, lineHeight: 1.45, color: INK }}>
      <div><b style={{ color: chat.colour }}>{chat.emoji} {chat.label}</b> <b data-live-card-model="">{modelName(chat.model)}{chat.effort ? ` ${chat.effort}` : ""}</b> <span style={{ color: MUTED }}>{[tok(at(line, u).cum), rate ? `${tok(rate)} a minute` : "", weekWords(chat.weekPct)].filter(Boolean).join(" · ")}</span></div>
      <div data-live-card-turns={facts.turns}><b>{facts.turns} turn{facts.turns === 1 ? "" : "s"}</b> · <b>{tok(facts.avg)}</b> a turn on average</div>
      {s ? <div data-live-card-turn={turn?.by ?? "wake"} style={{ color: turn?.by === "J" ? "#fff" : AMBER }}>Turn {facts.nth(s.turn)}: {turn?.by === "J" ? "your message" : turn ? `${isWake(turn) ? "woke, " : ""}${whyOf(turn, who)}` : "a wake"}</div> : null}
      {s && turn ? <div data-live-card-cost="" style={{ color: MUTED }}>{costWords(chat, turn)}{turn.idle ? <span style={{ color: "#ff8a8a" }}> · {IDLE_WORDS}</span> : null}</div> : null}
      {s && len && from && to ? <div data-live-card-status={len.status} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b style={{ color: ink(len.status) }}>{STATUS[len.status].word}</b> <span style={{ color: MUTED }}>{tok(to.cum - from.cum)} in {spanOf(to.u - from.u)} ·</span> {s.what || "Thinking"}</div> : null}
      {mine.length > 1 ? <div data-live-card-steps="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{turnGroups(mine).map((g, k) => <React.Fragment key={k}>{k ? <span style={{ color: MUTED }}> › </span> : null}<span style={{ color: toolColour(g.tool), fontWeight: s && s.at >= g.from && s.at <= g.to ? 800 : 400 }}>{g.tool}{g.n > 1 ? ` ×${g.n}` : ""}</span></React.Fragment>)}</div> : null}
      {near ? <div data-live-card-think="" style={{ color: MUTED, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Thought {thought.length === 1 ? "once" : `${thought.length} times`} this turn{near.what ? `, here before: ${near.what}` : ""}</div> : null}
    </div>
  );
}
