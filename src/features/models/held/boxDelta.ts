export function accumulateBoxDelta(base: number, pending: number, step: number) {
  return Math.max(1 - base, pending + step);
}

export function boxBatch(base: number) {
  let pending = 0, timer: ReturnType<typeof setTimeout> | undefined;
  let send: ((delta: number) => void) | undefined;
  function flush() {
    clearTimeout(timer);
    const delta = pending;
    pending = 0;
    if (delta) send?.(delta);
  }
  return {
    flush,
    add(step: number, deliver: (delta: number) => void) {
      send = deliver;
      pending = accumulateBoxDelta(base, pending, step);
      clearTimeout(timer);
      if (pending) timer = setTimeout(flush, 900);
      return pending;
    },
    get delta() { return pending; },
  };
}

export function boxNote(boxes: number, delta: number) {
  return `${delta > 0 ? "Add" : "Remove"} ${Math.abs(delta)} ${Math.abs(delta) === 1 ? "box" : "boxes"} of detail (${boxes} → ${Math.max(1, boxes + delta)} boxes). Keep the silhouette.`;
}
