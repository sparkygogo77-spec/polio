// A menu may already be queued in SandUi, or arrive after pointer lock
// changes its target. Both belong to the same press in this window.
const aiming = new WeakMap<Window, () => void>();
export function aimMenuActive(win: Window) { return aiming.has(win); }

export function consumeAimMenu(target: Element) {
  const win = target.ownerDocument.defaultView;
  if (!win) return;
  aiming.get(win)?.();
  let released = false;
  // A slow frame or a pointer-lock change can deliver contextmenu well after
  // pointerup. Only a new press starts another gesture. Firing while aiming
  // must not give the right button back to the wheel.
  const next = (e: PointerEvent) => {
    if (e.button === 2 || released) clear();
  };
  const clear = () => {
    if (aiming.get(win) !== clear) return;
    aiming.delete(win);
    win.removeEventListener("contextmenu", menu, true);
    win.removeEventListener("pointerdown", next, true);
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
  win.addEventListener("pointerdown", next, true);
  win.addEventListener("pointercancel", clear, true);
  win.addEventListener("blur", clear);
  return { clear, release() { released = true; } };
}
