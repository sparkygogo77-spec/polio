"use client";
/**
 * 👾 LIVEWORK, the layer. Mounted once in the Builder (StudioPage) and laid over the whole window (J marks parts in
 * the top bar and the C-Panel too, not only on the board), click-through everywhere but on a cursor.
 *
 * 👾 LIVEWORK 2 (J, 28 Nov: "these cursors and tabs are useless I dont want to see them unless im watching them
 * working on what i submitted to them live"): it draws a chat only while that chat is changing a part J marked with
 * Mark up, and only ON that part, as he sees it now:
 *   · a thin outline round the part in the chat's colour, the chat's cursor at its corner (emoji and code word);
 *   · beside it the change rendering in: the new lines typing in, what it is running under them;
 *   · hover: a short card; press: that chat goes into the C-Panel's prompt line (taste rule 1, one place to type).
 * No card for a file that is not on his screen, nothing stacked at the side, nothing in a corner: a part that is not
 * on screen right now (a shut panel, scrolled away) draws nothing, and with nothing of his being changed the layer is
 * empty.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { pressCoordinator, useAgents } from "../store";
import { chatsById, fileName, sampleAsks, sampleChats, sampleEvents, selectorsFor, useLiveWork, watchLive, workingOf, type AskPart, type Working } from "./live";
import { talkTo, useLiveTalk } from "./talk";
import { useLiveLook, useLiveOn } from "./LiveSwitch";

const INK = "#f6f1ff", DIM = "#a9b3c7";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const CARD_W = 290;

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** New lines typing in, a few characters a frame; a new change starts again from nothing. */
function TypeIn({ text, colour }: { text: string; colour: string }) {
  const [n, setN] = React.useState(() => (reduced() ? text.length : 0));
  React.useEffect(() => {
    if (reduced()) { setN(text.length); return; }
    setN(0);
    const step = Math.max(1, Math.ceil(text.length / 70));
    const t = setInterval(() => setN((k) => { if (k >= text.length) { clearInterval(t); return k; } return k + step; }), 22);
    return () => clearInterval(t);
  }, [text]);
  const done = n >= text.length;
  return (
    <pre data-livework-typing={done ? "done" : "typing"} style={{ margin: 0, font: `11.5px/1.45 ${mono}`, color: INK, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 112, overflow: "hidden" }}>
      {text.slice(0, n)}
      <span aria-hidden style={{ display: "inline-block", width: 7, height: 13, marginLeft: 1, verticalAlign: "-2px", background: colour, opacity: done ? 0.55 : 1, animation: "livework-blink 1s steps(2) infinite" }} />
    </pre>
  );
}

