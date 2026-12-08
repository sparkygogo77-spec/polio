/**
 * 🎨 HUEFONT: a board family is fetched the first time it is shown or worn (one stylesheet per family), never before.
 * The board's copy of a picked piece lives in a shadow root of this same page, so a family loaded here reaches it too.
 */
import { familyIn, fontCssUrl } from "./fontList";

const asked = new Set<string>();
export function loadFamily(name: string): void {
  if (typeof document === "undefined" || asked.has(name)) return;
  asked.add(name);
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = fontCssUrl(name);
  l.setAttribute("data-huefont-family", name);
  document.head.appendChild(l);
}
/** Load the board family a CSS stack starts with, if it is one. */
export function loadStack(stack: string | undefined): void {
  const f = familyIn(stack);
  if (f) loadFamily(f.name);
}
