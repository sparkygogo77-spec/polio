"use client";
/**
 * 🎞 ANIMMAP (J, 6 Dec 2026, drawing 11.webp): the animation map, an interface. From the top: the kinds of the project
 * (rings, lanterns, webshooters …), the things of the picked kind (the lantern lit beside the ring: same level), the
 * row of animation orbs (universal motions with one shared icon, then the model's own with a line of explanation; a
 * first-person badge on every first-person one), the wavy rule, the picked animation's box, its chain down the middle
 * (enter, loop, leave; variations stacked and cycled with the wheel or the arrows; the middle one plays, the others
 * fade), branches out to the side (box → line → box → circle) in the line style of their relation, a small key, then
 * the queue and a thin sound track. Orbs drag to reorder, a press on a line corrects its relation, a press on a box or
 * an orb queues it. "Float" lifts the whole map over whatever is under it (the sandbox), "Dock" puts it back.
 */
import * as React from "react";
import { openTree } from "./tree/store";
import { usePanels } from "@/features/hub/pane/panels";
import { ChevronDown, ChevronUp, Eye, PictureInPicture2, Play, Square, Trash2, X, PanelBottom, Pin, PinOff, Box, ChevronLeft, ChevronRight, PanelLeft } from "lucide-react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import {
  KINDS, RELATIONS, allLinks, anchorOf, branchesOf, cycle, drawLink, findNode, linkKey, moveBefore, nextRelation, orderedAnims, playingAt, queueAnim, queueItem, relationOf, soundTrack,
  type Anim, type AnimMap as AnimMapData, type ChainNode, type Link, type QItem, type Relation, type SoundEdit,
} from "./mapRules";
import { labQueueHref } from "./LabQueue";
import { MAPS, THINGS, partnerOf } from "./maps";
import { DURATIONS, Puppet, takeOf } from "./Puppet";
import { FpFrame } from "./FpFrame";
import { extraThings, modelOfExtra, modelOfThing, useMapModels, type MapModel } from "./mapModels";
import { MovesScreen } from "@/features/hub/stage/MovesScreen";
import { LockedView } from "@/features/hub/stage/LockedViewLazy";
import { fpHref } from "@/features/hub/FirstPerson";
import { SoundTrack } from "@/features/sound/SoundTrack";
import { openDock, useAgents } from "@/features/agents/store";
import { IconOf } from "./icons";
import { loadMapInPanel, setMapInPanel, useMapInPanel } from "./place";
import { CoursePanel } from "./course/CoursePanel";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(.96)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

/* The icons, one per motion: shared with Home's creature cards (`icons.tsx`). */

/* ---------- what J sets, kept across reloads ---------- */
type Saved = {
  thing: string; kind: string; anim: Record<string, string>; variant: Record<string, number>; order: Record<string, string[]>;
  overrides: Record<string, Record<string, Relation>>; queue: QItem[]; edits: Record<string, SoundEdit>; float: boolean; at: { x: number; y: number; w: number; h: number };
  /** 🎞 ANIMMAP2: on the board (its place in the board's own coordinates, so it scrolls with the board), and J's drawn lines per map. */
  board: boolean; boardAt: { x: number; y: number; w: number; h: number }; added: Record<string, Link[]>;
};
const KEY = "polio.animmap.v1";
const START: Saved = { thing: "green-ring", kind: "rings", anim: { "green-ring": "charge", webshooters: "shoot" }, variant: {}, order: {}, overrides: {}, queue: [], edits: {}, float: false, at: { x: 80, y: 80, w: 760, h: 680 }, board: false, boardAt: { x: 40, y: 40, w: 760, h: 680 }, added: {} };
const read = (): Saved => { try { return { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>) }; } catch { return START; } };
type Store = Saved & { loaded: boolean; set: (p: Partial<Saved>) => void; load: () => void };
export const useAnimMap = create<Store>((set, get) => ({
  ...START, loaded: false,
  load: () => { if (!get().loaded) set({ ...read(), loaded: true }); },
  set: (p) => { set(p); try { const { loaded: _l, set: _s, load: _o, ...rest } = { ...get() }; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* full storage: keep it in memory */ } },
}));

/* ---------- the pane ---------- */
export function AnimMap({ tint }: { tint: string }) {
  const st = useAnimMap();
  React.useEffect(() => { st.load(); }, [st]);
  const inPanel = useMapInPanel((s) => s.on);
  React.useEffect(() => { loadMapInPanel(); }, []);
  const body = <MapBody tint={tint} />;
  if (inPanel) return (
    <div data-animmap-placeholder="" data-animmap-in-panel="" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, border: `1px dashed ${EDGE}`, color: DIM, font: `600 13px ${SANS}` }}>
      The animation map is in the C-Panel, one animation at a time.
      <button type="button" data-animmap-dock-here="" onClick={() => { setMapInPanel(false); st.set({ board: false, float: false }); }} {...down} style={{ ...press, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.08)", color: INK, font: `700 12px ${SANS}` }}>Bring it back here</button>
    </div>
  );
  if (st.board) return (
    <div data-animmap-placeholder="" data-animmap-on-board="" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, border: `1px dashed ${EDGE}`, color: DIM, font: `600 13px ${SANS}` }}>
      The animation map is on the board: open the board to see it there.
      <button type="button" data-animmap-dock-here="" onClick={() => st.set({ board: false, float: false })} {...down} style={{ ...press, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.08)", color: INK, font: `700 12px ${SANS}` }}>Bring it back here</button>
    </div>
  );
  if (!st.float) return <div data-animmap="" data-animmap-mode="docked" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.45)" }}>{body}</div>;
  return (
    <>
      <div data-animmap-placeholder="" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, border: `1px dashed ${EDGE}`, color: DIM, font: `600 13px ${SANS}` }}>
        The animation map is floating over the screen.
        <button type="button" data-animmap-dock-here="" onClick={() => st.set({ float: false })} {...down} style={{ ...press, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.08)", color: INK, font: `700 12px ${SANS}` }}>Dock it here</button>
      </div>
      <Floating tint={tint}>{body}</Floating>
    </>
  );
}

