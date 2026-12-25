/** One browser callback for all live stages. A stage can sleep, close or open another
 * stage while drawing. New arrivals start on the next frame, with a clean clock. */
type Frame = (now: number) => void;
type Update = (now: number, elapsed: number) => void;
type Request = (callback: FrameRequestCallback) => number;
type Cancel = (id: number) => void;

export class FramePump {
  private pending: number | null = null;
  private active = new Set<Frame>();
  private batch: Frame[] = [];

  private readonly request: Request;
  private readonly cancel: Cancel;
  constructor(request: Request = cb => requestAnimationFrame(cb), cancel: Cancel = id => cancelAnimationFrame(id)) {
    this.request = request;
    this.cancel = cancel;
  }

  add(frame: Frame) {
    this.active.add(frame);
    if (this.pending === null) this.pending = this.request(this.run);
  }
  remove(frame: Frame) {
    this.active.delete(frame);
    if (!this.active.size && this.pending !== null) {
      this.cancel(this.pending);
      this.pending = null;
    }
  }
  private run = (now: number) => {
    this.pending = null;
    for (const frame of this.active) this.batch.push(frame);
    for (const frame of this.batch) {
      if (!this.active.has(frame)) continue;
      try { frame(now); }
      catch (error) {
        this.remove(frame);
        // An invalid model must not take down unrelated views.
        if (typeof globalThis.reportError === "function") globalThis.reportError(error);
        else console.error(error);
      }
    }
    this.batch.length = 0;
    if (this.pending === null && this.active.size) this.pending = this.request(this.run);
  };
}

const shared = new FramePump();

/** Only split a late frame. Bound the extra CPU work on a busy machine, and
 * keep the full clip interval even if the browser missed several frames. */
export function simulationSteps(seconds: number, world: boolean): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 1;
  return world ? Math.max(1, Math.min(3, Math.ceil(seconds * 15))) : 1;
}

export class StageLoop {
  private previous: number | null = null;
  private pump: FramePump;
  private update: Update;
  running = false;

  constructor(update: Update, pump = shared) {
    this.update = update;
    this.pump = pump;
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.previous = null;
    this.pump.add(this.frame);
  }
  stop() {
    this.running = false;
    this.previous = null;
    this.pump.remove(this.frame);
  }
  private frame = (now: number) => {
    // One bad timestamp would stay in `previous` and break every later step.
    if (!Number.isFinite(now)) return;
    const previous = this.previous ?? now;
    this.previous = Math.max(previous, now);
    // Keep the original one-second ceiling. Time off-screen never becomes a game step.
    const elapsed = Math.min(1, (this.previous - previous) / 1000);
    try { this.update(now, elapsed); }
    catch (error) { this.stop(); throw error; }
  };
}
