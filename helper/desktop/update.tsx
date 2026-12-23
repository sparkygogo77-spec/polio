/** "Update ready": a newer build is waiting. Nothing loads it but J's press. Shared by the C Panel and Polio Studio. */
import * as React from "react";

declare global {
  interface Window {
    /** The build current.json names now (host.mjs). */
    appVersion?: () => Promise<{ version: string } | null>;
    /** The build this page was started from (client.js). */
    appBuild?: string;
  }
}
const ASK_MS = 15_000;

/** Pure: is `now` another build than the one running? */
export const isNewer = (running: string | undefined, now: string | undefined | null) => !!running && !!now && now > running;

export function useUpdate(): boolean {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    if (ready || !window.appVersion) return;
    let gone = false;
    const ask = () => { void window.appVersion!().then((v) => { if (!gone && isNewer(window.appBuild, v?.version)) setReady(true); }, () => {}); };
    ask();
    const timer = setInterval(ask, ASK_MS);
    return () => { gone = true; clearInterval(timer); };
  }, [ready]);
  return ready;
}

export function UpdateButton({ before }: { /** Anything to save first. */ before?: () => void }) {
  if (!useUpdate()) return null;
  return <button type="button" data-app-update="" title="A newer version is built. Your drafts are kept." onClick={() => { before?.(); location.reload(); }}
    style={{ pointerEvents: "auto", background: "#a5f6c9", color: "#072616", border: 0, borderRadius: 999, padding: "4px 12px", font: '600 12px/1.4 "Segoe UI", sans-serif', cursor: "pointer", boxShadow: "0 2px 12px #0008" }}>
    Update ready — Reload
  </button>;
}