/** The map as an interface over whatever is underneath: drag it by its top edge, stretch it from its corner. */
function Floating({ tint, children }: { tint: string; children: React.ReactNode }) {
  const st = useAnimMap();
  const box = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const keepSize = () => { const b = box.current; if (b) st.set({ at: { ...useAnimMap.getState().at, w: b.offsetWidth, h: b.offsetHeight } }); };
  return (
    <div ref={box} data-animmap="" data-animmap-mode="float" onPointerUp={keepSize} onWheel={(e) => e.stopPropagation()}
      style={{ overscrollBehavior: "contain", position: "fixed", left: st.at.x, top: st.at.y, width: st.at.w, height: st.at.h, zIndex: 2147483000, overflow: "auto", resize: "both", display: "flex", flexDirection: "column", gap: 10, padding: "0 12px 12px", borderRadius: 16, border: `1px solid ${tint}66`, boxShadow: `0 0 24px ${tint}33, 0 18px 60px rgba(0,0,0,.6)`, background: "rgba(10,8,26,0.82)", backdropFilter: "blur(6px)" }}>
      <div data-animmap-grip="" title="Drag to move"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, ox: st.at.x, oy: st.at.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) st.set({ at: { ...useAnimMap.getState().at, x: Math.max(0, d.ox + e.clientX - d.x), y: Math.max(0, d.oy + e.clientY - d.y) } }); }}
        onPointerUp={() => { drag.current = null; }}
        style={{ position: "sticky", top: 0, zIndex: 2, height: 14, margin: "0 -12px", cursor: "grab", background: "linear-gradient(rgba(10,8,26,.95), transparent)" }}>
        <div style={{ width: 46, height: 4, borderRadius: 2, margin: "5px auto 0", background: `${tint}aa` }} />
      </div>
      {children}
    </div>
  );
}

/* ---------- 🎞 ANIMMAP2 job 2: put it on the board ---------- */
const boardPane = () => (typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-studio-pane]"));
/** Lays the map on the board where it is now (floating: the same spot on screen; docked: the board's visible corner). */
export function putOnBoard() {
  const s = useAnimMap.getState(), p = boardPane();
  const r = p?.getBoundingClientRect();
  const at = s.float && p && r
    ? { ...s.at, x: Math.round(s.at.x - r.left + p.scrollLeft), y: Math.round(s.at.y - r.top + p.scrollTop) }
    : { ...s.boardAt, x: Math.round((p?.scrollLeft ?? 0) + 40), y: Math.round((p?.scrollTop ?? 0) + 40) };
  s.set({ board: true, float: false, boardAt: at });
}
/** Lifts it off the board: it floats at the same spot on screen. */
function liftOff() {
  const s = useAnimMap.getState(), p = boardPane(), r = p?.getBoundingClientRect();
  const at = p && r ? { ...s.boardAt, x: Math.max(0, Math.round(s.boardAt.x + r.left - p.scrollLeft)), y: Math.max(0, Math.round(s.boardAt.y + r.top - p.scrollTop)) } : s.at;
  s.set({ board: false, float: true, at });
}

/**
 * The map standing on the board's surface (mounted once beside the board, `StudioPage`): it scrolls with the board,
 * moves by its top edge, stretches from its corner; Float lifts it off, Dock puts it back in the mod's page.
 */
export function AnimMapOnBoard() {
  const st = useAnimMap();
  React.useEffect(() => { st.load(); }, [st]);
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => { if (st.board) setHost(boardPane()); }, [st.board]);
  const box = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  if (!st.board || !host) return null;
  const thing = THINGS.find((t) => t.id === st.thing);
  const tint = thing?.colour ?? "#3ddc84";
  const keepSize = () => { const b = box.current; if (b) st.set({ boardAt: { ...useAnimMap.getState().boardAt, w: b.offsetWidth, h: b.offsetHeight } }); };
  return createPortal(
    <div ref={box} data-animmap="" data-animmap-mode="board" onPointerUp={keepSize} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
      style={{ overscrollBehavior: "contain", position: "absolute", left: st.boardAt.x, top: st.boardAt.y, width: st.boardAt.w, height: st.boardAt.h, zIndex: 30, overflow: "auto", resize: "both", display: "flex", flexDirection: "column", gap: 10, padding: "0 12px 12px", borderRadius: 16, border: `1px solid ${tint}66`, boxShadow: `0 0 18px ${tint}26, 0 10px 30px rgba(0,0,0,.5)`, background: "rgba(10,8,26,0.9)" }}>
      <div data-animmap-grip="" title="Drag to move it on the board"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, ox: st.boardAt.x, oy: st.boardAt.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (d) st.set({ boardAt: { ...useAnimMap.getState().boardAt, x: Math.max(0, d.ox + e.clientX - d.x), y: Math.max(0, d.oy + e.clientY - d.y) } }); }}
        onPointerUp={() => { drag.current = null; }}
        style={{ position: "sticky", top: 0, zIndex: 2, height: 14, margin: "0 -12px", cursor: "grab", background: "linear-gradient(rgba(10,8,26,.95), transparent)" }}>
        <div style={{ width: 46, height: 4, borderRadius: 2, margin: "5px auto 0", background: `${tint}aa` }} />
      </div>
      <MapBody tint={tint} />
    </div>,
    host,
  );
}

