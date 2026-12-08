"use client";
/**
 * 🎞 GENFEED item 4 (J, 8 Dec 02:04: "for the models that will be in the chat panes instead make them a floating grid
 * of 3d rotatable models preferably transparent backgrounds"): each finished 3D sample is a small see-through canvas
 * that turns slowly by itself and follows a drag; the tiles bob gently, so the grid floats over the pane.
 *
 * One WebGL context per tile, so at most MAX_TILES are drawn (a browser keeps about sixteen); the rest are listed.
 * A tile renders only while it is on screen and the tab is visible.
 */
import * as React from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { blobs, type Sample } from "./genStore";

export const MAX_TILES = 6;

function Turnable({ s }: { s: Sample }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");
  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false, raf = 0, seen = true;
    const size = el.clientWidth || 120;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("data-gen-model-canvas", "");
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 3, 2); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    camera.position.set(0, 0.35, 2.6); camera.lookAt(0, 0, 0);
    const turn = new THREE.Group(); scene.add(turn);
    let yaw = 0, pitch = 0, drag: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); e.stopPropagation(); };
    const move = (e: PointerEvent) => { if (!drag) return; yaw += (e.clientX - drag.x) * 0.012; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag.y) * 0.012)); drag = { x: e.clientX, y: e.clientY }; };
    const up = () => { drag = null; };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    const io = new IntersectionObserver((es) => { seen = es.some((x) => x.isIntersecting); if (seen && !raf) raf = requestAnimationFrame(frame); });
    io.observe(el);
    const frame = () => {
      raf = 0;
      if (gone || !seen || document.visibilityState === "hidden") return;
      if (!drag) yaw += 0.008;
      turn.rotation.set(pitch, yaw, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    void (async () => {
      const b = await blobs.get(s.id);
      if (!b || gone) { if (!gone) setState("failed"); return; }
      try {
        const g = await new GLTFLoader().parseAsync(await b.arrayBuffer(), "");
        if (gone) return;
        const box = new THREE.Box3().setFromObject(g.scene);
        const c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3());
        const k = 1.4 / Math.max(d.x, d.y, d.z, 1e-6);
        g.scene.position.sub(c).multiplyScalar(k); g.scene.scale.setScalar(k);
        turn.add(g.scene);
        setState("ready");
        raf = requestAnimationFrame(frame);
      } catch { if (!gone) setState("failed"); }
    })();
    return () => {
      gone = true; cancelAnimationFrame(raf); io.disconnect();
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; mats.forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, [s.id]);
  return (
    <div ref={host} data-gen-model={s.id} data-gen-model-state={state} title={`${s.prompt}\nDrag to turn it.`}
      style={{ position: "relative", aspectRatio: "1", cursor: "grab", touchAction: "none", animation: "genfeed-float 4.5s ease-in-out infinite", animationDelay: `${(s.seed % 9) * -0.5}s` }}>
      {state !== "ready" ? <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#b9c6d8", pointerEvents: "none" }}>{state === "failed" ? "could not open" : "opening…"}</span> : null}
    </div>
  );
}

/** The floating grid: no backdrop behind the models, only the pane itself. */
export function ModelGrid({ samples }: { samples: Sample[] }) {
  const shown = samples.slice(-MAX_TILES);
  const rest = samples.length - shown.length;
  return (
    <div data-gen-models={shown.length}>
      <style>{"@keyframes genfeed-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}@media (prefers-reduced-motion: reduce){[data-gen-model]{animation:none!important}}"}</style>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 6 }}>
        {shown.map((s) => <Turnable key={s.id} s={s} />)}
      </div>
      {rest > 0 ? <span style={{ fontSize: 10.5, color: "#b9c6d8" }}>{rest} older {rest === 1 ? "model" : "models"} not drawn (the newest {MAX_TILES} turn here).</span> : null}
    </div>
  );
}
