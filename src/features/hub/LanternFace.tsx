"use client";
/**
 * 🏮 LANTERNWALL part 2 (J, 1 Dec 2026): "The Lanterns icon I want represented like a profile picture by one of the
 * models: the dark lantern with its glowing loop going when I hover it on this screen; the model floating shouldn't be
 * this icon but the literal model of my lantern."
 *
 * The Lanterns project's face is J's own Dark Lantern (`public/models/dark_lantern_g3.glb`, the file with the baked
 * G3 charge, `models/float/charge.ts`), drawn live in a small round window. Still, it holds one glowing moment of the
 * charge; while the pointer is on it (or on the button it sits in) the charge plays on its seamless loop and the
 * lantern turns slowly. three.js is loaded only when the face scrolls into view, so Home carries none of it until then.
 */
import * as React from "react";
import { Lamp } from "lucide-react";
import { letGo, watchContext } from "./floor/contextCare";

export const LANTERN_FACE_URL = "/models/dark_lantern_g3.glb";
/** The moment the still face holds, as a share of the charge's loop (the glass lit, before the release). */
export const STILL_AT = 0.42;

/** Every live face, for the checks (`__lanternFace.charge()`). */
const engines = new Set<Engine>();
type Engine = { draw: (dt: number, turn: boolean) => void; still: () => void; dispose: () => void; charge: () => unknown };

async function makeEngine(canvas: HTMLCanvasElement, px: number): Promise<Engine> {
  const THREE = await import("three");
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
  const { chargeOf, ChargePlayer } = await import("@/features/models/float/charge");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(px, px, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  /* The room it reflects is drawn on the graphics card, so it is made again when a lost picture comes back. */
  const room = () => { const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); scene.environment = t; return t; };
  let env = room();
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xfff1dc, 1.4);
  key.position.set(2, 3, 4);
  scene.add(key);
  const gltf = await new GLTFLoader().loadAsync(LANTERN_FACE_URL).catch((e: unknown) => { env.dispose(); letGo(renderer); throw e; });
  const pivot = new THREE.Group();
  scene.add(pivot);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  model.position.sub(mid);
  pivot.add(model);
  const timeline = chargeOf(gltf.parser?.json);
  const charge = timeline ? new ChargePlayer(timeline, model) : null;
  const tall = Math.max(size.y, size.x, size.z);
  const camera = new THREE.PerspectiveCamera(30, 1, tall / 100, tall * 20);
  const dist = (tall * 0.62) / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, tall * 0.08, dist);
  camera.lookAt(0, 0, 0);
  pivot.rotation.y = -0.5;
  const still = () => { if (charge) charge.seek(charge.duration * STILL_AT); renderer.render(scene, camera); };
  still();
  const care = watchContext(canvas, { onRestored: () => { env.dispose(); env = room(); still(); } });
  return {
    draw: (dt, turn) => { charge?.tick(dt); if (turn) pivot.rotation.y += dt * 0.6; renderer.render(scene, camera); },
    still,
    charge: () => charge?.state() ?? null,
    dispose: () => {
      model.traverse((o) => {
        const m = o as import("three").Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
      });
      care.stop(); env.dispose(); letGo(renderer);
    },
  };
}

/** The Dark Lantern as a round profile picture; its glow loop plays on hover. `size` is its width in pixels. */
export function LanternFace({ size, glow = "#9be342" }: { size: number; glow?: string }) {
  const wrap = React.useRef<HTMLSpanElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [state, setState] = React.useState<"waiting" | "loading" | "ready" | "playing" | "off">("waiting");
  const engine = React.useRef<Engine | null>(null);

  /* Loaded once it is near the screen. */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el || state !== "waiting") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); setState("loading"); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [state]);
  React.useEffect(() => {
    if (state !== "loading" || !canvas.current) return;
    let gone = false;
    makeEngine(canvas.current, size).then((e) => { if (gone) e.dispose(); else { engine.current = e; engines.add(e); setState("ready"); } }, () => { if (!gone) setState("off"); });
    return () => { gone = true; };
  }, [state, size]);
  React.useEffect(() => () => { if (engine.current) { engines.delete(engine.current); engine.current.dispose(); } engine.current = null; }, []);

  /* Hover on the face or on the button it sits in plays the loop; leaving holds the still moment again. */
  React.useEffect(() => {
    const el = wrap.current;
    const host = (el?.closest("button, a, [data-lantern-host]") as HTMLElement | null) ?? el;
    if (!host || (state !== "ready" && state !== "playing")) return;
    const on = () => setState("playing");
    const off = () => { setState("ready"); engine.current?.still(); };
    host.addEventListener("pointerenter", on);
    host.addEventListener("pointerleave", off);
    return () => { host.removeEventListener("pointerenter", on); host.removeEventListener("pointerleave", off); };
  }, [state]);
  React.useEffect(() => {
    if (state !== "playing") return;
    let raf = 0, last = performance.now();
    const step = (now: number) => { engine.current?.draw(Math.min(0.1, (now - last) / 1000), true); last = now; raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const live = state === "ready" || state === "playing";
  return (
    <span ref={wrap} data-lantern-face={state} aria-label="Dark Lantern" role="img"
      style={{ position: "relative", display: "grid", placeItems: "center", width: size, height: size, flex: "none", borderRadius: "50%", overflow: "hidden",
        background: `radial-gradient(circle at 50% 55%, ${glow}${state === "playing" ? "55" : "2e"}, rgba(8,6,20,0.92) 68%)`,
        boxShadow: `0 0 ${state === "playing" ? size * 0.45 : size * 0.22}px ${glow}${state === "playing" ? "88" : "44"}, inset 0 0 0 1px ${glow}66`,
        transition: "box-shadow 260ms ease, background 260ms ease" }}>
      <canvas ref={canvas} width={size} height={size} style={{ position: "absolute", inset: 0, width: size, height: size, opacity: live ? 1 : 0, transition: "opacity 240ms ease" }} />
      {live ? null : <Lamp size={Math.round(size * 0.42)} style={{ color: glow, opacity: 0.8 }} />}
    </span>
  );
}

if (typeof window !== "undefined") {
  (window as unknown as { __lanternFace?: unknown }).__lanternFace = {
    state: () => [...document.querySelectorAll("[data-lantern-face]")].map((e) => e.getAttribute("data-lantern-face")),
    charge: () => [...engines].map((e) => e.charge()),
  };
}
