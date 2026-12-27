/** Where J set a gun in his hands (Gun settings: Left/Right, Up/Down, Near/Far), for a view that is not Play. */
import { useBallistics } from "../../play/ballistics.ts";

export type HandPlace = { x: number; y: number; z: number };
const MOST = 0.25;
let kept: { url: string; own: unknown } | null = null;
/** What Play saved for this gun, read once while it is the one in view. Reading it sets and saves nothing: a gun Play has not met yet keeps its own start there. */
function saved(url: string) {
  if (kept?.url !== url) {
    let own: unknown = null;
    try { own = JSON.parse(localStorage.getItem("polio.ballistics.v1." + url) ?? "null"); } catch { /* no storage, or not readable */ }
    kept = { url, own };
  }
  return kept.own;
}
export function handPlace(url: string): HandPlace {
  const { guns } = useBallistics.getState(), own = (Object.hasOwn(guns, url) ? guns[url] : saved(url)) as Record<string, unknown> | null | undefined;
  const at = (k: string) => { const n = own?.[k]; return typeof n === "number" && Number.isFinite(n) ? Math.max(-MOST, Math.min(MOST, n)) : 0; };
  return { x: at("handX"), y: at("handY"), z: at("handZ") };
}
