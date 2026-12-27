"use client";
/**
 * THE LANES BOARD (J, 2026-11-01/03; Orbs 2, 2026-11-10): every chat working for J, in the Agents dock's first
 * tab. A bright sun in the middle (piece L); one smooth, lit ring per live coordinator round it (K), with an orb
 * per chat still working, waiting or parked, and a small bead per chat it has finished. Retired coordinators are
 * one numbered purple orb each in a nucleus by the sun, brightest the newest (M); the nucleus is a toggle, and a
 * press on one brings it back as a purple ring with its chats, until J puts it away. Each open question is a
 * bright moon round the orb that asked (O); a chat that retired with a question still open is a small sun that
 * drifts away, or bursts in a supernova once answered (P, J picks in Tune).
 *
 * Above the board, the chat panel (N): hovering an orb snaps it to that chat, the hover ending puts it back, a
 * press pins it; it folds to one line or is dragged taller (J). Dragging the empty board turns it (J); Tune keeps
 * the turn. The questions live in the panel above (`Decisions.tsx`); the chat panel and the list under the board
 * only count them and jump there (I: nothing shown twice).
 *
 * An orb is weighted: drag it and fling it, a spring brings it home through drag, bouncing off the board's edge,
 * settling exactly. Each orb, moon, nucleus orb and the sun is pressed through a hit layer above every ring piece
 * (an orb sits on its ring, and a piece in front would take the press). The board stays SVG, not three.js: forty
 * orbs and their rings must stay pressable, keyboard-reachable and readable by the tests as elements, and a lit
 * sphere is a clipped, sliding texture under two gradients, which SVG draws cheaply. Frames are drawn at the
 * screen's rate, and only while something moves. Soft light is gradients and stacked strokes, never a blur
 * filter: a filter on something that moves repaints every frame on the CPU.
 */
import * as React from "react";
import { useClock } from "@/core/lib/useClock";
import { atRest, onRest } from "@/core/lib/atRest";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { MERGE_COLOUR, type MergeLook } from "./panel/merge";
import { Archive, ChevronDown, ChevronUp, Sliders } from "lucide-react";
import { openQuestion, setDockTab, useAgents } from "./store";
import { Decisions } from "./Decisions";
import { boardShown, readLanes, useLive, usePrivate } from "./feed";
import { badgeOf, scrub } from "./privacy";
import { BOARD_TUNE, IDLE_FPS, type BoardLook } from "./boardTune";
import { wantsDraw } from "./ring/frameGate";
import { clearRing, colourOn, pressRing, useRingView } from "./ringView";
import { placeLabels, stripUrl, sunFrameAt, SUN_LOOP, type Box, type LabelAsk, type PlacedLabel } from "./orbArt";
import { createPortal } from "react-dom";
import { TuneDrawer, setTune, useTune } from "@/core/ui/tune/TuneDrawer";
import {
  ANSWER_S, NEON_BLUE_HEX, NEON_CYAN_HEX, NOVA_S, STATE_COLOUR, STATE_RGB, STATE_WORD, TUMBLE_S, VIEW, ageOf, archiveOf, axisOf, byLatest, camera, chatLink, chatsAbout, doneOf, doneShare, driftOut, driftShare, fanAngle,
  hashOf, isArchived, isNeonCoordinator, lapAngle, lapPos, leftovers, markOf, mixRgb, moonAt, novaAt, nucleusAt, orbTarget, orderChats, project, purpleOf, questionsOf, radiusOf, restWobble, retiredOf, rgbText,
  ringColour, ringLine, ringPoint, ringSegments, ringState, ringTarget, ringTargetFor, searchArchive, startTilt, stepBody, thinkingShare, tumbleAt, tumbleSpeed, veilFeed, whenOf,
  MAX_PLANETS, orbitOf, planetAngle, productNow, sunsAt, workOf, workingChats, wrapTurn, type WorkPiece,
  type Body, type Decision, type LaneChat, type LaneCoordinator, type LanesFeed, type NeonPromptEntry, type Rgb, type Seen,
  onlyCoordinator, boardBusy, ignoredRadius, ignoredShare, quietHours,
} from "./lanes";
import { areaColour, askerShort, askerWords, hitRadius, keepInside } from "./manager";
import { InstallHelper } from "./connect/InstallHelper";

/** J may drop the chat panel's field and Send; the rest of the panel stays. */
const CHAT_BOX_SEND = true;
const ORB_R = 24;
const BEAD_R = 6;
const SUN_R = 30;
const NUCLEUS_R = 15;
const HOW_CONTROLS = "Steer, Pause and Stop go through the chat: the desktop app takes them there. Only the helper's own agents have them here, in the Helper tab.";
const PULSE_S = 1.2;
/** A press that moves less than this (board units) is a press, not a drag. */
const PRESS_SLOP = 5;
const ARCHIVE_KEY = "polio.lanes.archive";
const REVIVED_KEY = "polio.lanes.revived";
const PANEL_KEY = "polio.lanes.panel";
const PURPLE = "#b07cff";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

const kept = <T,>(key: string, read: (s: string | null) => T): T => { try { return read(localStorage.getItem(key)); } catch { return read(null); } };
const keep = (key: string, v: string) => { try { localStorage.setItem(key, v); } catch { /* not kept, still live */ } };

/* The moving state, kept by chat and by ring across polls. */
type Lap = { share: number; dock: number; state: LaneChat["state"]; sentAt: number | null; sent: number | null; answered: number | null; from: number };
type Ring = { tilt: number; r: number };
type Grab = { id: string; px: number; py: number; startX: number; startY: number; at: number; moved: number; trail: { t: number; x: number; y: number }[] };
type Turn = { x: number; y: number; yaw: number; pitch: number };
type Sim = {
  t: number; tw: number; last: number; drawn: number; moving: boolean;
  rings: Map<string, Ring>; laps: Map<string, Lap>; cols: Map<string, Rgb>; bodies: Map<string, Body>; still: boolean;
  /** Where each leftover sun was last drawn, and the bursts of those just answered (piece P). */
  left: Map<string, Seen>; novas: Map<string, { p: Seen; at: number; mode: "drift" | "nova" }>;
};

/** One lap per message: out at 5% when it is sent, round to the back while the chat thinks, home when it answers, all one ease. Laps run on the board's orbit clock. */
function stepLap(sim: Sim, x: LaneChat, dt: number): Lap {
  let L = sim.laps.get(x.id);
  if (!L) {
    const tau = 4 + (hashOf(x.id) % 40) / 10;
    L = { share: x.state === "work" ? thinkingShare(tau) : 1, dock: x.state === "done" ? 1 : 0, state: x.state, sentAt: x.sentAt, sent: x.state === "work" ? sim.tw - tau : null, answered: null, from: 0 };
    sim.laps.set(x.id, L);
  }
  const startsThinking = x.state === "work" && L.state !== "work";
  const newMessage = x.sentAt !== null && x.sentAt !== L.sentAt;
  if (startsThinking || newMessage) { L.sent = sim.tw; L.answered = null; L.share = 0; L.dock = 0; }
  else if (x.state !== "work" && L.state === "work" && L.sent !== null) { L.answered = sim.tw; L.from = L.share; }
  L.state = x.state; L.sentAt = x.sentAt;
  if (L.sent !== null) {
    const was = L.share;
    if (L.answered === null) L.share = Math.max(L.share, thinkingShare(sim.tw - L.sent));
    else {
      sim.moving = true;
      const u = Math.min(1, (sim.tw - L.answered) / ANSWER_S);
      L.share = L.from + (1 - L.from) * u * u * (3 - 2 * u);
      if (u >= 1) { L.share = 1; L.sent = null; L.answered = null; }
    }
    if (Math.abs(L.share - was) > 1e-5) sim.moving = true;
  }
  const home = x.state === "done" && L.share >= 1 ? 1 : 0;
  L.dock += (home - L.dock) * (1 - Math.exp(-dt * 2.5));
  if (Math.abs(home - L.dock) < 0.001) L.dock = home; else sim.moving = true;
  if (sim.still) { L.share = x.state === "work" ? 0.5 : 1; L.dock = x.state === "done" ? 1 : 0; }
  return L;
}

/** A colour that drifts towards where it is heading, never snapping. */
function drift(sim: Sim, key: string, target: Rgb, dt: number): Rgb {
  const was = sim.cols.get(key);
  const now = !was || sim.still ? target : mixRgb(was, target, driftShare(dt));
  if (was && Math.abs(now[0] - target[0]) + Math.abs(now[1] - target[1]) + Math.abs(now[2] - target[2]) > 1.5) sim.moving = true;
  sim.cols.set(key, now);
  return now;
}

type Item = { key: string; z: number; el: React.ReactNode };
const HALO = Object.keys(STATE_RGB) as (keyof typeof STATE_RGB)[];
const fmt = (n: number) => n.toFixed(1);
const VEER_CSS = `@keyframes lanes-veer-dash{to{stroke-dashoffset:-24}}
@keyframes lanes-veer-pulse{0%,100%{opacity:.55;transform:scale(.97)}50%{opacity:1;transform:scale(1.06)}}
@media (prefers-reduced-motion: no-preference){
  [data-lanes-veer-arc]{animation:lanes-veer-dash 1.1s linear infinite}
  [data-lanes-veer-halo]{animation:lanes-veer-pulse 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
}`;
function veerOriginFromEdge(to: { x: number; y: number }, bounds: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  const len = Math.hypot(to.x, to.y);
  const ang = len > 8 ? Math.atan2(to.y, to.x) - 0.42 : -Math.PI * 0.75;
  const rx = bounds.w * 0.42, ry = bounds.h * 0.42;
  const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2;
  let fx = cx + Math.cos(ang) * rx, fy = cy + Math.sin(ang) * ry;
  if (Math.hypot(to.x - fx, to.y - fy) < 90) {
    fx = cx + Math.cos(ang + Math.PI * 0.55) * rx;
    fy = cy + Math.sin(ang + Math.PI * 0.55) * ry;
  }
  return {
    x: Math.max(bounds.x + 28, Math.min(bounds.x + bounds.w - 28, fx)),
    y: Math.max(bounds.y + 28, Math.min(bounds.y + bounds.h - 28, fy)),
  };
}
function veerArcPath(from: { x: number; y: number }, to: { x: number; y: number }, clearR: number): string {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  const nx = -dy / len, ny = dx / len;
  const bend = Math.min(95, Math.max(28, len * 0.28));
  const sign = mx * nx + my * ny >= 0 ? 1 : -1;
  const cx = mx + sign * nx * bend, cy = my + sign * ny * bend;
  const tx = to.x - cx, ty = to.y - cy, tlen = Math.hypot(tx, ty) || 1;
  const back = Math.min(clearR, Math.max(0, len - 12));
  const ex = to.x - (tx / tlen) * back, ey = to.y - (ty / tlen) * back;
  return `M${fmt(from.x)} ${fmt(from.y)}Q${fmt(cx)} ${fmt(cy)} ${fmt(ex)} ${fmt(ey)}`;
}
function renderVeerArc(chat: LaneChat, from: { x: number; y: number }, to: { x: number; y: number }, clearR: number, widthScale = 1, arrowId = "lanes-veer-arrow"): React.ReactNode {
  const d = veerArcPath(from, to, clearR);
  return (
    <g key={`veer:${chat.id}`} style={{ pointerEvents: "none" }}>
      <path d={d} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.22} strokeWidth={7 * widthScale} strokeLinecap="round" />
      <path d={d} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.45} strokeWidth={3.5 * widthScale} strokeLinecap="round" />
      <path
        data-lanes-veer-arc={chat.id}
        data-from-model={chat.veer?.fromModel ?? ""}
        data-from-coord={chat.veer?.fromCoord ?? ""}
        d={d}
        fill="none"
        stroke={NEON_CYAN_HEX}
        strokeWidth={2 * widthScale}
        strokeDasharray={`${7 * widthScale} ${5 * widthScale}`}
        strokeLinecap="round"
        markerEnd={`url(#${arrowId})`}
      >
        <title>{`⚡ Veered from ${chat.veer?.fromModel ?? "Opus"} → Neon`}</title>
      </path>
      <circle cx={fmt(from.x)} cy={fmt(from.y)} r={3.5 * widthScale} fill={NEON_CYAN_HEX} fillOpacity={0.9} />
    </g>
  );
}
const shade = (c: Rgb, z: number, R: number): string => rgbText(mixRgb(mixRgb(c, [0, 0, 0], 0.35), mixRgb(c, [255, 255, 255], 0.25), (Math.max(-1, Math.min(1, z / Math.max(60, R))) + 1) / 2));

/** The draw count, for the tests' frame-rate check and a look in the console. */
const meter = { draws: 0, frames: 0, moving: false };
if (typeof window !== "undefined") (window as unknown as { __lanesBoard?: typeof meter }).__lanesBoard = meter;

/** "now", ticking once a second while it shows, for the live ages (piece H). */
const useNow = useClock;

/**
 * Beside the manager's columns (J's pieces S, T and V): the same system on the
 * nebula with no box behind it, each ring in its coordinator's colour and named
 * on hover; a column under the pointer lights its ring (`lit`), and what the
 * pointer is on here is told to the columns (`onPoint`), a press too (`onPress`).
 * The feed is the manager's own grouping (a ring per column). No panel, no
 * questions and no lists: the columns hold those.
 */
export interface BesideColumns {
  feed: LanesFeed | null;
  /** A ring's colour by its coordinator: [outer, inner]. */
  colours: Record<string, [string, string]>;
  /** A ring's name on hover ("C7 · PIONEER"). */
  names: Record<string, string>;
  /** BAM mark 36: the question count on the ring's label (the ring is the coordinator). */
  counts?: Record<string, number>;
  /** The coordinator whose column is under the pointer, or the chat whose pane is. */
  lit: string | null;
  onPoint: (id: string | null) => void;
  onPress: (id: string) => void;
  /**
   * BAM (J's drawing, 2026-11-11): each chat on a ring has its own place by when it began (mark 18), moons take no
   * pointer and every orb's press area is at least 32 px across (mark 19), nothing loose nears the edge (mark 13),
   * and the sun is the nucleus: a press shows the archived chats behind it (mark 16).
   */
  slots?: Map<string, number>;
  archived?: number;
  onNucleus?: () => void;
  /** ☀️ SUNMERGE: the sun is the Merge button too: purple when a chat waits to merge, red while sent, yellow when live. */
  merge?: { look: MergeLook; words: string; title: string; onPress: () => void };
}
/** Beside the columns the board has room round it, so a ring at its tallest and its orbs stay inside the box (mark 13). */
const BESIDE_VIEW = { x: VIEW.x - 50, y: VIEW.y - 50, w: VIEW.w + 100, h: VIEW.h + 100 };
const hexRgb = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** 🪐 ORRERY: beside the columns the board is the orrery (a sun per coordinator, a ring per chat, its work as planets); in the dock, the ring board. */
export function LanesBoard({ beside }: { beside?: BesideColumns } = {}) {
  return beside ? <Orrery beside={beside} /> : <RingBoard />;
}

