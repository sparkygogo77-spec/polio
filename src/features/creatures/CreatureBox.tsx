"use client";
/**
 * 🕷 SPIDERBOX: the creature sandbox's controls (J, 29 Nov 2026: "access one asset the spider and trigger all of its
 * types of movements and modes and activate status' and have it move live in a box … put two models in the same sandbox
 * and see how they react or even force them to not be able to see eachother, as well as being able to put myself in and
 * play with them and damage them").
 *
 * One list of controls (moves, do now, mood, status, situations, two creatures, you, speed), drawn in one of four
 * layouts (the picture round's four options): a side rail, a game hotbar, tabs on one slim line, or a card per creature.
 * Opens from Play's Esc menu (Creatures) and fills the same box.
 */
import * as React from "react";
import {
  ArrowDownToLine, ArrowUpFromLine, Brain, Crosshair, EyeOff, Eye, Flame, Footprints, Gauge, Heart, HeartCrack, MoveUp, Pause, Play,
  Rabbit, Ruler, Skull, Snail, Sun, Bird, Hand, Trash2, Bug, Spline, Swords, Target, User, UserMinus, Users, Wind, X, Zap, type LucideIcon,
} from "lucide-react";
import { COURSES } from "./courses";
import { modelUrl, useModelFolders } from "@/features/agents/coordpanel/files/data";
import { act, addSecond, setEnemies, setCourse, situation, spawn, world, enter, roomCourse, BLOCKS, SLOTS, type Course, type Creature, type Gait, type Mood, type World } from "./brain";
import type { CreatureStage } from "./CreatureStage";
import { cave } from "./cave";
import { SizePanel, applyKept } from "./SizePanel";
import { roundOf, sameRect, workspaceBox, type Rect, type Round } from "./room";
import { takesOf } from "@/features/playtest/takes";

export type Layout = "rail" | "icons" | "tabs" | "cards";
export const LAYOUTS: { id: Layout; label: string }[] = [
  { id: "rail", label: "Side rail" }, { id: "icons", label: "Icon column" }, { id: "tabs", label: "Tabs" }, { id: "cards", label: "Creature cards" },
];
const KEEP = "polio.creatures.layout.v1";
const SHUT = "polio.creatures.panel-shut.v1";
const SEED = "polio.creatures.cave-seed.v1";
function readSeed(): number { try { const v = Number(localStorage.getItem(SEED)); if (Number.isInteger(v) && v > 0) return v; } catch { /* private window */ } return 1; }
const PANEL = "rgba(10,6,20,.84)";
const EDGE = "1px solid rgba(255,255,255,.2)";
const MOOD: Record<Mood, string> = { calm: "#5dffa8", hunting: "#ffb24d", enraged: "#ff4d4d" };

type Item = { id: string; label: string; icon: LucideIcon; tint: string; on?: boolean; press: () => void; hint: string };
type Group = { id: string; title: string; icon: LucideIcon; items: Item[]; per?: boolean };

function readLayout(): Layout { try { const v = localStorage.getItem(KEEP); if (v && LAYOUTS.some((l) => l.id === v)) return v as Layout; } catch { /* private window */ } return "rail"; }

/** Where the room was opened from: the Lanterns page's "in its scene" (it adds its own model), Play on a take, or neither. */
type From = { kind: "hub"; name: string; url: string } | { kind: "play"; take: string } | null;
function openedFrom(): From {
  const win = window as unknown as { __hubMod?: { sandbox?: () => { name: string; url: string } | null }; __playtest?: { take?: { name: string } | null } };
  const sb = win.__hubMod?.sandbox?.();
  if (sb) return { kind: "hub", name: sb.name, url: sb.url };
  const take = win.__playtest?.take?.name;
  return take ? { kind: "play", take } : null;
}

/**
 * 🕳 SIMROOM: the room lives in the workspace only (J, 1 Dec: "never takeover the whole page and coordinator panel").
 * Whatever full-window layer it is opened in is held to the workspace's box (above the coordinator console), so the
 * C-Panel and the console stay seen and usable. Only × closes it (J, 1 Dec ~19:30: "esc shouldn't close out my
 * workspace"): Esc steps out of first person, Mark up and the like, one level a press, never out of the room.
 */
function useDock(root: React.RefObject<HTMLDivElement | null>) {
  React.useEffect(() => {
    let layer: HTMLElement | null = null;
    for (let el = root.current?.parentElement ?? null; el && el !== document.body; el = el.parentElement) {
      if (getComputedStyle(el).position === "fixed") { layer = el; break; }
    }
    /* Play already sits in the workspace's box and keeps it there itself. */
    if (layer?.hasAttribute("data-playtest")) layer = null;
    const was = layer?.style.cssText ?? "";
    let last: Rect | null = null;
    const fit = () => {
      if (!layer) return;
      const b = workspaceBox();
      if (last && sameRect(last, b)) return;
      last = b;
      Object.assign(layer.style, { inset: "auto", left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, zIndex: "47", overflow: "hidden" });
      layer.setAttribute("data-creatures-docked", "");
    };
    fit();
    const t = window.setInterval(fit, 150);
    window.addEventListener("resize", fit);
    /* Esc is not "leave": Home closes on it (and swaps on 1-9, the room's hotbar), so while the room is open those
       keys stop at the document, before Home's window listener. Mark up and the game listen earlier (window capture),
       so Esc still backs out of Mark up, one level a press. */
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" || /^[1-9]$/.test(e.key)) e.stopPropagation(); };
    document.addEventListener("keydown", esc);
    return () => {
      window.clearInterval(t); window.removeEventListener("resize", fit); document.removeEventListener("keydown", esc);
      if (layer) { layer.style.cssText = was; layer.removeAttribute("data-creatures-docked"); }
    };
  }, [root]);
}

