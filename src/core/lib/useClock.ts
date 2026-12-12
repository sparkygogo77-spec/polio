import * as React from "react";
import { atRest, onRest } from "./atRest";

/** While nobody is here an age counts this often, not every second (⚡ BUILDERFAST). */
const REST_MS = 15_000;

/** "Now", ticking every `ms` while it shows, for live ages ("12 s"). Slower while the Builder rests, not at all in a hidden tab; right again on the first move. */
export function useClock(ms = 1000): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    let last = Date.now();
    const tick = () => { last = Date.now(); setNow(last); };
    const t = window.setInterval(() => { if (document.hidden || (atRest("calm") && Date.now() - last < REST_MS)) return; tick(); }, ms);
    const off = onRest("calm", (rest) => { if (!rest) tick(); });
    return () => { window.clearInterval(t); off(); };
  }, [ms]);
  return now;
}
