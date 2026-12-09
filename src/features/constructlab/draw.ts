/**
 * 🐂 CONSTRUCTLAB: drawing the two pictures (no imports: the layout is tested in Node).
 *  - the strip from above: the player's feet at the left, the tunnel to scale in blocks, the bull to scale in the middle;
 *  - the loop from the side: the slice down the middle of the run (sim.ts).
 */
import { stripLayout, type Construct, type Values } from "./model";
export { stripLayout };
import { MATS, type Scene } from "./sim";

type Track = { tunnelEnd: number; spawn: number; stop: number; travelled: number; size: { k: number; nose: number; rump: number } };

const RED = "#ff3b3b";

function bullFromAbove(ctx: CanvasRenderingContext2D, c: Construct, k: number, px: number, cx: number, cy: number, alpha: number) {
  const boxes = [...c.model.boxes].sort((a, b) => a[4] - b[4]);
  for (const [x0, z0, x1, z1, top] of boxes) {
    /* nose is -z in the model; along the run is +x on screen */
    const sx = cx - z1 * k * px, sw = (z1 - z0) * k * px, sy = cy + x0 * k * px, sh = (x1 - x0) * k * px;
    const lift = Math.min(1, top / 31);
    ctx.fillStyle = `rgba(${Math.round(150 + 105 * lift)},${Math.round(30 + 50 * lift)},${Math.round(36 + 40 * lift)},${alpha * (0.35 + 0.4 * lift)})`;
    ctx.fillRect(sx, sy, sw, sh);
  }
}

export function drawStrip(ctx: CanvasRenderingContext2D, c: Construct, v: Values, t: Track, ghost: Track | null, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  const span = Math.max(t.tunnelEnd, ghost?.tunnelEnd ?? 0);
  const lay = stripLayout(t, W, span);
  const D = v.diameter;
  const cy = H / 2 + 8;
  const half = Math.min((D / 2) * lay.px, H / 2 - 20);
  /* block grid: every block faint, every 8 stronger with its number */
  ctx.font = "700 10px ui-sans-serif, system-ui";
  ctx.textAlign = "center";
  const every = lay.px > 5 ? 1 : lay.px > 2 ? 2 : 4;
  for (let b = 0; b <= span + 0.01; b += every) {
    const x = lay.x0 + b * lay.px;
    const major = b % 8 === 0;
    ctx.strokeStyle = major ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.08)";
    ctx.beginPath(); ctx.moveTo(x, cy - half - (major ? 6 : 0)); ctx.lineTo(x, cy + half); ctx.stroke();
    if (major) { ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillText(String(b), x, cy - half - 9); }
  }
  /* the old run, ghosted while dragging */
  if (ghost && Math.abs(ghost.tunnelEnd - t.tunnelEnd) > 0.01) {
    const g = stripLayout(ghost, W, span);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.strokeRect(lay.x0, cy - half, g.end - lay.x0, half * 2); ctx.setLineDash([]);
  }
  /* the tunnel */
  const grad = ctx.createLinearGradient(lay.x0, 0, lay.end, 0);
  grad.addColorStop(0, "rgba(255,59,59,0.10)"); grad.addColorStop(1, "rgba(255,59,59,0.30)");
  ctx.fillStyle = grad; ctx.fillRect(lay.x0, cy - half, lay.end - lay.x0, half * 2);
  ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.strokeRect(lay.x0, cy - half, lay.end - lay.x0, half * 2); ctx.lineWidth = 1;
  /* where it appears and where it stops */
  bullFromAbove(ctx, c, t.size.k, lay.px, lay.spawn, cy, 0.35);
  bullFromAbove(ctx, c, t.size.k, lay.px, (lay.spawn + lay.stop) / 2, cy, 1);
  bullFromAbove(ctx, c, t.size.k, lay.px, lay.stop, cy, 0.35);
  /* the player */
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(lay.x0, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.textAlign = "left"; ctx.fillText("you", lay.x0 - 10, cy + half + 13);
  ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.font = "800 12px ui-sans-serif, system-ui";
  ctx.fillText(`${t.tunnelEnd.toFixed(1)} blocks`, lay.end, cy + half + 14);
  return lay;
}