export function CreatureBox({ onClose, layout: forced, round: given }: { onClose: () => void; layout?: Layout; /** 🕳 SIMROOM: only these models (a round's takes) in the room. */ round?: Round | null }) {
  const root = React.useRef<HTMLDivElement>(null);
  useDock(root);
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<CreatureStage | null>(null);
  /* 🕳 SIMROOM: the big generated cave is where the room opens (J: "give me a big generated cave"); its seed is kept. */
  const [w] = React.useState<World>(() => { const seed = readSeed(); return world(Date.now() % 100000, cave(seed)); });
  const [busy, setBusy] = React.useState("");
  const [seedText, setSeedText] = React.useState(() => String(w.course.seed ?? readSeed()));
  /** The models put in this room (so a new course or a new cave takes them along). */
  const inRoom = React.useRef<{ name: string; url: string }[]>([]);
  /* ♊ NEONFIX: guards a course's put-back loop: each course switch (and the room closing) takes a new number, and a
     put-in from an older one stops at its next await instead of adding its models to the wrong course or a closed room. */
  const courseGen = React.useRef(0);
  const putIn = React.useCallback(async (m: { name: string; url: string }, keep = true, gen?: number) => {
    const st = stage.current; if (!st) return;
    const stale = () => stage.current !== st || (gen !== undefined && gen !== courseGen.current);
    if (stale()) return;
    setBusy(`loading ${m.name}…`);
    try { await st.addModel(m.url, m.name, stale); if (stale()) return; if (keep) inRoom.current.push(m); setBusy(""); } catch { if (stale()) return; setBusy(`${m.name} did not load`); }
    tick();
  }, []);
  /** Another course: drawn at once and the room's models put back in it. */
  const goCourse = React.useCallback((k: Course) => {
    const gen = ++courseGen.current;
    setCourse(w, k);
    stage.current?.rebuild();
    if (k.seed) { try { localStorage.setItem(SEED, String(k.seed)); } catch { /* fine */ } setSeedText(String(k.seed)); }
    void (async () => { for (const m of [...inRoom.current]) { if (gen !== courseGen.current) return; await putIn(m, false, gen); } })();
    tick();
  }, [w, putIn]);
  const [layout, setLayoutState] = React.useState<Layout>(() => forced ?? readLayout());
  const [sel, setSel] = React.useState(0);
  const [tab, setTab] = React.useState("moves");
  /* 🕳 SIMROOM: the control panel folds away (J: "keep the existing control panel … as a collapsible pane"). */
  const [shut, setShutState] = React.useState(() => { try { return localStorage.getItem(SHUT) === "1"; } catch { return false; } });
  const setShut = (v: boolean) => { setShutState(v); try { localStorage.setItem(SHUT, v ? "1" : "0"); } catch { /* fine */ } };
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  const setLayout = (l: Layout) => { setLayoutState(l); try { localStorage.setItem(KEEP, l); } catch { /* fine */ } };

  React.useEffect(() => {
    let st: CreatureStage | null = null, gone = false;
    void import("./CreatureStage").then(({ CreatureStage }) => {
      if (gone || !host.current) return;
      st = new CreatureStage(host.current, w); stage.current = st;
      /* 🎬 SIMSTUDIO (J, 1 Dec ~20:10: "still waiting to be able to use MY spider model"): the spider wears his look (r3_1,
         his recolour, every move: 🕷 SPIDERHUNT's spider_clips.glb) from the start; live legs only when the Helper is off. */
      void st.setLook("clips").then(() => tick());
      (window as unknown as { __creatures?: { stage: CreatureStage; world: World } }).__creatures = { stage: st, world: w };
    });
    /* Kept sizes go back on whatever came into the room (a spider dropped in, a model loaded). */
    const t = window.setInterval(() => { applyKept(w, stage.current); tick(); }, 150);
    return () => { gone = true; courseGen.current += 1; window.clearInterval(t); st?.dispose(); stage.current = null; delete (window as unknown as { __creatures?: unknown }).__creatures; };
  }, [w]);

  const c: Creature | null = w.creatures[Math.min(sel, w.creatures.length - 1)] ?? null;
  const groups = groupsFor(w, c, stage, () => tick(), setSel);
  const fp = !!stage.current?.firstPerson;
  /* Any .glb in your Lanterns library can be dropped into the course (J: "testing structures for every model"). */
  const lib = useModelFolders(true);
  const project = React.useMemo(() => lib.list?.projects?.find((p) => p.id === "lanterns") ?? lib.list?.projects?.[0] ?? null, [lib.list]);
  /* 🕳 SIMROOM round-only (J: "generate only whats in a round so i dont have to have everything with these old model
     boxes"): opened on a take, the room holds that take's round and nothing else; the library stays out. */
  const [from] = React.useState<From>(() => (given || typeof window === "undefined" ? null : openedFrom()));
  const round = React.useMemo<Round | null>(() => {
    if (given) return given;
    if (from?.kind === "hub") return { name: from.name, models: [{ name: from.name, url: from.url }] };
    if (from?.kind === "play" && project) return roundOf(takesOf(project.groups.flatMap((g) => g.models)), from.take, (p) => modelUrl(project.id, p));
    return null;
  }, [given, from, project]);
  const models = React.useMemo(() => {
    if (round) return round.models;
    if (!project) return [] as { name: string; url: string }[];
    return project.groups.flatMap((g) => g.models).filter((m) => m.ext === "glb").map((m) => ({ name: m.name, url: modelUrl(project.id, m.path) }));
  }, [project, round]);
  /* The round goes in once the room is up: the stock spider out, the round's takes in (the Lanterns page adds its own). */
  const placed = React.useRef(false);
  /* Gone only when the room closes: the round settling (the library arriving) must not stop a put-in half way. */
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  React.useEffect(() => {
    if (!round || placed.current) return;
    let tries = 0;
    const put = async () => {
      const st = stage.current;
      if (!st) { if (alive.current && tries++ < 100) window.setTimeout(() => void put(), 100); return; }
      if (placed.current) return;
      placed.current = true;
      w.creatures.length = 0; setSel(0); tick();
      if (from?.kind === "hub") {
        /* The Lanterns page sets its course and adds its model; then the room moves it all into the cave. */
        inRoom.current = [{ name: from.name, url: from.url }];
        for (let i = 0; i < 200 && alive.current && !st.models.length; i++) await new Promise((ok) => window.setTimeout(ok, 100));
        if (alive.current && !w.course.lamps) goCourse(cave(readSeed()));
        return;
      }
      for (const m of round.models) { if (!alive.current) return; await putIn(m); }
    };
    void put();
  }, [round, from, w, putIn, goCourse]);
  const drop = (
    <span className="inline-flex items-center gap-1" style={{ pointerEvents: "auto" }}>
      {round ? <span data-creatures-round={round.name} title={`Only this round's models are in the room: ${round.models.map((m) => m.name).join(", ")}`}
        style={{ height: 20, lineHeight: "20px", padding: "0 7px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: "1px solid rgba(255,207,93,.6)", background: "rgba(255,207,93,.16)" }}>Round: {round.name} · {round.models.length}</span> : null}
      <select data-creatures-model="" value="" title={round ? "Put one of this round's models in again" : "Drop any model from your library into this course, to test it there"} disabled={!models.length}
        onChange={(e) => { const m = models.find((x) => x.url === e.target.value); if (m) void putIn(m); }}
        style={{ height: 20, maxWidth: 130, borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: "rgba(93,228,255,.15)", padding: "0 4px" }}>
        <option value="" style={{ background: "#120c1e" }}>{models.length ? (round ? "+ Round model…" : "+ Model…") : "Models (Helper off)"}</option>
        {models.map((m) => <option key={m.url} value={m.url} style={{ background: "#120c1e" }}>{m.name}</option>)}
      </select>
      {stage.current?.models.length ? <button type="button" data-creatures-models-clear="" title="Take the dropped models out" className="tactile" onClick={() => { stage.current?.clearModels(); inRoom.current = []; tick(); }}
        style={{ height: 20, padding: "0 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: "rgba(255,255,255,.07)" }}>× {stage.current.models.length}</button> : null}
      {busy ? <span style={{ fontSize: 10.5, color: "#ffcf5d" }}>{busy}</span> : null}
    </span>
  );
  const speed = (
    <label data-creatures-speed="" className="inline-flex items-center gap-1" title="How fast the whole world runs" style={{ fontSize: 11, color: "#fff" }}>
      <Gauge style={{ width: 12, height: 12, color: "#5de4ff" }} />
      <input type="range" min={0.1} max={3} step={0.05} value={w.timeScale} onChange={(e) => { w.timeScale = Number(e.target.value); tick(); }} style={{ width: 90 }} />
      <b style={{ width: 34, fontVariantNumeric: "tabular-nums" }}>×{w.timeScale.toFixed(2)}</b>
      <Btn it={{ id: "pause", label: stage.current?.paused ? "Go" : "Pause", icon: stage.current?.paused ? Play : Pause, tint: "#5de4ff", on: !!stage.current?.paused, hint: "Stop the clock (the camera still moves)", press: () => { if (stage.current) stage.current.paused = !stage.current.paused; tick(); } }} small />
    </label>
  );
  /* 🕳 SIMROOM: sliders for the chosen creature or a model in the room, live. */
  const sizes = <SizePanel w={w} stage={stage.current} c={c} redraw={() => tick()} />;
  const top = (
    <div className="flex items-center gap-1" style={{ pointerEvents: "auto" }}>
      <span style={{ fontWeight: 800, fontSize: 12, color: "#fff", marginRight: 4 }}>🕷 Creatures</span>
      <button type="button" data-creatures-panel-toggle="" aria-pressed={!shut} title={shut ? "Show the control panel" : "Fold the control panel away"} className="tactile"
        style={{ height: 20, padding: "0 7px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: shut ? "rgba(255,255,255,.07)" : "rgba(63,182,255,.4)", marginRight: 4 }}
        onClick={() => setShut(!shut)}>{shut ? "Controls ▸" : "Controls ▾"}</button>
      {LAYOUTS.map((l, i) => (
        <button key={l.id} type="button" data-creatures-layout={l.id} aria-pressed={layout === l.id} title={l.label} className="tactile"
          style={{ height: 20, minWidth: 20, borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: layout === l.id ? "rgba(63,182,255,.4)" : "rgba(255,255,255,.07)" }}
          onClick={() => setLayout(l.id)}>{i + 1}</button>
      ))}
      <span style={{ width: 8 }} />
      <select data-creatures-course="" value={w.course.lamps ? "cave" : w.course.id} title={w.course.what} onChange={(e) => { const v = e.target.value; const k = v === "cave" ? cave(Number(seedText) || readSeed()) : courseList().find((x) => x.id === v); if (k) goCourse(k); }}
        style={{ height: 20, borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: "rgba(93,255,168,.18)", padding: "0 4px" }}>
        <option value="cave" style={{ background: "#120c1e" }}>Cave</option>
        {courseList().map((k) => <option key={k.id} value={k.id} style={{ background: "#120c1e" }}>{k.label}</option>)}
      </select>
      {w.course.lamps ? (
        <span className="inline-flex items-center gap-1" style={{ pointerEvents: "auto", marginLeft: 4 }}>
          <input data-creatures-seed="" value={seedText} inputMode="numeric" title="The cave's seed: the same seed always makes the same cave (Enter to build it)" aria-label="Cave seed"
            onChange={(e) => setSeedText(e.target.value.replace(/[^0-9]/g, "").slice(0, 7))}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { const n = Number(seedText); if (n > 0 && n !== w.course.seed) goCourse(cave(n)); } }}
            style={{ height: 20, width: 58, borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: "rgba(255,255,255,.07)", padding: "0 5px" }} />
          <button type="button" data-creatures-newcave="" title="A new cave from a new seed" className="tactile"
            style={{ height: 20, padding: "0 7px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: "rgba(93,255,168,.18)" }}
            onClick={() => goCourse(cave(1 + Math.floor(Math.random() * 999999)))}>New cave</button>
        </span>
      ) : null}
      <span style={{ width: 4 }} />
      {drop}
      <span style={{ width: 4 }} />
      {(["live", "clips"] as const).map((l) => (
        <button key={l} type="button" data-creatures-look={l} aria-pressed={(stage.current?.look ?? "live") === l} className="tactile"
          title={l === "live" ? "Live legs: every foot planted on the surface it walks on" : "🕷 SPIDER's own animation clips on the same brain (from your Lanterns library)"}
          style={{ height: 20, padding: "0 7px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: EDGE, background: (stage.current?.look ?? "live") === l ? "rgba(255,120,90,.35)" : "rgba(255,255,255,.07)" }}
          onClick={() => { void stage.current?.setLook(l).then(() => tick()); tick(); }}>{l === "live" ? "Live legs" : "SPIDER's clips"}</button>
      ))}
      {stage.current?.lookNote ? <span style={{ fontSize: 10.5, color: "#ffcf5d" }}>{stage.current.lookNote}</span> : null}
      <span className="flex-1" />
      {speed}
      <button type="button" data-creatures-close="" title="Back to Play" className="tactile inline-flex items-center justify-center" style={{ height: 22, width: 22, borderRadius: 5, color: "#fff", border: EDGE, background: "rgba(255,255,255,.08)" }} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
    </div>
  );

  return (
    <div ref={root} data-creatures="" data-layout={layout} data-round={round?.name ?? ""} className="absolute inset-0" style={{ fontFamily: "Inter, system-ui, sans-serif", zIndex: 3 }} onPointerDown={(e) => e.stopPropagation()}>
      <div ref={host} className="absolute inset-0" />
      {fp ? <Crosshairs hurt={(w.player?.hurt ?? 0) > 0} /> : null}
      {fp && w.player ? <YouBar w={w} locked={!!stage.current?.locked()} /> : null}
      <div className="pointer-events-none absolute inset-x-2 top-2">{top}</div>
      {!shut && layout === "rail" ? <Rail groups={groups} c={c} w={w} sel={sel} setSel={setSel} sizes={sizes} /> : null}
      {!shut && layout !== "rail" ? <div data-creatures-sizebox="" className="absolute" style={{ right: 8, top: layout === "tabs" ? 120 : layout === "icons" ? 34 : 34, marginRight: layout === "icons" ? 74 : 0, width: 236, padding: 8, borderRadius: 9, background: PANEL, border: EDGE }}>{sizes}</div> : null}
      {!shut && layout === "icons" ? <Icons groups={groups} c={c} w={w} sel={sel} setSel={setSel} /> : null}
      {!shut && layout === "tabs" ? <Tabs groups={groups} c={c} w={w} sel={sel} setSel={setSel} tab={tab} setTab={setTab} /> : null}
      {!shut && layout === "cards" ? <Cards w={w} stage={stage} redraw={() => tick()} /> : null}
      <Log w={w} side={layout === "rail" ? "right" : "left"} low={layout === "cards"} />
      <Creative w={w} stage={stage} redraw={() => tick()} />
    </div>
  );
}

/** Every control, for creature `c` (the "per" groups act on the chosen creature). */
function groupsFor(w: World, c: Creature | null, stage: React.RefObject<CreatureStage | null>, redraw: () => void, setSel: (n: number) => void): Group[] {
  const cc = c as Creature; /* the per-creature items below are only made when there is one */
  const gait = (g: Gait | null, label: string, icon: LucideIcon, hint: string): Item => ({ id: `gait-${g ?? "brain"}`, label, icon, tint: "#5de4ff", on: cc.force === g, hint, press: () => { cc.force = g; redraw(); } });
  const mood = (m: Mood, icon: LucideIcon, hint: string): Item => ({ id: `mood-${m}`, label: m[0]!.toUpperCase() + m.slice(1), icon, tint: MOOD[m], on: cc.mood === m, hint, press: () => { cc.mood = m; redraw(); } });
  const now = (a: Parameters<typeof act>[2], label: string, icon: LucideIcon, hint: string, tint = "#ffcf5d"): Item => ({ id: `act-${a}`, label, icon, tint, hint, press: () => { act(w, cc, a); redraw(); } });
  const fp = !!stage.current?.firstPerson;
  const world = worldGroups(w, stage, redraw, setSel, fp, c);
  if (!c) return world;
  return [
    { id: "moves", title: "Move with", icon: Footprints, per: true, items: [
      gait(null, "Brain", Brain, "Its own choice of move, by mood and distance"),
      gait("walk", "Walk", Footprints, "Patrol pace, 5 blocks/s"), gait("run", "Run", Wind, "11 blocks/s"),
      gait("bound", "Bound", Rabbit, "15 blocks/s, airborne between strides; leaps gaps"), gait("dash", "Dash", Zap, "22 blocks/s bursts: the fastest"),
      gait("creep", "Creep", Snail, "1.6 blocks/s, low"),
    ] },
    { id: "now", title: "Do now", icon: Zap, per: true, items: [
      now("leap", "Leap", MoveUp, "A pounce at the target, a real arc"), now("silk", "Silk drop", Spline, "Down on a line from the ceiling or over a lip"),
      now("drop", "Let go", ArrowDownToLine, "Off the ceiling, feet-down in the air"), now("climb", "Climb", ArrowUpFromLine, "To the nearest wall and up it"),
      now("strike", "Strike", Swords, "Rears and stabs"), now("look", "Look", Eye, "Pauses, head up, looks round"),
    ] },
    { id: "mood", title: "Mood", icon: Flame, per: true, items: [
      mood("calm", Heart, "Patrols, pauses, looks round; ignores you"), mood("hunting", Crosshair, "Stalks the target: creeps close, runs far, strikes"), mood("enraged", Flame, "No pauses, bounds and dashes, leaps at you"),
    ] },
    { id: "status", title: "Status", icon: HeartCrack, per: true, items: [
      now("hurt", "Hurt", HeartCrack, "A 6-point hit: jerks back, may lose a leg", "#ff8a5d"),
      { id: "blind", label: c.blind ? "Blind" : "Sees", icon: c.blind ? EyeOff : Eye, tint: "#c99bff", on: c.blind, hint: "Blind: it sees nothing (it goes for the marker only)", press: () => { c.blind = !c.blind; redraw(); } },
      now("die", "Kill", Skull, "Legs lose pressure, it flips, the brood bursts out", "#ff4d4d"), now("revive", "Revive", Heart, "Back to full health and all legs", "#5dffa8"),
    ] },
    ...world,
  ];
}
function worldGroups(w: World, stage: React.RefObject<CreatureStage | null>, redraw: () => void, setSel: (n: number) => void, fp: boolean, c: Creature | null): Group[] {
  return [
    { id: "where", title: "Situation", icon: Target, items: w.course.spots.map((s) => ({ id: `sit-${s.id}`, label: s.label, icon: Target, tint: "#5dffa8", hint: s.what, press: () => { if (!w.creatures.length) addSecond(w, false); situation(w, s.id, c ?? w.creatures[0]!); redraw(); } })) },
    { id: "two", title: "Two creatures", icon: Users, items: [
      { id: "drop", label: "Drop a spider", icon: Bug, tint: "#e8e0d0", hint: "Another spider in, at the course's start, with its rings and signs (or pick Spider on the bar and right click where you look)", press: () => { const k = w.course, n = w.creatures.length; spawn(w, [k.start[0] + 4 + n * 3, k.start[1], k.start[2]], [0, 1, 0], "spider"); redraw(); } },
      { id: "rival", label: w.creatures.length > 1 ? "Remove rival" : "Add rival", icon: Users, tint: "#ff9a4d", on: w.creatures.length > 1, hint: "A second spider in the box", press: () => { if (w.creatures.length > 1) { w.creatures.length = 1; w.creatures[0]!.enemy = null; setSel(0); } else { if (!w.creatures.length) spawn(w, [...w.course.start], [0, 1, 0], "spider"); addSecond(w, false); } redraw(); } },
      { id: "enemies", label: "Enemies", icon: Swords, tint: "#ff4d4d", on: !!w.creatures[0]?.enemy, hint: "They hunt each other", press: () => { if (w.creatures.length < 2) { if (!w.creatures.length) spawn(w, [...w.course.start], [0, 1, 0], "spider"); addSecond(w, true); } else setEnemies(w, !w.creatures[0]!.enemy); redraw(); } },
      { id: "see", label: w.seeEachOther ? "See each other" : "Can't see", icon: w.seeEachOther ? Eye : EyeOff, tint: "#c99bff", on: !w.seeEachOther, hint: "Off: they cannot see each other at all", press: () => { w.seeEachOther = !w.seeEachOther; redraw(); } },
    ] },
    { id: "you", title: "You", icon: User, items: [
      { id: "me", label: fp ? "Leave" : "Put me in", icon: fp ? UserMinus : User, tint: "#3fb6ff", on: fp, hint: "Play's 1st person: mouse look, WASD, Space, Shift runs, click hits (5)", press: () => { if (!w.player) enter(w); stage.current?.setFirstPerson(!fp); if (fp) w.player = null; redraw(); } },
      { id: "seeme", label: w.seePlayer ? "They see me" : "Hidden", icon: w.seePlayer ? Eye : EyeOff, tint: "#c99bff", on: !w.seePlayer, hint: "Hidden: they cannot see you", press: () => { w.seePlayer = !w.seePlayer; redraw(); } },
    ] },
  ];
}

function Btn({ it, small, big }: { it: Item; small?: boolean; big?: boolean }) {
  const I = it.icon;
  return (
    <button type="button" data-creatures-btn={it.id} aria-pressed={!!it.on} title={it.hint} className="tactile inline-flex items-center gap-1"
      style={{ pointerEvents: "auto", height: big ? 44 : small ? 20 : 24, padding: big ? "0 4px" : "0 7px", flexDirection: big ? "column" : "row", justifyContent: "center", minWidth: big ? 50 : undefined,
        borderRadius: big ? 8 : 5, fontSize: big ? 9.5 : 11, fontWeight: 650, color: "#fff", whiteSpace: "nowrap", border: it.on ? `1px solid ${it.tint}` : EDGE,
        background: it.on ? `${it.tint}40` : "rgba(255,255,255,.07)", boxShadow: it.on ? `0 0 10px ${it.tint}55` : "none" }}
      onClick={it.press}>
      <I style={{ width: big ? 16 : 12, height: big ? 16 : 12, color: it.tint, flex: "none" }} />{it.label}
    </button>
  );
}
function Who({ w, sel, setSel }: { w: World; sel: number; setSel: (n: number) => void }) {
  if (w.creatures.length < 2) return null;
  return (
    <div className="flex gap-1" data-creatures-who="">
      {w.creatures.map((x, i) => <button key={x.id} type="button" data-creatures-pick={x.id} aria-pressed={sel === i} className="tactile" onClick={() => setSel(i)}
        style={{ pointerEvents: "auto", height: 20, padding: "0 7px", borderRadius: 5, fontSize: 11, fontWeight: 700, color: "#fff", border: sel === i ? "1px solid #3fb6ff" : EDGE, background: sel === i ? "rgba(63,182,255,.3)" : "rgba(255,255,255,.07)" }}>{x.name}</button>)}
    </div>
  );
}
/** One creature's live line: what it is doing, mood, health, legs. */
function Live({ c, compact }: { c: Creature | null; compact?: boolean }) {
  if (!c) return <div style={{ color: "#fff", fontSize: 11, opacity: 0.8 }}>No creatures: drop one in from the bar (Spider, 8) or press a situation.</div>;
  const frac = c.hp / c.maxHp;
  return (
    <div data-creatures-live={c.id} data-doing={c.doing} data-mood={c.mood} style={{ color: "#fff", fontSize: 11, lineHeight: "15px" }}>
      <div className="flex items-center gap-1">
        <b>{c.name}</b>
        <span style={{ color: MOOD[c.mood], fontWeight: 700 }}>{c.mood}</span>
        <span className="flex-1" />
        <span style={{ opacity: 0.8, fontVariantNumeric: "tabular-nums" }}>{Math.abs(c.speed).toFixed(1)} b/s</span>
      </div>
      <div style={{ fontWeight: 800, fontSize: compact ? 12 : 14, color: c.state === "dead" ? "#ff6d6d" : "#5de4ff" }}>{c.doing}{c.force ? <span style={{ fontWeight: 500, fontSize: 10, opacity: 0.75 }}> · forced {c.force}</span> : null}</div>
      <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,.12)", marginTop: 2 }}>
        <div style={{ width: `${frac * 100}%`, height: 4, borderRadius: 2, background: frac > 0.5 ? "#5dffa8" : frac > 0.25 ? "#ffcf5d" : "#ff4d4d" }} />
      </div>
      <div style={{ opacity: 0.75, fontSize: 10 }}>{c.hp}/{c.maxHp} · legs {8 - c.legsLost}/8{c.seen ? ` · sees ${c.seen === "you" ? "you" : "its rival"}` : ""}{c.blind ? " · blind" : ""}{c.note ? ` · ${c.note}` : ""}</div>
    </div>
  );
}
type P = { groups: Group[]; c: Creature | null; w: World; sel: number; setSel: (n: number) => void };

/** Option 1: one rail down the left, a section per kind. */
function Rail({ groups, c, w, sel, setSel, sizes }: P & { sizes: React.ReactNode }) {
  return (
    <div data-creatures-rail="" className="absolute left-2" style={{ top: 34, bottom: 8, width: 236, overflowY: "auto", scrollbarWidth: "none", padding: 8, borderRadius: 9, background: PANEL, border: EDGE }}>
      <Who w={w} sel={sel} setSel={setSel} />
      <div style={{ margin: "4px 0 6px" }}><Live c={c} /></div>
      <div style={{ marginTop: 7 }}>
        <div className="inline-flex items-center gap-1" style={{ color: "rgba(255,255,255,.7)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 3 }}><Ruler style={{ width: 11, height: 11 }} />Sizes</div>
        {sizes}
      </div>
      {groups.map((g) => (
        <div key={g.id} style={{ marginTop: 7 }}>
          <div className="inline-flex items-center gap-1" style={{ color: "rgba(255,255,255,.7)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4 }}><g.icon style={{ width: 11, height: 11 }} />{g.title}</div>
          <div className="flex flex-wrap gap-1" style={{ marginTop: 3 }}>{g.items.map((it) => <Btn key={it.id} it={it} />)}</div>
        </div>
      ))}
    </div>
  );
}
/** Option 2: a slim icon column down the right (names on hover), a live card per creature at the top left. */
function Icons({ groups, c, w, sel, setSel }: P) {
  return (
    <>
      <div className="absolute left-2 flex gap-2" style={{ top: 34 }}>
        {w.creatures.slice(0, 4).map((x, i) => <div key={x.id} onClick={() => setSel(i)} style={{ pointerEvents: "auto", cursor: "pointer", width: 180, padding: "5px 8px", borderRadius: 9, background: PANEL, border: i === sel ? "1px solid #3fb6ff" : EDGE }}><Live c={x} compact /></div>)}
        {c ? null : <div style={{ padding: "5px 8px", borderRadius: 9, background: PANEL, border: EDGE }}><Live c={null} /></div>}
      </div>
      <div data-creatures-icons="" className="absolute right-2 flex flex-col gap-1" style={{ top: 34, maxHeight: "calc(100% - 110px)", overflowY: "auto", scrollbarWidth: "none", padding: 4, borderRadius: 10, background: PANEL, border: EDGE }}>
        {groups.map((g, gi) => (
          <React.Fragment key={g.id}>
            {gi ? <span style={{ height: 1, background: "rgba(255,255,255,.18)", margin: "2px 3px" }} /> : null}
            <div className="flex flex-wrap gap-1" style={{ width: 56 }} title={g.title}>{g.items.map((it) => <IconBtn key={it.id} it={it} />)}</div>
          </React.Fragment>
        ))}
      </div>
    </>
  );
}
function IconBtn({ it }: { it: Item }) {
  const I = it.icon;
  return (
    <button type="button" data-creatures-btn={it.id} aria-pressed={!!it.on} aria-label={it.label} title={`${it.label}: ${it.hint}`} className="tactile inline-flex items-center justify-center" onClick={it.press}
      style={{ width: 26, height: 26, borderRadius: 6, border: it.on ? `1px solid ${it.tint}` : "1px solid transparent", background: it.on ? `${it.tint}40` : "rgba(255,255,255,.06)", boxShadow: it.on ? `0 0 8px ${it.tint}55` : "none" }}>
      <I style={{ width: 14, height: 14, color: it.tint }} />
    </button>
  );
}
/** Option 3: one slim line of tabs at the top; only the open tab's buttons show. */
function Tabs({ groups, c, w, sel, setSel, tab, setTab }: P & { tab: string; setTab: (t: string) => void }) {
  const g = groups.find((x) => x.id === tab) ?? groups[0]!;
  return (
    <>
      <div data-creatures-tabs="" className="absolute left-2 right-2 flex flex-wrap items-center gap-1" style={{ top: 32, padding: "4px 6px", borderRadius: 9, background: PANEL, border: EDGE }}>
        {groups.map((x) => (
          <button key={x.id} type="button" data-creatures-tab={x.id} aria-pressed={x.id === g.id} className="tactile inline-flex items-center gap-1" onClick={() => setTab(x.id)}
            style={{ height: 22, padding: "0 8px", borderRadius: 11, fontSize: 11, fontWeight: 700, color: "#fff", border: x.id === g.id ? "1px solid #3fb6ff" : "1px solid transparent", background: x.id === g.id ? "rgba(63,182,255,.3)" : "transparent" }}>
            <x.icon style={{ width: 12, height: 12 }} />{x.title}
          </button>
        ))}
        <span className="flex-1" />
        <Who w={w} sel={sel} setSel={setSel} />
      </div>
      <div className="absolute left-2 flex flex-wrap gap-1" style={{ top: 66, maxWidth: "70%" }}>{g.items.map((it) => <Btn key={it.id} it={it} />)}</div>
      <div className="absolute right-2" style={{ top: 66, width: 200, padding: "6px 8px", borderRadius: 9, background: PANEL, border: EDGE }}><Live c={c} /></div>
    </>
  );
}
/** Option 4: a card per creature, each with its own moves, mood and status; the world's controls on one strip below. */
function Cards({ w, stage, redraw }: { w: World; stage: React.RefObject<CreatureStage | null>; redraw: () => void }) {
  const [open, setOpen] = React.useState<Record<string, string>>({});
  const world = worldGroups(w, stage, redraw, () => {}, !!stage.current?.firstPerson, w.creatures[0] ?? null);
  return (
    <>
      <div data-creatures-cards="" className="absolute left-2 flex flex-col gap-2" style={{ top: 34, maxHeight: "calc(100% - 90px)", overflowY: "auto", scrollbarWidth: "none" }}>
        {w.creatures.map((x) => {
          const gs = groupsFor(w, x, stage, redraw, () => {}).filter((g) => g.per), o = open[x.id] ?? "moves";
          return (
            <div key={x.id} data-creatures-card={x.id} style={{ width: 250, padding: "6px 8px", borderRadius: 10, background: PANEL, border: `1px solid ${MOOD[x.mood]}66`, boxShadow: `0 0 14px ${MOOD[x.mood]}22` }}>
              <Live c={x} compact />
              <div className="flex gap-1" style={{ marginTop: 5 }}>
                {gs.map((g) => <button key={g.id} type="button" title={g.title} aria-pressed={o === g.id} className="tactile inline-flex items-center gap-1" onClick={() => setOpen((s) => ({ ...s, [x.id]: g.id }))}
                  style={{ height: 20, padding: "0 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, color: "#fff", border: o === g.id ? "1px solid #3fb6ff" : EDGE, background: o === g.id ? "rgba(63,182,255,.3)" : "transparent" }}><g.icon style={{ width: 11, height: 11 }} />{g.title}</button>)}
              </div>
              <div className="flex flex-wrap gap-1" style={{ marginTop: 4 }}>{gs.find((g) => g.id === o)!.items.map((it) => <Btn key={it.id} it={it} small />)}</div>
            </div>
          );
        })}
      </div>
      <div data-creatures-strip="" className="absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-center gap-1" style={{ padding: "5px 8px", borderRadius: 10, background: PANEL, border: EDGE }}>
        {world.map((g, i) => <React.Fragment key={g.id}>{i ? <span style={{ width: 1, height: 18, background: "rgba(255,255,255,.2)", margin: "0 4px" }} /> : null}<g.icon style={{ width: 12, height: 12, color: "rgba(255,255,255,.6)" }} />{g.items.map((it) => <Btn key={it.id} it={it} small />)}</React.Fragment>)}
      </div>
    </>
  );
}
function Log({ w, side, low }: { w: World; side: "left" | "right"; low?: boolean }) {
  if (!w.log.length) return null;
  return (
    <div data-creatures-log="" className="pointer-events-none absolute" style={{ right: 8, bottom: low ? 120 : side === "right" ? 8 : 52, width: 220, color: "#fff", fontSize: 10.5, lineHeight: "14px", textAlign: "right", textShadow: "0 1px 2px #000" }}>
      {w.log.slice(0, 6).map((l, i) => <div key={l + i} style={{ opacity: 1 - i * 0.14 }}>{l}</div>)}
    </div>
  );
}
function Crosshairs({ hurt }: { hurt: boolean }) {
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 16, height: 16, transform: "translate(-50%,-50%)" }}>
        <div style={{ position: "absolute", left: 0, top: 7, width: 16, height: 2, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
        <div style={{ position: "absolute", left: 7, top: 0, width: 2, height: 16, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
      </div>
      {hurt ? <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 90px rgba(255,30,30,.55)" }} /> : null}
    </>
  );
}
function YouBar({ w, locked }: { w: World; locked: boolean }) {
  const p = w.player!;
  return (
    <div data-creatures-you="" className="pointer-events-none absolute left-1/2" style={{ bottom: 48, transform: "translateX(-50%)", textAlign: "center", color: "#fff", fontSize: 11 }}>
      <div className="flex gap-0.5" style={{ justifyContent: "center" }}>{Array.from({ length: p.maxHp / 2 }, (_, i) => <Heart key={i} style={{ width: 12, height: 12, color: "#ff4d4d", fill: p.hp >= (i + 1) * 2 ? "#ff4d4d" : p.hp > i * 2 ? "rgba(255,77,77,.45)" : "transparent" }} />)}</div>
      {locked ? null : <div style={{ marginTop: 3, padding: "2px 8px", borderRadius: 6, background: PANEL, border: EDGE }}>click to play · WASD · Space jumps (twice: fly) · left click hits or breaks · right click places · 1-9 · G grab · X delete · T hour · R rings · Esc</div>}
    </div>
  );
}

/** Creative (J, 29 Nov: "should be able to do everything like its creative"): a light bar of every block and creature,
 *  the hour, fly and your damage; every one also on a key. No big menu. */
function Creative({ w, stage, redraw }: { w: World; stage: React.RefObject<CreatureStage | null>; redraw: () => void }) {
  const st = stage.current;
  const p = w.player;
  const chip = (id: string, on: boolean, title: string, body: React.ReactNode, press: () => void, tint = "#5de4ff") => (
    <button type="button" data-creative={id} aria-pressed={on} title={title} className="tactile inline-flex items-center gap-1" onClick={press}
      style={{ height: 30, padding: "0 7px", borderRadius: 7, fontSize: 10.5, fontWeight: 700, color: "#fff", border: on ? `1px solid ${tint}` : "1px solid transparent", background: on ? `${tint}33` : "transparent" }}>{body}</button>
  );
  return (
    <div data-creative-bar="" className="absolute left-1/2 flex items-center gap-1" style={{ bottom: 8, transform: "translateX(-50%)", padding: 3, borderRadius: 10, background: PANEL, border: EDGE }}>
      {SLOTS.map((s, i) => {
        const def = BLOCKS.find((b) => b.id === s.id), on = (st?.slot ?? 0) === i;
        return (
          <button key={s.id} type="button" data-creative-slot={s.id} aria-pressed={on} title={`${i + 1} · ${s.label}${s.kind === "creature" ? ": right click (or Q) drops one in where you point; Shift-click in the room view" : ": right click (or Q) places, left click breaks; Shift-click in the room view"}`}
            className="tactile relative inline-flex items-center justify-center" onClick={() => { if (st) st.slot = i; redraw(); }}
            style={{ width: 30, height: 30, borderRadius: 7, border: on ? "1px solid #fff" : "1px solid rgba(255,255,255,.14)", background: on ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.04)", boxShadow: on ? "0 0 10px rgba(255,255,255,.35)" : "none" }}>
            {def ? <span style={{ width: 16, height: 16, borderRadius: 3, background: `#${def.color.toString(16).padStart(6, "0")}`, opacity: def.see ? 0.6 : 1, boxShadow: def.glow ? "0 0 8px #ffd36b" : "inset 0 -3px 0 rgba(0,0,0,.25)" }} />
              : <Bug style={{ width: 16, height: 16, color: s.id === "rival" ? "#ff9a4d" : "#e8e0d0" }} />}
            <span style={{ position: "absolute", left: 2, top: 0, fontSize: 8.5, fontWeight: 800, color: "rgba(255,255,255,.7)" }}>{i + 1}</span>
          </button>
        );
      })}
      <span style={{ width: 1, height: 22, background: "rgba(255,255,255,.2)", margin: "0 3px" }} />
      {chip("fly", !!p?.flying, "Fly (F, or Space twice); Space up, Shift down", <><Bird style={{ width: 13, height: 13 }} />F</>, () => { if (p) { p.flying = !p.flying; p.vel = [0, 0, 0]; } redraw(); })}
      {chip("hurtme", w.hurtMe, "Damage to you (H): off is creative, on and their bites count", <><Heart style={{ width: 13, height: 13, color: w.hurtMe ? "#ff4d4d" : "#fff" }} />H</>, () => { w.hurtMe = !w.hurtMe; redraw(); }, "#ff4d4d")}
      {chip("rings", st?.rings ?? true, "Range rings and the attack / threat sign (R): the outer ring is how far it notices you, the inner one its strike reach", <><Target style={{ width: 13, height: 13 }} />R</>, () => { if (st) st.rings = !st.rings; redraw(); }, "#ffb24d")}
      {chip("grab", !!st?.carried, "Pick up / put down what you look at (G)", <><Hand style={{ width: 13, height: 13 }} />G</>, () => { st?.grab(); redraw(); }, "#ffcf5d")}
      {chip("delete", false, "Delete what you look at (X)", <><Trash2 style={{ width: 13, height: 13 }} />X</>, () => { st?.del(); redraw(); }, "#ff4d4d")}
      <label data-creative-hour="" title="Time of day (T later, Shift+T earlier)" className="inline-flex items-center gap-1" style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", padding: "0 4px" }}>
        <Sun style={{ width: 13, height: 13, color: w.hour > 6 && w.hour < 19 ? "#ffd36b" : "#8fa8ff" }} />
        <input type="range" min={0} max={23.75} step={0.25} value={w.hour} onChange={(e) => { w.hour = Number(e.target.value); redraw(); }} style={{ width: 64 }} />
        <span style={{ fontVariantNumeric: "tabular-nums", width: 30 }}>{String(Math.floor(w.hour)).padStart(2, "0")} {String(Math.round((w.hour % 1) * 60)).padStart(2, "0")}</span>
      </label>
    </div>
  );
}

/** Room, deep tunnel, gauntlet: built once each. */
let built: Course[] | null = null;
function courseList(): Course[] { return (built ??= [roomCourse(), ...COURSES.map((f) => f())]); }
