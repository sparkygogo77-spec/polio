/**
 * 🖱 RIGHTCRASH: three lanes hunted J's right-click crash and none could see it, because nothing kept what threw.
 * Every guard (the page's, the menus', a part's) now keeps the last 20 things it caught in this browser: when, where,
 * the message, the first lines of the stack, and what was last right-clicked. `window.__crashes()` reads them.
 */
export const CRASH_KEY = "polio.crashes.v1";
const MAX = 20;
export interface Crash { at: string; where: string; message: string; stack: string; component: string; page: string; rightClicked: string }

let lastRight = "";
/** What a right-click landed on, in a few words (its tag and its first `data-` marks). */
export function noteRightClick(t: EventTarget | null): void {
  if (!(t instanceof Element)) return;
  lastRight = `${t.tagName.toLowerCase()} ${t.getAttributeNames().filter((n) => n.startsWith("data-")).slice(0, 3).join(" ")}`.trim().slice(0, 120);
}

export function readCrashes(): Crash[] {
  try { const v = JSON.parse(localStorage.getItem(CRASH_KEY) ?? "[]") as unknown; return Array.isArray(v) ? (v.filter((c) => c && typeof c === "object" && typeof (c as Crash).message === "string") as Crash[]) : []; } catch { return []; }
}

export function keepCrash(where: string, error: unknown, componentStack?: string | null): void {
  try {
    const e = error instanceof Error ? error : null;
    const row: Crash = {
      at: new Date().toISOString(), where,
      message: (e ? e.message : String(error)).slice(0, 300),
      stack: (e?.stack ?? "").split("\n").slice(0, 6).join("\n").slice(0, 900),
      component: (componentStack ?? "").trim().split("\n").slice(0, 8).join("\n").slice(0, 900),
      page: typeof location !== "undefined" ? location.pathname : "",
      rightClicked: lastRight,
    };
    localStorage.setItem(CRASH_KEY, JSON.stringify([...readCrashes(), row].slice(-MAX)));
  } catch { /* storage shut or full: the console has it */ }
}

if (typeof window !== "undefined") {
  (window as unknown as { __crashes?: () => Crash[] }).__crashes = readCrashes;
  window.addEventListener("contextmenu", (e) => noteRightClick(e.target), true);
}
