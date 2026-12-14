/** ✒️ PENPHONE: whether this browser asks the Helper for the phone's pen at all (set by J's press on the phone page). No three.js here. */
export const DRAW_KEY = "polio.phone.draw";
export const DRAW_EVENT = "polio-phone-draw";
export const drawWanted = () => { try { return localStorage.getItem(DRAW_KEY) === "1"; } catch { return false; } };
export function wantDraw(on: boolean) {
  try { if (on) localStorage.setItem(DRAW_KEY, "1"); else localStorage.removeItem(DRAW_KEY); } catch { /* this page only */ }
  window.dispatchEvent(new Event(DRAW_EVENT));
}
