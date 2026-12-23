// A menu may already be queued in SandUi, or arrive after pointer lock
// changes its target. Both belong to the same press in this window.
const aiming = new WeakMap<Window, () => void>();
export function aimMenuActive(win: Window) { return aiming.has(win); }

export function consumeAimMenu(target: Element) {
  const win = target.ownerDocument.defaultView;
  if (!win) return;
  aiming.get(win)?.();
  let timer: number | undefined;
  const clear = () => {
    if (aiming.get(win) !== clear) return;
    aiming.delete(win);
    win.clearTimeout(timer);
    win.removeEventListener("contextmenu", menu, true);
    win.removeEventListener("pointerdown", clear, true);
    win.removeEventListener("pointercancel", clear, true);
    win.removeEventListener("blur", clear);
  };
  const menu = (e: MouseEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  aiming.set(win, clear);
  win.addEventListener("contextmenu", menu, true);
  win.addEventListener("pointerdown", clear, true);
  win.addEventListener("pointercancel", clear, true);
  win.addEventListener("blur", clear);
  return { clear, release() { if (aiming.get(win) === clear) timer ??= win.setTimeout(clear, 250); } };
}
