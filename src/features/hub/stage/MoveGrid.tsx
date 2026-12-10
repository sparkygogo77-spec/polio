"use client";
/**
 * 🏠 HOMEHUB2 (J, 10 Dec 06:27: "the camera should be locked in position relative to it an overhead view of this
 * stomping would have been good with the possibility of rotating the model in center of me … all the models should
 * look like what it looks like on hover right now, the center one should just be rotatable, i want a ring or grid of
 * all the animations a model has a screen of that"; 03:41: "the most optimal camera angles for each individual
 * animation").
 *
 * Every move of one model, each in its own square, all playing: the move's own best shot (`moveShots.ts`), the camera
 * locked to the body (it keeps its angle and distance while the body walks, so nothing swings round), Overhead with one
 * press, and a drag on any square turns that model (double-click puts the shot back). One small renderer draws every
 * square in turn and each square keeps the picture, so thirty moves cost one 3D context. Squares off screen rest.
 * The hollow sizing box (J: "a 3d hollow selection box to size new models") stands round the model when asked.
 */
import * as React from "react";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { IconOf } from "@/features/animmap/icons";
import { clipIcon } from "../clipNames";
import { clipLabel, playableClips } from "../cardPlay";
import { aimBody, dragTurn, freeBody, loadModel as load, makeBody, sizeOfBody, type Body, type GridView } from "./body";
import { OVERHEAD, shotFor, type BoxSize } from "./moveShots";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const SKY = "radial-gradient(circle at 50% 42%, rgba(120,140,190,0.28), rgba(10,12,24,0.9) 72%)";
export type { GridView } from "./body";
type Cell = Body;

/** What a test (or J's console) reads: each square's shot, and where its camera stands from the body. */
type Hook = { cells: () => { clip: string; shot: string; rel: number[]; centre: number[]; frames: number; dist: number; turn: { az: number; el: number }; box: string }[] };