function Arrow({ colour }: { colour: string }) {
  return (
    <svg width="20" height="22" viewBox="0 0 22 24" aria-hidden style={{ display: "block", filter: `drop-shadow(0 0 6px ${colour}) drop-shadow(0 1px 2px rgba(0,0,0,.6))` }}>
      <path d="M2 1.5 L2 19 L6.8 14.6 L10 22 L13.4 20.5 L10.3 13.3 L17 13 Z" fill={colour} stroke="#0b0716" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

interface Box { x: number; y: number; w: number; h: number }

/** The marked part on screen now, in the layer's own coordinates, or null when it is not in view. */
function find(p: AskPart, layer: DOMRect): Box | null {
  for (const sel of selectorsFor(p)) {
    let els: Element[] = [];
    try { els = [...document.querySelectorAll(sel)]; } catch { continue; }
    for (const el of els) {
      if (el.closest("[data-livework]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.bottom < layer.top || r.right < layer.left || r.top > layer.bottom || r.left > layer.right) continue;
      return { x: r.left - layer.left, y: r.top - layer.top, w: r.width, h: r.height };
    }
  }
  return null;
}

const GHOST_FULL = 80;

function OnPart({ w, box, frame, talking }: { w: Working; box: Box; frame: { w: number; h: number }; talking: boolean }) {
  const [hover, setHover] = React.useState(false);
  const badge = [w.emoji, w.code].filter(Boolean).join(" ");
  const counts = `+${w.lines}${w.gone ? ` −${w.gone}` : ""}`;
  const press = () => {
    talkTo(w.chat, w.file);
    const coord = (useLive.getState().lanes.feed?.coordinators ?? []).find((k) => k.chats.some((x) => x.id === w.chat));
    const s = useAgents.getState();
    if (coord && !(s.open && !s.manager && s.left === coord.id)) pressCoordinator(coord.id);
  };
  /* The card sits under the part, or above it near the bottom, and inside the layer left and right. */
  const below = box.y + box.h + 150 < frame.h;
  const cardX = Math.max(6, Math.min(box.x, frame.w - CARD_W - 6));
  const cardY = below ? box.y + box.h + 8 : Math.max(6, box.y - 8);
  const ghost = useLiveLook((s) => s.look) === "ghost";
  /* Ghost: how full the outline is, by the lines changed so far (a sliver at once, full at GHOST_FULL lines). */
  const fill = Math.max(0.08, Math.min(1, (w.lines + (w.gone ?? 0)) / GHOST_FULL));
  const cx = ghost ? box.x + 6 : box.x + box.w - 6, cy = ghost ? box.y + Math.max(4, box.h - 34) : box.y + box.h - 8;
  return (
    <>
      {ghost ? (
        <div data-livework-part={w.chat} data-livework-ghost={Math.round(fill * 100)} aria-hidden style={{ position: "absolute", left: box.x - 3, top: box.y - 3, width: box.w + 6, height: box.h + 6, border: `1.5px dashed ${w.colour}`, borderRadius: 8, overflow: "hidden", transition: "all .6s cubic-bezier(.2,.8,.2,1)", pointerEvents: "none", animation: reduced() ? undefined : "livework-breathe 1.8s ease-in-out infinite" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${fill * 100}%`, background: `linear-gradient(to top, ${w.colour}38, ${w.colour}14)`, borderTop: `1px dashed ${w.colour}aa`, transition: "height .8s cubic-bezier(.2,.8,.2,1)" }} />
        </div>
      ) : <div data-livework-part={w.chat} aria-hidden style={{ position: "absolute", left: box.x - 3, top: box.y - 3, width: box.w + 6, height: box.h + 6, border: `1.5px solid ${w.colour}`, borderRadius: 8, boxShadow: `0 0 14px ${w.colour}66, 0 0 14px ${w.colour}22 inset`, transition: "all .6s cubic-bezier(.2,.8,.2,1)", pointerEvents: "none", animation: reduced() ? undefined : "livework-breathe 1.8s ease-in-out infinite" }} />}
      <div data-livework-cursor={w.chat} data-livework-file={w.file} data-talking={talking ? "1" : undefined}
        style={{ position: "absolute", left: 0, top: 0, transform: `translate(${Math.round(cx)}px, ${Math.round(cy)}px)`, transition: "transform .9s cubic-bezier(.2,.8,.2,1)", zIndex: hover ? 3 : 2, pointerEvents: "none" }}>
        <button type="button" aria-label={`${badge} is changing this: ${fileName(w.file)}. Press to talk to it`} onClick={press} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
          style={{ pointerEvents: "auto", display: "flex", alignItems: "flex-start", gap: 2, padding: 0, background: "none", border: 0, cursor: "pointer", animation: reduced() ? undefined : "livework-bob 2.4s ease-in-out infinite" }}>
          <Arrow colour={w.colour} />
          <span data-livework-tag="" style={{ marginTop: 13, padding: "1px 8px", borderRadius: 999, background: w.colour, color: "#0b0716", font: `700 11.5px/18px ${mono}`, whiteSpace: "nowrap", boxShadow: talking ? `0 0 0 2px #0b0716, 0 0 0 3.5px ${w.colour}` : `0 0 10px ${w.colour}88` }}>{badge}</span>
        </button>
        {hover ? (
          <div data-livework-hover="" style={{ position: "absolute", top: -6, transform: "translateY(-100%)", left: 18, padding: "5px 9px", borderRadius: 8, background: "#0b0716", border: `1px solid ${w.colour}88`, color: INK, font: `12px/16px ${mono}`, whiteSpace: "nowrap", pointerEvents: "none" }}>
            <b style={{ color: w.colour }}>{badge}</b> is changing what you marked{w.part.n ? ` (mark ${w.part.n})` : ""} · press to talk
          </div>
        ) : null}
      </div>
      {ghost ? null : <div data-livework-card={w.chat} style={{ position: "absolute", left: cardX, top: cardY, transform: below ? undefined : "translateY(-100%)", width: CARD_W, padding: "6px 10px 7px", borderRadius: 10, background: "rgba(8,5,18,.88)", border: `1px solid ${w.colour}66`, boxShadow: `0 0 16px ${w.colour}33`, pointerEvents: "none", zIndex: 1 }}>
        <div style={{ display: "flex", gap: 6, alignItems: "baseline", font: `600 11px/16px ${mono}`, color: w.colour, marginBottom: 3 }}>
          <span style={{ minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileName(w.file)}</span>
          <span style={{ color: DIM, fontWeight: 500 }}>{counts}</span>
        </div>
        {w.add ? <TypeIn text={w.add} colour={w.colour} /> : <div style={{ font: `11.5px/1.45 ${mono}`, color: DIM }}>changing it…</div>}
        {w.doing ? <div style={{ marginTop: 4, font: `11px/15px ${mono}`, color: DIM }}>▸ {w.doing}</div> : null}
      </div>}
    </>
  );
}

export function LiveWork() {
  const host = React.useRef<HTMLDivElement>(null);
  const feed = useLive((s) => s.lanes.feed);
  const helper = useLive((s) => s.helper.state);
  const { events, asks, demo } = useLiveWork();
  const talking = useLiveTalk((s) => s.chat);
  /* J's switch in the C-Panel head: off, nothing is read and nothing is drawn. */
  const on = useLiveOn((s) => s.on);
  const [now, setNow] = React.useState(() => Date.now());
  const [frame, setFrame] = React.useState<{ w: number; h: number; boxes: Record<string, Box | null> }>({ w: 0, h: 0, boxes: {} });

  /* `?livework=demo`: J's two sample marks and three sample chats (one writing a PR body, which draws nothing). */
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("livework") === "demo") useLiveWork.setState({ demo: true, events: sampleEvents(), asks: sampleAsks(), readAt: Date.now() });
  }, []);
  const helperRef = React.useRef(helper);
  helperRef.current = helper;
  React.useEffect(() => (demo || !on ? undefined : watchLive(HELPER_ORIGIN, () => helperRef.current !== "off" && helperRef.current !== "checking" && document.visibilityState !== "hidden")), [demo, on]);

  const chats = React.useMemo(() => (demo ? sampleChats() : chatsById(feed)), [demo, feed]);
  const working = React.useMemo(() => (on ? workingOf(events, asks, chats, now) : []), [on, events, asks, chats, now]);

  /* Where each part is now, read a few times a second while a chat is on one (panels open, shut, scroll and move). */
  React.useEffect(() => {
    const tick = () => setNow(Date.now());
    if (!working.length) { const t = setInterval(tick, 5000); return () => clearInterval(t); }
    const measure = () => {
      const el = host.current;
      if (!el) return;
      const o = el.getBoundingClientRect();
      const boxes: Record<string, Box | null> = {};
      for (const w of working) boxes[w.chat] = find(w.part, o);
      setFrame((f) => (f.w === o.width && f.h === o.height && JSON.stringify(f.boxes) === JSON.stringify(boxes) ? f : { w: o.width, h: o.height, boxes }));
      tick();
    };
    measure();
    const t = shownInterval(measure, 500);
    return () => clearInterval(t);
  }, [working]);

  const shown = working.filter((w) => frame.boxes[w.chat]);
  return (
    <div ref={host} data-livework="" data-livework-on={shown.length} aria-hidden={shown.length ? undefined : true} className="pointer-events-none fixed inset-0 overflow-hidden" style={{ zIndex: 60 }}>
      {shown.length ? <style>{"@keyframes livework-blink{50%{opacity:0}}@keyframes livework-bob{0%,100%{transform:translate(0,0)}50%{transform:translate(2px,-3px)}}@keyframes livework-breathe{0%,100%{opacity:1}50%{opacity:.6}}"}</style> : null}
      {shown.map((w) => <OnPart key={w.chat} w={w} box={frame.boxes[w.chat]!} frame={frame} talking={talking === w.chat} />)}
    </div>
  );
}
