/** Intervals between presented scene updates. The preceding CPU phases overlap a
 * long interval, but GPU work and browser scheduling are not measured here. */
export type FrameMark = { end: number; ms: number; notes: string };
export class FrameTrace {
  samples: FrameMark[] = [];
  private last = 0;
  private flush = 0;
  private phases = [0, 0, 0, 0];
  private lastCount = -1;
  private events: string[] = [];
  private prev = 0;
  paint?: (fps: number, frames: readonly FrameMark[]) => void;
  reset() { this.last = this.flush = this.lastCount = -1; this.samples.length = this.events.length = 0; this.phases.fill(0); }
  start(now: number, count: number, active: boolean) {
    if (!active) { if (this.last > 0) this.reset(); return; }
    if (this.last > 0 && now > this.last) {
      const ms = now - this.last;
      if (ms > 50) {
        const labels = ["pose", "AI + actors", "world + UI", "draw CPU"];
        for (let i = 0; i < 4; i++) if (this.phases[i]! >= 2) this.events.push(labels[i] + " " + Math.round(this.phases[i]!) + "ms");
      }
      this.samples.push({ end: now, ms, notes: this.events.join(" · ") });
      if (this.samples.length > 240) this.samples.shift();
      if (now - this.flush >= 250) {
        this.flush = now;
        const recent = this.samples.filter(s => now - s.end < 1000);
        this.paint?.(Math.round(1000 * recent.length / recent.reduce((a, b) => a + b.ms, 0)), this.samples);
      }
    }
    this.phases.fill(0);
    this.events.length = 0;
    if (this.lastCount >= 0 && this.lastCount !== count) this.events.push("scene changed");
    this.lastCount = count; this.last = now; this.prev = performance.now();
  }
  phase(index: number) { const now = performance.now(); this.phases[index] = (this.phases[index] ?? 0) + (now - this.prev); this.prev = now; }
  mark(event: string) { if (!this.events.includes(event)) this.events.push(event); }
}
export const traces = new WeakMap<object, FrameTrace>();