/** 🐂 BULLMAP: the map in the C-Panel (the coordinator panel's slot, in place of the chats): one animation at a time. */
export function AnimMapInPanel() {
  const st = useAnimMap();
  React.useEffect(() => { st.load(); }, [st]);
  const thing = THINGS.find((t) => t.id === st.thing);
  return (
    <div data-animmap="" data-animmap-mode="panel" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", flex: 1 }}>
      <MapBody tint={thing?.colour ?? "#3ddc84"} one />
    </div>
  );
}

/** 🧰 SANDPANELS: the map as the sandbox's tool, over the sandbox (J: "pulled up in the sandbox only instead of home"). */
export function AnimMapInSandbox() {
  const st = useAnimMap();
  React.useEffect(() => { st.load(); }, [st]);
  const thing = THINGS.find((t) => t.id === st.thing);
  return (
    <div data-animmap="" data-animmap-mode="sandbox" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <button type="button" data-animmap-in-world="" title="Godzilla and the T-rex as a map you walk along in the sandbox" className="tactile rounded-md px-3 text-left" style={{ height: 30, color: "#04212a", background: "#46e6ff", border: 0, fontWeight: 800, cursor: "pointer" }} onClick={() => { usePanels.getState().setWide(null); openTree(); }}>🌳 Stand the Godzilla and T-rex map in the world</button>
      <MapBody tint={thing?.colour ?? "#3ddc84"} />
    </div>
  );
}

/** Puts the map in the C-Panel and opens the panel if it is shut. */
export function putInPanel() {
  useAnimMap.getState().set({ float: false, board: false });
  setMapInPanel(true);
  if (!useAgents.getState().open) openDock();
}

function MapBody({ tint: modTint, one = false }: { tint: string; one?: boolean }) {
  const inPanel = useMapInPanel((s) => s.on);
  const st = useAnimMap();
  /* 🏠 HOMEHUB2 (J, 10 Dec: "i want the most optimal camera angles for each individual animation"): a thing whose
     model the mod has plays every move on that model, each from its own best angle; creatures with no thing here
     get one under Mobs. */
  const models = useMapModels((s) => s.list);
  const all = [...THINGS, ...extraThings(THINGS, models)];
  const modelOf = (id: string) => modelOfThing(id, models) ?? modelOfExtra(id, models);
  const thing = all.find((t) => t.id === st.thing) ?? THINGS[0]!;
  const map = thing.map ? MAPS[thing.map] : undefined;
  const model = modelOf(thing.id);
  const tint = thing.colour ?? modTint;
  const partner = partnerOf(thing.id);
  const things = all.filter((t) => t.kind === st.kind || t.id === partner);
  return (
    <>
      {/* line 7: the rows above (kinds of the project, things of the kind, the picked one centred) */}
      <div data-animmap-head="" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ color: DIM, font: `700 11px ${SANS}`, letterSpacing: ".08em", textTransform: "uppercase" }}>Animation map</span>
        <span style={{ flex: 1 }} />
        {/* 🎞 ANIMMAP2: three places, one press each: in the page (Dock), over the screen (Float), on the board (Board). */}
        {([
          ["dock", "Dock", PanelBottom, "Put it back in the mod's page", !st.float && !st.board && !inPanel, () => { setMapInPanel(false); st.set({ float: false, board: false }); }],
          ["float", "Float", PictureInPicture2, "Float it over the screen (the sandbox) as an interface", st.float && !inPanel, () => { setMapInPanel(false); if (st.board) liftOff(); else st.set({ float: true }); }],
          ["board", st.board ? "Off board" : "Board", st.board ? PinOff : Pin, st.board ? "Lift it off the board: it floats" : "Put it on the board: it stands on the board's surface and scrolls with it", st.board, () => { setMapInPanel(false); if (st.board) liftOff(); else putOnBoard(); }],
          /* 🐂 BULLMAP: the fourth place, the C-Panel, one animation at a time */
          ["panel", "C-Panel", PanelLeft, "Put it in the C-Panel (the coordinator panel): one animation at a time", inPanel, putInPanel],
        ] as const).map(([id, label, I, title, here, go]) => (id === "dock" && here) || (id === "float" && here) || (id === "panel" && here) ? null : (
          <button key={id} type="button" data-animmap-float={id === "float" || (id === "dock" && st.float) ? "" : undefined} data-animmap-place={id} aria-pressed={here} onClick={go} {...down} title={title}
            style={{ ...press, display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.06)", color: INK, font: `700 12px ${SANS}` }}>
            <I size={13} />{label}
          </button>
        ))}
      </div>
      <Row data="kinds">
        {KINDS.map((k) => <Chip key={k.id} data={`kind:${k.id}`} on={st.kind === k.id} tint={tint} onClick={() => { const first = THINGS.find((t) => t.kind === k.id); st.set({ kind: k.id, thing: first?.id ?? st.thing }); }}>{k.label}</Chip>)}
      </Row>
      <Row data="things" centre>
        {things.map((t) => (
          <Chip key={t.id} data={`thing:${t.id}`} on={t.id === thing.id} lit={t.id === partner} big={t.id === thing.id} tint={t.colour ?? tint} onClick={() => st.set({ thing: t.id })}>
            {t.label}{t.map || modelOf(t.id) ? "" : " · no map yet"}
          </Chip>
        ))}
      </Row>
      {map ? <TheMap key={map.id} mapId={map.id} tint={tint} one={one} model={model} /> : model ? null : (
        <div data-animmap-empty={thing.id} style={{ padding: 18, borderRadius: 12, border: `1px dashed ${EDGE}`, color: DIM, font: `600 13px ${SANS}`, textAlign: "center" }}>
          {thing.label} has no animation map yet: its animations are not recorded with their in-betweens.
        </div>
      )}
      {/* 🎞 ANIMCOURSE: the mob walks every move it has, end to end, then lives a day on its home ground. */}
      {model ? <CoursePanel key={model.url} model={model} tint={tint} compact={one} /> : null}
      {model ? <div data-animmap-moves={thing.id}><MovesScreen key={model.url} models={[model]} fixed={model.id} tint={tint} cell={one ? 170 : 200} /></div> : null}
      <QueueBar tint={tint} model={map && model ? { map, model } : null} />
    </>
  );
}

