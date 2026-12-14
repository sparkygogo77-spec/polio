"use client";
/**
 * 🛞 DRIVE, what J sees.
 *
 * Display rule (coordinator 35's pick, a GUESS J may change; J, 28 Nov: "cursors need to be working and exist only
 * where they are making changes"): a chat's cursor shows only while it acts in his Builder. It leaves its own pane in
 * the C-Panel (tied to it by a thin line in the chat's colour, its emoji and code word on the tag), glides to the real
 * part it acts on, clicks there (a ring per change), and goes back home CURSOR_MS after its last action. File reads,
 * scripts, PR bodies and tests show nothing. Pressing the cursor opens that chat's pane.
 *
 * `Drive` is mounted once over the workspace (StudioPage, beside 👾 LIVEWORK's layer) and listens for the Helper's
 * commands (run.ts). The cursors obey LIVEWORK's chat-cursors switch in the C-Panel head (one switch for every chat
 * cursor; off: nothing drawn, chats may still drive).
 *
 * `DriveWatch` is mounted in a chat's pane while it is open (one line in AgentsManager): the chat's actions as numbered
 * terminal lines, the running one lit in its colour, the newest in view; and while it is open the chat's calls play
 * as a show (run.ts). `DriveKeys` is J's Stop key in the C-Panel head.
 */
import * as React from "react";
import { stir } from "@/core/lib/atRest";
import { Hexagon } from "lucide-react";
import { useLiveOn } from "../livework/LiveSwitch";
import { colourOf, CURSOR_MS } from "./model";
import { listenDrive, pressStop, useDrive, watchPane, type DriveCursor } from "./run";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** How long the cursor takes to go back home before it goes. */
const HOME_MS = 700;

type Pt = { x: number; y: number };
const paneEl = (pane: string) => (pane ? document.querySelector(`[data-manager-pane="${CSS.escape(pane)}"]`) : null);

