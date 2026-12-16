"use client";
/**
 * 🫨 FEELPACK: one construct forming from scattered points, holding and shattering piece by piece, on loop, lit by the
 * ring's own light (forms.ts). Drag to turn round it; the button pauses. Draws only while it is on screen.
 */
import * as React from "react";
import { Pause, Play } from "lucide-react";
import { formOf, type Construct, type Values } from "./model";
import { GRAVITY, RING, feelBetween, lightAt, litBy, phaseAt, pieceAt, piecesOf, type V3 } from "./forms";
import { postFeel } from "@/features/playtest/feel/bus";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const SAY: Record<string, string> = { form: "forming", hold: "holding", shatter: "shattering", gap: "gone" };

const rgbOf = (hex: string): [number, number, number] => { const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export function Forming({ c, v }: { c: Construct; v: Values }) {
  const spec = formOf(c, v);
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = React.useState(false);
  const [now, setNow] = React.useState({ phase: "form", pieces: 0 });
  const shapeKey = spec ? `${JSON.stringify(spec.shape)}|${spec.piece}|${spec.scatter}` : "";
  const pieces = React.useMemo(() => (spec ? piecesOf(spec, c.model) : []), [c.id, shapeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = React.useRef({ spec, paused, t: 0, yaw: 0.55, drag: null as null | { x: number; yaw: number } });
  live.current.spec = spec; live.current.paused = paused;

  React.useEffect(() => {
    const cv = ref.current;
    if (!cv || !pieces.length) return;
    /* the view: round the middle of the construct at home, far enough to see all of it with room for the pieces flying */
    let cx = 0, cy = 0, cz = 0, R = 0;
    for (const p of pieces) { cx += p.home[0]; cy += p.home[1]; cz += p.home[2]; }
    cx /= pieces.length; cy /= pieces.length; cz /= pieces.length;
    for (const p of pieces) R = Math.max(R, Math.hypot(p.home[0] - cx, p.home[1] - cy, p.home[2] - cz));
    const target: V3 = [cx * 0.6 + RING[0] * 0.4, Math.max(0.9, cy), cz * 0.7 + RING[2] * 0.3];
    let raf = 0, seen = true, last = performance.now(), lastShown = "";
    const io = new IntersectionObserver((e) => { seen = e[0]?.isIntersecting ?? true; if (seen && !raf) raf = requestAnimationFrame(frame); }, { threshold: 0.01 });
    io.observe(cv);
    function frame(ms: number) {
      raf = 0;
      if (!seen || document.hidden || !cv) return;
      const L = live.current, f = L.spec;
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      if (!f) return;
      const t0 = L.t;
      if (!L.paused) L.t += dt;
      for (const k of feelBetween(f, t0, L.t)) postFeel(k, 0.8);
      const t = L.t, dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext("2d");
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      /* the camera */
      const D = Math.max(5, R * 2.5 + f.scatter * 0.6), pitch = 0.32, yaw = L.yaw;
      const eye: V3 = [target[0] + Math.sin(yaw) * Math.cos(pitch) * D, target[1] + Math.sin(pitch) * D, target[2] + Math.cos(yaw) * Math.cos(pitch) * D];
      const fw = norm([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), foc = H * 1.15;
      const proj = (p: V3): [number, number, number] | null => {
        const d: V3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = dot(d, fw);
        return z < 0.2 ? null : [W / 2 + (dot(d, rt) / z) * foc, H * 0.56 - (dot(d, up) / z) * foc, z];
      };
      /* night, and the ground in blocks */
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#05060f"); sky.addColorStop(1, "#0b1020"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const light = lightAt(f, t), [r0, g0, b0] = rgbOf(f.colour);
      const pool = proj([RING[0], 0, RING[2] - 1]);
      if (pool && light > 0.01) {
        const rad = (6 / pool[2]) * foc * Math.min(1.4, 0.4 + light / 2.2), gr = g.createRadialGradient(pool[0], pool[1], 0, pool[0], pool[1], rad);
        gr.addColorStop(0, `rgba(${r0},${g0},${b0},${Math.min(0.42, light * 0.14)})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      g.strokeStyle = "rgba(150,170,210,0.1)"; g.lineWidth = 1; g.beginPath();
      const span = Math.ceil(R + f.scatter + 3);
      for (let i = -span; i <= span; i++) for (const [a, b] of [[[i, 0, -span * 1.6], [i, 0, span * 0.6]], [[-span, 0, i * 1.1 - span * 0.5], [span, 0, i * 1.1 - span * 0.5]]] as [V3, V3][]) {
        const pa = proj(a), pb = proj(b); if (pa && pb) { g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); }
      }
      g.stroke();
      /* the pieces, far first */
      const drawn: [number, number, number, number, number, number][] = [];
      for (const pc of pieces) {
        const n = pieceAt(f, pc, t);
        if (n.alpha <= 0.01 || n.size <= 0.01) continue;
        const q = proj(n.p); if (!q) continue;
        drawn.push([q[2], q[0], q[1], (f.piece * n.size * foc) / q[2], n.alpha, litBy(f, n.p, t, n.heat) + n.heat * 0.35]);
      }
      drawn.sort((a, b) => b[0] - a[0]);
      for (const [, x, y, s, a, l] of drawn) {
        const col = (k: number) => Math.round(Math.min(255, k * Math.min(1, l)));   /* saturated, never washed to white (mod-design 35) */
        g.fillStyle = `rgba(${col(r0)},${col(g0)},${col(b0)},${a})`;
        const side = Math.max(0.8, s * 1.15);
        g.fillRect(x - side / 2, y - side / 2, side, side);
      }
      /* the glow: added light round the brightest pieces and the ring */
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < drawn.length; i += drawn.length > 1200 ? 3 : 1) {
        const [, x, y, s, a, l] = drawn[i]!; if (l < 0.75) continue;
        g.fillStyle = `rgba(${r0},${g0},${b0},${Math.min(0.12, (l - 0.7) * 0.12) * a})`; const h = s * 3.2; g.fillRect(x - h / 2, y - h / 2, h, h);
      }
      const ring = proj(RING);
      if (ring && light > 0.01) {
        const rr = (0.9 / ring[2]) * foc * (0.5 + light / 2.2), gr = g.createRadialGradient(ring[0], ring[1], 0, ring[0], ring[1], rr);
        gr.addColorStop(0, `rgba(255,255,255,${Math.min(0.9, light * 0.4)})`); gr.addColorStop(0.25, `rgba(${r0},${g0},${b0},${Math.min(0.7, light * 0.3)})`); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(ring[0] - rr, ring[1] - rr, rr * 2, rr * 2);
      }
      g.globalCompositeOperation = "source-over";
      const ph = phaseAt(f, t).phase;
      if (ph !== lastShown) { lastShown = ph; setNow({ phase: ph, pieces: pieces.length }); }
      cv.dataset.phase = ph; cv.dataset.light = light.toFixed(2); cv.dataset.drawn = String(drawn.length);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    const wake = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener("visibilitychange", wake); };
  }, [pieces]);

  if (!spec) return null;
  const btn: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.6)", color: INK, font: `700 12px ${SANS}`, cursor: "pointer" };
  return (
    <div data-cl-forming={c.id} style={{ position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${EDGE}` }}>
      <canvas ref={ref} data-cl-forming-canvas="" title="Drag to turn round it"
        onPointerDown={(e) => { live.current.drag = { x: e.clientX, yaw: live.current.yaw }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = live.current.drag; if (d) live.current.yaw = d.yaw - (e.clientX - d.x) * 0.008; }}
        onPointerUp={() => { live.current.drag = null; }}
        style={{ width: "100%", height: 320, display: "block", cursor: "grab", touchAction: "none" }} />
      <div style={{ position: "absolute", left: 10, top: 10, display: "flex", gap: 8, alignItems: "center", pointerEvents: "none" }}>
        <span data-cl-forming-phase={now.phase} style={{ padding: "3px 9px", borderRadius: 7, background: `${spec.colour}26`, border: `1px solid ${spec.colour}`, color: INK, font: `800 12px ${SANS}` }}>{c.emoji} {SAY[now.phase] ?? now.phase}</span>
        <span style={{ color: DIM, font: `600 11.5px ${SANS}` }}>{now.pieces} pieces · forms {spec.formS.toFixed(2)} s · breaks {spec.shatterS.toFixed(2)} s · falls at {GRAVITY} blocks/s²</span>
      </div>
      <div style={{ position: "absolute", right: 10, top: 10 }}>
        <button type="button" data-cl-forming-pause="" aria-pressed={paused} title={paused ? "Play" : "Pause"} onClick={() => setPaused(!paused)} style={btn}>{paused ? <Play size={13} /> : <Pause size={13} />}</button>
      </div>
    </div>
  );
}

function dot(a: V3, b: V3) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a: V3): V3 { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
