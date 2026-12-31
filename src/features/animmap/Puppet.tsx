"use client";
/**
 * 🎞 ANIMMAP: the little stage in the middle of the chain. It plays the picked step on loop from the take's own data
 * (the first-person lab's clip: the arm's place, the light, the construct forming), drawn flat so it costs nothing.
 * Steps with no clip yet (the webshooter states) draw the line doing its job. The lab itself opens with one press.
 */
import * as React from "react";
import { sampleTake, type Take } from "@/features/fplab/clip";
import lanternCharge from "@/features/fplab/clips/lantern-charge.json";
import ringConstruct from "@/features/fplab/clips/ring-construct.json";
import { puppetKind, type ClipRef, type Role } from "./mapRules";
import { BullPuppet } from "./BullPuppet";

type ClipLite = { id: string; takes: Take[] };
const FILES: Record<string, ClipLite> = { "lantern-charge": lanternCharge as unknown as ClipLite, "ring-construct": ringConstruct as unknown as ClipLite };
export const takeOf = (c?: ClipRef) => (c ? FILES[c.file]?.takes.find((t) => t.id === c.take) ?? null : null);
/** "lantern-charge/game" → 16: the take lengths, so a queued step without its own seconds lasts as long as its take. */
export const DURATIONS: Record<string, number> = Object.fromEntries(Object.values(FILES).flatMap((f) => f.takes.map((t) => [`${f.id}/${t.id}`, t.duration])));

/** Draws one frame of `clip` (or of a step with no clip) at `t` seconds into it. Exported for the queue's stage. */
export function drawFrame(g: CanvasRenderingContext2D, w: number, h: number, clip: ClipRef | undefined, t: number, tint: string, role: Role) {
  g.clearRect(0, 0, w, h);
  const take = takeOf(clip);
  if (take) {
    const from = clip?.from ?? 0, to = clip?.to ?? take.duration;
    const tt = from + (t % Math.max(0.1, to - from));
    const s = sampleTake(take, tt);
    /* camera space → the box: x right, y up, z toward the eye (nearer = bigger). */
    const fx = w / 2 + s.fp.p[0] * w * 0.9, fy = h / 2 - s.fp.p[1] * h * 1.1;
    const near = Math.max(0.5, Math.min(1.6, 0.7 / Math.max(0.2, -s.fp.p[2])));
    g.lineCap = "round";
    g.strokeStyle = "rgba(230,220,255,.55)"; g.lineWidth = 9 * near;
    g.beginPath(); g.moveTo(w * 0.86, h + 6); g.lineTo(fx, fy); g.stroke();
    if (s.fpL) {
      const lx = w / 2 + s.fpL.p[0] * w * 0.9, ly = h / 2 - s.fpL.p[1] * h * 1.1;
      g.beginPath(); g.moveTo(w * 0.14, h + 6); g.lineTo(lx, ly); g.stroke();
    }
    const glow = Math.max(0, s.glow);
    const r = (5 + glow * 4) * near;
    const grd = g.createRadialGradient(fx, fy, 0, fx, fy, r * 2.4);
    grd.addColorStop(0, tint); grd.addColorStop(1, "transparent");
    g.fillStyle = grd; g.beginPath(); g.arc(fx, fy, r * 2.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = tint; g.lineWidth = 2.5; g.beginPath(); g.arc(fx, fy, 5 * near, 0, Math.PI * 2); g.stroke();
    if (s.construct.formed > 0) {
      const n = Math.round(s.construct.formed * 12);
      g.globalAlpha = Math.max(0.2, s.construct.alpha);
      g.fillStyle = tint;
      for (let i = 0; i < n; i++) g.fillRect(w * 0.2 + (i % 4) * 11, h * 0.18 + Math.floor(i / 4) * 11, 9, 9);
      g.globalAlpha = 1;
    }
    return;
  }
  /* No clip: the line doing its job (shot out on enter, held taut on a loop, let go on leave). */
  const p = (t % 1.2) / 1.2;
  const ax = w * 0.78, ay = h * 0.82, bx = w * 0.2, by = h * 0.18;
  const k = role === "enter" ? p : role === "leave" ? 1 - p : 1;
  const sway = role === "loop" ? Math.sin(t * 3) * 10 : 0;
  g.strokeStyle = tint; g.lineWidth = 1.6; g.setLineDash(role === "leave" ? [3, 4] : []);
  g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2 + sway, (ay + by) / 2 + 12, ax + (bx - ax) * k, ay + (by - ay) * k); g.stroke();
  g.setLineDash([]);
  g.fillStyle = "rgba(230,220,255,.7)"; g.beginPath(); g.arc(ax, ay, 6, 0, Math.PI * 2); g.fill();
}

/** A canvas that loops `clip` while it is on screen; a step that names a model (🐂 BULLMAP) plays that model small. */
export function Puppet({ model, ...p }: { clip?: ClipRef; tint: string; role: Role; w?: number; h?: number; t?: number; model?: string }) {
  const kind = puppetKind({ clip: p.clip, model });
  /* The line is a web line: on a step of Doctor Doom's it showed another thing's move. */
  if (kind === "none") return <span data-animmap-puppet="none" style={{ display: "grid", placeItems: "center", width: p.w ?? 132, height: p.h ?? 92, color: "rgba(230,220,255,.6)", fontSize: (p.w ?? 132) < 100 ? 9 : 11, textAlign: "center" }}>No preview yet</span>;
  if (kind === "bull") return <BullPuppet role={p.role} tint={p.tint} w={p.w} h={p.h} t={p.t} />;
  return <TakePuppet {...p} />;
}

function TakePuppet({ clip, tint, role, w = 132, h = 92, t: fixed }: { clip?: ClipRef; tint: string; role: Role; w?: number; h?: number; t?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const fixedRef = React.useRef(fixed);
  fixedRef.current = fixed;
  React.useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    let raf = 0, seen = true;
    const t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      /* 🐂 BULLMAP: the map is one long column now: only the boxes on screen draw. */
      if (seen) drawFrame(g, w, h, clip, fixedRef.current ?? (now - t0) / 1000, tint, role);
    };
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); });
    io?.observe(c);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [clip, tint, role, w, h]);
  return <canvas ref={ref} width={w} height={h} data-animmap-puppet={clip ? `${clip.file}/${clip.take}` : role} style={{ width: w, height: h, display: "block" }} />;
}
