/**
 * 💬 COORDCHAT: the scores J gave the coordinator's replies, kept in this browser and shared by its tabs. Nothing is sent
 * from here: `RateReply.tsx` sends a score when J gives it, never when one is taken in from another tab.
 */
import { create } from "zustand";
import { hearOtherTabs, isPlain, parsed } from "../../../core/otherTabs.ts";

const KEY = "polio.replyRates.v1", KEEP = 200;
type Rates = Record<string, number>;
export const useRates = create<{ rates: Rates; loaded: boolean; /** The older reply J opened to rate. */ open: string | null }>(() => ({ rates: {}, loaded: false, open: null }));

/** The last copy this tab shared with the browser. */
let base: Rates = {};
function held(): Rates | undefined {
  try { const v = parsed(localStorage.getItem(KEY)); return isPlain(v) ? (v as Rates) : undefined; } catch { return undefined; }
}
/**
 * This tab's scores over the saved ones, oldest first, the newest 200. A score is never deleted, so one that is missing
 * from the saved ones was trimmed off: it is among the oldest, unless J scored it here since.
 */
function join(mine: Rates, saved: Rates): Rates {
  const old: [string, number][] = [], fresh: [string, number][] = [], out = { ...saved };
  for (const [at, n] of Object.entries(mine)) {
    const given = n !== base[at];
    if (!(at in saved)) (given ? fresh : old).push([at, n]);
    else if (given) out[at] = n;
  }
  return Object.fromEntries([...old, ...Object.entries(out), ...fresh].slice(-KEEP));
}
/** What the browser holds, taken in; nothing is written. */
function takeIn() {
  const saved = held();
  if (!saved) return;
  const rates = join(useRates.getState().rates, saved);
  base = saved;
  useRates.setState({ rates });
}
hearOtherTabs(KEY, takeIn);

export function load() {
  if (useRates.getState().loaded) return;
  takeIn();
  useRates.setState({ loaded: true });
}
export function keep(at: string, n: number) {
  const saved = held() ?? base;
  const rates = join({ ...useRates.getState().rates, [at]: n }, saved);
  base = saved;
  useRates.setState({ rates });
  try { localStorage.setItem(KEY, JSON.stringify(rates)); base = rates; } catch { /* too full: this visit, or the next save there is room for */ }
}
