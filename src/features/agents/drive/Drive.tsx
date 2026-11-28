"use client";
/**
 * 🛞 DRIVE, what J sees (coordinator 35's display rule, a GUESS J may change): a chat's cursor shows only while it is
 * driving his Builder, gliding to the real part it acts on and clicking there; it fades CURSOR_MS after its last
 * action. File reads, scripts, PR bodies and tests show nothing.
 *
 * `Drive` is mounted once over the workspace (StudioPage, beside 👾 LIVEWORK's layer). It also listens for the
 * Helper's commands (run.ts). With J's cursors switch off it draws nothing, and hides LIVEWORK's layer too
 * (J, 28 Nov: "i need to be able to turn them off though"); chats may still drive.
 *
 * `DriveKeys` are the two keys in the C-Panel's head: Stop (halts every driving chat at once) and the cursors switch.
 */
import * as React from "react";
import { MousePointer2, MousePointerBan, OctagonX } from "lucide-react";
import { CURSOR_MS } from "./model";
import { listenDrive, pressStop, setCursors, useDrive, type DriveCursor } from "./run";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Where a part is drawn, inside the layer. */
function spotOf(host: HTMLElement, ids: string[]): { x: number; y: number } | null {
  const h = host.getBoundingClientRect();
  for (const id of ids) {
    const el = document.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
    const r = el?.getBoundingClientRect();
    if (r && r.width + r.height > 0) return { x: Math.round(r.left - h.left + Math.min(r.width / 2, 60)), y: Math.round(r.top - h.top + Math.min(r.height / 2, 40)) };
  }
  return null;
}

function OneCursor({ c, at }: { c: DriveCursor; at: { x: number; y: number } }) {
  return (
    <div data-drive-cursor={c.chat} data-drive-part={c.focus[0]} style={{ position: "absolute", left: 0, top: 0, transform: `translate(${at.x}px, ${at.y}px)`, transition: reduced() ? undefined : "transform .35s cubic-bezier(.2,.8,.2,1)", pointerEvents: "none" }}>
      {/* a click lands: one ring per change, keyed so each new click plays again */}
      {c.clicks ? <span key={c.clicks} data-drive-click={c.clicks} aria-hidden style={{ position: "absolute", left: -12, top: -12, width: 24, height: 24, borderRadius: 999, border: `2px solid ${c.colour}`, animation: reduced() ? undefined : "drive-click .6s ease-out forwards" }} /> : null}
      <svg width="20" height="22" viewBox="0 0 22 24" aria-hidden style={{ display: "block", filter: `drop-shadow(0 0 5px ${c.colour}) drop-shadow(0 1px 2px rgba(0,0,0,.6))` }}>
        <path d="M2 2 L19 12 L11 13.5 L7.5 21 Z" fill={c.colour} stroke="#0b0716" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
      <span style={{ position: "absolute", left: 16, top: 16, padding: "1px 8px", borderRadius: 999, background: c.colour, color: "#0b0716", font: `700 11.5px/18px ${mono}`, whiteSpace: "nowrap" }}>{c.emoji ? `${c.emoji} ` : ""}{c.chat}</span>
    </div>
  );
}

export function Drive() {
  const host = React.useRef<HTMLDivElement>(null);
  const cursors = useDrive((s) => s.cursors);
  const live = useDrive((s) => s.live);
  const [, tick] = React.useState(0);
  React.useEffect(() => listenDrive(), []);
  const any = Object.keys(live).length > 0;
  React.useEffect(() => {
    if (!any) return;
    const t = setInterval(() => {
      const now = Date.now();
      const keep = Object.fromEntries(Object.entries(useDrive.getState().live).filter(([, c]) => now - c.at < CURSOR_MS));
      if (Object.keys(keep).length !== Object.keys(useDrive.getState().live).length) useDrive.setState({ live: keep });
      tick((n) => n + 1);
    }, 250);
    return () => clearInterval(t);
  }, [any]);
  if (!cursors) return <style data-drive-cursors-off="">{"[data-livework]{display:none!important}"}</style>;
  const placed = host.current ? Object.values(live).map((c) => ({ c, at: spotOf(host.current!, c.focus) })).filter((p): p is { c: DriveCursor; at: { x: number; y: number } } => !!p.at) : [];
  return (
    <div ref={host} data-drive="" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 31 }}>
      <style>{"@keyframes drive-click{from{transform:scale(.4);opacity:1}to{transform:scale(1.8);opacity:0}}"}</style>
      {placed.map((p) => <OneCursor key={p.c.chat} c={p.c} at={p.at} />)}
    </div>
  );
}

/** Stop and the cursors switch, for the C-Panel's head (drawn only with a Helper that has the drive channel). */
export function DriveKeys({ lit }: { lit: (on: boolean) => React.CSSProperties }) {
  const helper = useDrive((s) => s.helper);
  const stopped = useDrive((s) => s.stopped);
  const cursors = useDrive((s) => s.cursors);
  const icon = { width: 14, height: 14 };
  return (
    <>
      {helper || stopped ? (
        <button type="button" data-drive-stop={stopped ? "on" : "off"} data-panel-icon="drive-stop" aria-pressed={stopped} style={{ ...lit(stopped), ...(stopped ? { background: "#ff6b6b", color: "#1a0606" } : {}) }}
          title={stopped ? "Stopped: no chat acts in your Builder. Press to let them again." : "Stop every chat acting in your Builder, at once"} aria-label={stopped ? "Chats stopped" : "Stop chats"}
          onClick={() => void pressStop(!stopped)}><OctagonX aria-hidden style={icon} /></button>
      ) : null}
      <button type="button" data-drive-cursors={cursors ? "on" : "off"} data-panel-icon="drive-cursors" aria-pressed={cursors} style={lit(cursors)}
        title={cursors ? "Cursors on: a chat's cursor shows while it works in your Builder. Press to hide every cursor." : "Cursors off: no chat cursor or card shows (chats may still work). Press to show them."}
        aria-label={cursors ? "Cursors on" : "Cursors off"} onClick={() => setCursors(!cursors)}>
        {cursors ? <MousePointer2 aria-hidden style={icon} /> : <MousePointerBan aria-hidden style={icon} />}
      </button>
    </>
  );
}
