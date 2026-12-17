"use client";
/**
 * 🏠 HOMEHUB3: one model playing one move, the camera locked to its body (`body.ts`), for the places that show a
 * single move: a picture round's option (J, 10 Dec 06:27, his pictures of "One at a time" and of the three options
 * side by side: "the camera should be locked in position relative to it an overhead view … with the possibility of
 * rotating the model in center of me") and a step box of the animation map's drawn chains.
 *
 * Every view on the page shares ONE small 3D renderer: it draws each view in turn and the view keeps the picture in
 * its own 2D canvas, so a map of twenty step boxes costs one 3D context. Views off screen (or in a hidden tab) rest.
 */
import * as React from "react";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { playableClips } from "../cardPlay";
import { aimBody, dragTurn, freeBody, loadModel, makeBody, type Body, type GridView } from "./body";
import { Living } from "./living";
import { OVERHEAD, findClip } from "./moveShots";

type Live = { view: GridView; tint: string; t: number | undefined; paused: boolean; world: "living" | "grid" };
/** ⭐ RATEPANEL (J, 15 Dec: "when i am swapping between options i want them to assume the exact same camera position"): views given one `camera` name share one turn. */
const turns = new Map<string, { az: number; el: number }>();
type Entry = { id: string; canvas: HTMLCanvasElement; body: Body; w: number; h: number; live: () => Live; seen: boolean; living?: Living; on?: boolean };

/* ---- the one renderer ---- */
const entries = new Set<Entry>();
let renderer: THREE.WebGLRenderer | null = null, raf = 0, bufW = 0, bufH = 0;
const clock = new THREE.Clock();

function tick() {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!renderer || document.hidden) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const e of entries) {
    const L = e.live();
    /* Its clock runs true whether or not it is drawn; a fixed time (the queue's player) holds that frame. */
    if (L.t === undefined) { if (!L.paused) e.body.mixer.update(dt); } else e.body.mixer.setTime(e.body.seconds > 0 ? L.t % e.body.seconds : 0);
    if (!e.seen) continue;
    /* 🎛 SANDGUN3 (note 231): a living place round it, or the grid */
    const wantLive = L.world === "living";
    if (wantLive && !e.living) e.living = new Living(e.body);
    if (e.living && e.on !== wantLive) { e.living.show(wantLive); e.on = wantLive; }
    if (wantLive) e.living?.step(dt);
    const g = e.canvas.getContext("2d");
    if (!g) continue;
    const pw = Math.max(1, Math.round(e.w * dpr)), ph = Math.max(1, Math.round(e.h * dpr));
    if (pw > bufW || ph > bufH) { bufW = Math.max(bufW, pw); bufH = Math.max(bufH, ph); renderer.setSize(bufW, bufH, false); }
    if (!aimBody(e.body, L.view, null, L.tint, pw / ph)) continue;
    /* The picture is drawn in the buffer's bottom-left corner and copied from there. */
    renderer.setViewport(0, 0, pw, ph); renderer.setScissor(0, 0, pw, ph); renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(e.body.scene, e.body.cam);
    if (e.canvas.width !== pw || e.canvas.height !== ph) { e.canvas.width = pw; e.canvas.height = ph; }
    g.clearRect(0, 0, pw, ph);
    g.drawImage(renderer.domElement, 0, bufH - ph, pw, ph, 0, 0, pw, ph);
    if (!e.body.frames++) e.canvas.setAttribute("data-drawn", "1");
  }
}

function join(e: Entry): boolean {
  if (!renderer) {
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return false; }
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    bufW = bufH = 0;
    clock.getDelta();
    raf = requestAnimationFrame(tick);
  }
  entries.add(e);
  return true;
}
function leave(e: Entry) {
  entries.delete(e);
  e.living?.dispose();
  freeBody(e.body);
  if (!entries.size && renderer) { cancelAnimationFrame(raf); renderer.dispose(); renderer.forceContextLoss(); renderer = null; }
}

/* What a test (or J's console) reads: every single-move view, its shot and where its camera stands from the body. */
type Hook = () => { id: string; clip: string; shot: string; view: GridView; rel: number[]; centre: number[]; frames: number; turn: { az: number; el: number }; world: string; stamps: number }[];
if (typeof window !== "undefined") (window as unknown as { __lockedViews?: Hook }).__lockedViews = () => [...entries].map((e) => { const L = e.live(); return { id: e.id, clip: e.body.clip, shot: (L.view === "overhead" ? OVERHEAD : e.body.shot).id, view: L.view, rel: e.body.rel, centre: e.body.centre, frames: e.body.frames, turn: { ...e.body.turn }, world: e.on ? "living" : "grid", stamps: e.living?.stamps ?? 0 }; });

const SKY = "radial-gradient(circle at 50% 42%, rgba(120,140,190,0.28), rgba(10,12,24,0.9) 72%)";

