"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, GripVertical, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/core/ui";
import { createFpsMonitor, subsystemLabel, type FpsFrame, type FpsMonitor } from "./fpsMonitor";

declare global {
  interface Window { __fpsMonitor?: FpsMonitor }
}

const columns = 60;
const gap = 12;
/* The bars along the bottom of the sandbox: the model console and the hotbar that sits on it. */
const bottomBars = "[data-model-board-foot],[data-play-hotbar]";
/* Solid and dark in either theme, so the numbers read over any scene. */
const darkTokens = {
  "--panel": "oklch(0.155 0.016 288)", "--elevated": "oklch(0.21 0.02 288)", "--hover": "oklch(0.25 0.026 288)",
  "--border": "oklch(0.3 0.03 288)", "--border-strong": "oklch(0.42 0.045 288)",
  "--fg": "oklch(0.93 0.008 288)", "--fg-muted": "oklch(0.72 0.016 288)",
  "--up": "oklch(0.8 0.18 150)", "--warn": "oklch(0.82 0.16 80)", "--down": "oklch(0.72 0.2 25)",
  colorScheme: "dark",
} as CSSProperties;
const format = (ms: number) => ms.toFixed(1);

function describe(frame: FpsFrame) {
  return [
    `${frame.severity} · ${format(frame.ms)} ms`,
    ...frame.tags.map(t => `${subsystemLabel(t.subsystem)} ${format(t.ms)} ms`),
    frame.duplicateWarning,
  ].filter(Boolean).join(" · ");
}

function Sparkline({ frames, select, selected }: {
  frames: FpsFrame[];
  select: (frame: FpsFrame) => void;
  selected?: number;
}) {
  const recent = frames.slice(-columns);
  const bars = recent.map((frame, index) => ({
    frame,
    x: columns - recent.length + index,
    y: 52 - Math.max(1, Math.round(Math.min(frame.ms, 120) * .4)),
    color: frame.severity === "smooth" ? "var(--fg-muted)" :
      frame.severity === "minor" ? "var(--warn)" : "var(--down)",
  }));
  return (
    <div className="relative h-14 rounded-sm bg-elevated" role="group" aria-label="Last 60 frames, capped at 120 milliseconds">
      <svg className="size-full" viewBox="0 0 300 56" preserveAspectRatio="none" aria-hidden>
        <path d="M0 42H300 M0 32H300" stroke="var(--border-strong)" strokeDasharray="3 3" />
        {bars.map(({ frame, x, y, color }) => (
          <g key={frame.id} fill={color}>
            <rect x={5*x+1} y={y} width={3} height={52-y} shapeRendering="crispEdges" />
            {frame.severity !== "smooth" &&
              <circle cx={5*x+2.5} cy={y} r={frame.severity === "critical" ? 3 : 2}
                stroke={selected === frame.id ? "var(--fg)" : undefined} />}
          </g>
        ))}
      </svg>
      {bars.map(({ frame, x }) => frame.severity !== "smooth" && (
        <Button key={frame.id} variant="ghost" title={describe(frame)} aria-label={describe(frame)}
          aria-pressed={selected === frame.id} onClick={() => select(frame)}
          className="absolute inset-y-0 h-full rounded-none border-0 p-0 hover:bg-fg/15"
          style={{ left: x * 100 / columns + "%", width: 100 / columns + "%" }} />
      ))}
    </div>
  );
}

