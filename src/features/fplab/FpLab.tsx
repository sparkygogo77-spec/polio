"use client";
/**
 * 🔦 FPLAB (J, 2 Dec 2026): "make me a very quick first person lab to build off of that we will start using to augment in
 * person and in game items used and the 1st person animations as well as 3rd, I want the lantern charging animation first".
 * A base to grow: hold an item, switch 1st / 3rd person, play a clip's takes, set the grip and the glow. Clips are plain
 * JSON (`clips/*.json`, format in `clip.ts`) so later lanes and the mod read the same files.
 *
 * 🔦 FPLAB3 (J, 2 Dec 2026: "FIRST PERSON LAB SHOULDNT BE ANY DIFFERENT VIEW FROM THE MODEL SANDBOX VIEW, IN PLAY MODE"):
 * the lab is Play (the sandbox's own world, sky, light, camera and player) with this panel docked beside it; the rig
 * (`stage.ts`) adds the held item, the game's arm and the clip.
 */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { type Clip, type Take, sampleTake } from "./clip";
import { LabRig, type Grip, type PlayHost, type View } from "./stage";
import lanternCharge from "./clips/lantern-charge.json";
import ringConstruct from "./clips/ring-construct.json";
import gripDefaults from "./grips.json";
import { LabQueue } from "@/features/animmap/LabQueue";
import { FpFrame } from "@/features/animmap/FpFrame";
import type { ClipRef } from "@/features/animmap/mapRules";
import { LabNav } from "./LabNav";
import { labFrom } from "./labRules";
import { RateRail } from "@/features/rounds/RateRail";

const CHARGE = lanternCharge as unknown as Clip;
const RING = ringConstruct as unknown as Clip;
const CLIPS = [CHARGE, RING];
/** The items the lab can hold: the Lanterns models that ship with the Builder (`public/models`). */
const ITEMS = [
  { id: "dark_lantern", label: "Dark Lantern", url: "/models/dark_lantern.glb" },
  { id: "dark_lantern_g3", label: "Dark Lantern (G3)", url: "/models/dark_lantern_g3.glb" },
  { id: "dark_lantern_L1", label: "Dark Lantern (L1)", url: "/models/dark_lantern_L1.glb" },
];
const FALLBACK: Record<View, Grip> = { fp: { p: [0, 0.02, -0.04], r: [0, 25, 0], s: 0.6 }, tp: { p: [0, -0.36, -0.04], r: [0, 0, 0], s: 1 } };
const GRIP_KEY = "fplab.grips";

type Grips = Record<string, Record<View, Grip>>;
function readJson<T>(key: string, empty: T): T {
  try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : empty; } catch { return empty; }
}
function writeJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window */ } }
function gripOf(saved: Grips, item: string): Record<View, Grip> {
  const d = (gripDefaults as unknown as Grips)[item] ?? FALLBACK;
  return saved[item] ?? d;
}

const btn = "tactile h-7 rounded-md border border-border px-2.5 text-xs text-fg-muted hover:bg-hover hover:text-fg";
const on = "border-accent bg-accent/15 text-fg";

const TINT = "#9be342";
/**
 * 🔦 C117 (P0, 22 Dec 2026: "Open in the lab lands on a blank dead end"): the address the Animation map's "Open in the
 * lab", the First person card and the map's "On the model" lead to. It shows that clip's takes from your eyes, on the
 * lab's own rig, with Back, Home and Builder always at the top.
 *
 * The page keeps J's two earlier words: no old test world and no menus of its own (SANDGUN3, 16 Dec, note 195: "this
 * place shouldnt exist these menus any of it"), and trying an item in the world stays in the sandbox (FPLAB4, below).
 */
