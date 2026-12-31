/**
 * The only door to the PC Control Center's feed (port 47829 on this computer).
 * "127.0.0.1" means the VISITOR's computer, so the public site must never ask: only a Builder opened on
 * localhost may, and only while its tab is in view. Used by the PC HUD and the BMW screen.
 */
const PC_FEED_URL = "http://127.0.0.1:47829/api/hud-feed";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalBuilder(): boolean {
  return typeof window !== "undefined" && LOCAL_HOSTS.has(window.location?.hostname);
}

export function isTabVisible(): boolean {
  return typeof document !== "undefined" && document.visibilityState === "visible";
}

/** Null, with no request made, unless this is a local Builder in a visible tab. */
export async function fetchPcFeed(signal: AbortSignal): Promise<Response | null> {
  if (!isLocalBuilder() || !isTabVisible()) return null;
  return fetch(PC_FEED_URL, { signal, cache: "no-store" });
}

/** Runs `poll` now, every `ms`, and as soon as the tab comes back; never while it is hidden. Returns the stop. */
export function pollWhileVisible(poll: () => void, ms: number): () => void {
  const run = () => { if (isTabVisible()) poll(); };
  run();
  const id = window.setInterval(run, ms);
  document.addEventListener("visibilitychange", run);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", run);
  };
}
