/**
 * 🌪 PLAYFEEL2: wind streaks, as the game draws them (🌬 FEEL's WindStreaks.java): thin white lines radiating from
 * where you are heading (the velocity in the camera's frame; moving sideways gives near-parallel lines), from
 * `streaks.start` blocks a second to full at `streaks.full`, plus bursts from events. Drawn on a 2D canvas laid over
 * Play's view (the game's HUD layer), in CSS pixels where the game uses GUI pixels.
 */
import type { Feel } from "./feel.ts";

const frac = (v: number) => v - Math.floor(v);
const fs = Math.fround;

/** Where on screen the streaks come from: the travel direction in view space (WindStreaks.extract). */
type V3 = readonly [number, number, number];
export function focusOf(w: number, h: number, v: V3, fwd: V3, up: V3, left: V3) {
  const cx = w / 2, cy = h / 2, half = Math.max(w, h) / 2;
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-4) return { x: cx, y: cy };
  const dot = (a: V3) => (v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) / len;
  const vf = dot(fwd), vr = -dot(left), vu = dot(up), far = 3 * half;
  let sx: number, sy: number;
  if (vf > 0.05) { sx = (vr / vf) * half; sy = (-vu / vf) * half; }
  else { const lat = Math.max(1e-4, Math.hypot(vr, vu)); sx = (vr / lat) * far; sy = (-vu / lat) * far; }
  const off = Math.hypot(sx, sy);
  if (off > far) { sx *= far / off; sy *= far / off; }
  return { x: cx + sx, y: cy + sy };
}

/** The canvas over the view. `draw` each frame; it clears itself when the wind is still. */
export class WindStreaks {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private drawn = false;
  /** The last frame's count of streaks drawn (tests). */
  count = 0;

  constructor(host: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.dataset.windStreaks = "";
    Object.assign(this.canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2" });
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");
  }

  dispose() { this.canvas.remove(); }

  /**
   * `strength` 0-1 (Feel.sample().streak), the speed in the world `vel`, the camera's forward / up / left, and the time
   * in game ticks (clock + partial).
   */
  draw(feel: Feel, strength: number, vel: V3, fwd: V3, up: V3, left: V3, ticks: number) {
    const ctx = this.ctx, c = this.canvas;
    if (!ctx) return;
    const w = Math.max(1, c.clientWidth), h = Math.max(1, c.clientHeight);
    if (strength <= 0.01) { if (this.drawn) { ctx.clearRect(0, 0, c.width, c.height); this.drawn = false; } this.count = 0; return; }
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.drawn = true;
    const s = strength, half = Math.max(w, h) / 2;
    const { x: fx, y: fy } = focusOf(w, h, vel, fwd, up, left);
    const count = Math.round(feel.num("streaks.count", 28) * (0.4 + 0.6 * s));
    const alphaMax = feel.num("streaks.alpha", 0.32) * s;
    const length = feel.num("streaks.length", 0.22) * half * (0.5 + s);
    const inner = feel.num("streaks.inner", 0.22) * half;
    const rate = feel.num("streaks.speed", 0.07) * (0.6 + s);
    const time = ticks * rate;
    const reach = Math.hypot(Math.max(fx, w - fx), Math.max(fy, h - fy));
    let n = 0;
    for (let i = 0; i < count; i++) {
      const seed = fs(i * 12.9898);
      const angle = frac(fs(Math.sin(seed)) * 43758.545) * Math.PI * 2;
      const lifeT = frac(time + frac(fs(Math.sin(seed + 1.7)) * 24634.63));
      const r = inner + lifeT * (reach - inner);
      const sx = fx + Math.cos(angle) * r, sy = fy + Math.sin(angle) * r;
      if (sx < -length || sy < -length || sx > w + length || sy > h + length) continue;
      const a = alphaMax * Math.sin(lifeT * Math.PI);
      if (a * 255 < 3) continue;
      const l = Math.max(2, length * (0.5 + 0.5 * frac(fs(Math.sin(seed + 3.1)) * 9631.7)));
      // Thin: bright at the outer end, gone at the inner.
      const ex = sx + Math.cos(angle) * l, ey = sy + Math.sin(angle) * l;
      const g = ctx.createLinearGradient(sx, sy, ex, ey);
      g.addColorStop(0, "rgba(244,248,255,0)");
      g.addColorStop(1, `rgba(244,248,255,${a.toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      n++;
    }
    this.count = n;
  }
}
