/**
 * ✏️ MARKBOX (J, 28 Nov 2026: "put these prompt lines as colored matched IN the coordinator terminal"): every model
 * mark-up open on the page, so the coordinator's terminal can show each mark as a line of its prompt and the slim bar
 * can find the session it belongs to. A session joins when its model opens and leaves once its canvas is gone.
 */
import type { Mark3d } from "./session";

type Entry = { session: Mark3d; off: () => void };
const all = new Set<Entry>();
const listeners = new Set<() => void>();
let version = 0;

function changed() {
  version++;
  for (const f of listeners) f();
}

export function joinLines(session: Mark3d) {
  for (const e of all) if (e.session === session) return;
  const e: Entry = { session, off: session.subscribe(changed) };
  all.add(e);
  changed();
}

/** The sessions still on the page (a model taken off the board drops its canvas, and with it its lines). */
export function liveSessions(): Mark3d[] {
  const out: Mark3d[] = [];
  for (const e of [...all]) {
    if (e.session.alive()) out.push(e.session);
    else { e.off(); all.delete(e); }
  }
  return out;
}

export const subscribeLines = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const linesVersion = () => version;
