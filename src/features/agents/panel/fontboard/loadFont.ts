/**
 * 🎨 HUEFONT: a board family is fetched the first time it is shown or worn (one stylesheet per family), never before.
 * The board's copy of a picked piece lives in a shadow root of this same page, so a family loaded here reaches it too.
 *
 * 🔤 PANELFONT (J, 10 Dec: "I need to be able to control the thickness of fonts"): a family is asked for with its whole
 * weight range (100 to 900) where Google serves one (`RANGED`), so Thickness reaches every weight it has; every other family
 * is asked for its two common weights at once (Thickness still thickens it, with an outline in its own colour). 🧯 C123: the
 * range was asked of every family first, and each refusal was an ERR_BLOCKED_BY_ORB in the console.
 */
import { RANGED, familyIn, fontCssUrl } from "./fontList";

const asked = new Set<string>();
export const weightedCssUrl = (name: string) => fontCssUrl(name).replace("&display=", ":wght@100..900&display=");
/** The sheet to ask for first: one Google has. */
export const firstCssUrl = (name: string) => (RANGED.has(name) ? weightedCssUrl(name) : fontCssUrl(name).replace("&display=", ":wght@400;700&display="));

export function loadFamily(name: string): void {
  if (typeof document === "undefined" || asked.has(name)) return;
  asked.add(name);
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = firstCssUrl(name);
  l.setAttribute("data-huefont-family", name);
  if (!RANGED.has(name)) l.setAttribute("data-huefont-weights", "two");
  /* Refused after all (Google changed the family): its plain sheet, once. */
  l.onerror = () => { l.onerror = null; l.href = fontCssUrl(name); l.setAttribute("data-huefont-weights", "one"); };
  document.head.appendChild(l);
}
/** Load the board family a CSS stack starts with, if it is one. */
export function loadStack(stack: string | undefined): void {
  const f = familyIn(stack);
  if (f) loadFamily(f.name);
}