export function MoveGrid({ url, only, view = "best", tint, cell = 220, box = null, onSize }: {
  url: string; /** Only these clips (the animation map's one stage); all of the file's when absent. */ only?: readonly string[];
  view?: GridView; tint: string; cell?: number; /** The hollow sizing box, in blocks. */ box?: BoxSize | null;
  /** The model's own size at rest, in blocks (wide, tall, long). */ onSize?: (s: BoxSize) => void;
}) {
  const [file, setFile] = React.useState<{ gltf: GLTF; names: string[] } | "off" | null>(null);
  const canvases = React.useRef<Record<string, HTMLCanvasElement | null>>({});
  const cells = React.useRef<Cell[]>([]);
  const live = React.useRef({ view, box, tint });
  live.current = { view, box, tint };
  const onlyKey = only ? only.join("|") : "";

  React.useEffect(() => {
    let gone = false;
    setFile(null);
    void load(url).then((gltf) => {
      if (gone) return;
      const all = playableClips((gltf.animations ?? []).map((c) => c.name));
      const names = onlyKey ? onlyKey.split("|").filter((n) => all.includes(n)) : all;
      /* A model with no moves still gets its one square (a lantern), to turn and to size. */
      setFile({ gltf, names: names.length ? names : [""] });
    }).catch(() => { if (!gone) setFile("off"); });
    return () => { gone = true; };
  }, [url, onlyKey]);

  React.useEffect(() => {
    if (!file || file === "off") return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFile("off"); return; }
    const px = Math.round(cell * Math.min(2, window.devicePixelRatio || 1));
    renderer.setPixelRatio(1);
    renderer.setSize(px, px, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const { gltf, names } = file;
    const made: Cell[] = names.map((clip) => makeBody(gltf, clip));
    cells.current = made;
    if (made[0]) onSize?.(sizeOfBody(made[0]));
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { for (const e of es) { const k = made.find((m) => canvases.current[m.clip] === e.target); if (k) k.seen = e.isIntersecting; } }, { rootMargin: "120px" });
    for (const m of made) { const el = canvases.current[m.clip]; if (el) io?.observe(el); }

    const clock = new THREE.Clock();
    const v = new THREE.Vector3(), target = new THREE.Vector3(), hv = new THREE.Vector3();
    let raf = 0, n = 0;
    /* Many squares: each draws every other frame, half of them a frame (its clock still runs true). */
    const every = made.length > 6 ? 2 : 1;
    const owed = made.map(() => 0);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.1);
      n++;
      made.forEach((m, i) => {
        owed[i]! += dt;
        if (!m.seen || (i + n) % every) return;
        const el = canvases.current[m.clip];
        const g = el?.getContext("2d");
        if (!el || !g) return;
        m.mixer.update(owed[i]!); owed[i] = 0;
        const L = live.current;
        if (!aimBody(m, L.view, L.box, L.tint)) return;
        renderer.render(m.scene, m.cam);
        if (el.width !== px) { el.width = px; el.height = px; }
        g.clearRect(0, 0, px, px);
        g.drawImage(renderer.domElement, 0, 0);
        if (!m.frames++) el.setAttribute("data-drawn", "1");
      });
    };
    tick();
    const hook: Hook = { cells: () => made.map((m) => ({ clip: m.clip, shot: (live.current.view === "overhead" ? OVERHEAD : m.shot).id, rel: m.rel, centre: m.centre, frames: m.frames, dist: Math.round(m.dist * 1000) / 1000, turn: { ...m.turn }, box: m.boxKey })) };
    (window as unknown as { __moveGrid?: Hook }).__moveGrid = hook;
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      const w = window as unknown as { __moveGrid?: Hook };
      if (w.__moveGrid === hook) delete w.__moveGrid;
      for (const m of made) freeBody(m);
      cells.current = [];
      renderer.dispose(); renderer.forceContextLoss();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, cell]);

  /* A drag turns that square's model: round with left and right, over the top with up and down. */
  const drag = (clip: string) => dragTurn(() => cells.current.find((x) => x.clip === clip));
  const back = (clip: string) => (e: React.MouseEvent<HTMLCanvasElement>) => { const m = cells.current.find((x) => x.clip === clip); if (m) { m.turn.az = 0; m.turn.el = 0; e.currentTarget.removeAttribute("data-turned"); } };

  if (file === "off") return <span data-move-grid="off" style={{ color: DIM, font: `600 12px ${SANS}` }}>This model did not open here.</span>;
  if (!file) return <span data-move-grid="loading" style={{ color: DIM, font: `600 12px ${SANS}` }}>Reading its moves…</span>;
  return (
    <div data-move-grid={file.names.length} data-move-view={view} style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${Math.min(cell, 260)}px, 1fr))`, gap: 10 }}>
      {file.names.map((clip) => {
        const shot = view === "overhead" ? OVERHEAD : shotFor(clip);
        return (
          <figure key={clip} data-move-cell={clip || "still"} data-shot={shot.id} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6, minWidth: 0, padding: 6, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)" }}>
            <canvas ref={(el) => { canvases.current[clip] = el; }} data-move-canvas={clip || "still"} width={cell} height={cell} onPointerDown={drag(clip)} onDoubleClick={back(clip)}
              title="Drag to turn it; double-click puts the shot back"
              style={{ display: "block", width: "100%", aspectRatio: "1 / 1", borderRadius: 9, background: SKY, cursor: "grab", touchAction: "none" }} />
            <figcaption style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
              <span style={{ display: "grid", placeItems: "center", width: 26, height: 26, flex: "none", borderRadius: 13, border: `1px solid ${tint}66`, background: "rgba(8,6,20,0.5)" }}><IconOf icon={clip ? clipIcon(clip) : "idle"} size={13} colour={INK} /></span>
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span data-move-name="" style={{ color: INK, font: `700 13px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{clip ? clipLabel(clip) : "still"}</span>
                <span data-move-shot="" style={{ color: DIM, font: `500 10.5px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{shot.label}</span>
              </span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
