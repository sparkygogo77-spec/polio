/**
 * The lab without WebGL: the same world drawn as flat shapes on a plain 2D canvas, so every control still works on a
 * PC whose 3D is off, blocked or lost.
 */
import { BLADE_RADIUS, CRYSTALS, HILT_LENGTH, PLINTH_TOP, add, bladesOf, cross, dot, heatColour, mul, norm, rotate, sub, type Blade, type CrystalId, type SaberWorld, type V3 } from "./saberPhysics";

const EYE: V3 = [0.9, 1.95, 1.9], AHEAD = norm(sub([0, 1.2, -0.9], EYE)), RIGHT = norm(cross(AHEAD, [0, 1, 0])), UP = cross(RIGHT, AHEAD);
const SKIN = { wood: [150, 104, 62], stone: [128, 132, 140], steel: [120, 140, 165], alloy: [190, 176, 130] } as const;

export function drawFlat(g: CanvasRenderingContext2D, w: SaberWorld, crystal: CrystalId, width: number, height: number) {
  const scale = height * 0.95;
  const at = (p: V3): [number, number, number] => {
    const r = sub(p, EYE), z = Math.max(0.15, dot(r, AHEAD));
    return [width / 2 + (dot(r, RIGHT) / z) * scale, height / 2 - (dot(r, UP) / z) * scale, z];
  };
  g.fillStyle = "#070a12"; g.fillRect(0, 0, width, height);
  g.strokeStyle = "#1c2740"; g.lineWidth = 1;
  g.beginPath();
  for (let i = -6; i <= 6; i++) for (const [a, b] of [[[i, 0, 0.5], [i, 0, -8]], [[-6, 0, -i - 2], [6, 0, -i - 2]]] as [V3, V3][]) {
    if (dot(sub(a, EYE), AHEAD) < 0.2 || dot(sub(b, EYE), AHEAD) < 0.2) continue;
    const p = at(a), q = at(b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
  }
  g.stroke();
  const line = (a: V3, b: V3, colour: string, metres: number) => {
    const p = at(a), q = at(b);
    g.strokeStyle = colour; g.lineCap = "round"; g.lineWidth = Math.max(1, (metres / ((p[2] + q[2]) / 2)) * scale);
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  };
  const shapes = w.pieces.flatMap((p) => p.faces.map((f) => {
    const pts = f.pts.map((v) => add(p.pos, rotate(p.q, v)));
    return { pts, f, p, z: Math.max(...pts.map((v) => at(v)[2])) };
  })).sort((a, b) => b.z - a.z);
  for (const p of w.pieces) if (p.fixed) line([p.pos[0], 0, p.pos[2]], [p.pos[0], PLINTH_TOP - 0.06, p.pos[2]], "#202b42", 0.2);
  for (const s of shapes) {
    const n = norm(cross(sub(s.pts[1]!, s.pts[0]!), sub(s.pts[2]!, s.pts[0]!)));
    if (dot(n, sub(s.pts[0]!, EYE)) > 0) continue;
    const lit = 0.45 + 0.55 * Math.max(0, dot(n, norm([0.4, 0.8, 0.6]))), c = s.f.cut ? heatColour(s.f.heat).map((x) => x * 255) : SKIN[s.p.material].map((x) => x * lit);
    g.fillStyle = `rgb(${c.map(Math.round).join(",")})`;
    g.beginPath(); s.pts.forEach((v, i) => { const q = at(v); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fill();
  }
  const saber = (b: Blade, colour: string) => {
    line(add(b.hilt, mul(b.dir, -HILT_LENGTH)), add(b.hilt, mul(b.dir, HILT_LENGTH)), "#aeb8c8", 0.04);
    for (const [a, tip] of bladesOf(w, b)) {
      g.globalAlpha = 0.25; line(a, tip, colour, 0.12); g.globalAlpha = 0.7; line(a, tip, colour, 0.055);
      g.globalAlpha = 1; line(a, tip, "#ffffff", BLADE_RADIUS * 1.4);
    }
  };
  if (w.drill === "duel") saber(w.rival, CRYSTALS.red.hex);
  if (w.drill === "deflect") line(w.remote.pos, w.remote.pos, w.remote.stunned > 0 ? "#ffb347" : "#8c9ab2", 0.4);
  for (const b of w.bolts) line(b.pos, sub(b.pos, mul(norm(b.vel), 0.35)), b.returned ? CRYSTALS[crystal].hex : "#ff4d3d", 0.04);
  saber(w.saber, CRYSTALS[crystal].hex);
}