/** A supplied monitor owns its frame loop. Pause freezes the view, leaving shared collection running. */
export function FpsStutterHud({ monitor }: { monitor?: FpsMonitor }) {
  const [local] = useState(() => createFpsMonitor());
  const [stats, setStats] = useState(local.snapshot);
  const source = useRef(monitor ?? local);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<FpsFrame>();
  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const [lift, setLift] = useState(gap);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (paused) return;
    let previous: number | undefined, lastRefresh = -Infinity, request = 0;
    const restart = () => { previous = undefined; };
    function tick(now: number) {
      const active = monitor ?? window.__fpsMonitor ?? local;
      if (source.current !== active) {
        source.current = active;
        previous = undefined;
        lastRefresh = -Infinity;
      }
      if (active === local && previous !== undefined && !document.hidden) {
        local.recordFrame(previous, now);
      }
      previous = document.hidden ? undefined : now;
      if (now - lastRefresh >= 200) {
        setStats(active.snapshot());
        lastRefresh = now;
      }
      request = requestAnimationFrame(tick);
    }
    document.addEventListener("visibilitychange", restart);
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [local, monitor, paused]);

  useEffect(() => {
    const element = panel.current!;
    function clamp() {
      const { width, height } = element.getBoundingClientRect();
      setPosition(p => p && ({
        left: Math.max(0, Math.min(p.left, window.innerWidth - width)),
        top: Math.max(0, Math.min(p.top, window.innerHeight - height)),
      }));
    }
    const observer = new ResizeObserver(clamp);
    observer.observe(element);
    window.addEventListener("resize", clamp);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", clamp);
    };
  }, []);

  /* Until it is dragged, it stands just above whichever bottom bars are under it; they wrap, and the hotbar comes with Play. */
  const placed = !!position;
  useEffect(() => {
    if (placed) return;
    function measure() {
      const box = panel.current!.getBoundingClientRect();
      let top = window.innerHeight;
      document.querySelectorAll(bottomBars).forEach(bar => {
        const b = bar.getBoundingClientRect();
        if (b.height && b.top > window.innerHeight / 2 && b.right > box.left && b.left < box.right) top = Math.min(top, b.top);
      });
      setLift(Math.round(window.innerHeight - top) + gap);
    }
    measure();
    const timer = window.setInterval(measure, 500);
    return () => window.clearInterval(timer);
  }, [placed]);

  const warning = selected ? selected.duplicateWarning : stats.duplicateWarning;
  if (typeof document === "undefined") return null;
  /* On the page itself, like the other labs: inside the dock its layer and its place were the dock's. */
  return createPortal(
    <aside ref={panel} aria-label="Frame performance"
      style={{ ...darkTokens, ...(position ?? { right: gap, bottom: lift }), maxHeight: `calc(100dvh - ${(position ? 0 : lift) + gap}px)` }}
      className="pointer-events-auto fixed z-[110] w-80 max-w-[calc(100vw-1.5rem)] select-none overflow-auto overscroll-contain rounded-lg border border-border bg-panel p-2 text-plain text-fg shadow-2xl tabular-nums"
      onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      <div className="flex items-center gap-1">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-1 active:cursor-grabbing"
          title="Drag to move"
          onPointerDown={e => {
            if (e.button !== 0) return;
            const rect = panel.current!.getBoundingClientRect();
            drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current) return;
            const box = panel.current!;
            setPosition({
              left: Math.max(0, Math.min(e.clientX - drag.current.x, innerWidth - box.offsetWidth)),
              top: Math.max(0, Math.min(e.clientY - drag.current.y, innerHeight - box.offsetHeight)),
            });
          }}>
          <GripVertical size={14} className="text-fg-muted" />
          <strong className={paused ? "text-warn" : "text-up"}>{stats.frames.length ? Math.round(stats.fps) : "—"} FPS</strong>
          <span className="text-fg-muted">Worst {format(stats.worst)} ms</span>
        </div>
        <Button size="iconXs" variant="ghost" aria-label={paused ? "Resume" : "Pause"} title={paused ? "Resume" : "Pause"}
          onClick={() => { setSelected(undefined); setPaused(!paused); }}>
          {paused ? <Play /> : <Pause />}
        </Button>
        <Button size="iconXs" variant="ghost" aria-label="Reset" title="Reset frame history"
          onClick={() => {
            source.current.reset();
            setStats(source.current.snapshot());
            setSelected(undefined);
          }}><RotateCcw /></Button>
        <Button size="iconXs" variant="ghost" aria-label={collapsed ? "Expand" : "Collapse"}
          aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </Button>
      </div>
      {!collapsed && <div className="mt-1 space-y-1.5">
        <Sparkline frames={stats.frames} selected={selected?.id}
          select={frame => { setSelected(frame); setPaused(true); }} />
        <div className="flex justify-between text-fg-muted">
          <span>P95 {format(stats.p95)} ms · P99 {format(stats.p99)} ms</span>
          <span>{paused ? "Paused" : `${stats.stutters} stutters / ${stats.frames.length}`}</span>
        </div>
        <div className="rounded-sm bg-accent-soft px-1.5 py-1 break-words">
          <strong>Top strain</strong> · {stats.topStrain}
        </div>
        {warning && <div className="break-words text-warn">Check duplicates · {warning}</div>}
        {selected ? <div className="flex flex-wrap gap-1">
          <strong>{format(selected.ms)} ms · {selected.severity}</strong>
          {selected.tags.map(tag => <span key={tag.subsystem} className="rounded-sm bg-elevated px-1">
            {subsystemLabel(tag.subsystem)} {format(tag.ms)} ms
          </span>)}
          {!selected.tags.length && <span>No subsystem timings</span>}
        </div> : <div className="text-small text-fg-muted">Select a dot to freeze and inspect a stutter</div>}
      </div>}
    </aside>, document.body);
}

export default FpsStutterHud;