function Row({ data, centre, children }: { data: string; centre?: boolean; children: React.ReactNode }) {
  return <div data-animmap-row={data} style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: centre ? "center" : "flex-start", alignItems: "center" }}>{children}</div>;
}
function Chip({ data, on, lit, big, tint, onClick, children }: { data: string; on: boolean; lit?: boolean; big?: boolean; tint: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" data-animmap-chip={data} aria-pressed={on} data-lit={lit ? "" : undefined} onClick={onClick} {...down}
      style={{ ...press, height: big ? 34 : 26, padding: big ? "0 16px" : "0 10px", borderRadius: 999, border: `1px solid ${on ? tint : lit ? `${tint}88` : EDGE}`, background: on ? `${tint}26` : "rgba(255,255,255,.04)", boxShadow: on || lit ? `0 0 12px ${tint}${on ? "55" : "33"}` : "none", color: on ? INK : lit ? INK : DIM, font: `${big ? 800 : 700} ${big ? 14 : 12}px ${SANS}` }}>
      {children}
    </button>
  );
}

/* ---------- the map of one model ---------- */
/**
 * 🐂 BULLMAP (J, 9 Dec 2026: "the animation map should be vertical and if we fit it in the c panel its fine to only
 * show one at a time"): one column that scrolls down. Every animation is a section: its orb and line at the head, its
 * chain under it, each step's branches under that step. In the C-Panel (`one`) only the picked animation shows, with
 * previous / next to step through them.
 */