export function LockedView({ id, url, wants, strict = false, w, h, view = "best", drag = true, tint = "#9db4ff", label = "", t, fallback = null, sky = true, radius = 6, paused = false, camera, world = "grid" }: {
  /** Its name for tests and Mark up (`data-locked-view`). */ id: string; url: string;
  /** The move it plays, by name, the likeliest first (`findClip`). */ wants: readonly string[];
  /** Only a move the model really has: with none, `fallback` stays. Off: the model's first move. */ strict?: boolean;
  w: number; h: number; view?: GridView; /** A drag turns the model; a double-click puts the shot back. */ drag?: boolean;
  tint?: string; label?: string; /** Hold this second of the move instead of playing. */ t?: number;
  /** Shown while the model loads, and for good when it has no such move or did not open. */ fallback?: React.ReactNode;
  sky?: boolean; radius?: number;
  /** ⭐ RATEPANEL (J: "pressing space … should pause the animation"): hold the move where it is. */ paused?: boolean;
  /** Views with the same name keep one camera: a swap to the next option looks from where he left the last. */ camera?: string;
  /** 🎛 SANDGUN3: the model in a living place (grass, pond, sun, footprints) or on the grid. */ world?: "living" | "grid";
}) {
  const [file, setFile] = React.useState<{ gltf: GLTF; clip: string } | "none" | "off" | null>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const entry = React.useRef<Entry | null>(null);
  const live = React.useRef<Live>({ view, tint, t, paused, world });
  live.current = { view, tint, t, paused, world };
  const wantKey = wants.join("|");

  React.useEffect(() => {
    let gone = false;
    setFile(null);
    void loadModel(url).then((gltf) => {
      if (gone) return;
      const clip = findClip(playableClips((gltf.animations ?? []).map((c) => c.name)), wantKey.split("|"), strict);
      setFile(clip === null ? (strict ? "none" : { gltf, clip: "" }) : { gltf, clip });
    }).catch(() => { if (!gone) setFile("off"); });
    return () => { gone = true; };
  }, [url, wantKey, strict]);

  const ready = file && file !== "none" && file !== "off" ? file : null;
  React.useEffect(() => {
    const el = canvas.current;
    if (!ready || !el || w < 8 || h < 8) return;
    const e: Entry = { id, canvas: el, body: makeBody(ready.gltf, ready.clip), w, h, live: () => live.current, seen: true };
    // Wide buildings and floating tools face +Z. Show their profile and leave air under them.
    const subject = /astra96_(city|drill|utility)_/.exec(url)?.[1];
    if (subject) {
      const city = subject === "city", drill = subject === "drill";
      e.body.front = [0, 1];
      e.body.shot = { ...e.body.shot, az: drill ? -15 : -21, el: city ? 22 : 12, fill: drill ? Math.min(1.2, w / h * 0.89) : city ? 1 : 0.92 };
      e.body.floor -= e.body.radius * (city ? 1.9 : 0.54);
      e.body.grid.position.y = e.body.floor;
    }
    if (camera) { let k = turns.get(camera); if (!k) { k = { az: 0, el: 0 }; turns.set(camera, k); } e.body.turn = k; }
    if (!join(e)) { freeBody(e.body); setFile("off"); return; }
    entry.current = e;
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { e.seen = es.some((x) => x.isIntersecting); }, { rootMargin: "120px" });
    io?.observe(el);
    return () => { io?.disconnect(); entry.current = null; leave(e); };
  }, [ready, id, w, h, camera, url]);

  /* One box from the first frame on, whatever is inside it: a press that lands while the model is still loading must
     not lose its target (the browser drops a click whose pressed element was swapped away). With no drag, presses go
     to the box itself, so a button round it still gets them. */
  const stand = !ready && !!fallback;
  const state = ready ? "ready" : file === null ? "loading" : file;
  return (
    <span data-locked-box={id} style={{ position: "relative", display: "block", width: w, height: h }}>
      {stand ? <span style={{ display: "block", pointerEvents: "none" }}>{fallback}</span> : (
        <canvas ref={canvas} data-locked-view={id} data-locked-state={state} data-locked-clip={ready ? ready.clip : undefined} data-view={view} width={w} height={h}
          aria-label={label ? `${label}${drag ? "; drag to turn it" : ""}` : undefined} title={drag ? "Drag to turn it; double-click puts the shot back" : undefined}
          onPointerDown={drag ? (ev) => { ev.stopPropagation(); dragTurn(() => entry.current?.body)(ev); } : undefined}
          onDoubleClick={drag ? (ev) => { const b = entry.current?.body; if (b) { b.turn.az = 0; b.turn.el = 0; ev.currentTarget.removeAttribute("data-turned"); } } : undefined}
          style={{ display: "block", width: w, height: h, borderRadius: radius, background: sky ? SKY : "transparent", cursor: drag ? "grab" : "inherit", touchAction: drag ? "none" : undefined, pointerEvents: drag ? "auto" : "none" }} />
      )}
      {!ready && !stand ? <span data-locked-note={state} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11, color: "#a9b6c8", pointerEvents: "none" }}>{file === null ? "Loading the model…" : file === "none" ? "No such move on this model" : "The model did not load"}</span> : null}
    </span>
  );
}

/** The key that flips a single-move view between its best angle and straight above. */
export function OverheadKey({ view, onView, tint = "#9db4ff", style }: { view: GridView; onView: (v: GridView) => void; tint?: string; style?: React.CSSProperties }) {
  const on = view === "overhead";
  return (
    <button type="button" data-locked-overhead="" aria-pressed={on} title={on ? "Back to the move's best angle" : "From straight above, the head at the top"} onClick={(e) => { e.stopPropagation(); onView(on ? "best" : "overhead"); }}
      style={{ height: 26, padding: "0 10px", borderRadius: 8, cursor: "pointer", border: `1px solid ${on ? tint : "rgba(255,255,255,.24)"}`, background: on ? `${tint}33` : "rgba(0,0,0,.55)", color: "#fff", font: "700 12px Inter, system-ui, sans-serif", whiteSpace: "nowrap", ...style }}>
      Overhead
    </button>
  );
}
