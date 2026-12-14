"use client";
/**
 * 🧩 CPANELQ (J, 9 Dec: "i d prefer it put my models in a 3d rotatable stationary view which is what i also want to see
 * in the c panel"; "on hover i want all of them to be slowly rotating models that perform what each one says"): one
 * model take standing still in the middle, turning slowly, playing its own clip; a drag turns it by hand.
 *
 * One WebGL context per view, drawn only while it is on screen and the tab is visible; the model file is fetched once
 * per address and shared (each view clones it). Everything is freed when the view goes.
 */
import * as React from "react";
import { atRest } from "@/core/lib/atRest";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { bodyBox, frameCamera, lightFor } from "@/features/models/poseTile";

const files = new Map<string, Promise<GLTF>>();
function load(url: string): Promise<GLTF> {
  let p = files.get(url);
  if (!p) { p = new GLTFLoader().loadAsync(url); files.set(url, p); p.catch(() => files.delete(url)); }
  return p;
}

/** The clip an option names (exact name first, then a name that holds it), else the file's first clip. */
export function clipFor(clips: { name: string }[], want: string): number {
  if (!clips.length) return -1;
  const w = want.trim().toLowerCase();
  if (w) {
    const exact = clips.findIndex((c) => c.name.toLowerCase() === w);
    if (exact >= 0) return exact;
    const part = clips.findIndex((c) => c.name.toLowerCase().includes(w) || w.includes(c.name.toLowerCase()));
    if (part >= 0) return part;
  }
  return 0;
}

/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec: "the model 3d view good camera angle and a light placed in the angle that makes it look best";
 * "a camera angle that on hover plays the animations but you cant drag"): `best` frames it as the Home cards do (a
 * three-quarter view from in front, lit by a sun, a sky fill and a rim); `spin` false holds it still at that angle.
 */
export function TurnTake({ url, clip = "", w, h, drag = true, label = "", spin = true, best = false }: { url: string; clip?: string; w: number; h: number; drag?: boolean; label?: string; spin?: boolean; best?: boolean }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");
  React.useEffect(() => {
    const el = host.current;
    if (!el || w < 8 || h < 8) return;
    let gone = false, raf = 0, seen = true;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("data-turn-take-canvas", "");
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    if (!best) { scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 3, 2); scene.add(sun); }
    const camera = new THREE.PerspectiveCamera(32, w / h, 0.01, 100);
    camera.position.set(0, 0.45, 2.8); camera.lookAt(0, 0, 0);
    const turn = new THREE.Group(); scene.add(turn);
    let yaw = best ? 0 : 0.5, pitch = 0, held: { x: number; y: number } | null = null, mixer: THREE.AnimationMixer | null = null;
    const down = (e: PointerEvent) => { if (!drag) return; held = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); e.stopPropagation(); };
    const move = (e: PointerEvent) => { if (!held) return; yaw += (e.clientX - held.x) * 0.012; pitch = Math.max(-1, Math.min(1, pitch + (e.clientY - held.y) * 0.01)); held = { x: e.clientX, y: e.clientY }; };
    const up = () => { held = null; };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((es) => { seen = es.some((x) => x.isIntersecting); }) : null;
    io?.observe(el);
    const clock = new THREE.Clock();
    const frame = () => {
      if (gone) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, clock.getDelta());
      if (!seen || document.hidden || atRest("calm")) return;
      if (!held && spin) yaw += dt * 0.45;
      turn.rotation.set(pitch, yaw, 0);
      mixer?.update(dt);
      renderer.render(scene, camera);
    };
    load(url).then((g) => {
      if (gone) return;
      const model = cloneSkinned(g.scene);
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const s = 1.6 / Math.max(size.x, size.y, size.z, 1e-3);
      model.position.sub(mid).multiplyScalar(s); model.scale.setScalar(s);
      turn.add(model);
      const k = clipFor(g.animations, clip);
      if (k >= 0) { mixer = new THREE.AnimationMixer(model); mixer.clipAction(g.animations[k]!).play(); mixer.update(0); }
      if (best) { const b = bodyBox(turn); lightFor(scene, b); frameCamera(turn, b, camera); }
      setState("ready");
    }).catch(() => { if (!gone) setState("failed"); });
    frame();
    return () => {
      gone = true; cancelAnimationFrame(raf); io?.disconnect();
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      mixer?.stopAllAction();
      turn.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); });
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, [url, clip, w, h, drag, spin, best]);
  return (
    <div ref={host} data-turn-take={state} data-turn-clip={clip} aria-label={label ? `${label}, turning slowly${drag ? "; drag to turn it" : ""}` : undefined}
      style={{ position: "relative", width: w, height: h, cursor: drag ? "grab" : "default", touchAction: "none" }}>
      {state !== "ready" ? <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11, color: "#a9b6c8", pointerEvents: "none" }}>{state === "failed" ? "The model did not load" : "Loading the model…"}</span> : null}
    </div>
  );
}
