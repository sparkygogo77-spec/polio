"use client";
/**
 * 🐂 BULLMAP (J, 9 Dec 2026: "lets make this a model small enough to fit in the animation map"): the Rage Bull's ram
 * as a small 3D model in a step of the map. Its real model (the 51 boxes of rage_bull.bbmodel, `bull3d.ts`), lit and
 * galloping over ground that runs under it at its real speed, with the blocks it has broken so far beside it: the
 * count comes from the Construct Lab's destruction loop played once with J's values (`ramRun.ts`).
 *
 *   enter: it forms from the ground up over the charge;  loop: the run;  leave: it stands and fades.
 *
 * It only draws while it is on screen.
 */
import * as React from "react";
import rageBull from "@/features/constructlab/constructs/rage_bull.json";
import { drawBull3d, type Box6 } from "@/features/constructlab/bull3d";
import { bullSize, gameValues, type Construct, type Values } from "@/features/constructlab/model";
import { brokenBy, ramRun, type RamRun } from "@/features/constructlab/ramRun";
import type { Role } from "./mapRules";

const BULL = rageBull as unknown as Construct;
const SANS = "Inter, system-ui, sans-serif";

/** J's values: the Construct Lab's saved sliders if he moved them, else his game file's. */
function values(): Values {
  const v = gameValues(BULL);
  try {
    const raw = JSON.parse(localStorage.getItem(`polio.constructlab.${BULL.id}.v1`) ?? "{}") as Record<string, number | undefined>;
    for (const s of BULL.settings) { const n = raw[s.key]; if (typeof n === "number" && Number.isFinite(n)) v[s.key] = n; }
  } catch { /* first visit */ }
  return v;
}

let run: RamRun | null = null;
/** The ram, played once per visit (a few milliseconds). */
export function bullRun(): RamRun { return (run ??= ramRun(BULL, values())); }
let blocksLong: number | null = null;
const bullLength = () => (blocksLong ??= bullSize(BULL, values()).length);

/** Seconds a step of the ram lasts, by its role. */
export function bullSeconds(role: Role): number {
  const r = bullRun();
  return role === "enter" ? Math.max(0.5, r.charge) : role === "leave" ? Math.max(0.5, r.fade) : Math.max(1, r.run);
}

/** One frame: the bull at `t` seconds into its step. Returns the blocks broken so far. */
export function drawBullFrame(g: CanvasRenderingContext2D, w: number, h: number, t: number, role: Role, tint: string): number {
  const r = bullRun();
  const len = bullSeconds(role);
  const tt = t % len;
  const ground = h * 0.8;
  g.clearRect(0, 0, w, h);
  /* sky to ground: a dim hillside band, the tunnel floor glowing where it has been */
  g.fillStyle = "rgba(60,44,30,.55)"; g.fillRect(0, ground, w, h - ground);
  g.fillStyle = "rgba(90,150,70,.6)"; g.fillRect(0, ground, w, 2);
  const size = w * 0.7;
  /* the model drawn `size` px long is the bull's real length in blocks: the ground runs under it at its real speed */
  const pxPerBlock = size / Math.max(1, bullLength());
  const moving = role === "loop" || role === "step";
  const along = moving ? tt * r.speed * pxPerBlock : 0;
  g.fillStyle = "rgba(255,255,255,.18)";
  for (let x = -(along % (pxPerBlock * 4)); x < w; x += pxPerBlock * 4) g.fillRect(x, ground + 4, 1, h - ground - 6);
  const broken = moving ? brokenBy(r, tt) : role === "leave" ? r.total : 0;
  if (moving) {
    /* bits it throws off its nose, more as the count climbs */
    const rate = Math.min(14, (brokenBy(r, tt) - brokenBy(r, Math.max(0, tt - 0.5))) / 3);
    for (let i = 0; i < rate; i++) {
      const p = ((tt * 3 + i * 0.37) % 1), sx = w * 0.82 - p * w * 0.5, sy = ground - 4 - Math.sin(p * Math.PI) * h * 0.35 * (0.5 + (i % 3) / 3);
      g.fillStyle = i % 3 ? "rgba(140,110,80,.85)" : "rgba(150,150,160,.85)";
      g.fillRect(sx, sy, 3, 3);
    }
    g.fillStyle = `${tint}55`; g.fillRect(0, ground - 1, w * 0.3, 2);
  }
  const formed = role === "enter" ? Math.min(1, tt / Math.max(0.3, len * 0.8)) : 1;
  const alpha = role === "leave" ? Math.max(0.05, 1 - tt / len) : role === "enter" ? 0.5 + 0.5 * formed : 1;
  drawBull3d(g, BULL.model.boxes as unknown as Box6[], w * 0.5, ground, size, {
    yaw: -0.55, pitch: 0.32, gallop: moving ? tt * Math.PI * 4.4 : 0, stride: moving ? 0.6 : 0, formed, alpha,
  });
  return broken;
}

export function BullPuppet({ role, tint, w = 132, h = 92, t: fixed }: { role: Role; tint: string; w?: number; h?: number; t?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [broken, setBroken] = React.useState(0);
  const fixedRef = React.useRef(fixed);
  fixedRef.current = fixed;
  React.useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let raf = 0, seen = true, shown = -1, last = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!seen) return;
      const n = drawBullFrame(g, w, h, fixedRef.current ?? (now - t0) / 1000, role, tint);
      if (n !== shown && now - last > 150) { shown = n; last = now; setBroken(n); }
    };
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); });
    io?.observe(c);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [role, tint, w, h]);
  return (
    <span data-animmap-bull="" data-role={role} style={{ display: "flex", flexDirection: "column", alignItems: "stretch", width: w }}>
      <canvas ref={ref} data-animmap-puppet="rage_bull" data-animmap-bull3d="" style={{ width: w, height: h, display: "block" }} />
      <span data-animmap-broken={broken} style={{ padding: "2px 6px", background: "rgba(0,0,0,.35)", color: "#f6f1ff", font: `700 10px ${SANS}`, textAlign: "left", whiteSpace: "nowrap" }}>
        {broken} blocks broken
      </span>
    </span>
  );
}
