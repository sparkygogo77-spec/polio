/**
 * 🧩 STAGESPLIT: The words over each creature's head (what it thinks).
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import * as THREE from "three";
import type { ModelStage } from "../viewer";

export function drawThoughts(this: ModelStage) {
  const w = this.world;
  if (!w || !this.gen) return;
  const r = this.canvasBox();
  const all: { id: string; at: THREE.Vector3; up: number; text: string }[] = [];
  all.push({ id: "main", at: w.base, up: Math.max(1.5, this.mainR * this.sized * 0.9), text: this.status.dead ? "dead" : this.mainWhy || "waking up" });
  for (const g of this.guests) all.push({ id: g.id, at: g.base, up: Math.max(1.5, g.radius * 0.9), text: g.thinks() });
  const seen = new Set<string>();
  for (const m of all) {
    seen.add(m.id);
    let d = this.labels.get(m.id);
    if (!d) {
      d = document.createElement("div");
      d.dataset.thought = m.id;
      d.style.cssText = "position:absolute;pointer-events:none;transform:translate(-50%,-100%);padding:2px 6px;border-radius:6px;background:rgba(6,12,24,.72);color:#e8f1ff;font:600 11px Inter,system-ui,sans-serif;white-space:nowrap;z-index:3";
      this.host.appendChild(d);
      this.labels.set(m.id, d);
    }
    const p = m.at.clone().setY(m.at.y + m.up * 2).project(this.camera);
    const behind = p.z > 1 || p.z < -1;
    d.style.display = behind ? "none" : "block";
    d.style.left = `${r.left + ((p.x + 1) / 2) * r.width}px`;
    d.style.top = `${r.top + ((1 - p.y) / 2) * r.height}px`;
    if (d.textContent !== m.text) d.textContent = m.text;
  }
  for (const [id, d] of this.labels) if (!seen.has(id)) { d.remove(); this.labels.delete(id); }
}
