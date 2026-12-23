"use client";
/**
 * 📺 TESTBOX: the simulated replay's picture. The test's scene blocks, the stand-in (a figure facing where it looks) and
 * its mobs, seen from the script's own camera; drag turns the view round the scene, the wheel moves closer. This is the
 * Builder's look (plain lit blocks), not J's shaders: the box says so above it.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { letGo } from "@/features/hub/floor/contextCare";
import type { Frame, TestScript } from "./sim";
import { poseFigure, zombieFigure, type Figure } from "@/features/zombies/figure";

export type View3DHandle = { canvas: () => HTMLCanvasElement | null };

const BLOCK_COLOURS: Record<string, number> = { stone_bricks: 0x7b7e83, zm_window: 0x6b4a2b, stone: 0x8a8d91, grass_block: 0x6aa84f, dirt: 0x8b5a2b, oak_planks: 0xb8945f, sand: 0xdbcf8e, water: 0x3f76e4, glass: 0xcfe8ff };
const MOB_COLOURS: Record<string, number> = { cow: 0x5b3a29, rage_cat: 0xe0782f, zombie: 0x4f8a3c, pig: 0xf0a0a0, sheep: 0xeeeeee };
const colourOf = (id: string, table: Record<string, number>, d: number) => table[id.split(":").pop() ?? ""] ?? d;

export const View3D = forwardRef<View3DHandle, { script: TestScript; frame: Frame | null }>(function View3D({ script, frame }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const st = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; standin: THREE.Group; mobs: Map<string, THREE.Mesh>; draw: () => void; orbit: { yaw: number; pitch: number; dist: number; look: THREE.Vector3 }; zombies: Map<string, Figure & { tick: number }>; windows: Map<string, THREE.Mesh[]> } | null>(null);

  useImperativeHandle(ref, () => ({ canvas: () => st.current?.renderer.domElement ?? null }), []);

  /* The scene, built once per script. */
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.dataset.testboxCanvas = "";
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9cc7f0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 12, 4);
    scene.add(sun);
    const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
    /* 🧟 a window's boards, drawn one plank each so a torn one goes (the frame says how many are left). */
    const windows = new Map<string, THREE.Mesh[]>();
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 });
    for (const b of script.scene ?? []) {
      if (/(^|:)(air|cave_air)$/.test(b.block)) continue;
      if (/zm_window$/.test(b.block)) {
        for (let x = Math.min(b.from[0], b.to[0]); x <= Math.max(b.from[0], b.to[0]); x++) for (let y = Math.min(b.from[1], b.to[1]); y <= Math.max(b.from[1], b.to[1]); y++) for (let z = Math.min(b.from[2], b.to[2]); z <= Math.max(b.from[2], b.to[2]); z++) {
          const planks: THREE.Mesh[] = [];
          for (let i = 0; i < 6; i++) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.9), plankMat);
            p.position.set(x + 0.5, y + 0.14 + i * 0.24, z + 0.5);
            p.rotation.y = (i % 2 ? 0.08 : -0.08);
            scene.add(p); planks.push(p);
          }
          windows.set(`${x},${y},${z}`, planks);
        }
        continue;
      }
      const lo = b.from.map((v, i) => Math.min(v, b.to[i]!)), hi = b.from.map((v, i) => Math.max(v, b.to[i]!) + 1);
      const g = new THREE.BoxGeometry(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!);
      const m = new THREE.MeshStandardMaterial({ color: colourOf(b.block, BLOCK_COLOURS, 0x9a9a9a), roughness: 0.95 });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set((lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2);
      scene.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
      edges.position.copy(mesh.position);
      scene.add(edges);
      geos.push(g, edges.geometry); mats.push(m, edges.material as THREE.Material);
    }
    /* The stand-in: a body, a head and a nose pointing where it looks. */
    const standin = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.3), new THREE.MeshStandardMaterial({ color: 0x3b82f6 }));
    body.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshStandardMaterial({ color: 0xf2c9a0 }));
    head.position.y = 1.55;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    nose.position.set(0, 1.55, 0.3);
    standin.add(body, head, nose);
    scene.add(standin);
    const mobs = new Map<string, THREE.Mesh>();
    for (const m of script.mobs ?? []) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 1.2), new THREE.MeshStandardMaterial({ color: colourOf(m.id, MOB_COLOURS, 0xa855f7) }));
      mesh.position.set(m.at[0], m.at[1] + 0.45, m.at[2]);
      scene.add(mesh); mobs.set(m.name, mesh);
    }
    const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 400);
    const at = new THREE.Vector3(...(script.camera?.at ?? [-5, 6, -5])), look = new THREE.Vector3(...(script.camera?.look ?? [3, 1, 3]));
    const off = at.clone().sub(look);
    const orbit = { yaw: Math.atan2(off.x, off.z), pitch: Math.asin(Math.max(-1, Math.min(1, off.y / off.length()))), dist: off.length(), look };
    const draw = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%"; }
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const c = Math.cos(orbit.pitch);
      camera.position.set(look.x + Math.sin(orbit.yaw) * c * orbit.dist, look.y + Math.sin(orbit.pitch) * orbit.dist, look.z + Math.cos(orbit.yaw) * c * orbit.dist);
      camera.lookAt(look);
      renderer.render(scene, camera);
    };
    st.current = { renderer, scene, camera, standin, mobs, draw, orbit, zombies: new Map(), windows };
    /* Drag turns, wheel moves in: only when not marking (the pen layer sits over the canvas then). */
    let drag: { x: number; y: number } | null = null;
    const cv = renderer.domElement;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.01; orbit.pitch = Math.max(-0.2, Math.min(1.45, orbit.pitch + (e.clientY - drag.y) * 0.01)); drag = { x: e.clientX, y: e.clientY }; draw(); };
    const up = () => { drag = null; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); orbit.dist = Math.max(2, Math.min(80, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9))); draw(); };
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("wheel", wheel, { passive: false });
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    draw();
    return () => {
      ro.disconnect();
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("wheel", wheel);
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose(); });
      geos.length = 0; mats.length = 0;
      letGo(renderer);
      cv.remove();
      st.current = null;
    };
  }, [script]);

  /* Each tick: move the stand-in and the mobs, draw once. */
  useEffect(() => {
    const s = st.current;
    if (!s || !frame) return;
    s.standin.position.set(frame.p[0], frame.p[1], frame.p[2]);
    s.standin.rotation.y = (-frame.yaw * Math.PI) / 180;
    for (const m of frame.mobs) {
      const mesh = s.mobs.get(m.name);
      if (!mesh) continue;
      mesh.visible = m.alive;
      mesh.position.set(m.p[0], m.p[1] + 0.45, m.p[2]);
    }
    /* 🧟 the zombies of a zombies test: blocky figures, each posed by its tier, rising, crawling. */
    for (const m of frame.mobs) {
      if (!m.tier) continue;
      let z = s.zombies.get(m.name);
      if (!z) { z = { ...zombieFigure(), tick: frame.tick }; s.zombies.set(m.name, z); s.scene.add(z.root); z.root.position.set(m.p[0], m.p[1], m.p[2]); }
      const moved = frame.tick === z.tick + 1 ? Math.hypot(m.p[0] - z.root.position.x, m.p[2] - z.root.position.z) : 0;
      z.tick = frame.tick;
      z.root.visible = m.alive;
      z.root.position.set(m.p[0], m.p[1], m.p[2]);
      z.root.rotation.y = (-(m.yaw ?? 0) * Math.PI) / 180;
      poseFigure(z, { tier: m.tier, moved, crawl: !!m.crawl, rise: (m.rise ?? 0) / 20, t: frame.tick / 20 });
    }
    for (const b of frame.zm?.boards ?? []) { const pl = s.windows.get(b.at.join(",")); pl?.forEach((p, i) => { p.visible = i < b.boards; }); }
    s.draw();
  }, [frame]);

  return <div ref={host} data-testbox-view3d="" className="absolute inset-0" />;
});
