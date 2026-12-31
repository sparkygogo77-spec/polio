/**
 * ✒️ PENPHONE: marks made on the phone with the PC off or far away. They wait in this phone's own storage (nothing goes to
 * a server) until he presses Send to my PC: the PC's own pad page opens over Tailscale, takes them, and says which it has.
 * Only those leave the list.
 */
export type WaitNote = { id: string; at: string; model: string; what: string; words: string; picture: string };
const KEY = "polio.phone.waiting", PC = "polio.phone.pc";

export function waiting(): WaitNote[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown; return Array.isArray(v) ? (v as WaitNote[]).filter((n) => n && typeof n.id === "string") : []; } catch { return []; }
}
/** False when the phone has no room: the caller says so, nothing is lost quietly. */
export function keepWaiting(list: readonly WaitNote[]): boolean { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; } }

/** The PC's address, only ever one of Tailscale's own (100.64.0.0/10), as the pad page hands it over. */
export function pcFrom(hash: string): string | null {
  const m = /^#pc=(100\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{2,5}))$/.exec(hash);
  return m && +m[2]! >= 64 && +m[2]! <= 127 && +m[3]! <= 255 && +m[4]! <= 255 && +m[5]! >= 1 && +m[5]! <= 65535 ? m[1]! : null;
}
/** Opened through this PC's own Builder door (phone-door, port 47823): the pad is on the same address. */
export const pcHere = (at: { protocol: string; hostname: string; port: string }) => (at.protocol === "http:" && at.port === "47823" ? pcFrom(`#pc=${at.hostname}:47822`) : null);
export const pcNow = () => { try { const v = localStorage.getItem(PC); return v && pcFrom(`#pc=${v}`) ? v : null; } catch { return null; } };
export const keepPc = (v: string) => { try { localStorage.setItem(PC, v); } catch { /* asked again next time */ } };

/** How often to look whether the PC's page was shut, and the longest to wait for it (he may still have to pair on it). */
const LOOK_MS = 500, GIVE_UP_MS = 10 * 60_000;

/** Opens the PC's pad and hands it the notes. `done`: the ids the PC has. Returns false when the browser blocked the page. */
export function giveToPc(pc: string, list: readonly WaitNote[], done: (ids: string[]) => void): boolean {
  const origin = `http://${pc}`;
  let look: ReturnType<typeof setInterval> | undefined, giveUp: ReturnType<typeof setTimeout> | undefined, shut = false;
  const stop = () => { window.removeEventListener("message", on); clearInterval(look); clearTimeout(giveUp); };
  const on = (e: MessageEvent) => {
    if (e.origin !== origin || e.source !== w) return;
    const d = e.data as { ready?: boolean; kept?: unknown };
    if (d?.ready) w!.postMessage({ notes: list }, origin);
    if (Array.isArray(d?.kept)) { stop(); done(d.kept.filter((x): x is string => typeof x === "string")); }
  };
  window.addEventListener("message", on);
  const w = window.open(`${origin}/phone/pad`, "polio-pad");
  if (!w) { stop(); return false; }
  /* shut on two looks running: an answer sent just before the page closed still gets in */
  look = setInterval(() => { if (w.closed && shut) stop(); shut = w.closed; }, LOOK_MS);
  giveUp = setTimeout(stop, GIVE_UP_MS);
  return true;
}
