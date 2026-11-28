"use client";
/**
 * 👾 LIVEWORK, the layer (J, 28 Nov: "a swarm of cursors stretching and building a website which are agents … so i
 * can see what im physically waiting on in the work space"). Mounted once over the workspace (StudioPage), above the
 * nebula and the board, and click-through everywhere but on a cursor.
 *
 *   · each chat that changed something in the last ten minutes is its own cursor, in its colour, with its emoji and
 *     code word, gliding to the part it is changing: the C-Panel for the coordinator panel's files, the board for the
 *     board's, a card of its own in the workspace for a file J cannot see (tests, the Helper, notes);
 *   · its latest change renders in where it lands, in one of three looks (the picture round): `swarm` (the cursor and
 *     a small tag), `render` (a card beside the cursor where the new lines type in), `ghost` (an outline of the part
 *     or file it is building, filling as its changes land);
 *   · hover: a short card (what it is changing, what it is doing now); press: that chat goes into the C-Panel's prompt
 *     line (taste rule 1: one place to type), and the C-Panel opens on its coordinator if it was shut.
 *
 * Nothing is drawn without a Helper that sends changes (or `?livework=demo` for pictures and checks).
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { pressCoordinator, useAgents } from "../store";
import { chatsById, cursorsOf, fileWords, LOOKS, regionFor, sampleChats, sampleEvents, spotIn, useLiveWork, watchLive, type Box, type Cursor, type Look } from "./live";
import { talkTo, useLiveTalk } from "./talk";

const INK = "#f6f1ff", DIM = "#a9b3c7";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const CARD_W = 300;

/** `?livework=demo`, `?livework=demo-ghost`, `?livework=ghost`: sample chats and/or one look, for pictures and checks. */
function readParam(): { demo: boolean; look: Look | null } {
  if (typeof window === "undefined") return { demo: false, look: null };
  const v = new URLSearchParams(window.location.search).get("livework") ?? "";
  const look = (LOOKS as readonly string[]).find((l) => v.endsWith(l)) as Look | undefined;
  return { demo: v.startsWith("demo"), look: look ?? null };
}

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
    <pre data-livework-typing={done ? "done" : "typing"} style={{ margin: 0, font: `11.5px/1.45 ${mono}`, color: INK, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 132, overflow: "hidden" }}>
      {text.slice(0, n)}
      <span aria-hidden style={{ display: "inline-block", width: 7, height: 13, marginLeft: 1, verticalAlign: "-2px", background: colour, opacity: done ? 0.55 : 1, animation: "livework-blink 1s steps(2) infinite" }} />
    </pre>
  );
}