function RingBoard({ beside }: { beside?: BesideColumns } = {}) {
  const { feed: fromHelper, reached, base, readAt } = useLive((s) => s.lanes);
  const read = beside ? beside.feed : fromHelper;
  React.useEffect(() => boardShown(), []);
  /* Private (on by default): each chat is drawn by its badge, never its name. */
  const priv = usePrivate((s) => s.on);
  const feed = React.useMemo(() => (read ? veilFeed(read, priv, badgeOf) : null), [read, priv]);
  const look = useTune(BOARD_TUNE) as unknown as BoardLook;
  const turn = React.useRef<Turn | null>(null);
  camera.pitch = turn.current?.pitch ?? look.tilt; camera.yaw = turn.current?.yaw ?? look.axis;
  const motion = { gravity: look.gravity, drag: look.drag, bounce: look.bounce, settle: look.settle };
  const R0 = ORB_R * look.orb;
  const strip = React.useMemo(() => (typeof document === "undefined" ? null : stripUrl(look.texture)), [look.texture]);
  const lit = useAgents((s) => s.lit);
  const now = useNow();

  const simRef = React.useRef<Sim>({ t: 0, tw: 0, last: 0, drawn: 0, moving: true, rings: new Map(), laps: new Map(), cols: new Map(), bodies: new Map(), still: false, left: new Map(), novas: new Map() });
  const spinStart = React.useRef(new Map<string, number>());
  const [, draw] = React.useReducer((n: number) => n + 1, 0);
  const [hover, setHoverOnly] = React.useState<string | null>(null);
  const besideRef = React.useRef(beside);
  besideRef.current = beside;
  /* What the pointer is on is the columns' to know too. */
  const setHover = React.useCallback((v: string | null | ((h: string | null) => string | null)) => {
    setHoverOnly((h) => { const n = typeof v === "function" ? v(h) : v; if (n !== h) queueMicrotask(() => besideRef.current?.onPoint(n)); return n; });
  }, []);
  /* The chats a question or note under the pointer is about: lit, without moving the panel. */
  const [focus, setFocus] = React.useState<string[]>([]);
  const pulses = React.useRef(new Map<string, number>());
  const [picked, setPicked] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const [tuning, setTuning] = React.useState(false);
  const [archiveOn, setArchiveOn] = React.useState(() => kept(ARCHIVE_KEY, (s) => s !== "off"));
  const [revived, setRevived] = React.useState<Set<string>>(() => kept(REVIVED_KEY, (s) => { try { const v = JSON.parse(s ?? "[]"); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } }));
  const svg = React.useRef<SVGSVGElement>(null);
  const grab = React.useRef<Grab | null>(null);
  /* Where each orb sits before its body's pull, so a drag knows where home is. */
  const homes = React.useRef(new Map<string, Seen>());
  /* Screen pixels per board unit, so a press area can be sized on screen (mark 19). */
  const [pxPerUnit, setPxPerUnit] = React.useState(0);
  React.useEffect(() => {
    const el = svg.current;
    /* Only beside the columns: the dock's own board keeps its press areas as they were, and never redraws for this. */
    if (!el || !beside || typeof ResizeObserver === "undefined") return;
    const v = BESIDE_VIEW;
    const read = () => { const r = el.getBoundingClientRect(); setPxPerUnit(Math.min(r.width / v.w, r.height / v.h)); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!beside]);

  React.useEffect(() => {
    const sim = simRef.current;
    sim.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = sim.last ? Math.min(0.1, (t - sim.last) / 1000) : 0;
      sim.last = t; sim.t += dt;
      /* Only while something moves (a ring turning, an orb on its way or thrown, a colour drifting, a burst): a still board costs nothing. */
      if (sim.moving || grab.current || turn.current) draw();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const sim = simRef.current;
  const dt = Math.min(0.1, Math.max(0, sim.t - sim.drawn));
  sim.drawn = sim.t;
  if (!sim.still) sim.tw += dt * look.orbit;
  sim.moving = false;
  meter.draws++;
  const t = sim.t, tw = sim.tw;

  const coords = feed?.coordinators ?? [];
  const retired = retiredOf(feed);
  const liveRings = coords.filter((c) => !c.retired);
  const shownRings: { c: LaneCoordinator; purple: boolean }[] = [...liveRings.map((c) => ({ c, purple: false })), ...retired.filter((r) => revived.has(r.c.id)).map((r) => ({ c: r.c, purple: true }))];
  const pointer = hover ?? (beside ? beside.lit : picked);
  const scene: Item[] = [], glows: React.ReactNode[] = [], rest: React.ReactNode[] = [];
  /* Where a press lands, above every ring piece: nucleus and sun first, orbs over them, moons on top. */
  const hits: React.ReactNode[] = [], moonHits: React.ReactNode[] = [], beadHits: React.ReactNode[] = [], labels: React.ReactNode[] = [];
  const ringGeom = new Map<string, { R: number; tilt: number; axis: number; float: number }>();
  const veerTargets: { chat: LaneChat; to: Seen; scale: number; toCoordId: string }[] = [];
  const speeds = new Map<string, number>();
  const left = leftovers(feed);

  /* How many open questions each chat has, for the mark and the moons. */
  const asks = new Map<string, Decision[]>();
  if (feed) for (const c of coords) for (const x of c.chats) { const q = questionsOf(feed, x.id); if (q.length) asks.set(x.id, q); }

  /** An orb's surface: its colour, the texture turning with it, the key light, the rim and the shade. */
  const surface = (id: string, r: number, colour: string, slow = false) => {
    const off = strip ? (((hashOf(id) * 7 + t * 22 * look.spin * (slow ? 0.3 : 1)) % (2 * r)) + 2 * r) % (2 * r) : 0;
    if (strip && look.spin > 0 && !sim.still) sim.moving = true;
    return (
      <>
        <circle r={r} fill={colour} />
        {strip ? (
          <g clipPath={`url(#lanes-clip-${Math.round(r)})`} style={{ pointerEvents: "none" }}>
            <image data-lanes-texture={look.texture} href={strip} x={fmt(-r - off)} y={-r} width={4 * r} height={2 * r} preserveAspectRatio="none" />
          </g>
        ) : (
          <circle r={r * 0.62} cx={r * 0.18} cy={r * 0.26} fill="url(#lanes-refract)" style={{ pointerEvents: "none" }} />
        )}
        <circle r={r} fill="url(#lanes-shade)" style={{ pointerEvents: "none" }} />
        <circle r={r} fill="url(#lanes-sphere)" opacity={Math.min(1, look.key)} style={{ pointerEvents: "none" }} />
        {look.key > 1 ? <circle r={r * 0.22} cx={-r * 0.36} cy={-r * 0.42} fill="#ffffff" opacity={Math.min(1, look.key - 1) * 0.9} style={{ pointerEvents: "none" }} /> : null}
        <circle r={r - 1} fill="url(#lanes-rim)" opacity={Math.min(1, look.rim)} style={{ pointerEvents: "none" }} />
      </>
    );
  };

  /** A body pulled off its place by a drag or a throw, settling home. */
  const bodyOf = (id: string, home: Seen): Seen => {
    homes.current.set(id, home);
    const b = sim.bodies.get(id);
    if (!b) return home;
    const g = grab.current;
    if (g?.id === id) { b.dx = g.px - home.x; b.dy = g.py - home.y; }
    else if (sim.still) { b.dx = b.dy = b.vx = b.vy = 0; }
    else if (stepBody(b, dt, motion, home)) sim.moving = true;
    if (!b.held && b.dx === 0 && b.dy === 0) sim.bodies.delete(id);
    return { x: home.x + b.dx, y: home.y + b.dy, z: home.z };
  };

  /** A chat's orb, its moons, and its press. `kind` "sun" is a chat that retired with a question left (piece P). */
  const orb = (x: LaneChat, home: Seen, share: number, kind: "orb" | "sun" = "orb", coordId = "") => {
    const p = bodyOf(x.id, home);
    const eon = pointer === x.id || focus.includes(x.id);
    const qs = asks.get(x.id) ?? [];
    const asked = qs.length;
    const pulsedAt = pulses.current.get(x.id);
    const pu = pulsedAt === undefined ? -1 : (t - pulsedAt) / PULSE_S;
    if (pu >= 1) pulses.current.delete(x.id); else if (pu >= 0) sim.moving = true;
    /* -1 far, +1 near: the far side is smaller and dimmer, easing through so nothing pops. */
    const depth = Math.max(-1, Math.min(1, p.z / 40));
    const size = kind === "sun" ? 0.55 : 1;
    const scale = (eon ? 1.3 : 0.91 + 0.09 * depth) * size;
    if (kind === "orb" && x.veer) veerTargets.push({ chat: x, to: p, scale, toCoordId: coordId });
    const colour = kind === "sun" ? "rgb(255,214,120)" : rgbText(drift(sim, x.id, orbTarget(x.state, tw, x.name.length), dt));
    const held = sim.bodies.get(x.id);
    hits.push(
      <circle key={x.id} data-lanes-hit={x.id} cx={fmt(p.x)} cy={fmt(p.y)} r={(beside ? hitRadius(R0 * scale + 3, pxPerUnit) : R0 * scale + 3).toFixed(1)} fill="transparent"
        style={{ cursor: grab.current?.id === x.id ? "grabbing" : "grab", touchAction: "none" }}
        onMouseEnter={() => setHover(x.id)} onMouseLeave={() => setHover((h) => (h === x.id ? null : h))} onPointerDown={(e) => startGrab(e, x.id)} />,
    );
    /* The open questions, each a bright moon round the orb that asked (piece O). */
    qs.forEach((d, k) => {
      const m = moonAt(k, qs.length, sim.still ? k : tw * 1.6, R0 * scale);
      if (!sim.still && look.orbit > 0) sim.moving = true;
      const mx = p.x + m.x, my = p.y + m.y, mz = p.z + (m.front ? 6 : -6);
      scene.push({
        key: `moon:${x.id}:${d.id}`, z: mz,
        el: (
          <g key={`moon:${x.id}:${d.id}`} data-lanes-moon={d.id} data-of={x.id} transform={`translate(${fmt(mx)} ${fmt(my)})`} style={{ pointerEvents: "none" }}>
            <circle r={11} fill="url(#lanes-moon-glow)" />
            <circle r={4.5} fill="#fff8d8" stroke="#ffffff" strokeWidth={1} />
          </g>
        ),
      });
      /* Beside the columns a moon takes no pointer: it never stands between J and an orb (mark 19). */
      if (!beside) moonHits.push(<circle key={`moon:${x.id}:${d.id}`} data-lanes-moon-hit={d.id} cx={fmt(mx)} cy={fmt(my)} r={9} fill="transparent" style={{ cursor: "pointer" }} aria-label={`Question: ${d.question}`}
        onMouseEnter={() => setHover(x.id)} onMouseLeave={() => setHover((h) => (h === x.id ? null : h))} onClick={() => openQuestion(d.id)} />);
    });
    scene.push({
      key: x.id,
      z: p.z,
      el: (
        <g
          key={x.id}
          data-lanes-orb={x.id}
          data-state={x.state}
          data-kind={kind}
          data-target={STATE_COLOUR[x.state]}
          data-colour={colour}
          data-z={p.z.toFixed(2)}
          data-scale={scale.toFixed(3)}
          data-share={share.toFixed(3)}
          data-x={p.x.toFixed(1)}
          data-y={p.y.toFixed(1)}
          data-home-x={home.x.toFixed(1)}
          data-home-y={home.y.toFixed(1)}
          data-held={held ? (held.held ? "held" : "flung") : undefined}
          data-lanes-asks={asked || undefined}
          data-lanes-pulse={pu >= 0 && pu < 1 ? pu.toFixed(2) : undefined}
          data-veer={x.veer ? "1" : undefined}
          role="button"
          tabIndex={0}
          aria-label={`${x.name}, ${kind === "sun" ? "retired, a question still open" : STATE_WORD[x.state]}${asked ? `, ${asked} ${asked === 1 ? "question waits" : "questions wait"} on you: press to open it` : ""}`}
          transform={`translate(${fmt(p.x)} ${fmt(p.y)}) scale(${scale.toFixed(3)})`}
          opacity={(0.8 + 0.2 * depth).toFixed(2)}
          style={{ outline: "none", pointerEvents: "none" }}
          onFocus={() => setHover(x.id)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(x.id); } }}
        >
          {kind === "sun" ? <circle r={R0 * 2.2} fill="url(#lanes-sun-corona)" opacity={0.8} /> : <circle r={(eon ? 50 : 38) * look.orb} fill={`url(#lanes-halo-${x.state})`} opacity={Math.min(1, look.glow)} />}
          {kind === "sun" ? <circle r={R0} fill="url(#lanes-sun-core)" /> : surface(x.id, R0, colour, x.state === "park")}
          <circle r={R0} fill="none" stroke="#ffffff" strokeOpacity={eon ? 0.9 : 0.3} strokeWidth={eon ? 2 : 1} />
          {kind === "orb" && x.veer ? (
            <g data-lanes-veer-halo={x.id} style={{ pointerEvents: "none" }}>
              <circle r={R0 + 6.5} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.28} strokeWidth={4.5} />
              <circle r={R0 + 4.5} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.95} strokeWidth={2} />
            </g>
          ) : null}
          {/* BAM mark 25: beside the columns, a faint band in the colour of what the chat works on. */}
          {beside && kind === "orb" && areaColour(x) ? <circle data-lanes-area={x.area} r={R0 + 5} fill="none" stroke={areaColour(x)} strokeOpacity={0.55} strokeWidth={3} style={{ pointerEvents: "none" }} /> : null}
          {kind === "sun" ? null : <text y={6} textAnchor="middle" fill="#061018" style={{ font: "800 15px ui-monospace, Menlo, Consolas, monospace", pointerEvents: "none" }}>{markOf(x.name)}</text>}
          {/* Answered just now: one ring going out from it. */}
          {pu >= 0 && pu < 1 ? <circle r={R0 + 46 * pu} fill="none" stroke="#ffffff" strokeOpacity={(1 - pu) * 0.9} strokeWidth={4 * (1 - pu) + 1} style={{ pointerEvents: "none" }} /> : null}
          {/* The count stays for many moons. */}
          {asked ? (
            <g transform={`translate(${fmt(R0 * 0.8)} ${fmt(-R0 * 0.8)})`} style={{ pointerEvents: "none" }}>
              <circle r={11} fill="#ffffff" stroke={STATE_COLOUR.need} strokeWidth={3} />
              <text y={5} textAnchor="middle" fill="#7a0010" style={{ font: "800 14px ui-monospace, Menlo, Consolas, monospace" }}>{asked > 1 ? asked : "?"}</text>
            </g>
          ) : null}
        </g>
      ),
    });
  };

  /** A finished chat of a live ring: a small bead, not an orb (J: "far too many chats"). */
  const bead = (x: LaneChat, p: Seen) => {
    const on = pointer === x.id || focus.includes(x.id);
    beadHits.push(<circle key={x.id} data-lanes-hit={x.id} cx={fmt(p.x)} cy={fmt(p.y)} r={BEAD_R + 4} fill="transparent" style={{ cursor: "pointer" }}
      onMouseEnter={() => setHover(x.id)} onMouseLeave={() => setHover((h) => (h === x.id ? null : h))} onClick={() => press(x.id)} />);
    scene.push({ key: x.id, z: p.z, el: (
      <g key={x.id} data-lanes-bead={x.id} data-state="done" data-z={p.z.toFixed(2)} transform={`translate(${fmt(p.x)} ${fmt(p.y)})`} style={{ pointerEvents: "none" }} opacity={(0.6 + 0.3 * Math.max(-1, Math.min(1, p.z / 60))).toFixed(2)}>
        <circle r={on ? BEAD_R * 1.6 : BEAD_R} fill={STATE_COLOUR.done} fillOpacity={0.75} />
        <circle r={on ? BEAD_R * 1.6 : BEAD_R} fill="url(#lanes-sphere)" opacity={0.7} />
      </g>
    ) });
  };

  shownRings.forEach(({ c, purple }, i) => {
    const state = ringState(c), key = c.id, done = doneShare(c);
    let ring = sim.rings.get(key);
    if (!ring) { ring = { tilt: sim.still ? 0 : startTilt(i), r: radiusOf(done, i) }; sim.rings.set(key, ring); }
    const wantR = radiusOf(purple ? 0.4 : done, i);
    ring.r += (wantR - ring.r) * (sim.still ? 1 : 1 - Math.exp(-dt / 0.6));
    if (Math.abs(wantR - ring.r) > 0.05) sim.moving = true; else ring.r = wantR;
    /* It tumbles slowly end over end while its coordinator works; once all is done it settles flat on the nearest whole turn. */
    const speed = sim.still || purple ? 0 : tumbleSpeed(done, i) * look.orbit;
    speeds.set(key, speed);
    if (speed > 0.01) { ring.tilt += speed * dt; sim.moving = true; }
    else {
      const flat = Math.round(ring.tilt / 360) * 360;
      ring.tilt += (flat - ring.tilt) * (sim.still ? 1 : driftShare(dt) * 0.75);
      if (Math.abs(flat - ring.tilt) > 0.01) sim.moving = true; else ring.tilt = flat;
    }
    const atRest = speed <= 0.01, wob = atRest && !sim.still && look.orbit > 0 ? restWobble(tw, i) : { tilt: 0, axis: 0, float: 0 };
    if (wob.tilt !== 0) sim.moving = true;

    /* A click's tumble: three whole turns, so at its end it is simply over. */
    const from = spinStart.current.get(key);
    let spin = 0;
    if (from !== undefined) {
      const u = (t - from) / TUMBLE_S;
      if (u >= 1) spinStart.current.delete(key); else { spin = tumbleAt(u); sim.moving = true; }
    }
    const tilt = ring.tilt + spin + wob.tilt, axis = axisOf(i) + wob.axis, R = ring.r;
    /* Beside the columns a ring is its coordinator's colour, whatever its chats' states: those show on the orbs (piece S). */
    const own = beside?.colours[key];
    const customBlue = !purple && !own && isNeonCoordinator(c);
    const base0: Rgb = purple ? [176, 124, 255] : own ? hexRgb(own[0]) : drift(sim, key, customBlue ? ringTargetFor(c, look.orbit > 0 ? tw : 0, i) : ringTarget(state, look.orbit > 0 ? tw : 0, i), dt);
    const colour = rgbText(base0);
    const on = pointer === key;
    const segs = ringSegments(R, tilt, axis, wob.float);
    const line = ringLine(R, tilt, axis, wob.float);
    ringGeom.set(key, { R, tilt, axis, float: wob.float });
    const w = look.ring;
    glows.push(
      <g key={key} style={{ pointerEvents: "none" }} opacity={Math.min(1, look.glow)}>
        <path d={line} fill="none" stroke={colour} strokeOpacity={0.08} strokeWidth={(on ? 36 : 28) * w} />
        <path d={line} fill="none" stroke={colour} strokeOpacity={0.14} strokeWidth={(on ? 22 : 17) * w} />
        {look.texture === "planet" ? <path d={line} fill="none" stroke={colour} strokeOpacity={0.3} strokeWidth={(on ? 26 : 19) * w} strokeDasharray="1 3" /> : null}
      </g>,
    );
    if (beside && !purple) {
      /* BAM mark 36: the ring is the coordinator, so it is always named at its highest point, with its question count; hovering the name shows the coordinator. */
      const top = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ringPoint(R, (k / 8) * 2 * Math.PI, tilt, axis, wob.float)).sort((a, b) => a.y - b.y)[0]!;
      const count = beside.counts?.[key] ?? 0, name = beside.names[key] ?? c.name, half = name.length * 6.2;
      /* Under every press area: an orb or a bead on the ring's top still takes its own hover. */
      labels.push(
        <g key={`${key}:name`} data-lanes-ring-name={key} data-count={count} transform={`translate(${fmt(top.x)} ${fmt(Math.max(VIEW.y + 26, top.y - 18))})`} style={{ cursor: "pointer" }} onMouseEnter={() => setHover(key)} onMouseLeave={() => setHover((h) => (h === key ? null : h))}>
          <text textAnchor="middle" stroke="#05030a" strokeWidth={5} paintOrder="stroke" fill={own?.[1] ?? colour} opacity={on ? 1 : 0.85} style={{ font: "800 20px ui-monospace, Menlo, Consolas, monospace" }}>{name}</text>
          {count ? (
            <g data-lanes-ring-count={count} transform={`translate(${fmt(half + 16)} -7)`}>
              <circle r={12} fill="#ffffff" stroke={STATE_COLOUR.need} strokeWidth={3} />
              <text y={5} textAnchor="middle" fill="#7a0010" style={{ font: "800 13px ui-monospace, Menlo, Consolas, monospace" }}>{count}</text>
            </g>
          ) : null}
        </g>,
      );
    }
    rest.push(
      <g key={key} data-lanes-ring={key} data-lit={on ? "1" : "0"} data-own={own?.[0]} data-purple={purple ? "1" : undefined} data-state={state} data-target={purple ? PURPLE : customBlue ? NEON_BLUE_HEX : STATE_COLOUR[state]} data-colour={colour} data-r={R.toFixed(1)}
        data-tilt={(((ring.tilt % 360) + 540) % 360 - 180).toFixed(1)} data-speed={speed.toFixed(2)} data-spin={spin.toFixed(0)} data-style={look.texture} />,
    );
    /* Smooth, lit pieces (piece K): butt ends that meet exactly, each shaded by its depth, so no facet or join shows; the texture set gives the ring its look. */
    const sw = (on ? 12 : 8) * w;
    segs.forEach((s, k) => scene.push({
      key: `${key}:${k}`,
      z: s.z,
      el: (
        <g key={`${key}:${k}`} data-ring-seg={key} data-z={s.z.toFixed(2)} onMouseEnter={() => setHover(key)} onClick={() => tumble(key)} style={{ cursor: "pointer" }}>
          {/* Every stroke opaque (the light mixed into the colour, not laid over it), so overlapping pieces never double up into dots. */}
          <path d={s.d} fill="none" stroke={shade(base0, s.z, R)} strokeWidth={sw} strokeLinecap="butt" />
          {look.texture === "planet"
            ? <path d={s.d} fill="none" stroke={rgbText(mixRgb(base0, [10, 10, 30], 0.45))} strokeWidth={sw * 0.3} strokeLinecap="butt" />
            : look.texture === "marble"
              ? <path d={s.d} fill="none" stroke={rgbText(mixRgb(base0, [255, 255, 255], 0.55))} strokeWidth={sw * 0.22} strokeDasharray={`${2 + (k % 3)} ${6 + (k % 4)}`} strokeLinecap="butt" />
              : <path d={s.d} fill="none" stroke={rgbText(mixRgb(base0, [255, 255, 255], 0.15 + 0.5 * Math.max(0, s.z / Math.max(1, R))))} strokeWidth={sw * 0.25} strokeLinecap="butt" />}
          <path d={s.d} fill="none" stroke="transparent" strokeWidth={22} style={{ pointerEvents: "stroke" }} />
        </g>
      ),
    }));

    /* The chats still on the ring gather at the front in Tune's order; a revived ring holds all its chats evenly round. */
    /* Beside the columns the whole ring's chats turn slowly round it together (mark 18); still when motion is reduced. */
    const turnBy = beside?.slots && !sim.still && look.orbit > 0 ? tw * 0.05 : 0;
    const front = purple ? c.chats : orderChats(c.chats.filter((x) => !isArchived(x) && (sim.laps.get(x.id)?.share ?? 1) >= 1), look.order);
    const beads = c.chats.filter((x) => isArchived(x) && !left.has(x.id));
    for (const x of c.chats) {
      const L = stepLap(sim, x, dt);
      if (purple) { const k = front.indexOf(x); orb(x, ringPoint(R, lapAngle(1) + (k / Math.max(1, front.length)) * 2 * Math.PI, tilt, axis, wob.float), 1, "orb", key); continue; }
      if (isArchived(x) && left.has(x.id)) {
        /* Retired with a question still open (piece P): a small sun, out from its ring and drifting further as it ages, or (nova) by its ring. */
        const a = lapAngle(0.5) + ((hashOf(x.id) % 100) / 100 - 0.5) * 1.6 + turnBy;
        /* Beside the columns it stays by its ring, well inside the board, so it never nears the screen's edge (mark 13). */
        const out = beside ? 1.08 : look.leftover === "drift" ? 1.2 + 0.9 * driftOut((now - (Date.parse(x.lastSeen) || now)) / 3600_000) : 1.06;
        const p = ringPoint(R * out, a, tilt, axis, wob.float);
        const cl = beside ? keepInside(p, VIEW, 60) : { x: Math.max(VIEW.x + 30, Math.min(VIEW.x + VIEW.w - 30, p.x)), y: Math.max(VIEW.y + 30, Math.min(VIEW.y + VIEW.h - 30, p.y)), z: p.z };
        sim.left.set(x.id, cl);
        orb(x, cl, 1, "sun", key);
        continue;
      }
      if (isArchived(x)) {
        const k = beads.indexOf(x);
        bead(x, ringPoint(R, lapAngle(0.5) + (k - (beads.length - 1) / 2) * (BEAD_R * 3.2) / R + turnBy, tilt, axis, wob.float));
        continue;
      }
      /* Beside the columns: its own place by when it began, the ring turning slowly so it is never still (mark 18). */
      const own = beside?.slots?.get(x.id);
      /* The back fifth of the ring is the finished chats' (beads, leftover suns); the working ones share the rest, all turning together. */
      if (own !== undefined) { if (!sim.still && look.orbit > 0) sim.moving = true; orb(x, ringPoint(R, lapAngle(0.6 + 0.8 * own) + turnBy, tilt, axis, wob.float), 1, "orb", key); continue; }
      const slot = front.indexOf(x);
      const a = L.share >= 1 ? lapAngle(1) + (slot < 0 ? 0 : fanAngle(slot, front.length, R)) : lapAngle(lapPos(L.share));
      orb(x, ringPoint(R, a, tilt, axis, wob.float), L.share, "orb", key);
    }
  });

  /* A leftover sun whose question was just answered or carried: a burst (nova) or a fade (drift), under a second. */
  for (const [id, p] of sim.left) if (!left.has(id)) { sim.novas.set(id, { p, at: t, mode: look.leftover }); sim.left.delete(id); }
  for (const [id, n] of sim.novas) {
    const u = (t - n.at) / NOVA_S;
    if (u >= 1) { sim.novas.delete(id); continue; }
    sim.moving = true;
    const b = novaAt(sim.still ? 0.5 : u);
    scene.push({ key: `nova:${id}`, z: n.p.z + 1, el: (
      <g key={`nova:${id}`} data-lanes-nova={id} data-mode={n.mode} transform={`translate(${fmt(n.p.x)} ${fmt(n.p.y)})`} style={{ pointerEvents: "none" }}>
        {n.mode === "nova"
          ? <><circle r={R0 * 0.55 * b.r} fill="url(#lanes-sun-corona)" opacity={b.alpha} /><circle r={R0 * 0.55 * b.r} fill="none" stroke="#fff6d0" strokeWidth={3 * b.alpha + 0.5} opacity={b.alpha} /></>
          : <circle r={R0 * 0.55} fill="url(#lanes-sun-core)" opacity={b.alpha} />}
      </g>
    ) });
  }

  /* The sun (piece L): a bright star the rings revolve round. */
  const sunAt = project(0, 0, 0, 0, 0);
  const breath = sim.still ? 0 : Math.sin(tw * 1.4);
  if (!sim.still && look.orbit > 0) sim.moving = true;
  if (beside?.onNucleus) {
    const open = beside.onNucleus;
    hits.unshift(<circle key="nucleus" data-lanes-hit="nucleus" data-lanes-nucleus={beside.archived ?? 0} cx={fmt(sunAt.x)} cy={fmt(sunAt.y)} r={hitRadius(SUN_R * 1.3, pxPerUnit).toFixed(1)} fill="transparent" style={{ cursor: "pointer" }}
      role="button" tabIndex={0} aria-label={`The nucleus: ${beside.archived ?? 0} archived chats behind it. Press to show them.`}
      onClick={open} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }} />);
  }
  scene.push({ key: "sun", z: sunAt.z, el: (
    <g key="sun" data-lanes-sun="" transform={`translate(${fmt(sunAt.x)} ${fmt(sunAt.y)})`} style={{ pointerEvents: "none" }}>
      <circle r={SUN_R * (3.4 + 0.15 * breath)} fill="url(#lanes-sun-corona)" opacity={Math.min(1, 0.55 * look.glow + 0.25)} />
      <circle r={SUN_R * (1.6 + 0.05 * breath)} fill="url(#lanes-sun-corona)" opacity={0.9} />
      <circle r={SUN_R} fill="url(#lanes-sun-core)" />
    </g>
  ) });

  /* The archive nucleus (piece M): a purple orb per retired coordinator, numbered, brightest the newest. */
  if (archiveOn && retired.length) {
    rest.push(<g key="archive" data-lanes-archive={retired.length} />);
    retired.forEach((r, k) => {
      const p = nucleusAt(k, retired.length, sim.still ? 0 : tw);
      if (!sim.still && look.orbit > 0) sim.moving = true;
      const id = `retired:${r.c.id}`, back = revived.has(r.c.id), on = pointer === r.c.id;
      const col = rgbText(purpleOf(r.light));
      hits.unshift(<circle key={id} data-lanes-hit={id} cx={fmt(p.x)} cy={fmt(p.y)} r={NUCLEUS_R + 3} fill="transparent" style={{ cursor: "pointer" }}
        onMouseEnter={() => setHover(r.c.id)} onMouseLeave={() => setHover((h) => (h === r.c.id ? null : h))} onClick={() => revive(r.c.id)} />);
      scene.push({ key: id, z: p.z, el: (
        <g key={id} data-lanes-retired={r.c.id} data-n={r.n} data-light={r.light.toFixed(2)} data-back={back ? "1" : "0"} role="button" tabIndex={0}
          aria-label={`${r.c.name}, retired, ${r.c.chats.length} chats inside: press to ${back ? "put its ring away" : "bring it back as a ring"}`}
          transform={`translate(${fmt(p.x)} ${fmt(p.y)}) scale(${on ? 1.25 : 1})`} style={{ outline: "none", pointerEvents: "none" }}
          onFocus={() => setHover(r.c.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); revive(r.c.id); } }}>
          <circle r={NUCLEUS_R * 1.8} fill="url(#lanes-purple-halo)" opacity={0.3 + 0.6 * r.light} />
          {surface(id, NUCLEUS_R, col, true)}
          <circle r={NUCLEUS_R} fill="none" stroke={back ? "#ffffff" : PURPLE} strokeOpacity={0.4 + 0.6 * r.light} strokeWidth={back ? 2.5 : 1.2} />
          <text y={5} textAnchor="middle" fill="#ffffff" style={{ font: "800 13px ui-monospace, Menlo, Consolas, monospace", pointerEvents: "none" }}>{r.n}</text>
        </g>
      ) });
    });
  }

  scene.sort((a, b) => a.z - b.z);
  meter.moving = sim.moving;

  const veerArcs = veerTargets.map(({ chat, to, scale, toCoordId }) => {
    const fc = chat.veer?.fromCoord;
    const srcKey = fc && fc !== toCoordId
      ? (ringGeom.has(fc) ? fc : shownRings.find(({ c }) => c.id !== toCoordId && c.chats.some((y) => y.id === fc || y.code === fc || y.name === fc))?.c.id)
      : undefined;
    const src = srcKey ? ringGeom.get(srcKey) : undefined;
    let from: { x: number; y: number };
    if (src) {
      let best = ringPoint(src.R, 0, src.tilt, src.axis, src.float), bestScore = Infinity;
      for (let q = 0; q < 24; q++) {
        const pt = ringPoint(src.R, (q / 24) * 2 * Math.PI, src.tilt, src.axis, src.float);
        const d = Math.hypot(pt.x - to.x, pt.y - to.y);
        const score = d < 36 ? d + 1000 : d;
        if (score < bestScore) { bestScore = score; best = pt; }
      }
      from = best;
    } else {
      from = veerOriginFromEdge(to, VIEW);
    }
    return renderVeerArc(chat, from, to, R0 * scale + 8);
  });

  /* An answer sent: the orbs of the chats it is about pulse once. */
  function answered(d: Decision) {
    if (!feed) return;
    for (const x of chatsAbout(feed, d.about)) pulses.current.set(x.id, sim.t);
    /* Piece Q: read the feed again at once, so the orb and the count follow the answer in a second or two. */
    setTimeout(() => void readLanes(), 400);
  }
  function tumble(key: string) {
    setPicked(key);
    if (sim.still) return;
    if (!spinStart.current.has(key)) spinStart.current.set(key, sim.t);
  }
  /** A press on a chat: it is pinned in the panel, and if a question waits on J about it, that question opens (piece B). */
  function press(id: string) {
    if (beside) { beside.onPress(id); return; }
    setPicked(id);
    const q = asks.get(id)?.[0];
    if (q) openQuestion(q.id);
  }
  /** A retired coordinator brought back as a purple ring, or put away again (piece M). */
  function revive(id: string) {
    setPicked(id);
    setRevived((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); keep(REVIVED_KEY, JSON.stringify([...n])); return n; });
  }
  function flipArchive() { setArchiveOn((on) => { keep(ARCHIVE_KEY, on ? "off" : "on"); return !on; }); }

  /** Board units under a pointer. */
  const toBoard = (cx: number, cy: number) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  /** A drag on the empty board turns it (J); Tune keeps the turn when the hand lets go. */
  function startTurn(e: React.PointerEvent) {
    if (e.button !== 0 || sim.still) return;
    turn.current = { x: e.clientX, y: e.clientY, yaw: look.axis, pitch: look.tilt };
    const t0 = { ...turn.current };
    const move = (ev: PointerEvent) => {
      if (!turn.current) return;
      turn.current.yaw = ((t0.yaw + (ev.clientX - t0.x) * 0.5 + 540) % 360) - 180;
      turn.current.pitch = wrapTurn(t0.pitch + (ev.clientY - t0.y) * 0.5);
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const tt = turn.current; turn.current = null;
      if (tt) setTune(BOARD_TUNE, { axis: Math.round(tt.yaw), tilt: Math.round(tt.pitch) });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  function startGrab(e: React.PointerEvent, id: string) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const at = toBoard(e.clientX, e.clientY), home = homes.current.get(id) ?? { x: at.x, y: at.y, z: 0 };
    const was = sim.bodies.get(id);
    /* Caught mid-flight, it is held where the hand meets it; picked up still, it lifts from where it sits. */
    const ox = was ? home.x + was.dx - at.x : home.x - at.x, oy = was ? home.y + was.dy - at.y : home.y - at.y;
    sim.bodies.set(id, { dx: at.x + ox - home.x, dy: at.y + oy - home.y, vx: 0, vy: 0, held: true });
    grab.current = { id, px: at.x + ox, py: at.y + oy, startX: at.x, startY: at.y, at: performance.now(), moved: 0, trail: [{ t: performance.now(), x: at.x, y: at.y }] };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const off = { x: ox, y: oy };
    const move = (ev: PointerEvent) => {
      const g = grab.current;
      if (!g) return;
      const q = toBoard(ev.clientX, ev.clientY);
      g.px = q.x + off.x; g.py = q.y + off.y;
      g.moved = Math.max(g.moved, Math.hypot(q.x - g.startX, q.y - g.startY));
      g.trail.push({ t: performance.now(), x: q.x, y: q.y });
      if (g.trail.length > 6) g.trail.shift();
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const g = grab.current;
      grab.current = null;
      if (!g) return;
      const b = sim.bodies.get(g.id);
      if (g.moved < PRESS_SLOP) {
        if (b) { b.held = false; b.vx = b.vy = 0; }
        if (ev.type === "pointerup") press(g.id);
      } else if (b) {
        /* The throw: the hand's speed over its last few samples. */
        const first = g.trail[0]!, last = g.trail[g.trail.length - 1]!, span = Math.max(0.016, (last.t - first.t) / 1000);
        b.held = false; b.vx = Math.max(-4000, Math.min(4000, (last.x - first.x) / span)); b.vy = Math.max(-4000, Math.min(4000, (last.y - first.y) / span));
      }
      draw();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  /* The panel: what the pointer is on, else what was pressed (piece N). */
  const chatOf = (id: string | null) => { for (const c of coords) for (const x of c.chats) if (x.id === id) return x; return null; };
  const target = chatOf(pointer);
  const targetCoord = target ? null : coords.find((c) => c.id === pointer) ?? null;
  const clips = [...new Set([Math.round(R0), NUCLEUS_R])];
  const finished = archiveOf(feed);

  const board = (
    <svg ref={svg} viewBox={beside ? `${BESIDE_VIEW.x} ${BESIDE_VIEW.y} ${BESIDE_VIEW.w} ${BESIDE_VIEW.h}` : `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} role="group" aria-label="The sun, a ring per coordinator with its chats, and the retired coordinators by the sun" style={{ display: "block", width: "100%", height: beside ? "100%" : "auto", touchAction: "none" }}
      data-camera={`${camera.pitch.toFixed(0)},${camera.yaw.toFixed(0)}`} onMouseLeave={() => setHover(null)}>
      <defs>
        <style>{VEER_CSS}</style>
        <marker id="lanes-veer-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={NEON_CYAN_HEX} />
        </marker>
        <radialGradient id="lanes-sphere" cx="0.33" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.16" stopColor="#ffffff" stopOpacity="0.6" /><stop offset="0.42" stopColor="#ffffff" stopOpacity="0.08" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lanes-shade" cx="0.38" cy="0.32" r="0.78">
          <stop offset="0.45" stopColor="#000000" stopOpacity="0" /><stop offset="0.82" stopColor="#000000" stopOpacity="0.32" /><stop offset="1" stopColor="#000000" stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id="lanes-rim" cx="0.5" cy="0.5" r="0.5" fx="0.3" fy="0.25">
          <stop offset="0.8" stopColor="#bfefff" stopOpacity="0" /><stop offset="0.94" stopColor="#bfefff" stopOpacity="0.55" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.9" />
        </radialGradient>
        <radialGradient id="lanes-refract"><stop offset="0" stopColor="#ffffff" stopOpacity="0.4" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <radialGradient id="lanes-sun-core"><stop offset="0" stopColor="#ffffff" /><stop offset="0.45" stopColor="#fff3c4" /><stop offset="0.8" stopColor="#ffd36b" /><stop offset="1" stopColor="#ffb13b" /></radialGradient>
        <radialGradient id="lanes-sun-corona"><stop offset="0" stopColor="#fff1b8" stopOpacity="0.9" /><stop offset="0.3" stopColor="#ffc861" stopOpacity="0.45" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient>
        <radialGradient id="lanes-moon-glow"><stop offset="0.3" stopColor="#fffbe0" stopOpacity="0.9" /><stop offset="1" stopColor="#ffe8a0" stopOpacity="0" /></radialGradient>
        <radialGradient id="lanes-purple-halo"><stop offset="0.5" stopColor={PURPLE} stopOpacity="0.7" /><stop offset="1" stopColor={PURPLE} stopOpacity="0" /></radialGradient>
        {clips.map((r) => <clipPath key={r} id={`lanes-clip-${r}`}><circle r={r} /></clipPath>)}
        {HALO.map((s) => (
          <radialGradient key={s} id={`lanes-halo-${s}`}>
            <stop offset="0.55" stopColor={STATE_COLOUR[s]} stopOpacity="0.6" /><stop offset="1" stopColor={STATE_COLOUR[s]} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {/* The empty board: a drag here turns it. */}
      <rect data-lanes-turn="" x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} fill="transparent" style={{ cursor: turn.current ? "grabbing" : "move" }} onPointerDown={startTurn} onMouseEnter={() => setHover(null)} />
      {glows}
      {scene.map((it) => <React.Fragment key={it.key}>{it.el}</React.Fragment>)}
      {veerArcs}
      {labels}
      {beadHits}
      {hits}
      {moonHits}
      {rest}
    </svg>
  );
  const buttons = (
    <div className="absolute right-2 top-2 z-20 flex gap-1.5">
      {retired.length ? (
        <button type="button" data-lanes-archive-toggle={archiveOn ? "on" : "off"} aria-pressed={archiveOn} onClick={flipArchive} title={archiveOn ? "Hide the retired coordinators" : "Show the retired coordinators by the sun"}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: "#12051f", background: archiveOn ? PURPLE : "rgba(255,255,255,.55)" }}>
          <Archive className="size-3.5" /> {archiveOn ? `Archive · ${retired.length}` : "Archive off"}
        </button>
      ) : null}
      <button type="button" data-lanes-tune-open="" aria-expanded={tuning} onClick={() => setTuning((x) => !x)} title="Tune the board: orientation, order, size, texture, light, speeds, motion"
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: "#021018", background: tuning ? "#fff" : "oklch(0.85 0.17 205)" }}>
        <Sliders className="size-3.5" /> Tune
      </button>
    </div>
  );

  /* Beside the columns: the system alone, on whatever is behind it (the nebula), with Tune over its corner. */
  if (beside) {
    return (
      <div data-lanes-board="beside" className="relative flex h-full min-h-0 w-full flex-col" style={{ color: "#fff" }}>
        {buttons}
        <div className="min-h-0 flex-1">{board}</div>
        {tuning ? <div className="absolute inset-x-2 bottom-2 z-30 max-h-[70%] overflow-y-auto rounded-xl p-2" style={{ background: "rgba(8,4,16,.88)", border: "1px solid rgba(255,255,255,.18)" }}><TuneDrawer schema={BOARD_TUNE} onClose={() => setTuning(false)} /></div> : null}
      </div>
    );
  }

  return (
    <div data-lanes-board="" className="absolute inset-0 z-10 flex flex-col overflow-y-auto overflow-x-hidden" style={{ background: "#020104", color: "#fff" }}>
      {feed ? <Decisions questions={feed.questions} chatsOf={(about) => chatsAbout(feed, about)} base={base} readAt={readAt} now={now} onFocus={setFocus} onAnswered={answered} lit={lit} /> : null}
      <div
        data-lanes-atom=""
        /* It stays in view at the foot of the column while the questions scroll above it, so a press's pulse is seen. */
        className="sticky bottom-0 z-10 flex shrink-0 flex-col"
        style={{ background: "#020104" }}
      >
        <ChatPanel chat={target} coord={targetCoord} retired={targetCoord ? retired.find((r) => r.c.id === targetCoord.id) ?? null : null} revived={targetCoord ? revived.has(targetCoord.id) : false}
          onRevive={revive} questions={target && feed ? questionsOf(feed, target.id) : []} priv={priv} now={now} said={said} onSaid={setSaid} summary={summaryOf(coords, feed)} />
        {/* The rings by keyboard: one button each, named, the same hover and click. */}
        <div className="sr-only">
          {shownRings.map(({ c }) => <button key={c.id} type="button" onFocus={() => setHover(c.id)} onClick={() => tumble(c.id)}>{c.name}</button>)}
        </div>
        <div className="relative">
          {buttons}
          {board}
          {!feed ? (
            <p data-lanes-empty="" className="absolute inset-x-0 top-[62%] mx-auto max-w-sm text-center text-small" style={{ color: "#d8d0ee" }}>
              {reached ? "No chats yet: the helper has no lanes.json on this PC." : "The chats are listed on your PC, and the helper isn't answering. Start it from the Helper tab."}
              {reached ? null : <span className="mt-2 block"><InstallHelper where="board" /></span>}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-3 px-3 pb-4 pt-3">
        {tuning ? <TuneDrawer schema={BOARD_TUNE} onClose={() => setTuning(false)} /> : null}
        {(feed?.neonPrompts?.length ?? 0) > 0 ? <PromptsLog prompts={feed!.neonPrompts!} priv={priv} /> : null}
        {finished.length ? <FindFinished all={finished} now={now} onPick={(id) => { setPicked(id); setFocus([id]); }} /> : null}
        <ChatNotes coords={coords} retired={new Set(retired.map((r) => r.c.id))} now={now} questionsOf={(id) => (feed ? questionsOf(feed, id) : [])} onFocus={setFocus} onPick={setPicked} />
      </div>
    </div>
  );
}

/** The panel's line when nothing is under the pointer or pinned. */
function summaryOf(coords: LaneCoordinator[], feed: LanesFeed | null): string {
  const all = coords.filter((c) => !c.retired).flatMap((c) => c.chats);
  const work = all.filter((x) => x.state === "work").length, need = all.filter((x) => x.state === "need").length;
  const q = feed?.decisions ?? 0;
  return `${work} working · ${need} ${need === 1 ? "needs" : "need"} you · ${q} ${q === 1 ? "question" : "questions"} above`;
}

/**
 * The chat panel (piece N), above the board: the chat under the pointer, else the one pressed, else a summary.
 * It folds to one line, or is dragged taller. A chat shows its state and live age, its note and latest line
 * (piece G: read from J's PC, never published; while Private, paths, pids and ids inside them say "hidden"),
 * its whole timeline under Details, a count of its questions with a jump to them (piece I), and Steer, Pause,
 * Stop, Open chat and a field to say something.
 */
function ChatPanel({ chat, coord, retired, revived, onRevive, questions, priv, now, said, onSaid, summary }: {
  chat: LaneChat | null; coord: LaneCoordinator | null; retired: { n: number } | null; revived: boolean; onRevive: (id: string) => void;
  questions: Decision[]; priv: boolean; now: number; said: string; onSaid: (s: string) => void; summary: string;
}) {
  const [folded, setFolded] = React.useState(() => kept(PANEL_KEY, (s) => s === "folded"));
  const fold = () => setFolded((f) => { keep(PANEL_KEY, f ? "open" : "folded"); return !f; });
  const colour = chat ? STATE_COLOUR[chat.state] : coord ? (retired ? PURPLE : ringColour(coord) ?? STATE_COLOUR[ringState(coord)]) : "#9fb8c8";
  const name = chat?.name ?? coord?.name ?? "Chats";
  const state = chat
    ? `${STATE_WORD[chat.state]}${chat.lastSeen || chat.sentAt ? ` · ${ageOf(chat.lastSeen || chat.sentAt, now)}` : ""}`
    : coord ? (retired ? `retired coordinator #${retired.n} · ${coord.chats.length} chats inside` : `coordinator · ${doneOf(coord)} of ${coord.chats.length} chats done`) : summary;
  return (
    <section
      data-lanes-menu={name}
      data-lanes-box={chat?.id}
      data-folded={folded ? "1" : "0"}
      className="mx-3 mb-2 mt-2 overflow-auto"
      style={{ boxSizing: "border-box", borderRadius: 18, padding: folded ? "6px 12px" : 14, border: `2px solid ${colour}`, fontFamily: mono, resize: folded ? "none" : "vertical", minHeight: folded ? 0 : 90, maxHeight: folded ? 40 : 420, height: folded ? "auto" : 170,
        backgroundColor: "oklch(0.13 0.05 300)", backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 3px)" }}
    >
      <div className="flex items-baseline gap-2">
        <h2 data-lanes-menu-name="" className="m-0 truncate text-[16px] font-bold text-white">{name}</h2>
        <span data-lanes-box-seen="" className="truncate text-[12px] font-bold" style={{ color: colour }}>{state}</span>
        {folded && chat?.veer ? (
          <span data-lanes-veer-badge={chat.id} className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold" style={{ color: NEON_CYAN_HEX, background: "rgba(0, 229, 255, 0.14)", border: "1px solid rgba(0, 229, 255, 0.5)" }}>
            ⚡ Veered from {chat.veer.fromModel} → Neon
          </span>
        ) : null}
        <button type="button" data-lanes-panel-fold="" aria-expanded={!folded} aria-label={folded ? "Open the chat panel" : "Fold the chat panel to one line"} onClick={fold} className="ml-auto shrink-0 rounded-full p-0.5" style={{ color: "#d8d0ee" }}>
          {folded ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
        </button>
      </div>
      {folded ? null : chat ? <ChatBody chat={chat} questions={questions} priv={priv} now={now} said={said} onSaid={onSaid} /> : coord ? (
        <div className="mt-2 flex flex-col gap-2 text-[12px]" style={{ color: "#d8d0ee" }}>
          {coord.note ? <p className="m-0 leading-snug">{scrub(priv, coord.note)}</p> : null}
          {retired ? <button type="button" data-lanes-revive={coord.id} onClick={() => onRevive(coord.id)} className="self-start rounded-full px-3 py-1 font-bold" style={{ color: "#12051f", background: PURPLE }}>{revived ? "Put its ring away" : "Bring it back as a ring"}</button> : null}
          <Pills target={coord.id} helper={false} />
        </div>
      ) : null}
    </section>
  );
}

function ChatBody({ chat, questions, priv, now, said, onSaid }: { chat: LaneChat; questions: Decision[]; priv: boolean; now: number; said: string; onSaid: (s: string) => void }) {
  const [text, setText] = useDraft(`lanes:${chat.id}`);
  /* 🖼 PROMPTPICS3: a picture cannot go on the clipboard with the words, so pictures pasted here go to the chat through the Helper. */
  const pp = usePromptPictures(text, setText, `lanes:${chat.id}`);
  const link = chatLink(chat.id);
  const send = async () => {
    const words = text.trim();
    if (!words) return;
    if (chat.helper) { setDockTab("helper"); return; }
    let copied = true;
    try { await navigator.clipboard.writeText(words); } catch { copied = false; }
    const n = pp.count;
    const late = await sendPicturesAfter(pp, chat.id, `Pictures with J's words to ${chat.name}: ${words}`);
    onSaid((copied ? "Copied. Paste it in the chat that just opened." : "Couldn't copy it: the chat opened, type it there.") + (late ? ` ${late}` : n ? ` Its ${n === 1 ? "picture" : "pictures"} went to it through the Helper.` : ""));
    if (link) window.location.href = link;
    setText("");
  };
  const steps = [...chat.history].reverse();
  return (
    <div className="mt-1.5 flex flex-col gap-1.5 text-[12px] leading-snug" style={{ color: "#e6def8" }}>
      {chat.veer ? (
        <div data-lanes-veer-badge={chat.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2.5 py-1 text-[11.5px]"
          style={{ background: "rgba(0, 229, 255, 0.12)", border: "1px solid rgba(0, 229, 255, 0.55)", color: "#d8f8ff" }}>
          <span className="font-bold" style={{ color: NEON_CYAN_HEX }}>⚡ Veered from {chat.veer.fromModel} → Neon</span>
          {chat.veer.at ? <span data-lanes-veer-at="" style={{ color: "#9fd8ff" }}>{whenOf(chat.veer.at) || chat.veer.at}</span> : null}
          {chat.veer.reason ? <span data-lanes-veer-reason="" className="w-full text-[11px]" style={{ color: "#c9f4ff" }}>{scrub(priv, chat.veer.reason)}</span> : null}
        </div>
      ) : null}
      {chat.note ? <p data-lanes-note-text="" className="m-0">{scrub(priv, chat.note)}</p> : null}
      {chat.last && chat.last !== chat.note ? <p data-lanes-last="" className="m-0" style={{ color: "#c9bfe6" }}>Latest: {scrub(priv, chat.last)}</p> : null}
      {chat.prompt ? (
        <details data-lanes-prompt={chat.id} className="rounded-lg px-2 py-1" style={{ background: "rgba(47, 123, 255, 0.12)", border: "1px solid rgba(47, 123, 255, 0.4)" }}>
          <summary className="cursor-pointer text-[11px] font-bold" style={{ color: "#9fd8ff" }}>Prompt sent · {chat.model || "Worker"}</summary>
          <pre className="m-0 mt-1 whitespace-pre-wrap break-words text-[10.5px] leading-snug" style={{ color: "#e6f4ff", fontFamily: mono }}>{scrub(priv, chat.prompt)}</pre>
        </details>
      ) : null}
      {questions.length ? (
        <button type="button" data-lanes-jump={questions[0]!.id} onClick={() => openQuestion(questions[0]!.id)} className="self-start rounded-full px-2.5 py-0.5 font-bold" style={{ color: "#fff", background: STATE_COLOUR.need }}>
          {questions.length} {questions.length === 1 ? "question waits" : "questions wait"} · open ↑
        </button>
      ) : null}
      {steps.length ? (
        <details data-lanes-history="">
          <summary className="cursor-pointer" style={{ color: "#9fd8ff" }}>Details · {steps.length} {steps.length === 1 ? "step" : "steps"}</summary>
          <ol className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
            {steps.map((h, i) => <li key={i}><span style={{ color: "#9fb8c8" }}>{whenOf(h.at)}</span> {scrub(priv, h.text)}</li>)}
          </ol>
        </details>
      ) : null}
      <Pills target={chat.id} helper={chat.helper} />
      {CHAT_BOX_SEND ? (
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <input data-lanes-say="" aria-label={`Say something to ${chat.name}`} placeholder={`Say something to ${chat.name}`} value={text} onChange={(e) => setText(e.target.value)} {...pp.field} className="min-w-0 flex-1" style={{ boxSizing: "border-box", padding: "6px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,.25)", background: "rgba(0,0,0,.35)", color: "#fff", font: "inherit" }} />
          <button data-lanes-send="" type="submit" style={{ font: "inherit", fontWeight: 700, minHeight: 30, padding: "0 12px", color: "#021018", background: "oklch(0.85 0.17 205)", border: 0, borderRadius: 999 }}>Send</button>
        </form>
      ) : null}
      {CHAT_BOX_SEND ? pp.row : null}
      {said ? <div data-lanes-said="" style={{ fontSize: 12, color: "#9fb8c8" }}>{said}</div> : null}
    </div>
  );
}

/** Steer, Pause, Stop and Open chat: the chat's own controls, in the desktop app (or the helper's tab for its own agent). */
function Pills({ target, helper }: { target: string; helper: boolean }) {
  const link = chatLink(target);
  const pill = "inline-flex min-h-[30px] items-center rounded-full border-0 px-3 font-bold no-underline";
  const go = (word: string, cls: string, style: React.CSSProperties) => {
    const tell = { "data-lanes-control": word.toLowerCase() };
    if (helper) return <button key={word} {...tell} className={pill + cls} style={style} onClick={() => setDockTab("helper")}>{word}</button>;
    if (link) return <a key={word} {...tell} href={link} className={pill + cls} style={style}>{word}</a>;
    return <button key={word} {...tell} disabled className={pill + cls} style={{ ...style, opacity: 0.45 }}>{word}</button>;
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1.5 text-[12px]">
        {go("Steer", "", { color: "#021018", background: "oklch(0.85 0.17 205)" })}
        {go("Pause", "", { color: "#1a1204", background: "oklch(0.87 0.17 85)" })}
        {go("Stop", "", { color: "#fff", background: "oklch(0.55 0.23 27)" })}
        {go("Open chat", " font-normal", { color: "#fff", background: "transparent", border: "1px solid rgba(255,255,255,.6)" })}
      </div>
      <p data-lanes-how="" className="m-0 text-[11px] leading-snug" style={{ color: "#9fb8c8" }}>{HOW_CONTROLS}</p>
    </div>
  );
}

/** Every finished chat, searchable by name or lane, folded to one line (piece C, kept beside the nucleus). */
function PromptsLog({ prompts, priv }: { prompts: NeonPromptEntry[]; priv: boolean }) {
  const ordered = React.useMemo(() => [...prompts].reverse(), [prompts]);
  return (
    <details data-lanes-prompts-log={ordered.length} className="rounded-xl px-3 py-2 text-[12px]"
      style={{ background: "rgba(10, 14, 28, 0.88)", border: "1px solid rgba(0, 229, 255, 0.45)", fontFamily: mono, color: "#e6f4ff" }}>
      <summary className="cursor-pointer font-bold" style={{ color: NEON_CYAN_HEX }}>
        Prompts sent by Neon ({ordered.length}) · Opus 5.5 + Subagents
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        {ordered.map((p) => {
          const isOpus = /opus|claude/i.test(p.target) || /opus/i.test(p.model);
          const badgeColor = isOpus ? "#d49eff" : NEON_CYAN_HEX;
          return (
            <div key={p.id} data-lanes-prompt-item={p.code} className="rounded-lg p-2"
              style={{ background: "rgba(0, 0, 0, 0.42)", border: `1px solid ${isOpus ? "rgba(176, 124, 255, 0.45)" : "rgba(0, 229, 255, 0.35)"}` }}>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full px-2 py-0.5 font-bold" style={{ color: badgeColor, background: "rgba(255,255,255,0.08)" }}>{p.model}</span>
                <b style={{ color: "#fff" }}>{p.code}</b>
                {p.role ? <span style={{ color: "#b9c7e6" }}>{scrub(priv, p.role)}</span> : null}
                <span className="ml-auto" style={{ color: p.state === "done" ? STATE_COLOUR.done : p.state === "error" ? STATE_COLOUR.need : NEON_CYAN_HEX }}>
                  {p.state}{p.at ? ` · ${whenOf(p.at) || p.at}` : ""}
                </span>
              </div>
              <pre className="m-0 mt-1.5 whitespace-pre-wrap break-words text-[11px] leading-snug" style={{ color: "#e8efff", fontFamily: mono }}>{scrub(priv, p.prompt)}</pre>
              {p.replyPreview ? <p className="m-0 mt-1 text-[10.5px]" style={{ color: "#9fe3c2" }}>Reply: {scrub(priv, p.replyPreview)}</p> : null}
            </div>
          );
        })}
      </div>
    </details>
  );
}

/** Every finished chat, searchable by name or lane, folded to one line (piece C, kept beside the nucleus). */
function FindFinished({ all, now, onPick }: { all: LaneChat[]; now: number; onPick: (id: string) => void }) {
  const [find, setFind] = React.useState("");
  const found = searchArchive(all, find).slice(0, 50);
  return (
    <details data-lanes-archive-list={all.length} className="rounded-2xl p-3 text-[12px]" style={{ fontFamily: mono, background: "rgba(61,255,174,.05)", border: `1px solid ${STATE_COLOUR.done}44` }}>
      <summary className="cursor-pointer font-bold" style={{ color: STATE_COLOUR.done }}>Find a finished chat · {all.length}</summary>
      <input data-lanes-archive-search="" aria-label="Search the finished chats" placeholder={`Search ${all.length} finished chats`} value={find} onChange={(e) => setFind(e.target.value)}
        className="mt-2 w-full rounded-lg px-2.5 py-1.5" style={{ boxSizing: "border-box", border: "1px solid rgba(255,255,255,.25)", background: "rgba(0,0,0,.35)", color: "#fff", font: "inherit" }} />
      <ul className="m-0 mt-1.5 flex max-h-48 list-none flex-col gap-0.5 overflow-y-auto p-0">
        {found.map((x) => (
          <li key={x.id}>
            <button type="button" data-lanes-archive-item={x.id} onClick={() => onPick(x.id)} className="flex w-full items-baseline gap-1.5 rounded-md px-2 py-1 text-left hover:bg-white/5">
              <b className="text-white">{x.name}</b><span className="ml-auto shrink-0" style={{ color: "#9fb8c8" }}>{ageOf(x.lastSeen || x.sentAt, now)}</span>
            </button>
          </li>
        ))}
        {!found.length ? <li data-lanes-archive-none="" style={{ color: "#9fb8c8" }}>No finished chat matches “{find}”.</li> : null}
      </ul>
    </details>
  );
}

/**
 * Under the board: each live coordinator, newest word first, and under it each chat by latest word with a live
 * age (piece H) and a count of its questions (piece I; the text lives in the questions above). Hovering one
 * lights its orb; a press pins it in the panel. Retired coordinators are one line each.
 */
function ChatNotes({ coords, retired, now, questionsOf: qOf, onFocus, onPick }: { coords: LaneCoordinator[]; retired: Set<string>; now: number; questionsOf: (id: string) => Decision[]; onFocus: (ids: string[]) => void; onPick: (id: string) => void }) {
  if (!coords.length) return null;
  const latest = (c: LaneCoordinator) => Math.max(0, ...c.chats.map((x) => Date.parse(x.lastSeen) || x.sentAt || 0));
  const ordered = [...coords].sort((a, b) => Number(retired.has(a.id)) - Number(retired.has(b.id)) || latest(b) - latest(a));
  return (
    <section data-lanes-notes="" aria-label="What each chat is doing" className="flex flex-col gap-3" style={{ fontFamily: mono }}>
      {ordered.map((c) => (
        <div key={c.id} data-lanes-notes-coord={c.id}>
          <h3 className="m-0 text-[13px] font-bold" style={{ color: retired.has(c.id) ? PURPLE : ringColour(c) ?? STATE_COLOUR[ringState(c)] }}>{c.name}{retired.has(c.id) ? " · retired" : ""}</h3>
          {retired.has(c.id) ? null : (
            <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
              {byLatest(c.chats).map((x) => {
                const when = ageOf(x.lastSeen || x.sentAt, now), q = qOf(x.id).length;
                return (
                  <li key={x.id} data-lanes-note={x.id} className="cursor-pointer rounded-lg px-2 py-1.5 text-[12px] leading-snug hover:bg-white/5"
                    onMouseEnter={() => onFocus([x.id])} onMouseLeave={() => onFocus([])} onClick={() => onPick(x.id)}>
                    <div className="flex items-baseline gap-1.5">
                      <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: STATE_COLOUR[x.state] }} />
                      <b className="text-white">{x.name}</b>
                      <span style={{ color: STATE_COLOUR[x.state] }}>{STATE_WORD[x.state]}</span>
                      {x.veer ? <span className="rounded-full px-1.5 text-[10px] font-bold" style={{ color: NEON_CYAN_HEX, background: "rgba(0,229,255,.12)", border: "1px solid rgba(0,229,255,.4)" }}>⚡ {x.veer.fromModel} → Neon</span> : null}
                      {q ? <span data-lanes-note-asks={q} className="rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: STATE_COLOUR.need }}>{q} ?</span> : null}
                      {when ? <span data-lanes-seen="" className="ml-auto shrink-0" style={{ color: "#9fb8c8" }}>{when}</span> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}

/* ------------------------------------------------------------ 🪐 ORRERY (J, 18 Nov 2026) */

const PLANET_R = 10;
const ORRERY_SUN_R = 26;
const PIECE_COLOUR: Record<WorkPiece["state"], string> = { done: STATE_COLOUR.done, wait: STATE_COLOUR.need, open: STATE_COLOUR.work };
const PIECE_WORD: Record<WorkPiece["state"], string> = { done: "finished", wait: "waits on you", open: "under way" };
/** A ring's path drawn by a system off the middle and smaller: each "x y" pair moved and scaled. */
const placePath = (d: string, s: number, dx: number) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, a: string, b: string) => `${(Number(a) * s + dx).toFixed(1)} ${(Number(b) * s).toFixed(1)}`);

/**
 * 🪐 ORRERY (J, 18 Nov: "make the coordinators the sun in the middle, the rings instead of coordinators become each
 * chat, the orbs on each are the work of each chats"). Each live coordinator is a sun in its seat colour, named under
 * it; one at a time it stands in the middle, more stand side by side, each system smaller. Each of its chats still
 * working is a ring in the chat's state colour, its emoji and code word on the ring; that chat's work (its open task,
 * its questions, picture rounds, checks and merges) rides the ring as small lit planets: finished ones glow, those
 * waiting on J pulse. A drag on the empty board turns the whole system on both axes all the way round, no stop, and
 * Tune keeps the turn. A press on a ring or a planet is a press on that chat's orb (its pane).
 */
/**
 * 💍 RINGS (J, 23 Nov: "its seems to be using a significant amount of Cpu is that the ring?"): it was. The orrery drew
 * itself again on every frame of the screen, and again whenever the columns beside it did. Now the columns' redraws
 * pass it by unless what it shows changed (their newest callbacks ride in `latest`), and its own clock rests
 * whenever no chat is at work.
 */
const sameBeside = (a: { beside: BesideColumns }, b: { beside: BesideColumns }) => {
  const x = a.beside, y = b.beside;
  return x.feed === y.feed && x.colours === y.colours && x.names === y.names && x.counts === y.counts && x.lit === y.lit && x.slots === y.slots && x.archived === y.archived
    && !x.onNucleus === !y.onNucleus && x.merge?.look === y.merge?.look && x.merge?.words === y.merge?.words && x.merge?.title === y.merge?.title;
};
function Orrery({ beside }: { beside: BesideColumns }) {
  const latest = React.useRef(beside);
  latest.current = beside;
  return <OrreryBoard beside={beside} latest={latest} />;
}
const OrreryBoard = React.memo(function OrreryBoard({ beside, latest: besideRef }: { beside: BesideColumns; latest: React.RefObject<BesideColumns> }) {
  const view = useRingView();
  const priv = usePrivate((s) => s.on);
  /* 🔎 AGENTCHECK (J, 22 Nov): beside an open coordinator panel only that coordinator's sun and rings are drawn; the
     button by Tune shows every coordinator's again. The whole-screen manager stands every coordinator side by side, so all. */
  const openCoord = useAgents((s) => s.left);
  const wholeScreen = useAgents((s) => s.manager);
  const [allCoords, setAllCoords] = React.useState(false);
  const liveCoords = beside.feed ? beside.feed.coordinators.filter((c) => !c.retired).length : 0;
  const oneOnly = !wholeScreen && !allCoords && liveCoords > 1;
  const feed = React.useMemo(() => (beside.feed ? veilFeed(oneOnly ? onlyCoordinator(beside.feed, openCoord) : beside.feed, priv, badgeOf) : null), [beside.feed, priv, oneOnly, openCoord]);
  const look = useTune(BOARD_TUNE) as unknown as BoardLook;
  const [tuning, setTuning] = React.useState(false);
  const tuneBtn = React.useRef<HTMLButtonElement>(null);
  const closeTune = React.useCallback(() => setTuning(false), []);
  const spotKeep = React.useRef(new Map<string, number>());
  const ringCache = React.useRef(new Map<string, { key: string; glow: React.ReactNode; segs: Item[] }>());
  const hoverNow = React.useRef<string | null>(null);
  /* 🔭 RINGS: the sun's Blender frames are fetched when the orrery mounts, and shown once all have loaded. */
  const [artReady, setArtReady] = React.useState(false);
  React.useEffect(() => {
    let live = true;
    const srcs = SUN_LOOP.frames.filter((f, i, a) => a.indexOf(f) === i);
    Promise.all(srcs.map((src) => new Promise<void>((ok, no) => { const im = new Image(); im.onload = () => ok(); im.onerror = no; im.src = src; })))
      .then(() => { if (live) setArtReady(true); }, () => { /* no frames: the drawn sun stays */ });
    return () => { live = false; };
  }, []);
  const [hover, setHoverOnly] = React.useState<string | null>(null);
  /* What the pointer is on (a chat, or "chat|piece" for a planet) is told to the columns as the chat. */
  const setHover = React.useCallback((v: string | null) => {
    setHoverOnly((h) => { if (v !== h) queueMicrotask(() => besideRef.current.onPoint(v ? v.split("|")[0]! : null)); return v; });
  }, []);
  const turn = React.useRef<Turn | null>(null);
  /* The box the board stands in, in screen pixels, so it fills it. */
  const frame = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = frame.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const read = () => { const r = el.getBoundingClientRect(); setBox((b) => (Math.abs(b.w - r.width) < 1 && Math.abs(b.h - r.height) < 1 ? b : { w: r.width, h: r.height })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [, draw] = React.useReducer((n: number) => n + 1, 0);
  const clock = React.useRef({ t: 0, last: 0, still: false, busy: true, over: false, dirty: false });
  /** ⚡ BUILDERFAST: the frame loop stands when there is nothing to draw; this starts it again. */
  const kick = React.useRef<() => void>(() => {});
  const boardEl = frame;
  React.useEffect(() => boardShown(), []);
  React.useEffect(() => {
    const c = clock.current;
    c.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, wait = 0, seen = true;
    /* ⚡ BUILDERFAST: a loop that asks for every frame of the screen makes the browser draw the whole window that often,
       even when this board draws 12 a second or none. Folded away, out of sight, with nobody here or no chat at work it
       stops; drifting, it waits out the gap between two draws. */
    const stopped = () => !seen || document.hidden || (!turn.current && !c.dirty && (c.still || !c.busy || atRest("calm")));
    const next = () => {
      if (raf || wait) return;
      if (stopped()) return;
      const gap = turn.current || c.dirty || c.over ? 0 : 1000 / IDLE_FPS - (performance.now() - c.last) - 8;
      if (gap > 20) wait = window.setTimeout(() => { wait = 0; raf = requestAnimationFrame(frame); }, gap);
      else raf = requestAnimationFrame(frame);
    };
    kick.current = () => { if (wait) { window.clearTimeout(wait); wait = 0; } if (!raf) { if (performance.now() - c.last > 250) c.last = performance.now() - 1000 / IDLE_FPS; next(); } };
    const frame = (now: number) => {
      raf = 0;
      draws(now);
      next();
    };
    const draws = (now: number) => {
      /* 🦖 MODELGRID job 5 (`ring/frameGate.ts`): one draw a frame at most; a drag draws when it moved, hover drifts at
         HOVER_FPS, idle at IDLE_FPS; at rest (no chat at work) or out of sight the clock stands. */
      const go = wantsDraw({ now, last: c.last, still: c.still, busy: c.busy, hidden: document.hidden, over: c.over, dragging: !!turn.current, dirty: c.dirty, idleFps: IDLE_FPS });
      if (!go) { if (c.still || !c.busy || document.hidden) c.last = now; return; }
      const dt = c.last && !c.still && c.busy ? Math.min(0.25, (now - c.last) / 1000) : 0;
      c.last = now; c.t += dt; c.dirty = false; meter.frames++; draw();
    };
    next();
    const wake = () => kick.current();
    const io = typeof IntersectionObserver === "function" && boardEl.current ? new IntersectionObserver((es) => { for (const e of es) seen = e.isIntersecting; if (seen) wake(); }) : null;
    if (boardEl.current) io?.observe(boardEl.current);
    const off = onRest("calm", (rest) => { if (!rest) wake(); });
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(wait); io?.disconnect(); off(); document.removeEventListener("visibilitychange", wake); kick.current = () => {}; };
  }, []);
  /* A chat started work (or the board was drawn for another reason): the loop looks again. */
  const busyNow = boardBusy(feed?.coordinators ?? []);
  React.useEffect(() => { if (busyNow) kick.current(); }, [busyNow]);
  clock.current.busy = boardBusy(feed?.coordinators ?? []);
  meter.draws++; meter.moving = !clock.current.still && clock.current.busy;
  camera.pitch = turn.current?.pitch ?? look.tilt; camera.yaw = turn.current?.yaw ?? look.axis;
  const t = clock.current.t * look.orbit;
  const pointer = hover ?? beside.lit;
  hoverNow.current = hover;
  const enter = (id: string) => () => setHover(id);
  /* Reads the pointer from a ref, so a ring's cached elements never hold a stale one. */
  const leave = (id: string) => () => { if (hoverNow.current === id) setHover(null); };

  const suns = (feed?.coordinators ?? []).filter((c) => !c.retired);
  /* 💍 RINGS: the one ring J pressed, while it is still a chat on this board; every other ring and sun is left out. */
  const onlyId = view.only && suns.some((c) => workingChats(c).some((x) => x.id === view.only)) ? view.only : null;
  const onlyChat = onlyId ? suns.flatMap((c) => c.chats).find((x) => x.id === onlyId) ?? null : null;
  const stale = !!view.only && !!feed && !onlyId;
  React.useEffect(() => { if (stale) clearRing(); }, [stale]);
  React.useEffect(() => {
    if (!view.only) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") clearRing(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [view.only]);
  /** A press on a ring: only that ring, its coordinator's panel the one standing, its pane the only one in it; again, all back. */
  const press = (id: string) => {
    const owner = (besideRef.current.feed?.coordinators ?? []).find((c) => !c.retired && c.chats.some((x) => x.id === id));
    if (owner && workingChats(owner).some((x) => x.id === id)) {
      const was = useRingView.getState().only;
      pressRing(id);
      if (was !== id && !useAgents.getState().manager && useAgents.getState().left && useAgents.getState().left !== owner.id) useAgents.setState({ left: owner.id });
    }
    besideRef.current.onPress(id);
  };
  const nowMs = Date.now();
  const places = sunsAt(suns.length);
  /* The board fits its box (the 420 × 190 strip over the panel): the outermost ring fills the width, or its flat view the height; type stays a set size on screen. */
  const outer = suns.reduce((m, c, si) => Math.max(m, Math.abs(places[si]!.x) + places[si]!.scale * orbitOf(Math.max(0, workingChats(c).length - 1), Math.max(1, workingChats(c).length), look.ring).r), 120);
  const fitU = box.w > 0 && box.h > 0 ? Math.min(box.w / (2 * (outer + 70)), box.h / (2 * (outer * 0.62 + 50))) : 0;
  const v = fitU > 0 ? { x: -box.w / fitU / 2, y: -box.h / fitU / 2, w: box.w / fitU, h: box.h / fitU } : BESIDE_VIEW;
  const px = (n: number) => (fitU > 0 ? n / fitU : n * 1.6);
  const scene: Item[] = [], hits: React.ReactNode[] = [], labels: React.ReactNode[] = [], glows: React.ReactNode[] = [];
  /* 🔭 RINGS: every name asks for a spot; the placer keeps them off each other, the suns and the planets. */
  const asks: LabelAsk[] = [], drawLabel = new Map<string, (b: PlacedLabel) => React.ReactNode>(), bodies: Box[] = [];
  const LABEL = { ring: px(9), sun: px(10) };
  const textBox = (text: string, f: number) => ({ w: [...text].length * f * 0.62 + px(2), h: f * 1.3 });
  const sunArt = sunFrameAt(clock.current.still ? 0 : clock.current.t);
  const sunPos = new Map<string, Seen>();
  const veerPlanets: { chat: LaneChat; to: Seen; r: number; toCoordId: string }[] = [];
  let hovered: { chat: LaneChat; piece?: WorkPiece } | null = null;

  suns.forEach((c, si) => {
    if (onlyId && !c.chats.some((x) => x.id === onlyId)) return;
    const place = places[si]!, s = place.scale;
    const at = (p: Seen): Seen => ({ x: p.x * s + place.x, y: p.y * s, z: p.z * s });
    const seat = beside.colours[c.id]?.[0] ?? "#ffc861";
    const name = beside.names[c.id] ?? c.name;
    const sunAt = at(project(0, 0, 0, 0, 0));
    sunPos.set(c.id, sunAt);
    const breath = clock.current.still ? 0 : Math.sin(t * 1.4);
    const chats = workingChats(c);
    /* ☀️ SUNMERGE: while a merge waits, is sent or has just gone live, a press on the sun is the merge press. */
    const mergeOn = si === 0 && beside.merge && beside.merge.look !== "plain" ? beside.merge : null;
    if (mergeOn) {
      const go = () => besideRef.current.merge?.onPress();
      hits.push(<circle key={`merge:${c.id}`} data-lanes-hit="merge" data-orrery-merge-hit={mergeOn.look} cx={fmt(sunAt.x)} cy={fmt(sunAt.y)} r={(ORRERY_SUN_R * 1.3 * s).toFixed(1)} fill="transparent" style={{ cursor: "pointer" }}
        role="button" tabIndex={0} aria-label={`${mergeOn.words}. ${mergeOn.title}`}
        onMouseEnter={enter(c.id)} onMouseLeave={leave(c.id)}
        data-orrery-press="merge" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}><title>{mergeOn.title}</title></circle>);
    } else if (si === 0 && beside.onNucleus) {
      const open = () => besideRef.current.onNucleus?.();
      hits.push(<circle key={`nucleus:${c.id}`} data-lanes-hit="nucleus" data-lanes-nucleus={beside.archived ?? 0} cx={fmt(sunAt.x)} cy={fmt(sunAt.y)} r={(ORRERY_SUN_R * 1.3 * s).toFixed(1)} fill="transparent" style={{ cursor: "pointer" }}
        role="button" tabIndex={0} aria-label={`${name}: ${beside.archived ?? 0} archived chats behind it. Press to show them.`}
        onMouseEnter={enter(c.id)} onMouseLeave={leave(c.id)}
        data-orrery-press="nucleus" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }} />);
    }
    scene.push({ key: `sun:${c.id}`, z: sunAt.z, el: (
      <g key={`sun:${c.id}`} data-orrery-sun={c.id} data-lanes-sun="" data-name={name} data-colour={seat} data-rings={chats.length} transform={`translate(${fmt(sunAt.x)} ${fmt(sunAt.y)}) scale(${s.toFixed(3)})`} style={{ pointerEvents: "none" }}>
        <circle r={ORRERY_SUN_R * (3 + 0.15 * breath)} fill={`url(#orrery-corona-${si})`} opacity={Math.min(1, 0.5 * look.glow + 0.25)} />
        <circle r={ORRERY_SUN_R * (1.5 + 0.05 * breath)} fill={`url(#orrery-corona-${si})`} opacity={0.9} />
        <circle data-orrery-sun-core="" r={ORRERY_SUN_R} fill={`url(#orrery-core-${si})`} opacity={artReady ? 0.55 : 1} />
        {artReady ? (
          /* 🔭 RINGS: ORBART's Blender frames as a looping texture, each fading into the next (not a live 3D model). */
          <g data-orrery-sun-tex="">
            <image data-orrery-sun-art="" href={sunArt.a} x={-ORRERY_SUN_R * 1.9} y={-ORRERY_SUN_R * 1.9} width={ORRERY_SUN_R * 3.8} height={ORRERY_SUN_R * 3.8} />
            <image data-orrery-sun-art-next="" href={sunArt.b} x={-ORRERY_SUN_R * 1.9} y={-ORRERY_SUN_R * 1.9} width={ORRERY_SUN_R * 3.8} height={ORRERY_SUN_R * 3.8} opacity={sunArt.mix.toFixed(2)} />
          </g>
        ) : <circle r={ORRERY_SUN_R} fill="url(#lanes-sphere)" opacity={0.55} />}
        {mergeOn ? (
          <g data-orrery-merge={mergeOn.look}>
            <circle r={ORRERY_SUN_R * (2.2 + 0.2 * breath)} fill={MERGE_COLOUR[mergeOn.look]} opacity={0.28} />
            <circle r={ORRERY_SUN_R * 1.02} fill={MERGE_COLOUR[mergeOn.look]} opacity={0.85} />
            <circle r={ORRERY_SUN_R} fill="url(#lanes-sphere)" opacity={0.45} />
          </g>
        ) : null}
      </g>
    ) });
    const sunR = ORRERY_SUN_R * s;
    bodies.push({ x: sunAt.x - sunR, y: sunAt.y - sunR, w: 2 * sunR, h: 2 * sunR });
    /* Round the sun: below, above, then the sides, a little further out each time. */
    const roundSun = (w: number, h: number, first: "below" | "above") => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => {
      const d = sunR + px(3 + 5 * k), e = d * 0.72;
      const below = { x: sunAt.x - w / 2, y: sunAt.y + d }, above = { x: sunAt.x - w / 2, y: sunAt.y - d - h };
      return [...(first === "below" ? [below, above] : [above, below]),
        { x: sunAt.x + e, y: sunAt.y + e }, { x: sunAt.x - e - w, y: sunAt.y + e }, { x: sunAt.x + e, y: sunAt.y - e - h }, { x: sunAt.x - e - w, y: sunAt.y - e - h },
        { x: sunAt.x + d, y: sunAt.y - h / 2 }, { x: sunAt.x - d - w, y: sunAt.y - h / 2 }];
    });
    if (mergeOn) {
      const words = mergeOn.words.split(":")[0]!.trim(), tb = textBox(words, LABEL.sun);
      asks.push({ id: `merge:${c.id}`, ...tb, spots: roundSun(tb.w, tb.h, "above") });
      drawLabel.set(`merge:${c.id}`, (b) => (
        <text key={`sun-merge:${c.id}`} data-orrery-merge-words={mergeOn.look} x={fmt(b.x + px(1))} y={fmt(b.y + LABEL.sun * 0.98)} stroke="#05030a" paintOrder="stroke" fill={MERGE_COLOUR[mergeOn.look]}
          strokeWidth={px(2.5)} style={{ font: `800 ${fmt(LABEL.sun)}px ${mono}`, pointerEvents: "none" }}>
          <title>{mergeOn.words}</title>{words}
        </text>
      ));
    }
    {
      const lead = c.chats.find((x) => x.kind === "coordinator" && x.code);
      const short = `${lead ? askerShort(lead, priv) : name}${beside.counts?.[c.id] ? ` · ${beside.counts[c.id]}?` : ""}`, tb = textBox(short, LABEL.sun);
      asks.push({ id: `sun:${c.id}`, ...tb, spots: roundSun(tb.w, tb.h, "below") });
      drawLabel.set(`sun:${c.id}`, (b) => (
        <text key={`sun-name:${c.id}`} data-orrery-sun-name={c.id} x={fmt(b.x + px(1))} y={fmt(b.y + LABEL.sun * 0.98)} stroke="#05030a" paintOrder="stroke" fill={beside.colours[c.id]?.[1] ?? seat}
          strokeWidth={px(2.5)} style={{ font: `800 ${fmt(LABEL.sun)}px ${mono}`, pointerEvents: "none" }}>
          <title>{name}</title>{short}
        </text>
      ));
    }

    /* Rings of one sun with the same badge in the same state share one label ("BADGE ×2"); another state keeps its own, so a red one is never hidden. */
    const twins = new Map<string, { first: string; ids: string[]; names: string[] }>();
    const badgeFor = (x: LaneChat) => { const now = productNow(x, priv); return { now, badge: now.code ?? markOf(now.name) }; };
    for (const x of chats) {
      if (onlyId && x.id !== onlyId) continue;
      const { now, badge } = badgeFor(x), key = `${badge}|${x.state}`, g = twins.get(key);
      if (g) { g.ids.push(x.id); g.names.push(now.name); } else twins.set(key, { first: x.id, ids: [x.id], names: [now.name] });
    }
    chats.forEach((x, k) => {
      if (onlyId && x.id !== onlyId) return;
      /* 💍 RINGS: left alone past Tune's "Quiet after", a ring comes in towards its sun and dims; a colour J turned off dims further. */
      const quiet = ignoredShare(quietHours(x, feed ? questionsOf(feed, x.id) : [], nowMs), look.quiet ?? 6);
      const o0 = orbitOf(k, chats.length, look.ring), o = { ...o0, r: ignoredRadius(o0.r, quiet, look.ring, ORRERY_SUN_R * 2.5) };
      const shown = colourOn(x.state, view.colours), fade = shown ? 1 - 0.45 * quiet : 0.16;
      const on = pointer === x.id || pointer?.startsWith(`${x.id}|`) === true;
      const col = STATE_COLOUR[x.state];
      const rgb = STATE_RGB[x.state];
      const all = feed ? workOf(feed, x) : [], pieces = all.slice(0, MAX_PLANETS);
      scene.push({ key: `ring-meta:${x.id}`, z: -1e6, el: <g key={`ring-meta:${x.id}`} data-orrery-ring={x.id} data-of={c.id} data-state={x.state} data-colour={col} data-veer={x.veer ? "1" : undefined} data-planets={pieces.length} data-work={all.length} data-r={o.r.toFixed(1)} data-r0={o0.r.toFixed(1)} data-quiet={quiet.toFixed(2)} data-fade={fade.toFixed(2)} data-shown={shown ? "1" : "0"} /> });
      /* 🔭 RINGS (frame time): a ring only changes when the board turns, the sizes change or the pointer comes to it,
         so its glow and 96 segments are built once for that and reused as the same elements (React skips them). */
      const ringKey = `${o.r.toFixed(2)}|${o.tilt}|${o.axis}|${s}|${place.x}|${camera.pitch}|${camera.yaw}|${fitU.toFixed(5)}|${on}|${x.state}|${fade.toFixed(2)}|${x.veer ? 1 : 0}`;
      let built = ringCache.current.get(x.id);
      if (!built || built.key !== ringKey) {
        const linePath = placePath(ringLine(o.r, o.tilt, o.axis), s, place.x);
        built = {
          key: ringKey,
          glow: (
            <g key={`glow:${x.id}`} style={{ pointerEvents: "none" }}>
              <path d={linePath} fill="none" stroke={col} strokeOpacity={(on ? 0.22 : 0.1) * fade} strokeWidth={px(on ? 9 : 6)} />
              {x.veer ? <path d={linePath} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.65 * fade} strokeWidth={px(on ? 2.2 : 1.4)} strokeDasharray={`${px(5)} ${px(4)}`} /> : null}
            </g>
          ),
          segs: ringSegments(o.r, o.tilt, o.axis).map((sg, j) => {
            const d = placePath(sg.d, s, place.x);
            return { key: `${x.id}:${j}`, z: sg.z * s, el: (
              <g key={`${x.id}:${j}`} data-ring-seg={x.id} data-orrery-press={x.id} opacity={fade < 1 ? fade.toFixed(2) : undefined} style={{ cursor: "pointer" }} onMouseEnter={enter(x.id)} onMouseLeave={leave(x.id)}>
                <path d={d} fill="none" stroke={shade(rgb, sg.z, o.r)} strokeWidth={px(on ? 2.4 : 1.6)} strokeLinecap="butt" />
                {/* Hidden, so it is never painted; pointer-events "stroke" still catches the pointer on a hidden path. */}
                <path d={d} fill="none" stroke="#000" visibility="hidden" strokeWidth={px(8)} style={{ pointerEvents: "stroke" }} />
              </g>
            ) };
          }),
        };
        ringCache.current.set(x.id, built);
      }
      glows.push(built.glow);
      for (const sg of built.segs) scene.push(sg);
      /* The chat's emoji and code word at the ring's highest point. */
      /* Its name where the ring reaches furthest up and right, each ring at its own angle (10° to 85°), so no two names stack. */
      const lean = ((10 + (75 * k) / Math.max(1, chats.length - 1)) * Math.PI) / 180;
      /* 🔭 RINGS: the code word alone, small; the emoji and full name on hover. Spots run round the ring from its own lean. */
      /* 🧾 PRODUCTS: the label is what the chat works on now (its current product), its own badge when it has none. */
      const { now, badge } = badgeFor(x), twin = twins.get(`${badge}|${x.state}`)!, many = twin.ids.length > 1 ? ` ×${twin.ids.length}` : "", gap = px(3);
      const letters = [...badge], full = badge + many, cut = letters.length > 13 ? `${letters.slice(0, 12).join("")}…${many}` : full;
      const round = Array.from({ length: 48 }, (_, q) => at(ringPoint(o.r, (q / 48) * 2 * Math.PI, o.tilt, o.axis)))
        .sort((a, b) => (b.x * Math.cos(lean) - b.y * Math.sin(lean)) - (a.x * Math.cos(lean) - a.y * Math.sin(lean)));
      const formOf = (words: string) => { const tb = textBox(words, LABEL.ring); return { ...tb, spots: round.flatMap((p) => {
        const right = p.x >= place.x, up = p.y <= sunAt.y;
        const sx = right ? p.x + gap : p.x - gap - tb.w, sy = up ? p.y - gap - tb.h : p.y + gap;
        return [{ x: sx, y: sy }, { x: right ? p.x - gap - tb.w : p.x + gap, y: sy }, { x: sx, y: up ? p.y + gap : p.y - gap - tb.h }];
      }) }; };
      if (twin.first === x.id) asks.push({ id: x.id, ...formOf(full), ...(cut !== full ? { short: formOf(cut) } : {}) });
      drawLabel.set(x.id, (b) => (
        <text key={`ring-name:${x.id}`} data-orrery-ring-name={x.id} x={fmt(b.x + px(1))} y={fmt(b.y + LABEL.ring * 0.98)} stroke="#05030a" strokeWidth={px(2.5)} paintOrder="stroke" fill={col} opacity={(on || twin.ids.includes(pointer ?? "") ? 1 : 0.85) * Math.max(fade, 0.3)}
          style={{ font: `800 ${fmt(LABEL.ring)}px ${mono}`, cursor: "pointer" }} data-orrery-press={x.id} onMouseEnter={enter(x.id)} onMouseLeave={leave(x.id)}>
          <title>{`${now.emoji ? `${now.emoji} ` : ""}${many ? twin.names.join(", ") : now.name}${x.note && !many ? `: ${x.note}` : ""}`}</title>{b.short ? cut : full}
        </text>
      ));
      if (pointer === x.id) hovered = { chat: x };
      pieces.forEach((pc, j) => {
        const a = planetAngle(j, pieces.length, k, t);
        const p = at(ringPoint(o.r, a, o.tilt, o.axis));
        const depth = Math.max(-1, Math.min(1, p.z / 80));
        const pulse = pc.state === "wait" && !clock.current.still ? 0.5 + 0.5 * Math.sin(t * 4 + j) : 0;
        const r = (fitU > 0 ? px(4.5) : PLANET_R * s) * look.orb * (0.9 + 0.1 * depth) * (pc.kind === "task" ? 1.25 : 1);
        const pid = `${x.id}|${pc.id}`;
        const lit = pointer === pid;
        bodies.push({ x: p.x - r - px(1.5), y: p.y - r - px(1.5), w: 2 * r + px(3), h: 2 * r + px(3) });
        if (lit) hovered = { chat: x, piece: pc };
        if (pc.kind === "task" && x.veer) veerPlanets.push({ chat: x, to: p, r, toCoordId: c.id });
        hits.push(<circle key={pid} data-lanes-hit={x.id} data-orrery-planet-hit={pc.id} cx={fmt(p.x)} cy={fmt(p.y)} r={Math.max(r + px(2), px(8)).toFixed(1)} fill="transparent" style={{ cursor: "pointer" }}
          data-orrery-press={x.id} onMouseEnter={enter(pid)} onMouseLeave={leave(pid)}><title>{`${x.name}: ${pc.title} (${PIECE_WORD[pc.state]})`}</title></circle>);
        scene.push({ key: pid, z: p.z, el: (
          <g key={pid} data-orrery-planet={pc.id} data-of={x.id} data-kind={pc.kind} data-state={pc.state} data-veer={pc.kind === "task" && x.veer ? "1" : undefined} transform={`translate(${fmt(p.x)} ${fmt(p.y)})`} opacity={((0.82 + 0.18 * depth) * fade).toFixed(2)} style={{ pointerEvents: "none" }}>
            {pc.state === "done" ? <circle r={r * 2.4} fill="url(#lanes-halo-done)" opacity={Math.min(1, look.glow)} /> : null}
            {pc.state === "wait" ? <circle data-orrery-pulse="" r={r * (1.6 + 0.9 * pulse)} fill="url(#lanes-halo-need)" opacity={(0.35 + 0.55 * pulse) * Math.min(1, look.glow)} /> : null}
            <circle data-orrery-body="" r={r} fill={PIECE_COLOUR[pc.state]} />
            <circle r={r} fill="url(#lanes-shade)" />
            <circle r={r} fill="url(#lanes-sphere)" opacity={Math.min(1, look.key)} />
            <circle r={Math.max(0.5, r - 0.5)} fill="url(#lanes-rim)" opacity={Math.min(1, look.rim)} />
            {pc.kind === "task" && x.veer ? (
              <g data-lanes-veer-halo={x.id} style={{ pointerEvents: "none" }}>
                <circle r={r + px(2.8)} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.35} strokeWidth={px(2.4)} />
                <circle r={r + px(1.8)} fill="none" stroke={NEON_CYAN_HEX} strokeOpacity={0.95} strokeWidth={px(1.1)} />
              </g>
            ) : null}
            {lit ? <circle r={r + 3} fill="none" stroke="#ffffff" strokeWidth={1.5} /> : null}
          </g>
        ) });
      });
    });
  });
  scene.sort((a, b) => a.z - b.z);
  const spotsTaken = placeLabels(asks, bodies, v, spotKeep.current);
  for (const a of asks) { const b = spotsTaken.get(a.id), d = drawLabel.get(a.id); if (b && d) labels.push(d(b)); }
  const orreryVeerArcs = veerPlanets.map(({ chat, to, r, toCoordId }) => {
    const fc = chat.veer?.fromCoord;
    const srcSunId = fc && fc !== toCoordId
      ? (sunPos.has(fc) ? fc : suns.find((sc) => sc.id !== toCoordId && sc.chats.some((y) => y.id === fc || y.code === fc || y.name === fc))?.id)
      : undefined;
    const from = (srcSunId ? sunPos.get(srcSunId) : undefined) ?? veerOriginFromEdge(to, v);
    return renderVeerArc(chat, from, to, r + px(4), px(0.9), "orrery-veer-arrow");
  });

  const h = hovered as { chat: LaneChat; piece?: WorkPiece } | null;
  /**
   * J (18 Nov: "trying to drag the rings gives me the stop sign and stops"): a press anywhere on the orrery (a ring,
   * a planet, a name, the sun, the empty board) is the orrery's own. It never starts the browser's text or image drag
   * (that was the stop sign, and the faint second copy of the names). Moved past a few pixels it tilts; let go
   * without moving, it is a press on what it started on (a chat opens its pane; the sun opens the archive).
   */
  function startGesture(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch { /* not capturable: the window listeners still follow it */ }
    const on = (e.target as Element).closest?.("[data-orrery-press]")?.getAttribute("data-orrery-press") ?? null;
    const t0 = { x: e.clientX, y: e.clientY, yaw: look.axis, pitch: look.tilt };
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - t0.x, ev.clientY - t0.y) < 4) return;
      if (!moved) { moved = true; window.getSelection?.()?.removeAllRanges(); }
      turn.current = { x: t0.x, y: t0.y, yaw: wrapTurn(t0.yaw + (ev.clientX - t0.x) * 0.5), pitch: wrapTurn(t0.pitch + (ev.clientY - t0.y) * 0.5) };
      /* 🦖 MODELGRID job 5: marked, drawn by the frame loop once a frame (each move used to draw on its own). */
      clock.current.dirty = true;
      kick.current();
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      try { el.releasePointerCapture(ev.pointerId); } catch { /* already let go */ }
      const tt = turn.current; turn.current = null;
      if (moved && tt) { setTune(BOARD_TUNE, { axis: Math.round(tt.yaw), tilt: Math.round(tt.pitch) }); return; }
      if (ev.type !== "pointerup") return;
      /* 💍 RINGS: a press on the empty board brings every ring back. */
      if (!on) { clearRing(); return; }
      if (on === "merge") besideRef.current.merge?.onPress(); else if (on === "nucleus") besideRef.current.onNucleus?.(); else press(on);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  return (
    <div data-lanes-board="beside" data-orrery="" data-orrery-idle={clock.current.busy ? "0" : "1"} data-orrery-only={onlyId ?? ""} onPointerEnter={() => { clock.current.over = true; kick.current(); }} onPointerLeave={() => { clock.current.over = false; }} className="relative flex h-full min-h-0 w-full flex-col select-none" style={{ color: "#fff", userSelect: "none", WebkitUserSelect: "none" }} onDragStart={(e) => e.preventDefault()}>
      {/* At rest nothing is drawn, so a waiting piece's pulse is a two-step blink the browser runs by itself. */}
      <style>{ORRERY_REST_CSS}{VEER_CSS}</style>
      <div className="absolute right-2 top-2 z-20 flex gap-1.5">
        {onlyChat ? (
          <button type="button" data-orrery-only-clear={onlyChat.id} onClick={() => clearRing()} title="Showing one ring and its pane. Press (or Escape, or the empty board) for every ring again."
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: "#021018", background: "#fff" }}>
            Only {onlyChat.code || markOf(onlyChat.name)} · show all
          </button>
        ) : null}
        {!wholeScreen && liveCoords > 1 ? (
          <button type="button" data-orrery-all={allCoords ? "on" : "off"} aria-pressed={allCoords} onClick={() => setAllCoords((a) => !a)}
            title={allCoords ? "Showing every coordinator's chats. Press for only the coordinator whose panel is open." : `Showing only this coordinator's chats. Press to show all ${liveCoords} coordinators'.`}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: "#021018", background: allCoords ? "#fff" : "rgba(255,255,255,.55)" }}>
            {allCoords ? "Only this" : `All ${liveCoords}`}
          </button>
        ) : null}
        <button ref={tuneBtn} type="button" data-lanes-tune-open="" aria-expanded={tuning} onClick={() => setTuning((x) => !x)} title="Tune the board: tilt, spin, size, light, speeds"
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: "#021018", background: tuning ? "#fff" : "oklch(0.85 0.17 205)" }}>
          <Sliders className="size-3.5" /> Tune
        </button>
      </div>
      <div ref={frame} className="min-h-0 flex-1">
        <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} role="group" aria-label="A sun per coordinator, a ring per chat working for it, and each chat's work riding its ring as planets"
          data-camera={`${camera.pitch.toFixed(0)},${camera.yaw.toFixed(0)}`} style={{ display: "block", width: "100%", height: "100%", touchAction: "none", userSelect: "none", cursor: turn.current ? "grabbing" : undefined }} onPointerDown={startGesture} onMouseLeave={() => setHover(null)}>
          <defs>
            <marker id="orrery-veer-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={NEON_CYAN_HEX} />
            </marker>
            <radialGradient id="lanes-sphere" cx="0.33" cy="0.28" r="0.8">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.16" stopColor="#ffffff" stopOpacity="0.6" /><stop offset="0.42" stopColor="#ffffff" stopOpacity="0.08" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lanes-shade" cx="0.38" cy="0.32" r="0.78">
              <stop offset="0.45" stopColor="#000000" stopOpacity="0" /><stop offset="0.82" stopColor="#000000" stopOpacity="0.4" /><stop offset="1" stopColor="#000000" stopOpacity="0.8" />
            </radialGradient>
            <radialGradient id="lanes-rim" cx="0.5" cy="0.5" r="0.5" fx="0.3" fy="0.25">
              <stop offset="0.8" stopColor="#bfefff" stopOpacity="0" /><stop offset="0.94" stopColor="#bfefff" stopOpacity="0.55" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.9" />
            </radialGradient>
            {HALO.map((st) => (
              <radialGradient key={st} id={`lanes-halo-${st}`}><stop offset="0.35" stopColor={STATE_COLOUR[st]} stopOpacity="0.7" /><stop offset="1" stopColor={STATE_COLOUR[st]} stopOpacity="0" /></radialGradient>
            ))}
            {suns.map((c, si) => {
              const seat = beside.colours[c.id]?.[0] ?? "#ffc861";
              return (
                <React.Fragment key={c.id}>
                  <radialGradient id={`orrery-core-${si}`}><stop offset="0" stopColor="#ffffff" /><stop offset="0.4" stopColor={rgbText(mixRgb(hexRgb(seat), [255, 255, 255], 0.6))} /><stop offset="1" stopColor={seat} /></radialGradient>
                  <radialGradient id={`orrery-corona-${si}`}><stop offset="0" stopColor={rgbText(mixRgb(hexRgb(seat), [255, 255, 255], 0.5))} stopOpacity="0.85" /><stop offset="0.35" stopColor={seat} stopOpacity="0.4" /><stop offset="1" stopColor={seat} stopOpacity="0" /></radialGradient>
                </React.Fragment>
              );
            })}
          </defs>
          <rect data-lanes-turn="" x={v.x} y={v.y} width={v.w} height={v.h} fill="transparent" style={{ cursor: turn.current ? "grabbing" : "move" }} onMouseEnter={() => setHover(null)} />
          {glows}
          {scene.map((it) => <React.Fragment key={it.key}>{it.el}</React.Fragment>)}
          {orreryVeerArcs}
          {labels}
          {hits}
          {h ? (
            <text data-orrery-hover={h.chat.id} x={v.x + px(6)} y={v.y + v.h - px(6)} stroke="#05030a" strokeWidth={px(3)} paintOrder="stroke" fill="#ffffff" style={{ font: `700 ${fmt(px(11))}px ${mono}`, pointerEvents: "none" }}>
              {`${h.chat.emoji ? `${h.chat.emoji} ` : ""}${askerWords(h.chat, priv)} · ${h.piece ? `${h.piece.title.slice(0, 60)} (${PIECE_WORD[h.piece.state]})` : (h.chat.note || h.chat.name).slice(0, 70)}${h.chat.veer ? ` · ⚡ Veered from ${h.chat.veer.fromModel} → Neon` : ""}`}
            </text>
          ) : null}
        </svg>
      </div>
      {tuning ? <BigTune anchor={tuneBtn.current} onClose={closeTune} /> : null}
    </div>
  );
}, sameBeside);
const ORRERY_REST_CSS = `@keyframes orrery-rest-pulse{0%{opacity:.4}50%{opacity:.9}}
@media (prefers-reduced-motion: no-preference){[data-orrery-idle="1"] [data-orrery-pulse]{animation:orrery-rest-pulse 1.6s steps(1,end) infinite}}`;

/**
 * 🔭 RINGS (J, 18 Nov: "the Tune box is also small and hard to read only 2 options at once"): the orrery's Tune opens
 * as a large box over the page, under its button, with the groups side by side so every option shows at once.
 */
const BIG_TUNE_CSS = `[data-rings-tune] [data-tune]{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));column-gap:22px;row-gap:12px;font-size:13px;align-items:start}
[data-rings-tune] [data-tune]>header,[data-rings-tune] [data-tune]>div,[data-rings-tune] [data-tune]>p{grid-column:1/-1}
[data-rings-tune] [data-tune] h3{font-size:15px}[data-rings-tune] [data-tune] legend{font-size:12px}
[data-rings-tune] [data-tune] label>span:first-child{width:7.5rem;font-size:13px}[data-rings-tune] [data-tune] select{font-size:13px}`;
function BigTune({ anchor, onClose }: { anchor: HTMLElement | null; onClose: () => void }) {
  const [at, setAt] = React.useState<{ top: number; left: number; width: number; cols: number } | null>(null);
  React.useLayoutEffect(() => {
    const place = () => {
      const r = anchor?.getBoundingClientRect(), vw = window.innerWidth;
      const width = Math.min(880, vw - 32), left = Math.max(16, Math.min(vw - width - 16, (r?.left ?? 16) - 8));
      setAt({ top: Math.round((r?.bottom ?? 16) + 8), left: Math.round(left), width: Math.round(width), cols: width >= 760 ? 3 : width >= 500 ? 2 : 1 });
    };
    place();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("resize", place);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("keydown", esc); };
  }, [anchor, onClose]);
  if (!at || typeof document === "undefined") return null;
  return createPortal(
    <div data-rings-tune="" className="fixed z-[80] overflow-y-auto rounded-2xl" style={{ top: at.top, left: at.left, width: at.width, maxHeight: `calc(100vh - ${at.top + 16}px)`, boxShadow: "0 18px 50px rgba(0,0,0,.6)", ["--cols" as string]: at.cols } as React.CSSProperties}>
      <style>{BIG_TUNE_CSS}</style>
      <TuneDrawer schema={BOARD_TUNE} onClose={onClose} />
    </div>,
    document.body,
  );
}