/* 🏠 HOMEHUB3: `model` = the creature's own model when the mod has it: each step of a chain then plays on it. */
function TheMap({ mapId, tint, one = false, model = null }: { mapId: string; tint: string; one?: boolean; model?: MapModel | null }) {
  const st = useAnimMap();
  const map = MAPS[mapId]!;
  const anims = orderedAnims(map, st.order[mapId]);
  const added = st.added[mapId] ?? [];
  const links = allLinks(map, added, st.overrides[mapId] ?? {});
  /* 🎞 ANIMMAP2 job 4: J drags a new line from a step's dot to another animation (its orb) or one of its steps. */
  const [line, setLine] = React.useState<{ from: string; x0: number; y0: number; x: number; y: number } | null>(null);
  const startLine = (from: string, e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    setLine({ from, x0, y0, x: e.clientX, y: e.clientY });
    const move = (ev: PointerEvent) => setLine((l) => (l ? { ...l, x: ev.clientX, y: ev.clientY } : l));
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      setLine(null);
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-animmap-orb],[data-animmap-step],[data-animmap-branch-box],[data-animmap-branch-orb]");
      const to = el?.dataset.animmapOrb ?? el?.dataset.animmapStep ?? el?.dataset.animmapBranchBox ?? el?.dataset.animmapBranchOrb;
      if (!to) return;
      const next = drawLink(map, useAnimMap.getState().added[mapId] ?? [], from, to);
      if (next) { const s = useAnimMap.getState(); s.set({ added: { ...s.added, [mapId]: next } }); }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const picked = anims.find((a) => a.id === st.anim[mapId]) ?? anims.find((a) => !a.universal && a.chain.length) ?? anims[0]!;
  const sections = React.useRef<Record<string, HTMLElement | null>>({});
  const pick = (id: string, scroll = false) => {
    st.set({ anim: { ...st.anim, [mapId]: id } });
    if (scroll && !one) requestAnimationFrame(() => sections.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  };
  /* 🏠 HOMEHUB2: the first-person frame shows the step the pointer was last on (the first one with a take until then). */
  const [fpAt, setFpAt] = React.useState<string | null>(null);
  const dragId = React.useRef<string | null>(null);
  const onDrop = (before: string | null) => { const id = dragId.current; dragId.current = null; if (id && id !== before) st.set({ order: { ...st.order, [mapId]: moveBefore(anims.map((a) => a.id), id, before) } }); };
  const flip = (k: string, t: Relation) => st.set({ overrides: { ...st.overrides, [mapId]: { ...(st.overrides[mapId] ?? {}), [k]: nextRelation(t) } } });
  const at = Math.max(0, anims.findIndex((a) => a.id === picked.id));
  const shown = one ? [picked] : anims;
  const section = (a: Anim) => {
    const on = a.id === picked.id;
    const branches = branchesOf(map, a, links);
    return (
      <section key={a.id} ref={(el) => { sections.current[a.id] = el; }} data-animmap-section={a.id} data-on={on ? "" : undefined}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.stopPropagation(); onDrop(a.id); }}
        style={{ display: "flex", flexDirection: "column", gap: 0, padding: a.chain.length ? "8px 8px 10px" : "4px 8px", borderRadius: 14, border: `1px solid ${on ? `${tint}88` : EDGE}`, boxShadow: on ? `0 0 16px ${tint}26` : "none", background: on ? "rgba(0,0,0,.25)" : "rgba(0,0,0,.12)" }}>
        <AnimHead a={a} on={on} tint={tint} onPick={() => pick(a.id)} onDrag={() => { dragId.current = a.id; }}
          onQueue={a.chain.length ? () => st.set({ queue: [...st.queue, ...queueAnim(a, st.variant, DURATIONS)] }) : undefined} />
        {on ? (() => {
          const clipOf = (n: ChainNode) => { const vs = n.variants ?? []; return vs[Math.min(st.variant[n.id] ?? 0, Math.max(0, vs.length - 1))]?.clip ?? n.clip; };
          const withTake = a.chain.filter((n) => takeOf(clipOf(n)));
          const n = withTake.find((x) => x.id === fpAt) ?? withTake[0];
          const clip = n ? clipOf(n) : undefined;
          return n && clip ? <div data-animmap-fp={n.id} style={{ display: "flex", justifyContent: "center", padding: "8px 0 2px" }}><FpFrame clip={clip} tint={tint} w={one ? 240 : 288} /></div> : null;
        })() : null}
        {a.chain.length ? (
          <div data-animmap-chain={a.id} style={{ display: "flex", flexDirection: "column", alignItems: "stretch", paddingLeft: 22 }}>
            {a.chain.map((n) => {
              const mine = branches.filter((b) => anchorOf(a, b.fromNode) === n.id);
              const row = (b: (typeof mine)[number]) => (
                <Branch key={linkKey(b.link)} b={b} tint={tint} onFlip={() => flip(linkKey(b.link), b.link.type)} onPick={() => pick(b.target.id, true)}
                  onQueue={() => b.targetNode && st.set({ queue: [...st.queue, queueItem(b.target, b.targetNode, st.variant[b.targetNode.id] ?? 0, DURATIONS)] })} />
              );
              return (
                <React.Fragment key={n.id}>
                  <Joint tint={tint} />
                  <div style={{ display: "contents" }} onPointerOver={() => { if (on && fpAt !== n.id) setFpAt(n.id); }}><Step anim={a} node={n} tint={tint} mapId={mapId} onLine={startLine} model={model} /></div>
                  {mine.length ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, margin: "4px 0 0 14px", paddingLeft: 8, borderLeft: `1px dashed ${tint}44` }}>
                      <span data-animmap-branches={`in:${n.id}`} style={{ display: "contents" }}>{mine.filter((b) => b.incoming).map(row)}</span>
                      <span data-animmap-branches={n.id} style={{ display: "contents" }}>{mine.filter((b) => !b.incoming).map(row)}</span>
                    </div>
                  ) : null}
                </React.Fragment>
              );
            })}
          </div>
        ) : null}
      </section>
    );
  };
  return (
    <div data-animmap-map={mapId} data-animmap-layout={one ? "one" : "column"} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {one ? (
        <div data-animmap-stepper="" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {([-1, 1] as const).map((dir) => (
            <button key={dir} type="button" data-animmap-step-anim={dir < 0 ? "prev" : "next"} disabled={anims.length < 2} onClick={() => pick(anims[cycle(at, anims.length, dir)]!.id)} {...down}
              title={dir < 0 ? `Previous: ${anims[cycle(at, anims.length, -1)]!.label}` : `Next: ${anims[cycle(at, anims.length, 1)]!.label}`}
              style={{ ...press, order: dir < 0 ? 0 : 2, display: "grid", placeItems: "center", width: 30, height: 30, flex: "none", borderRadius: 999, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.06)", color: INK }}>
              {dir < 0 ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
            </button>
          ))}
          <span data-animmap-one={picked.id} style={{ order: 1, flex: 1, textAlign: "center", color: DIM, font: `700 11px ${SANS}` }}>{at + 1} of {anims.length}</span>
        </div>
      ) : null}
      <div data-animmap-orbs="" onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(null)} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {shown.map(section)}
      </div>
      <Key />
      {line && typeof document !== "undefined" ? createPortal(
        <svg data-animmap-drawing={line.from} aria-hidden style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 2147483600 }}>
          <line x1={line.x0} y1={line.y0} x2={line.x} y2={line.y} stroke={tint} strokeWidth={2} strokeLinecap="round" />
          <circle cx={line.x} cy={line.y} r={4} fill={tint} />
        </svg>, document.body) : null}
    </div>
  );
}