/** The loop's side slice, scaled to fit. */
export function drawScene(ctx: CanvasRenderingContext2D, c: Construct, s: Scene, W: number, H: number, sky = false) {
  ctx.clearRect(0, 0, W, H);
  const px = Math.min(W / s.W, H / s.H);
  const ox = (W - s.W * px) / 2, oy = H - (H - s.H * px) / 2;
  const X = (x: number) => ox + x * px, Y = (y: number) => oy - y * px;
  if (sky) { ctx.fillStyle = "rgba(20,14,40,0.5)"; ctx.fillRect(ox, Y(s.H), s.W * px, s.H * px); }
  for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
    const m = s.grid[y * s.W + x]!;
    if (!m) continue;
    ctx.fillStyle = MATS[m]!.fill;
    ctx.fillRect(X(x), Y(y + 1), px + 0.4, px + 0.4);
  }
  /* the red lights it leaves */
  for (const l of s.lights) {
    const a = Math.min(1, l.left / 40) * 0.55;
    const g = ctx.createRadialGradient(X(l.x), Y(l.y), 0, X(l.x), Y(l.y), px * 4);
    g.addColorStop(0, `rgba(255,60,60,${a})`); g.addColorStop(1, "rgba(255,60,60,0)");
    ctx.fillStyle = g; ctx.fillRect(X(l.x) - px * 4, Y(l.y) - px * 4, px * 8, px * 8);
  }
  for (const [k] of s.fire) {
    const x = k % s.W, y = Math.floor(k / s.W), f = 0.6 + 0.4 * Math.sin((s.tick + x * 7) * 0.7);
    ctx.fillStyle = `rgba(255,${Math.round(120 + 80 * f)},40,${0.85 * f})`;
    ctx.fillRect(X(x) + px * 0.15, Y(y + 0.9 * f), px * 0.7, px * 0.9 * f);
  }
  for (const f of s.falling) { ctx.fillStyle = MATS[f.mat]?.fill ?? "#888"; ctx.fillRect(X(f.x), Y(f.y + 1), px, px); }
  for (const b of s.bits) { ctx.fillStyle = MATS[b.mat]!.fill; const r = Math.max(1.2, px * (b.lands ? 0.9 : 0.3)); ctx.fillRect(X(b.x) - r / 2, Y(b.y) - r / 2, r, r); }
  for (const m of s.mobs) {
    if (m.dead > 12) continue;
    const d = 1 / (1 + Math.abs(m.z) * 0.04);
    const a = m.dead ? 1 - m.dead / 12 : 1;
    const w = 0.6 * px * d, h = (m.kind === "cow" ? 1.4 : 1.9) * px * d;
    const fill = m.kind === "zombie" ? "#3f8f5a" : m.kind === "skeleton" ? "#d8d6cc" : "#6d4a33";
    ctx.globalAlpha = a * (0.55 + 0.45 * d);
    ctx.fillStyle = fill;
    if (m.kind === "cow") ctx.fillRect(X(m.x) - w * 1.6, Y(m.y) - h, w * 3.2, h);
    else ctx.fillRect(X(m.x) - w / 2, Y(m.y) - h, w, h);
    if (m.burn > 0) { ctx.fillStyle = "rgba(255,150,40,0.8)"; ctx.fillRect(X(m.x) - w / 2, Y(m.y) - h - px * 0.4, w, px * 0.4); }
    ctx.globalAlpha = 1;
  }
  /* the bull from the side: its boxes, nose ahead (+x), see-through red hard light; fades when stopped */
  const v = s.p.v, k = (v.scale ?? 8.5) / c.model.px;
  const fade = s.stopped < 0 ? 1 : Math.max(0, 1 - s.stopped / Math.max(1, v.fade));
  if (fade > 0) {
    for (const [, z0, , z1, top, bottom] of c.model.boxes) {
      const x0 = s.bx - z1 * k, x1 = s.bx - z0 * k;
      ctx.fillStyle = `rgba(255,${Math.round(40 + 60 * (top / 31))},50,${0.22 * fade})`;
      ctx.fillRect(X(x0), Y(s.floor + top * k), (x1 - x0) * px, (top - (bottom ?? 0)) * k * px);
    }
  }
  for (const b of s.blasts) {
    ctx.strokeStyle = `rgba(255,${180 - b.age * 8},60,${1 - b.age / 14})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), (b.r * (0.4 + b.age / 14)) * px, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
  }
  return px;
}
