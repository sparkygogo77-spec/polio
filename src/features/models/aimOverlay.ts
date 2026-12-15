/**
 * 🎮 PLAYTEST part 1: the game's crosshair over a take's 1st person view, and the aim marker for each web shot.
 *
 * J (28 Nov 2026): "a crosshair in the model for where the actual center would be for the game because the 2nd web
 * swing click anchor seems to be a very click flick". In 1st the centre cross is drawn; for 1.5 s after a web leaves
 * the hand a green ring shows where it stuck, a white cross where the crosshair pointed then, a dashed line between,
 * and one line of words: how far off the crosshair it was and how fast the view was turning.
 * Plain DOM over the canvas (no effect on the model, the stills or the renders).
 */
import * as THREE from "three";
const AIM_V = new THREE.Vector3();
import { aimWords, type AimShot } from "@/features/playtest/aim";

/** How long the marker stays after a shot, seconds of the take. */
const HOLD = 1.5;
const NS = "http://www.w3.org/2000/svg";

export class AimOverlay {
  readonly el: HTMLDivElement;
  private svg: SVGSVGElement;
  private ring: SVGCircleElement;
  private aim: SVGPathElement;
  private join: SVGLineElement;
  private words: HTMLDivElement;

  constructor(host: HTMLElement) {
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const el = document.createElement("div");
    el.setAttribute("data-model-crosshair", "");
    el.style.cssText = "position:absolute;inset:0;pointer-events:none;display:none;z-index:5;font:600 11px Inter,system-ui,sans-serif";
    /* The game's cross: two thin white bars with a dark edge, 16 px, dead centre. */
    const cross = document.createElement("div");
    cross.setAttribute("data-crosshair-centre", "");
    cross.style.cssText = "position:absolute;left:50%;top:50%;width:16px;height:16px;transform:translate(-50%,-50%)";
    for (const [w, h] of [[16, 2], [2, 16]]) {
      const bar = document.createElement("div");
      bar.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;transform:translate(-50%,-50%);background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.55)`;
      cross.appendChild(bar);
    }
    el.appendChild(cross);
    this.svg = document.createElementNS(NS, "svg");
    this.svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
    this.join = document.createElementNS(NS, "line");
    this.join.setAttribute("stroke", "rgba(255,255,255,.8)");
    this.join.setAttribute("stroke-width", "1.5");
    this.join.setAttribute("stroke-dasharray", "4 4");
    this.ring = document.createElementNS(NS, "circle");
    this.ring.setAttribute("r", "9");
    this.ring.setAttribute("fill", "none");
    this.ring.setAttribute("stroke", "#5dffa8");
    this.ring.setAttribute("stroke-width", "2.5");
    this.aim = document.createElementNS(NS, "path");
    this.aim.setAttribute("stroke", "#fff");
    this.aim.setAttribute("stroke-width", "2");
    this.svg.append(this.join, this.ring, this.aim);
    el.appendChild(this.svg);
    this.words = document.createElement("div");
    this.words.setAttribute("data-aim-words", "");
    this.words.style.cssText = "position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:3px 8px;border-radius:6px;background:rgba(10,6,20,.78);color:#fff;white-space:nowrap;display:none";
    el.appendChild(this.words);
    host.appendChild(el);
    this.el = el;
    this.svg.style.display = "none";
  }

  /** Off (any camera but 1st). */
  hide() { this.el.style.display = "none"; }

  /** On, with the shots of this take (for tests: on the element as data) and the marker for the latest shot. */
  update(camera: THREE.PerspectiveCamera, shots: AimShot[], time: number | null, w: number, h: number) {
    this.el.style.display = "block";
    const key = shots.map((s) => `${s.n}:${s.offDeg.toFixed(1)}:${s.turnDegPerS.toFixed(0)}`).join("|");
    if (this.el.dataset.aimShots !== key) {
      this.el.dataset.aimShots = key;
      this.el.dataset.aimReport = JSON.stringify(shots.map((s) => ({ n: s.n, t: +s.t.toFixed(3), offDeg: +s.offDeg.toFixed(1), turnDegPerS: Math.round(s.turnDegPerS), turnedDeg: +s.turnedDeg.toFixed(1), distance: +s.distance.toFixed(2) })));
    }
    const shot = time === null ? null : [...shots].reverse().find((s) => time >= s.t - 1e-6 && time - s.t <= HOLD) ?? null;
    if (!shot) { this.svg.style.display = "none"; this.words.style.display = "none"; return; }
    const at = (p: [number, number, number]) => {
      const v = AIM_V.set(...p).project(camera); /* 🪟 SANDFACE2 (NEONMODELS): one vector, not one per point a frame */
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, front: v.z < 1 };
    };
    const a = at(shot.anchor), c = at(shot.aimPoint);
    this.svg.style.display = "block";
    this.ring.style.display = a.front ? "" : "none";
    this.ring.setAttribute("cx", String(a.x));
    this.ring.setAttribute("cy", String(a.y));
    this.aim.style.display = c.front ? "" : "none";
    this.aim.setAttribute("d", `M${c.x - 6} ${c.y - 6}L${c.x + 6} ${c.y + 6}M${c.x + 6} ${c.y - 6}L${c.x - 6} ${c.y + 6}`);
    this.join.style.display = a.front && c.front ? "" : "none";
    this.join.setAttribute("x1", String(c.x)); this.join.setAttribute("y1", String(c.y));
    this.join.setAttribute("x2", String(a.x)); this.join.setAttribute("y2", String(a.y));
    this.words.style.display = "block";
    this.words.textContent = aimWords(shot);
  }

  dispose() { this.el.remove(); }
}