/** The head of one animation's section: its orb (press to pick, drag to reorder), its name and line, + Queue. */
function AnimHead({ a, on, tint, onPick, onDrag, onQueue }: { a: Anim; on: boolean; tint: string; onPick: () => void; onDrag: () => void; onQueue?: () => void }) {
  const made = a.chain.length > 0;
  return (
    <div data-animmap-picked={on ? a.id : undefined} style={{ display: "flex", alignItems: "center", gap: 10, opacity: made ? 1 : 0.5 }}>
      <button type="button" draggable data-animmap-orb={a.id} data-universal={a.universal ? "" : undefined} aria-pressed={on} title={`${a.label}${a.explain ? `: ${a.explain}` : ""}${made ? "" : " (not made yet)"}`}
        onClick={onPick} onDragStart={onDrag} {...down}
        style={{ ...press, position: "relative", display: "grid", placeItems: "center", flex: "none", width: a.universal ? 34 : 40, height: a.universal ? 34 : 40, padding: 0, borderRadius: 999, border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}2a` : "rgba(255,255,255,.04)", boxShadow: on ? `0 0 14px ${tint}66` : "none" }}>
        <IconOf icon={a.icon} size={a.universal ? 15 : 18} colour={on ? INK : a.universal ? DIM : tint} />
        {a.fp ? <Eye size={11} aria-label="first person" style={{ position: "absolute", top: -2, right: -2, color: tint }} /> : null}
      </button>
      <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, flex: 1 }}>
        <span style={{ color: on ? INK : made ? INK : DIM, font: `800 ${made ? 14 : 12}px ${SANS}` }}>{a.label}</span>
        {made || a.explain ? <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{a.explain ?? (a.universal ? "A universal motion: the same icon on every model." : "")}{made ? "" : " Not made yet."}</span> : <span style={{ color: DIM, font: `500 11px ${SANS}` }}>Not made yet.</span>}
      </span>
      {onQueue ? (
        <button type="button" data-animmap-queue-anim={a.id} title="Add the whole chain to the queue" onClick={onQueue} {...down}
          style={{ ...press, flex: "none", height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.06)", color: INK, font: `700 12px ${SANS}` }}>+ Queue</button>
      ) : null}
    </div>
  );
}

const Joint = ({ tint, short }: { tint: string; short?: boolean }) => <span aria-hidden style={{ width: 2, height: short ? 10 : 18, background: `${tint}99`, borderRadius: 1 }} />;

/** One box of the chain; a step with variations is a vertical stack you cycle (the middle one plays, the others fade). */
function Step({ anim, node, tint, mapId, onLine, model = null }: { anim: Anim; node: ChainNode; tint: string; mapId: string; onLine: (from: string, e: React.PointerEvent) => void; model?: MapModel | null }) {
  const st = useAnimMap();
  const vs = node.variants ?? [];
  const v = Math.min(st.variant[node.id] ?? 0, Math.max(0, vs.length - 1));
  const setV = (dir: number) => st.set({ variant: { ...st.variant, [node.id]: cycle(v, vs.length, dir) } });
  const clip = vs[v]?.clip ?? node.clip;
  const queue = () => st.set({ queue: [...st.queue, queueItem(anim, node, v, DURATIONS)] });
  const roleWord = node.role === "enter" ? "begins" : node.role === "leave" ? "ends" : node.role === "loop" ? "loop" : "";
  const card = (
    <div data-animmap-step={node.id} data-role={node.role} data-variant={vs.length ? v : undefined} data-guessed={node.guessed ? "" : undefined}
      style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, border: `1px ${node.guessed ? "dashed" : "solid"} ${tint}77`, background: "rgba(0,0,0,.3)", width: "100%", maxWidth: 380, boxSizing: "border-box" }}>
      <span data-animmap-handle={node.id} title="Drag a line from here to another animation (or one of its steps): it follows this one" onPointerDown={(e) => onLine(node.id, e)}
        style={{ position: "absolute", right: -6, top: "50%", width: 11, height: 11, marginTop: -6, borderRadius: 999, border: `2px solid ${tint}`, background: "rgba(10,8,26,1)", cursor: "crosshair", touchAction: "none" }} />
      <button type="button" data-animmap-step-queue={node.id} onClick={queue} title="Add to the queue" {...down} style={{ ...press, padding: 0, border: "none", background: "transparent", borderRadius: 8, overflow: "hidden" }}>
        {/* 🏠 HOMEHUB3: the step plays on the creature's own model, from that move's best angle with the camera locked
            to the body; a step the model has no move for (or a thing with no model) keeps its flat drawing. */}
        {model ? <LockedView id={`step:${node.id}`} url={model.url} wants={[vs[v]?.id ?? "", node.id, anim.id]} strict w={132} h={92} drag={false} tint={tint} radius={8} label={`${vs[v]?.label ?? node.label}, on ${model.name}`}
          fallback={<Puppet clip={clip} tint={tint} role={node.role} model={node.model} />} /> : <Puppet clip={clip} tint={tint} role={node.role} model={node.model} />}
      </button>
      <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: 1 }}>
        <span style={{ color: DIM, font: `700 10px ${SANS}`, letterSpacing: ".08em", textTransform: "uppercase" }}>{roleWord}{node.guessed ? " · guessed" : ""}</span>
        <span style={{ color: INK, font: `700 13px ${SANS}` }}>{vs[v]?.label ?? node.label}</span>
        {vs.length ? <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{node.label} · {v + 1} of {vs.length}</span> : null}
        {clip ? <a href={fpHref(clip.file, clip.take)} data-animmap-lab={clip.file} style={{ color: tint, font: `600 11px ${SANS}`, textDecoration: "none" }}>Open in the lab</a> : null}
      </span>
    </div>
  );
  if (vs.length < 2) return card;
  const faded = (dir: number) => (
    <button type="button" data-animmap-cycle={`${node.id}:${dir}`} onClick={() => setV(dir)} {...down} title={dir < 0 ? "Previous variation" : "Next variation"}
      style={{ ...press, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "90%", maxWidth: 340, height: 24, borderRadius: 9, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.2)", color: DIM, opacity: 0.55, font: `600 11px ${SANS}` }}>
      {dir < 0 ? <ChevronUp size={12} /> : <ChevronDown size={12} />}{vs[cycle(v, vs.length, dir)]!.label}
    </button>
  );
  return (
    <div data-animmap-stack={node.id} onWheel={(e) => { if (Math.abs(e.deltaY) > 4) setV(e.deltaY > 0 ? 1 : -1); }} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, width: "100%", maxWidth: 380 }}>
      {faded(-1)}{card}{faded(1)}
    </div>
  );
}

/** A branch to another animation: line (its relation) → box (the step it reaches) → line → circle (that animation). */
function Branch({ b, tint, onFlip, onPick, onQueue }: { b: ReturnType<typeof branchesOf>[number]; tint: string; onFlip: () => void; onPick: () => void; onQueue: () => void }) {
  const r = relationOf(b.link.type);
  const line = (w: number) => (
    <svg width={w} height={14} aria-hidden style={{ flex: "none", overflow: "visible" }}>
      <line x1={0} y1={7} x2={w} y2={7} stroke={tint} strokeOpacity={r.fade} strokeWidth={r.width} strokeDasharray={r.dash} />
      {r.id === "variant" ? <line x1={0} y1={11} x2={w} y2={11} stroke={tint} strokeOpacity={r.fade * 0.6} strokeWidth={1} strokeDasharray={r.dash} /> : null}
      {r.id === "never" ? <line x1={w / 2 - 4} y1={2} x2={w / 2 + 4} y2={12} stroke="#ff6b7a" strokeWidth={1.4} /> : null}
    </svg>
  );
  return (
    <span data-animmap-branch={linkKey(b.link)} data-relation={b.link.type} data-guessed={b.link.guessed ? "" : undefined} style={{ display: "flex", flexDirection: b.incoming ? "row-reverse" : "row", alignItems: "center", opacity: r.id === "never" ? 0.6 : 1 }}>
      <button type="button" data-animmap-line={linkKey(b.link)} onClick={onFlip} title={`${r.label}${b.link.guessed ? " (guessed)" : ""}. Press to change it`} aria-label={`${r.label}${b.link.guessed ? " (guessed)" : ""}. Press to change it`} style={{ ...press, display: "flex", alignItems: "center", padding: "6px 0", border: "none", background: "transparent", position: "relative" }}>
        {line(34)}{b.link.guessed ? <span style={{ position: "absolute", top: -4, left: 13, color: DIM, font: `700 9px ${SANS}` }}>?</span> : null}
      </button>
      <button type="button" data-animmap-branch-box={b.targetNode?.id ?? b.target.id} onClick={onQueue} title="Add to the queue" {...down}
        style={{ ...press, maxWidth: 140, padding: "5px 9px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.3)", color: INK, font: `600 11px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {b.targetNode?.label ?? b.target.label}
      </button>
      {line(18)}
      <button type="button" data-animmap-branch-orb={b.target.id} onClick={onPick} title={`Open ${b.target.label}`} aria-label={`Open ${b.target.label}`} {...down}
        style={{ ...press, display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 999, border: `1px solid ${tint}88`, background: "rgba(255,255,255,.04)" }}>
        <IconOf icon={b.target.icon} size={13} colour={tint} />
      </button>
    </span>
  );
}

/** A small key, not a legend wall. */
function Key() {
  return (
    <div data-animmap-key="" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, color: DIM, font: `600 10px ${SANS}` }}>
      {RELATIONS.map((r) => (
        <span key={r.id} style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <svg width={22} height={8} aria-hidden><line x1={0} y1={4} x2={22} y2={4} stroke={DIM} strokeOpacity={r.fade} strokeWidth={r.width} strokeDasharray={r.dash} /></svg>{r.label}
        </span>
      ))}
      <span>? guessed</span>
    </div>
  );
}

