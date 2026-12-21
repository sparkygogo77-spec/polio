/** Use the same monotonic millisecond clock for frames and spans. */
export type Subsystem = "physics" | "particles" | "mobs" | "beams" | "render" | "react" | "gc_hint";
export interface Span {
  subsystem: Subsystem;
  start: number;
  end: number;
}

export function classifyStutter(ms: number) {
  return ms > 100 ? "critical" : ms > 50 ? "major" : ms > 24 ? "minor" : "smooth";
}

export function subsystemLabel(name: Subsystem) {
  return name === "gc_hint" ? "Possible memory cleanup" : name === "react" ? "React" :
    name[0]!.toUpperCase() + name.slice(1);
}

// Clip to [start, end) and union nested timings within each subsystem.
// Different subsystems can run together, so their times need not sum to frame time.
function overlaps(start: number, end: number, spans: readonly Span[]) {
  const groups = new Map<Subsystem, Span[]>();
  for (const span of spans) {
    if (!(span.start < end && span.end > start && span.start < span.end)) continue;
    const group = groups.get(span.subsystem);
    if (group) group.push(span);
    else groups.set(span.subsystem, [span]);
  }
  return Array.from(groups, ([subsystem, group]) => {
    let cursor = start, ms = 0;
    for (const span of group.sort((a, b) => a.start - b.start)) {
      const stop = Math.min(end, span.end);
      ms += Math.max(0, stop - Math.max(cursor, span.start));
      cursor = Math.max(cursor, stop);
    }
    return { subsystem, ms };
  }).sort((a, b) => b.ms - a.ms);
}

export interface FpsFrame {
  id: number;
  end: number;
  ms: number;
  severity: ReturnType<typeof classifyStutter>;
  tags: ReturnType<typeof overlaps>;
  duplicateWarning?: string;
}

/** Counts are per model. Supply only models expected to have one instance. */
export function duplicateMobWarning(counts: Readonly<Record<string, number>>) {
  let highest = 1, warning: string | undefined;
  for (const [model, count] of Object.entries(counts)) {
    if (Number.isSafeInteger(count) && count > highest) {
      highest = count;
      warning = `${count} × ${model} active together`;
    }
  }
  return warning;
}

export function createFpsMonitor(capacity = 180) {
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError("Invalid frame capacity");
  const ring: FpsFrame[] = [];
  let next = 0, sequence = 0;

  /** Submit once per completed frame, including spans that crossed its boundaries. */
  function recordFrame(start: number, end: number, spans: readonly Span[] = [],
    mobCounts?: Readonly<Record<string, number>>) {
    const ms = end - start;
    if (!(ms > 0 && Number.isFinite(ms))) return;
    const frame: FpsFrame = {
      id: ++sequence, end, ms, severity: classifyStutter(ms),
      tags: spans.length ? overlaps(start, end, spans) : [],
      duplicateWarning: mobCounts && duplicateMobWarning(mobCounts),
    };
    ring[next] = frame;
    next = (next + 1) % capacity;
    return frame;
  }

  // Only sort on a HUD refresh, never in the frame statistics write path.
  function snapshot() {
    const frames = ring.length === capacity ? ring.slice(next).concat(ring.slice(0, next)) : ring.slice();
    const sorted = frames.map(f => f.ms).sort((a, b) => a - b);
    const percentile = (p: number) => sorted[Math.ceil(sorted.length * p) - 1] ?? 0;
    const total = sorted.reduce((sum, ms) => sum + ms, 0);
    const times = new Map<Subsystem, number>();
    let stutters = 0, warning: string | undefined;
    for (const frame of frames) {
      if (frame.severity === "smooth") continue;
      stutters++;
      warning = frame.duplicateWarning ?? warning;
      for (const { subsystem, ms } of frame.tags) {
        times.set(subsystem, (times.get(subsystem) ?? 0) + ms);
      }
    }
    const leader = [...times].sort((a, b) => b[1] - a[1])[0];
    const topStrain = leader
      ? `${subsystemLabel(leader[0])} · ${leader[1].toFixed(1)} ms during stutters`
      : warning ?? (stutters ? "No timings for stutters" : frames.length ? "No stutters" : "Waiting for frames");
    return {
      frames, fps: total ? 1000 * frames.length / total : 0,
      p95: percentile(.95), p99: percentile(.99), worst: percentile(1),
      stutters, topStrain, duplicateWarning: frames.at(-1)?.duplicateWarning ?? warning,
    };
  }

  function reset() {
    ring.length = next = 0;
  }
  return { recordFrame, snapshot, reset };
}

export type FpsMonitor = ReturnType<typeof createFpsMonitor>;
