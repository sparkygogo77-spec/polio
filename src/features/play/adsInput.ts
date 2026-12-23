/** Play consumed this press. Capture before the sandbox parent, on either
 * edge of RMB. A fresh press (including a normal cursor click) always wins. */
export function consumeAimMenu(canvas: Element) {
  const win = canvas.ownerDocument.defaultView;
  if (!win) return;
  let timer: number | undefined;
  const clear = () => {
    win.clearTimeout(timer);
    win.removeEventListener("contextmenu", menu, true);
    win.removeEventListener("pointerdown", clear, true);
    win.removeEventListener("pointercancel", clear, true);
    win.removeEventListener("blur", clear);
  };
  const menu = (e: MouseEvent) => {
    if (e.button !== 2 || e.target !== canvas) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    clear();
  };
  win.addEventListener("contextmenu", menu, true);
  win.addEventListener("pointerdown", clear, true);
  win.addEventListener("pointercancel", clear, true);
  win.addEventListener("blur", clear);
  return { clear, release() { timer ??= win.setTimeout(clear, 250); } };
}
