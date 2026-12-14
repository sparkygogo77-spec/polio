/** 💎 LIGHTLAB: the split's line over the view: left without, right with; dragged sideways. */
import { TECHS, setLab, useLab } from "./store";

export class SplitLine {
  private el: HTMLDivElement | null = null; private tags: [HTMLElement, HTMLElement] | null = null;
  constructor(private host: () => HTMLElement | null) {}
  /** Each frame: shown while the split is on, where it stands. */
  frame(on: boolean) {
    const s = useLab.getState(), host = this.host();
    if (!on || !s.split || !host) { this.el?.remove(); this.el = null; return; }
    if (!this.el || this.el.parentElement !== host) {
      this.el?.remove(); const e = (this.el = document.createElement("div")); e.setAttribute("data-light-split-line", ""); e.setAttribute("role", "slider"); e.setAttribute("aria-label", "Split: without on the left, with on the right");
      e.style.cssText = "position:absolute;top:0;bottom:0;width:18px;margin-left:-9px;cursor:ew-resize;z-index:4;touch-action:none;background:linear-gradient(90deg,transparent 8px,#ffd166 8px,#ffd166 10px,transparent 10px)";
      const tag = (side: "right" | "left") => { const t = document.createElement("span"); t.style.cssText = `position:absolute;top:64px;${side}:22px;white-space:nowrap;font:700 12px Inter,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none`; e.appendChild(t); return t; };
      this.tags = [tag("right"), tag("left")];
      e.addEventListener("pointerdown", (d) => {
        d.stopPropagation(); d.preventDefault(); e.setPointerCapture(d.pointerId);
        const go = (m: PointerEvent) => { const b = host.getBoundingClientRect(); setLab({ at: Math.max(0.05, Math.min(0.95, (m.clientX - b.left) / b.width)) }); };
        const end = () => { e.removeEventListener("pointermove", go); e.removeEventListener("pointerup", end); e.removeEventListener("pointercancel", end); };
        e.addEventListener("pointermove", go); e.addEventListener("pointerup", end); e.addEventListener("pointercancel", end);
      });
      host.appendChild(e);
    }
    const name = s.against === "all" ? "" : ` ${TECHS.find((t) => t.id === s.against)!.name.toLowerCase()}`;
    this.el.style.left = `${s.at * 100}%`; this.tags![0].textContent = `Without${name}`; this.tags![1].textContent = `With${name}`;
  }
  free() { this.el?.remove(); this.el = null; }
}