/** Where a part is drawn, inside the layer. */
function partSpot(h: DOMRect, ids: string[]): Pt | null {
  for (const id of ids) {
    const r = document.querySelector(`[data-node-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    if (r && r.width + r.height > 0) return { x: Math.round(r.left - h.left + Math.min(r.width / 2, 60)), y: Math.round(r.top - h.top + Math.min(r.height / 2, 40)) };
  }
  return null;
}
/** The chat's home: the right edge of its pane, by its name. */
function homeSpot(h: DOMRect, pane: string): Pt | null {
  const r = paneEl(pane)?.getBoundingClientRect();
  return r && r.width > 0 ? { x: Math.round(r.right - h.left - 14), y: Math.round(r.top - h.top + 12) } : null;
}

function openPane(pane: string) {
  const el = paneEl(pane);
  if (!el) return;
  if (el.getAttribute("data-open") !== "1") (el.querySelector("[data-manager-pane-head]") as HTMLElement | null)?.click();
  el.scrollIntoView({ block: "nearest" });
}

function OneCursor({ c, at, home }: { c: DriveCursor; at: Pt; home: Pt | null }) {
  return (
    <>
      {home ? <svg aria-hidden data-drive-tether={c.chat} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
        <line x1={home.x} y1={home.y} x2={at.x} y2={at.y} stroke={c.colour} strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="3 5" />
      </svg> : null}
      <div data-drive-cursor={c.chat} data-drive-part={c.focus[0]} style={{ position: "absolute", left: 0, top: 0, transform: `translate(${at.x}px, ${at.y}px)`, transition: reduced() ? undefined : "transform .38s cubic-bezier(.2,.8,.2,1)", pointerEvents: "none" }}>
        {/* a click lands: one ring per change, keyed so each new click plays again */}
        {c.clicks ? <span key={c.clicks} data-drive-click={c.clicks} aria-hidden style={{ position: "absolute", left: -12, top: -12, width: 24, height: 24, borderRadius: 999, border: `2px solid ${c.colour}`, animation: reduced() ? undefined : "drive-click .6s ease-out forwards" }} /> : null}
        <button type="button" aria-label={`${c.emoji} ${c.chat} is working here. Press to watch it in its pane`} onClick={() => openPane(c.pane)}
          style={{ pointerEvents: "auto", display: "block", padding: 0, background: "none", border: 0, cursor: "pointer" }}>
          <svg width="20" height="22" viewBox="0 0 22 24" aria-hidden style={{ display: "block", filter: `drop-shadow(0 0 5px ${c.colour}) drop-shadow(0 1px 2px rgba(0,0,0,.6))` }}>
            <path d="M2 2 L19 12 L11 13.5 L7.5 21 Z" fill={c.colour} stroke="#0b0716" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          <span style={{ position: "absolute", left: 16, top: 16, padding: "1px 8px", borderRadius: 999, background: c.colour, color: "#0b0716", font: `700 11.5px/18px ${mono}`, whiteSpace: "nowrap" }}>{c.emoji ? `${c.emoji} ` : ""}{c.chat}</span>
        </button>
      </div>
    </>
  );
}

export function Drive() {
  const host = React.useRef<HTMLDivElement>(null);
  const on = useLiveOn((s) => s.on);
  const live = useDrive((s) => s.live);
  const [, tick] = React.useState(0);
  React.useEffect(() => listenDrive(), []);
  const any = Object.keys(live).length > 0;
  React.useEffect(() => {
    if (!any) return;
    const t = setInterval(() => {
      /* ⚡ BUILDERFAST: a chat at work here is somebody here: what it opens and plays runs. */
      stir();
      const now = Date.now(), all = useDrive.getState().live;
      const keep = Object.fromEntries(Object.entries(all).filter(([, c]) => now - c.at < CURSOR_MS));
      if (Object.keys(keep).length !== Object.keys(all).length) useDrive.setState({ live: keep });
      tick((n) => n + 1);
    }, 120);
    return () => clearInterval(t);
  }, [any]);
  if (!on) return null;
  const h = host.current?.getBoundingClientRect();
  const now = Date.now();
  const placed = h ? Object.values(live).flatMap((c) => {
    const part = partSpot(h, c.focus), home = homeSpot(h, c.pane);
    /* Born at home, then out to the part; back home just before it goes. */
    const atHome = home && (now - c.born < 90 || now - c.at > CURSOR_MS - HOME_MS);
    const at = atHome ? home : part ?? home;
    return at ? [{ c, at, home }] : [];
  }) : [];
  return (
    <div ref={host} data-drive="" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 31 }}>
      <style>{"@keyframes drive-click{from{transform:scale(.4);opacity:1}to{transform:scale(1.8);opacity:0}}"}</style>
      {placed.map((p) => <OneCursor key={p.c.chat} c={p.c} at={p.at} home={p.home} />)}
    </div>
  );
}

/** A chat's actions as numbered terminal lines, in its pane while it is open; the running one lit. */
export function DriveWatch({ pane }: { pane: string }) {
  React.useEffect(() => watchPane(pane), [pane]);
  const code = useDrive((s) => s.codeOf[pane]);
  const lines = useDrive((s) => (code ? s.lines[code] : undefined));
  const on = useLiveOn((s) => s.on);
  const box = React.useRef<HTMLOListElement>(null);
  React.useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [lines]);
  if (!code || !lines?.length || !on) return null;
  const colour = colourOf(code);
  return (
    <ol ref={box} data-drive-watch={code} aria-label={`${code}: what it is doing in your Builder`} onClick={(e) => e.stopPropagation()}
      className="m-0 flex list-none flex-col p-0" style={{ background: "#000", borderRadius: 4, padding: "4px 7px", maxHeight: 150, overflowY: "auto", overscrollBehavior: "contain", flexShrink: 0, font: `11.5px/1.5 ${mono}`, color: "#c9d3e6" }}>
      {lines.map((l) => (
        <li key={l.n} data-drive-line={l.state} style={{ display: "flex", gap: 8, padding: "0 4px", borderRadius: 3, background: l.state === "run" ? `${colour}33` : undefined, boxShadow: l.state === "run" ? `inset 2px 0 0 ${colour}` : undefined, color: l.state === "no" ? "#ff9b9b" : l.state === "run" ? "#fff" : undefined, transition: "background .2s" }}>
          <span aria-hidden style={{ color: colour, opacity: 0.8, minWidth: 22, textAlign: "right" }}>{l.n}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{l.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** J's Stop key for the C-Panel's head (drawn only with a Helper that has the drive channel, or while stopped). */
export function DriveKeys({ lit }: { lit: (on: boolean) => React.CSSProperties }) {
  const helper = useDrive((s) => s.helper);
  const stopped = useDrive((s) => s.stopped);
  if (!helper && !stopped) return null;
  return (
    <button type="button" data-drive-stop={stopped ? "on" : "off"} data-panel-icon="drive-stop" aria-pressed={stopped} style={{ ...lit(false), background: "#7a1111", color: "#ff5a5a", borderColor: "#ff5a5a", ...(stopped ? { background: "#ff6b6b", color: "#1a0606" } : {}) }}
      title={stopped ? "Stopped: no chat acts in your Builder. Press to let them again." : "Stop every chat acting in your Builder, at once"} aria-label={stopped ? "Chats stopped" : "Stop chats"}
      onClick={() => void pressStop(!stopped)}><Hexagon aria-hidden fill="currentColor" style={{ width: 14, height: 14 }} /></button>
  );
}