export function FpLab(_props: RouteProps) {
  const [at, setAt] = React.useState<{ clip: string; take: string }>(() => labFrom(typeof window === "undefined" ? "" : window.location.search, CLIPS));
  const [queued, setQueued] = React.useState<ClipRef | null>(null);
  const clip = CLIPS.find((c) => c.id === at.clip) ?? CHARGE, take = clip.takes.find((t) => t.id === at.take) ?? clip.takes[0]!;
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(0);
  /* The frame is as wide as the page gives it (a new width draws it again, so only in steps of 40). */
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setW(Math.max(260, Math.min(760, Math.floor(el.clientWidth / 40) * 40)));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const go = (c: Clip, id: string) => {
    setQueued(null);
    setAt({ clip: c.id, take: id });
    try { window.history.replaceState(window.history.state, "", `/fplab?clip=${encodeURIComponent(c.id)}&take=${encodeURIComponent(id)}`); } catch { /* the address stays as it was */ }
  };
  /* The map's queue ("On the model"): each item's take in turn; an item with none holds the last one. */
  const drive = React.useCallback((c: ClipRef | null) => { if (c) setQueued((was) => (was && was.file === c.file && was.take === c.take && was.from === c.from && was.to === c.to ? was : c)); }, []);
  const shown: ClipRef = queued ?? { file: clip.id, take: take.id };
  return (
    <div data-fplab-page="" data-fplab-clip-open={shown.file} data-fplab-take-open={shown.take} className="h-full min-h-[60vh] w-full overflow-y-auto overscroll-contain text-fg">
      <LabNav />
      <main className="mx-auto flex w-full max-w-[800px] flex-col gap-3 p-4">
        <h1 className="text-lg font-bold">First-person lab</h1>
        <LabQueue drive={drive} />
        <div ref={box} data-fplab-stage="" className="w-full min-w-0">
          {w ? <FpFrame clip={shown} tint={TINT} w={w} /> : null}
        </div>
        {queued ? null : take.note ? <p className="text-sm text-fg-muted">{take.note}</p> : null}
        {CLIPS.map((c) => (
          <section key={c.id} data-fplab-slot={c.slot} aria-label={c.name} className="flex flex-col gap-1.5">
            <h2 className="text-sm font-bold">{c.name}</h2>
            <div className="flex flex-wrap gap-1.5">
              {c.takes.map((tk) => { const lit = shown.file === c.id && shown.take === tk.id; return <button key={tk.id} type="button" data-fplab-take={tk.id} aria-pressed={lit} title={tk.note} onClick={() => go(c, tk.id)} className={`${btn} ${lit ? on : ""}`}>{tk.label}</button>; })}
            </div>
          </section>
        ))}
        <p className="text-sm text-fg-muted">To hold an item and walk with it, open the Builder: Held and Play are in its world.</p>
      </main>
    </div>
  );
}

/**
 * 🔦 FPLAB4 (J, 2 Dec 2026: "ALSO THIS SHOULDNT BE A SEPERATE LAB IT SHOUDL BE ADDED AS VIEW IN THE CURRENT SANDBOX
 * MODELER"): the lab page is gone. The held-item view is a view of the sandbox (the model view's "Held" key, or Held in
 * Play's menu): Play shows this panel at its right.
 */
