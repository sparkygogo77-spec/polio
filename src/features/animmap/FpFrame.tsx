"use client";
/**
 * 🏠 HOMEHUB2 (J, 10 Dec 03:41: "if its a 1st person animation i want a small frame from the camera 95% accurate of
 * what the arm looks like if you were playing but maybe a slightly 5+ degree lower fov than quake pro, but quake pro
 * needs to look good too").
 *
 * The first-person frame: the step's take played on the lab's own rig (`fplab/stage.ts` LabRig: the player's arm, the
 * held lantern or the ring fist, the constructs, drawn as the game draws the hand: its own pass at the game's fixed
 * 70° hand view) over a small block world seen at 105°, five under Quake Pro; one press shows Quake Pro's 110°. The
 * world's view changes with the press and the arm does not, exactly as in the game.
 */
import * as React from "react";
import * as THREE from "three";
import { sampleTake, type Take } from "@/features/fplab/clip";
import { LabRig, type Grip, type PlayHost } from "@/features/fplab/stage";
import lanternCharge from "@/features/fplab/clips/lantern-charge.json";
import ringConstruct from "@/features/fplab/clips/ring-construct.json";
import gripDefaults from "@/features/fplab/grips.json";
import { FP_VIEWS } from "@/features/hub/stage/moveShots";
import { letGo, watchContext } from "@/features/hub/floor/contextCare";
import type { ClipRef } from "./mapRules";

type ClipFile = { id: string; item: string; takes: Take[] };
const FILES: Record<string, ClipFile> = { "lantern-charge": lanternCharge as unknown as ClipFile, "ring-construct": ringConstruct as unknown as ClipFile };
const ITEM_URL: Record<string, string> = { dark_lantern: "/models/dark_lantern.glb" };
const FALLBACK: Grip = { p: [0, 0.02, -0.04], r: [0, 25, 0], s: 0.6 };
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const EYE = 1.62;

/** A few blocks of world in front of the eye, so the view's width reads: a checked floor, posts either side, a far wall. */
function world(): THREE.Scene {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x8fb7ea);
  s.add(new THREE.HemisphereLight(0xffffff, 0x4a5a3a, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.4); sun.position.set(-3, 6, 2); s.add(sun);
  const block = new THREE.BoxGeometry(1, 1, 1);
  const mats = [0x5d9c4a, 0x528d42, 0x8a8f98, 0x6f5a3c].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const put = (x: number, y: number, z: number, m: number) => { const b = new THREE.Mesh(block, mats[m]); b.position.set(x + 0.5, y + 0.5, z + 0.5); s.add(b); };
  for (let x = -9; x < 9; x++) for (let z = -16; z < 3; z++) put(x, -1, z, (x + z) & 1);
  for (const x of [-4, 3]) for (const z of [-4, -8, -12]) for (let y = 0; y < 3; y++) put(x, y, z, 3);
  for (let x = -9; x < 9; x++) for (let y = 0; y < 2; y++) put(x, y, -16, 2);
  return s;
}

export function FpFrame({ clip, tint, w = 288 }: { clip: ClipRef; tint: string; w?: number }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState(FP_VIEWS[0]!.id);
  const [state, setState] = React.useState<"loading" | "on" | "off">("loading");
  const fov = (FP_VIEWS.find((v) => v.id === view) ?? FP_VIEWS[0]!).fov;
  const live = React.useRef({ fov, clip });
  live.current = { fov, clip };
  const file = FILES[clip.file];
  const take = file?.takes.find((t) => t.id === clip.take) ?? null;
  const h = Math.round((w * 10) / 16);

  React.useEffect(() => {
    const box = host.current;
    if (!box || !take || !file) { setState("off"); return; }
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { setState("off"); return; }
    setState("loading");
    let ready = false;
    const care = watchContext(renderer.domElement, {
      onLost: () => setState("off"),
      onRestored: () => setState(ready ? "on" : "loading"),
    });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
    renderer.domElement.setAttribute("data-fp-frame-canvas", "");
    box.appendChild(renderer.domElement);
    const scene3 = world();
    const camera = new THREE.PerspectiveCamera(live.current.fov, w / h, 0.05, 200);
    camera.position.set(0, EYE, 0);
    camera.lookAt(0, EYE, -1);
    const play: PlayHost = { scene3, camera, player: { pos: [0, 0, 0] }, input: { pitch: 0 }, rider: null };
    const rig = new LabRig(play);
    rig.setView("fp");
    rig.setTake(take);
    const grips = gripDefaults as unknown as Record<string, { fp?: Grip }>;
    rig.setGrip("fp", grips[file.item]?.fp ?? FALLBACK);
    let gone = false, raf = 0, seen = true;
    const itemSettled = () => {
      ready = true;
      if (!gone && !care.lost()) setState("on");
    };
    void rig.setItem(file.item === "ring" ? null : ITEM_URL[file.item] ?? ITEM_URL.dark_lantern!).then(itemSettled, itemSettled);
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); });
    io?.observe(box);
    const t0 = performance.now();
    let frames = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!seen || care.lost()) return;
      const c = live.current.clip;
      const from = c.from ?? 0, to = c.to ?? take.duration;
      const t = from + (((now - t0) / 1000) % Math.max(0.1, to - from));
      if (camera.fov !== live.current.fov) { camera.fov = live.current.fov; camera.updateProjectionMatrix(); }
      const at = sampleTake(take, t);
      rig.pose(at);
      rig.setConstruct(t, at.construct.alpha, at.construct.formed);
      rig.view3(camera);
      renderer.render(scene3, camera);
      rig.overlay(renderer);
      if (!frames++) box.setAttribute("data-drawn", "1");
      box.setAttribute("data-world-fov", String(camera.fov));
      box.setAttribute("data-hand-fov", String(rig.handCam.fov));
    };
    raf = requestAnimationFrame(tick);
    return () => {
      gone = true;
      care.stop();
      cancelAnimationFrame(raf);
      io?.disconnect();
      rig.dispose();
      scene3.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); } });
      renderer.domElement.remove();
      letGo(renderer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.file, clip.take, w, h]);

  if (!take) return null;
  return (
    <figure data-fp-frame={`${clip.file}/${clip.take}`} data-fp-view={view} data-fp-state={state} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6, width: w, maxWidth: "100%" }}>
      <div ref={host} style={{ position: "relative", width: "100%", aspectRatio: "16 / 10", borderRadius: 10, overflow: "hidden", border: `1px solid ${tint}88`, background: "#0a0c18" }}>
        {state === "off" && (
          <span role="status" className="absolute inset-0 z-10 grid place-items-center p-3 text-center text-plain" style={{ background: "inherit", color: DIM }}>
            3D preview paused — WebGL context busy
          </span>
        )}
      </div>
      <figcaption style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <span style={{ color: DIM, font: `700 10px ${SANS}`, letterSpacing: ".08em", textTransform: "uppercase" }}>From your eyes</span>
        <span style={{ flex: 1 }} />
        {FP_VIEWS.map((v) => (
          <button key={v.id} type="button" data-fp-fov={v.fov} aria-pressed={v.id === view} title={v.id === "quake" ? "The game's widest view" : "Five degrees under Quake Pro"} onClick={() => setView(v.id)}
            style={{ height: 22, padding: "0 8px", borderRadius: 7, cursor: "pointer", border: `1px solid ${v.id === view ? tint : EDGE}`, background: v.id === view ? `${tint}26` : "transparent", color: v.id === view ? INK : DIM, font: `700 11px ${SANS}` }}>{v.label}</button>
        ))}
      </figcaption>
    </figure>
  );
}