/* ---------- line 5 + 6: the queue and its sound track ---------- */
function QueueBar({ tint, model = null }: { tint: string; /** 🏠 HOMEHUB3: the picked thing's map and model: its own steps play on the model here too. */ model?: { map: AnimMapData; model: MapModel } | null }) {
  const st = useAnimMap();
  const q = st.queue;
  const [t, setT] = React.useState<number | null>(null);
  const track = soundTrack(q, st.edits);
  React.useEffect(() => {
    if (t == null) return;
    let raf = 0; const t0 = performance.now() - t * 1000;
    const tick = (now: number) => { const nt = (now - t0) / 1000; if (nt >= track.total) { setT(null); return; } setT(nt); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t == null, track.total]);
  const now = t == null ? null : playingAt(q, t);
  const playing = now && now.index >= 0 ? q[now.index]! : null;
  const dragKey = React.useRef<string | null>(null);
  const reorder = (before: string) => { const k = dragKey.current; dragKey.current = null; if (!k || k === before) return; const order = moveBefore(q.map((x) => x.key), k, before); st.set({ queue: order.map((key) => q.find((x) => x.key === key)!) }); };
  return (
    <div data-animmap-queue="" data-count={q.length} data-playing={playing ? playing.key : undefined} style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 40, padding: "4px 6px", borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.28)" }}>
        <button type="button" data-animmap-play="" disabled={!q.length} onClick={() => setT(t == null ? 0 : null)} {...down} title={t == null ? "Play the queue" : "Stop"}
          style={{ ...press, display: "grid", placeItems: "center", width: 30, height: 30, flex: "none", borderRadius: 999, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, opacity: q.length ? 1 : 0.4 }}>
          {t == null ? <Play size={14} /> : <Square size={12} />}
        </button>
        {playing ? <span style={{ flex: "none", borderRadius: 8, overflow: "hidden", border: `1px solid ${tint}66` }}>{(() => {
          const flat = <Puppet clip={playing.clip} tint={tint} role={playing.role ?? "loop"} model={playing.model} w={66} h={46} t={now?.into ?? 0} />;
          const mine = model ? findNode(model.map, playing.node) : null;
          return model && mine?.node ? <LockedView id="queue" url={model.model.url} wants={[mine.node.variants?.[playing.variant]?.id ?? "", playing.node, playing.anim]} strict w={66} h={46} drag={false} tint={tint} radius={0} t={now?.into ?? 0} fallback={flat} /> : flat;
        })()}</span> : null}
        <div data-animmap-queue-items="" style={{ display: "flex", gap: 4, flex: 1, minWidth: 0, overflowX: "auto" }}>
          {q.length ? q.map((x) => (
            <span key={x.key} draggable data-animmap-queued={x.node} data-on={playing?.key === x.key ? "" : undefined} onDragStart={() => { dragKey.current = x.key; }} onDragOver={(e) => e.preventDefault()} onDrop={() => reorder(x.key)}
              style={{ display: "flex", alignItems: "center", gap: 4, flex: "none", height: 26, padding: "0 4px 0 9px", borderRadius: 7, border: `1px solid ${playing?.key === x.key ? tint : EDGE}`, background: playing?.key === x.key ? `${tint}30` : "rgba(255,255,255,.05)", color: INK, font: `600 11px ${SANS}`, cursor: "grab", whiteSpace: "nowrap" }}>
              {x.label}<span style={{ color: DIM }}>{x.seconds.toFixed(1)}s</span>
              <button type="button" data-animmap-unqueue={x.key} onClick={() => st.set({ queue: q.filter((y) => y.key !== x.key) })} title="Take it out" style={{ ...press, display: "grid", placeItems: "center", width: 16, height: 16, padding: 0, border: "none", background: "transparent", color: DIM }}><X size={11} /></button>
            </span>
          )) : <span style={{ color: DIM, font: `500 12px ${SANS}`, paddingLeft: 4 }}>Press a box or + Queue to line animations up here.</span>}
        </div>
        {q.length ? (
          <a href={labQueueHref()} data-animmap-on-model="" title="Play this queue on the 3D model in the sandbox (the held-item view: the real arm, lantern and ring), with its sounds" {...down}
            style={{ ...press, display: "flex", alignItems: "center", gap: 5, flex: "none", height: 26, padding: "0 9px", borderRadius: 8, border: `1px solid ${tint}88`, background: `${tint}18`, color: INK, font: `700 11px ${SANS}`, textDecoration: "none" }}>
            <Box size={12} />On the model
          </a>
        ) : null}
        {q.length ? <button type="button" data-animmap-clear="" onClick={() => { setT(null); st.set({ queue: [], edits: {} }); }} title="Empty the queue" style={{ ...press, display: "grid", placeItems: "center", width: 26, height: 26, flex: "none", border: "none", background: "transparent", color: DIM }}><Trash2 size={13} /></button> : null}
      </div>
      {q.length ? <SoundTrack queue={q} t={t} tint={tint} /> : null}
    </div>
  );
}