/** The held-item panel docked in Play: item, grip, clips, takes and verdicts, 1st / 3rd person. */
/** 🌫 SANDREAL3: `play` is any Play the lab can ride: Play's old block world or the creature sandbox's own Play. */
export function LabPanel({ play }: { play: PlayHost }) {
  const stage = React.useRef<LabRig | null>(null);
  const [rig, setRig] = React.useState<LabRig | null>(null);
  const [view, setView] = React.useState<View>("fp");
  const [item, setItem] = React.useState("dark_lantern");
  const [grips, setGrips] = React.useState<Grips>({});
  const [glowStrength, setGlowStrength] = React.useState(1);
  const [clipId, setClipId] = React.useState(CHARGE.id);
  const clip = CLIPS.find((c) => c.id === clipId) ?? CHARGE;
  const [takeId, setTakeId] = React.useState(clip.takes[0]!.id);
  const take: Take = clip.takes.find((t) => t.id === takeId) ?? clip.takes[0]!;
  const [t, setT] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [loop, setLoop] = React.useState(true);
  const [speed, setSpeed] = React.useState(1);
  const [gripOn, setGripOn] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null), room = useRoom(root);
  const [ready, setReady] = React.useState(false);
  const live = React.useRef({ t: 0, playing: false, loop: true, speed: 1, take, view });
  live.current = { ...live.current, playing, loop, speed, take, view };

  React.useEffect(() => { setGrips(readJson(GRIP_KEY, {})); }, []);
  /* 🗃 ANIMGROUP: /fplab?clip=<id> (the First person card on the Feed and Animations) opens on that clip. */
  React.useEffect(() => { const c = CLIPS.find((k) => k.id === new URLSearchParams(window.location.search).get("clip")); if (c) { setClipId(c.id); setTakeId(c.takes[0]!.id); } }, []);

  /* The rig rides on Play's stage while the panel shows. */
  React.useEffect(() => { setRig(new LabRig(play)); return () => setRig(null); }, [play]);
  React.useEffect(() => {
    if (!rig) return;
    const s = rig;
    stage.current = s;
    s.setView(live.current.view);
    s.setTake(live.current.take);
    let raf = 0, last = performance.now(), shown = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const L = live.current;
      if (L.playing) {
        let nt = L.t + dt * L.speed;
        if (nt >= L.take.duration) {
          if (L.loop) nt %= L.take.duration;
          else { nt = L.take.duration; setPlaying(false); }
        }
        L.t = nt;
        if (now - shown > 60) { shown = now; setT(nt); }
      }
      const at = sampleTake(L.take, L.t);
      s.pose(at);
      s.setConstruct(L.t, at.construct.alpha, at.construct.formed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    (window as unknown as { __fplab: unknown }).__fplab = {
      ready: () => stage.current === s && document.querySelector("[data-fplab-panel]")?.getAttribute("data-fplab") === "ready",
      seek: (x: number) => { live.current.t = x; setT(x); const at = sampleTake(live.current.take, x); s.pose(at); s.setConstruct(x, at.construct.alpha, at.construct.formed); s.view3(s.play.camera); },
      construct: () => s.constructState(),
      pick: (id: string) => { const c = CLIPS.find((k) => k.takes.some((tk) => tk.id === id)); if (c) { setClipId(c.id); setTakeId(id); } },
      light: () => s.lightIntensity(),
      arm: () => s.armTransform(),
      arms: () => s.arms(),
      item: () => s.itemOnScreen(),
      view: () => s.view,
      play: () => !!s.play && s.play.rider === s,
      take: () => ({ id: live.current.take.id, duration: live.current.take.duration, t: live.current.t }),
    };
    return () => { cancelAnimationFrame(raf); s.dispose(); if (stage.current === s) stage.current = null; };
  }, [rig]);

  React.useEffect(() => { stage.current?.setView(view); }, [view, rig]);
  React.useEffect(() => { live.current.take = take; stage.current?.setTake(take); }, [take, rig]);
  React.useEffect(() => { if (stage.current) stage.current.glowStrength = glowStrength; }, [glowStrength, rig]);
  React.useEffect(() => {
    const s = stage.current;
    const it = ITEMS.find((i) => i.id === item);
    if (!s || !it) return;
    setReady(false);
    /* A ring clip holds no item: the fist wears the ring. */
    s.setItem(clip.item === "ring" ? null : it.url).then(() => setReady(true), () => setReady(false));
  }, [item, clip.item, rig]);
  React.useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const g = gripOf(grips, item);
    s.setGrip("fp", g.fp);
    s.setGrip("tp", g.tp);
  }, [grips, item, ready]);

  const grip = gripOf(grips, item)[view];
  const editGrip = (part: "p" | "r" | "s", i: number, v: number) => {
    const both = gripOf(grips, item);
    const g: Grip = { p: [...both[view].p], r: [...both[view].r], s: both[view].s };
    if (part === "s") g.s = v; else g[part][i] = v;
    const next = { ...grips, [item]: { ...both, [view]: g } };
    setGrips(next);
    writeJson(GRIP_KEY, next);
  };
  const resetGrip = () => { const next = { ...grips }; delete next[item]; setGrips(next); writeJson(GRIP_KEY, next); };
  const seek = (x: number) => { live.current.t = x; setT(x); };
  const pickTake = (clipOf: string, id: string) => { setClipId(clipOf); setTakeId(id); seek(0); setPlaying(true); };
  /* 🎞 ANIMMAP2: the animation map's queue drives the take (its clip, its time); the lab's own clock stays still. */
  const driveQueue = React.useCallback((c: { file: string; take: string } | null, x: number) => {
    if (!c) return;
    const k = CLIPS.find((cl) => cl.id === c.file);
    if (!k) return;
    setPlaying(false);
    setClipId(k.id); setTakeId(c.take);
    live.current.t = x;
  }, []);

  const slider = (label: string, value: number, min: number, max: number, step: number, set: (v: number) => void, key?: string) => (
    <label key={key ?? label} className="flex items-center gap-2 text-[11px] text-fg-muted">
      <span className="w-12 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--accent,#f5a524)]" />
      <span className="w-10 text-right tabular-nums">{Math.round(value * 100) / 100}</span>
    </label>
  );

  const mine = CLIPS.filter((x) => x.item === "ring" || x.item === item.replace(/_(g3|L1)$/, ""));
  return (
    <div ref={root} data-fplab-room="" className="pointer-events-none absolute inset-0">
      {/* 🌳 ANIMTREE (J, 13 Dec: "lets reformat this first person lab please into another place"): one slim strip along the
          top, under the sandbox's own bar and clear of the hotbar, so the hand and the world stay in sight. Ratings only. */}
      <div data-fplab-panel="" data-fplab={ready ? "ready" : "loading"} data-fplab-view={view} data-markup-pass="" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute flex flex-col gap-1.5 overflow-y-auto rounded-xl border border-border bg-panel p-2 text-xs text-fg" style={{ left: room.left, right: room.right + 48, top: room.top, maxWidth: 860, maxHeight: "42%", marginInline: "auto" }}>
        <LabQueue drive={driveQueue} />
        {gripOn ? (
          <section data-fplab-grip="" className="grid gap-x-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            {(["x", "y", "z"] as const).map((a, i) => slider(`Move ${a}`, grip.p[i]!, -0.6, 0.6, 0.01, (v) => editGrip("p", i, v)))}
            {(["x", "y", "z"] as const).map((a, i) => slider(`Turn ${a}`, grip.r[i]!, -180, 180, 1, (v) => editGrip("r", i, v)))}
            {slider("Size", grip.s, 0.2, 3, 0.05, (v) => editGrip("s", 0, v))}
            {slider("Glow", glowStrength, 0, 3, 0.05, setGlowStrength)}
            <button type="button" onClick={resetGrip} className={btn}>Reset the grip</button>
          </section>
        ) : null}
        <section data-fplab-clips="" className="flex flex-wrap items-center gap-1">
          {mine.map((c) => (
            <span key={c.id} data-fplab-slot={c.slot} className="flex flex-wrap items-center gap-1">
              <button type="button" data-fplab-clip={c.id} aria-pressed={c.id === clip.id} onClick={() => pickTake(c.id, c.takes[0]!.id)} className={`${btn} font-bold ${c.id === clip.id ? "text-fg" : ""}`}>{c.name}</button>
              {c.id !== clip.id ? null : c.takes.map((tk) => <button key={tk.id} type="button" data-fplab-take={tk.id} aria-pressed={tk.id === take.id} title={tk.note} onClick={() => pickTake(c.id, tk.id)} className={`${btn} ${tk.id === take.id ? on : ""}`}>{tk.label}</button>)}
            </span>
          ))}
        </section>
        <section data-fplab-player="" className="flex flex-wrap items-center gap-1.5">
          <button type="button" data-fplab-play="" onClick={() => { if (!playing && t >= take.duration) seek(0); setPlaying(!playing); }} className={`${btn} ${playing ? on : ""}`}>{playing ? "Pause" : "Play"}</button>
          <input data-fplab-scrub="" aria-label={`${take.label}, its time`} type="range" min={0} max={take.duration} step={0.01} value={t} onChange={(e) => { setPlaying(false); seek(Number(e.target.value)); }} className="min-w-[90px] flex-1" />
          <span className="tabular-nums text-fg-muted">{t.toFixed(1)} / {take.duration.toFixed(1)} s</span>
          <button type="button" data-fplab-loop="" aria-pressed={loop} onClick={() => setLoop(!loop)} className={`${btn} ${loop ? on : ""}`}>Loop</button>
          <select data-fplab-speed="" aria-label="Speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="h-7 rounded-md border border-border bg-panel px-1">
            {[0.25, 0.5, 1, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
          <span className="flex gap-1" data-fplab-views="">
            {(["fp", "tp"] as const).map((v) => <button key={v} type="button" data-fplab-viewbtn={v} aria-pressed={view === v} onClick={() => setView(v)} className={`${btn} ${view === v ? on : ""}`}>{v === "fp" ? "1st" : "3rd"}</button>)}
          </span>
          <select data-fplab-item="" aria-label="Held item" value={item} onChange={(e) => setItem(e.target.value)} className="h-7 rounded-md border border-border bg-panel px-1">
            {ITEMS.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
          </select>
          <button type="button" data-fplab-gripkey="" aria-expanded={gripOn} onClick={() => setGripOn(!gripOn)} className={`${btn} ${gripOn ? on : ""}`}>Grip</button>
        </section>
      </div>
      <RateRail key={take.id} question="fplab" option={take.id} label={`${clip.name}: ${take.label}`} desc={take.note} kind="animation" style={{ right: room.right, top: room.top, bottom: room.bottom, maxHeight: 360 }} />
    </div>
  );
}

/** The free pixels round the strip: right of the panel icons, left of the models' pane, over the bars at the bottom. */
function useRoom(root: React.RefObject<HTMLDivElement | null>) {
  const [room, setRoom] = React.useState({ left: 56, right: 12, bottom: 60, top: 96 });
  React.useEffect(() => {
    const fit = () => {
      const me = root.current, el = me?.getBoundingClientRect(); if (!me || !el?.width) return;
      const host = me.closest("[data-float-model]") ?? me.closest("[data-playtest-dock]") ?? me.parentElement!;
      const box = (s: string) => { const b = host.querySelector(s)?.getBoundingClientRect(); return b && b.width > 4 && b.height > 4 ? b : null; };
      const pane = box("[data-behaviour-pane]");
      const foot = ["[data-model-board-foot]", "[data-play-hotbar]", "[data-anvil-bar]"].flatMap((s) => box(s) ?? []).filter((b) => b.top > el.top + el.height / 2);
      const bars = ["[data-animtree-bar]", "[data-sandrounds-bar]", "[data-model-play-mode]", "[data-charge-pane]"].flatMap((s) => box(s) ?? []).filter((b) => b.top < el.top + el.height / 3 && b.height < 90);
      const n = { left: 56, right: pane ? Math.max(12, Math.round(el.right - pane.left + 8)) : 12, bottom: Math.round(Math.max(12, ...foot.map((b) => el.bottom - b.top + 8))), top: Math.round(Math.max(44, ...bars.map((b) => b.bottom - el.top + 8))) };
      setRoom((r) => ((Object.keys(n) as (keyof typeof n)[]).some((k) => Math.abs(r[k] - n[k]) > 1) ? n : r));
    };
    fit(); const t = window.setInterval(fit, 300); return () => window.clearInterval(t);
  }, [root]);
  return room;
}
