import type { ModelStage } from "@/features/models/viewer";
import { aimMenuActive } from "../../play/adsInput";
import { EYE } from "../../world/player";

/** what in the sandbox's box is a control (its own right-click, if any, is the Builder's): never the world */
const CONTROL = "button, a, input, textarea, select, label, [role], aside, [data-model-bar], [data-model-board-markup], [data-behaviour-pane], [data-minimap], [data-markup-press], [data-sandui]";

/** Wait for the entire right press before deciding between aiming, orbit and the wheel. */
export function bindSandboxMenu(el: HTMLElement, stage: () => ModelStage | null, showMenu: (e: MouseEvent) => void) {
  const win = el.ownerDocument.defaultView!;
  let down: PointerEvent | null = null, moved = false, pending: MouseEvent | null = null;
  let aimed = false;
  const onWorld = (e: MouseEvent) => {
    const st = stage();
    if (!st) return false;
    const t = e.target as Element | null, canvas = st.renderer.domElement;
    if (t === canvas) return true;
    if (!t || !el.contains(t)) return false;
    const control = t.closest(CONTROL);
    if (control && control !== el && el.contains(control)) return false;
    const r = canvas.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  const pdown = (e: PointerEvent) => {
    aimed = false;
    down = e.button === 2 && onWorld(e) ? e : null;
    moved = false;
    pending = null;
    if (!down) return;
    // Start gun ADS before Flyer's anvil and cursor-menu handlers. Flyer
    // listens for release on window in both locked and unlocked modes.
    const st = stage(), f = st?.flyer;
    if (!st || !f?.on || !f.play || f.inventory || !f.kit?.holdsGun() || el.closest("[data-sandselect]")) return;
    const { x, y, z } = f.player;
    if (f.kit.use({ x, feet: y - EYE, z })) {
      aimed = true;
      e.preventDefault();
      e.stopPropagation();
      down = null;
      st.wakeFights();
    }
  };
  const track = (e: PointerEvent) => {
    if (down?.pointerId === e.pointerId && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 4) moved = true;
  };
  const ctx = (e: MouseEvent) => {
    if (!onWorld(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // The same callback picks a mob part, an anvil part or the empty world.
    // Stop before picking, including a release retargeted by pointer lock.
    if ((aimed || aimMenuActive(win)) && (e.button === 2 || down || e.buttons & 2)) return;
    // contextmenu can arrive on press or release. Wait for the entire drag.
    if (down) pending = e;
    else if (!moved || e.button !== 2) showMenu(e);
  };
  const finish = (e: PointerEvent) => {
    if (down?.pointerId !== e.pointerId) return;
    track(e);
    if (e.type === "pointercancel") moved = true;
    if (pending && !moved && !aimMenuActive(win)) showMenu(pending);
    pending = down = null;
  };
  win.addEventListener("pointermove", track, true);
  win.addEventListener("pointerup", finish, true);
  win.addEventListener("pointercancel", finish, true);
  el.addEventListener("pointerdown", pdown, true);
  el.addEventListener("contextmenu", ctx, true);
  return () => {
    win.removeEventListener("pointermove", track, true);
    win.removeEventListener("pointerup", finish, true);
    win.removeEventListener("pointercancel", finish, true);
    el.removeEventListener("pointerdown", pdown, true);
    el.removeEventListener("contextmenu", ctx, true);
  };
}