function Arrow({ colour }: { colour: string }) {
  return (
    <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden style={{ display: "block", filter: `drop-shadow(0 0 6px ${colour}) drop-shadow(0 1px 2px rgba(0,0,0,.6))` }}>
      <path d="M2 1.5 L2 19 L6.8 14.6 L10 22 L13.4 20.5 L10.3 13.3 L17 13 Z" fill={colour} stroke="#0b0716" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

const ago = (at: number, now: number) => { const s = Math.max(0, Math.round((now - at) / 1000)); return s < 60 ? `${s}s` : `${Math.round(s / 60)}m`; };

interface Placed { c: Cursor; x: number; y: number; box: Box; part: string }

function OneCursor({ p, look, now, talking }: { p: Placed; look: Look; now: number; talking: boolean }) {
  const { c } = p;
  const [hover, setHover] = React.useState(false);
  const f = fileWords(c.file);
  const badge = [c.emoji, c.code].filter(Boolean).join(" ");
  const counts = c.file ? `+${c.lines}${c.gone ? ` −${c.gone}` : ""}` : "";
  const press = () => {
    talkTo(c.chat, c.file);
    const coord = (useLive.getState().lanes.feed?.coordinators ?? []).find((k) => k.chats.some((x) => x.id === c.chat));
    const s = useAgents.getState();
    if (coord && !(s.open && !s.manager && s.left === coord.id)) pressCoordinator(coord.id);
  };
  /* The card opens to the left when the cursor is near the right edge. */
  const flip = typeof window !== "undefined" && p.x + CARD_W + 40 > (p.box.x + p.box.w + 200);
  return (
    <>
      {look === "ghost" ? (
        <div data-livework-ghost={c.chat} aria-hidden style={{ position: "absolute", left: p.box.x + 4, top: p.box.y + 4, width: Math.max(0, p.box.w - 8), height: Math.max(0, p.box.h - 8), border: `1.5px dashed ${c.colour}`, borderRadius: 10, boxShadow: `0 0 18px ${c.colour}33 inset`, background: `linear-gradient(to top, ${c.colour}1f ${Math.min(100, c.changes * 12)}%, transparent ${Math.min(100, c.changes * 12)}%)`, transition: "all 1.1s cubic-bezier(.2,.8,.2,1)", pointerEvents: "none" }}>
          <span style={{ position: "absolute", left: 8, top: -10, padding: "1px 7px", borderRadius: 6, background: "#0b0716", color: c.colour, font: `600 11px/16px ${mono}` }}>{badge} · {c.file ? f.name : c.doing}</span>
        </div>
      ) : null}
      <div data-livework-cursor={c.chat} data-livework-file={c.file} data-talking={talking ? "1" : undefined}
        style={{ position: "absolute", left: 0, top: 0, transform: `translate(${p.x}px, ${p.y}px)`, transition: "transform 1.1s cubic-bezier(.2,.8,.2,1)", zIndex: hover ? 3 : 2, pointerEvents: "none" }}>
        <button type="button" aria-label={`${badge}: ${c.file || c.doing}. Press to talk to it`} onClick={press} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
          style={{ pointerEvents: "auto", display: "flex", alignItems: "flex-start", gap: 2, padding: 0, background: "none", border: 0, cursor: "pointer", animation: reduced() ? undefined : "livework-bob 2.4s ease-in-out infinite" }}>
          <Arrow colour={c.colour} />
          <span data-livework-tag="" style={{ marginTop: 14, padding: "1px 8px", borderRadius: 999, background: c.colour, color: "#0b0716", font: `700 11.5px/18px ${mono}`, whiteSpace: "nowrap", boxShadow: talking ? `0 0 0 2px #0b0716, 0 0 0 3.5px ${c.colour}` : `0 0 10px ${c.colour}88` }}>
            {badge}{look === "swarm" && c.file ? <span style={{ fontWeight: 500 }}> · {f.name} {counts}</span> : null}
          </span>
        </button>
        {look === "render" ? (
          <div data-livework-card="" style={{ position: "absolute", top: 36, [flip ? "right" : "left"]: flip ? -8 : 18, width: CARD_W, padding: "7px 10px 8px", borderRadius: 10, background: "rgba(8,5,18,.86)", border: `1px solid ${c.colour}66`, boxShadow: `0 0 16px ${c.colour}33`, backdropFilter: "blur(2px)", pointerEvents: "none" }}>
            <div style={{ display: "flex", gap: 6, alignItems: "baseline", font: `600 11px/16px ${mono}`, color: c.colour, marginBottom: 3 }}>
              <span className="truncate" style={{ minWidth: 0, flex: 1 }}>{c.file ? f.name : "running"}</span>
              <span style={{ color: DIM, fontWeight: 500 }}>{counts} {ago(c.at, now)}</span>
            </div>
            {c.add ? <TypeIn text={c.add} colour={c.colour} /> : <div style={{ font: `11.5px/1.45 ${mono}`, color: DIM }}>{c.file ? "changing it…" : c.doing}</div>}
            {c.doing && c.file ? <div style={{ marginTop: 4, font: `11px/15px ${mono}`, color: DIM }}>▸ {c.doing}</div> : null}
          </div>
        ) : null}
        {hover ? (
          <div data-livework-hover="" style={{ position: "absolute", top: -6, transform: "translateY(-100%)", left: 18, padding: "5px 9px", borderRadius: 8, background: "#0b0716", border: `1px solid ${c.colour}88`, color: INK, font: `12px/16px ${mono}`, whiteSpace: "nowrap", pointerEvents: "none" }}>
            <b style={{ color: c.colour }}>{badge}</b> {c.file ? `${f.name} in ${p.part}` : c.doing}{c.doing && c.file ? ` · ${c.doing}` : ""} · press to talk
          </div>
        ) : null}
      </div>
    </>
  );
}

export function LiveWork() {
  const host = React.useRef<HTMLDivElement>(null);
  const feed = useLive((s) => s.lanes.feed);
  const helper = useLive((s) => s.helper.state);
  const { events, look, demo } = useLiveWork();
  const talking = useLiveTalk((s) => s.chat);
  const [now, setNow] = React.useState(() => Date.now());
  const [frame, setFrame] = React.useState({ w: 0, h: 0, rects: {} as Record<string, Box | null> });

  React.useEffect(() => {
    const p = readParam();
    if (p.demo) useLiveWork.setState({ demo: true, events: sampleEvents(), readAt: Date.now() });
    if (p.look) useLiveWork.setState({ look: p.look });
  }, []);
  const helperRef = React.useRef(helper);
  helperRef.current = helper;
  React.useEffect(() => (demo ? undefined : watchLive(HELPER_ORIGIN, () => helperRef.current !== "off" && helperRef.current !== "checking" && document.visibilityState !== "hidden")), [demo]);

  const chats = React.useMemo(() => (demo ? sampleChats() : chatsById(feed)), [demo, feed]);
  const cursors = React.useMemo(() => cursorsOf(events, chats, now), [events, chats, now]);

  /* Where each part is, read a few times a second while there is something to draw (panels open, shut and move). */
  const wheres = React.useMemo(() => [...new Set(cursors.map((c) => regionFor(c.file)?.where).filter(Boolean) as string[])].join("|"), [cursors]);
  React.useEffect(() => {
    if (!cursors.length) return;
    const measure = () => {
      const el = host.current;
      if (!el) return;
      const o = el.getBoundingClientRect();
      const rects: Record<string, Box | null> = {};
      for (const w of wheres.split("|").filter(Boolean)) {
        const t = document.querySelector(w);
        const r = t?.getBoundingClientRect();
        rects[w] = r && r.width > 40 && r.height > 40 ? { x: r.left - o.left, y: r.top - o.top, w: r.width, h: Math.min(r.height, o.height - (r.top - o.top)) } : null;
      }
      setFrame((f) => (f.w === o.width && f.h === o.height && JSON.stringify(f.rects) === JSON.stringify(rects) ? f : { w: o.width, h: o.height, rects }));
      setNow(Date.now());
    };
    measure();
    const t = setInterval(measure, 700);
    return () => clearInterval(t);
  }, [cursors.length, wheres]);

  if (!cursors.length) return <div ref={host} data-livework="" data-livework-look={look} data-livework-events={events.length} data-livework-demo={demo ? "1" : "0"} aria-hidden className="pointer-events-none absolute inset-0" />;

  /* A file J cannot see gets a card of its own on the right of the workspace, one row per such chat. */
  const shelf: Box = { x: Math.max(0, frame.w - CARD_W - 60), y: 70, w: CARD_W + 40, h: Math.max(200, frame.h - 140) };
  const count = new Map<string, number>();
  let shelfN = 0;
  const placed: Placed[] = cursors.map((c) => {
    const r = regionFor(c.file);
    const box = (r && frame.rects[r.where]) || null;
    if (!box) {
      const n = shelfN++;
      const b: Box = { x: shelf.x, y: shelf.y + n * 190, w: shelf.w, h: 180 };
      return { c, x: b.x + 10, y: b.y + 10, box: b, part: "your workspace" };
    }
    const key = `${r!.where}:${c.file}`;
    const nth = count.get(key) ?? 0;
    count.set(key, nth + 1);
    const s = spotIn(box, c.file, nth);
    return { c, x: Math.min(s.x, frame.w - 60), y: s.y, box, part: r!.part };
  });

  return (
    <div ref={host} data-livework="" data-livework-look={look} className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 30 }}>
      <style>{"@keyframes livework-blink{50%{opacity:0}}@keyframes livework-bob{0%,100%{transform:translate(0,0)}50%{transform:translate(2px,-3px)}}"}</style>
      {placed.map((p) => <OneCursor key={p.c.chat} p={p} look={look} now={now} talking={talking === p.c.chat} />)}
    </div>
  );
}
