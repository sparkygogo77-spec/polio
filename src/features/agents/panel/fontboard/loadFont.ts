/**
 * 🎨 HUEFONT: a board family is fetched the first time it is shown or worn (one stylesheet per family), never before.
 * The board's copy of a picked piece lives in a shadow root of this same page, so a family loaded here reaches it too.
 *
 * 🔤 PANELFONT (J, 10 Dec: "I need to be able to control the thickness of fonts"): a family is asked for with its whole
 * weight range (100 to 900) so Thickness reaches every weight it has; a family with one weight only refuses that ask,
 * and then its plain sheet is fetched (Thickness still thickens it, with an outline in its own colour).
 */
import { familyIn, fontCssUrl } from "./fontList";

const asked = new Set<string>();
export const weightedCssUrl = (name: string) => fontCssUrl(name).replace("&display=", ":wght@100..900&display=");

export function loadFamily(name: string): void {
  if (typeof document === "undefined" || asked.has(name)) return;
  asked.add(name);
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = weightedCssUrl(name);
  l.setAttribute("data-huefont-family", name);
  /* No range: its two common weights; no bold either: its plain sheet. */
  l.onerror = () => {
    l.onerror = () => { l.onerror = null; l.href = fontCssUrl(name); l.setAttribute("data-huefont-weights", "one"); };
    l.href = fontCssUrl(name).replace("&display=", ":wght@400;700&display=");
    l.setAttribute("data-huefont-weights", "two");
  };
  document.head.appendChild(l);
}
/** Load the board family a CSS stack starts with, if it is one. */
export function loadStack(stack: string | undefined): void {
  const f = familyIn(stack);
  if (f) loadFamily(f.name);
}
