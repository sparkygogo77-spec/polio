export const MIN_SCALE = 25, MAX_SCALE = 220;

export function partRatio(percent: number) {
  return Number.isFinite(percent) ? Math.max(MIN_SCALE, Math.min(MAX_SCALE, percent)) / 100 : 1;
}

/** The tag editor mounts on demand, including when a saved part is reopened. */
export function bindPartSliders(canvas: HTMLCanvasElement) {
  const room = canvas.closest("[data-held-room]");
  if (!room) return () => {};
  const update = () => {
    for (const input of room.querySelectorAll<HTMLInputElement>('[data-held-tag-scale] input[type="range"]')) {
      if (!/^(Length|Thickness|Height)$/.test(input.getAttribute("aria-label") ?? "")) continue;
      if (input.min === String(MIN_SCALE) && input.max === String(MAX_SCALE)) continue;
      const saved = input.defaultValue;
      input.min = String(MIN_SCALE);
      input.max = String(MAX_SCALE);
      // The browser may have clipped React's initial value before the editor mounted.
      if (saved) input.value = saved;
    }
  };
  const observer = new MutationObserver((records) => {
    if (records.some(r => Array.from(r.addedNodes).some(n => n.nodeType === 1))) update();
  });
  observer.observe(room, { childList: true, subtree: true });
  update();
  return () => observer.disconnect();
}
