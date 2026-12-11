"use client";
/**
 * 🏠 HOMEHUB5: Home's projects as the chat ring is drawn (J, 10 Dec 2026; `ringPlan.ts` has his words). New is the sun
 * in the middle; every project is one lit ring round it, its mark on the ring where the projects spread evenly; six of
 * its models orbit on its ring in 3D, evenly spaced, each turning slowly, each a press that opens it. Dragging the
 * empty board turns it and tilts it, and a fling keeps turning until it settles, as on the chat ring; a double-click
 * puts the view back.
 *
 * One WebGL canvas draws every ring and model (never one per model); the presses are buttons laid over it, moved to
 * where each model is every frame, so each stays pressable, keyboard-reachable and readable by the tests. Frames run
 * only while the board is on screen and the tab is shown.
 */
import * as React from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { bodyBox } from "@/features/models/poseTile";
import { markAngle, PER_RING, ringRadius, slotAngle, type RingModel } from "./ringPlan";

const SANS = "Inter, system-ui, sans-serif";
const INK = "#f6f1ff";

export type RingProject = { id: string; name: string; colour: string; models: RingModel[]; mark: React.ReactNode; title: string; onOpen: () => void; onModel: (m: RingModel) => void };

const files = new Map<string, Promise<GLTF>>();
let loading = 0;
const waiting: (() => void)[] = [];
/** Three files at a time from the Helper, so six rings do not ask for forty files at once. */
function load(url: string): Promise<GLTF> {
  let p = files.get(url);
  if (!p) {
    p = new Promise<void>((go) => { if (loading < 3) { loading++; go(); } else waiting.push(() => { loading++; go(); }); })
      .then(() => new GLTFLoader().loadAsync(url))
      .finally(() => { loading--; waiting.shift()?.(); });
    p.catch(() => files.delete(url));
    files.set(url, p);
  }
  return p;
}

const TILT0 = 0.42, YAW0 = 0;
/** The first ring stands clear of the sun (New) and its mark. */
const INNER = 3;
const TILT_MIN = 0.12, TILT_MAX = 1.25;

type Slot = { holder: THREE.Group; model: RingModel | null; ring: number; slot: number; size: number; hit: HTMLButtonElement | null; hover: boolean; ready: boolean };

export function ProjectRings({ rings, sun }: { rings: RingProject[]; sun: React.ReactNode }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const sunRef = React.useRef<HTMLDivElement>(null);
  const marks = React.useRef<(HTMLButtonElement | null)[]>([]);
  const hits = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const [w, setW] = React.useState(900);
  const [hover, setHover] = React.useState<{ name: string; x: number; y: number } | null>(null);
  const H = Math.round(Math.max(340, Math.min(540, w * 0.4 + rings.length * 8)));
  const view = React.useRef({ yaw: YAW0, tilt: TILT0, vyaw: 0, vtilt: 0, drag: null as null | { x: number; y: number; t: number; moved: boolean } });

  /* The key of every ring's models, so the scene is built again only when what orbits changes. */
  const shape = rings.map((r) => `${r.id}=${r.colour}=${r.models.map((m) => m.url).join(",")}`).join("|");
  const ringsRef = React.useRef(rings);
  ringsRef.current = rings;

  React.useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth)));
    ro.observe(el);
    setW(Math.round(el.clientWidth));
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    const cv = canvas.current, el = wrap.current;
    if (!cv || !el) return;
    const list = ringsRef.current;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1840, 1.7));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.2); key.position.set(4, 8, 6); scene.add(key);
    const sunLight = new THREE.PointLight(0xffc670, 30, 14, 1.6); scene.add(sunLight);
    const board = new THREE.Group(); scene.add(board);
    let gone = false, raf = 0, last = performance.now(), t = 0, shown = true;
    const grown = new THREE.Vector3();

    const n = list.length;
    const outer = Math.max(5.2, INNER + 0.6 + n * 0.95);
    const gap = n > 1 ? (outer - INNER) / (n - 1) : 2;
    const size = Math.min(0.85, Math.max(0.5, gap * 0.8));
    const slots: Slot[] = [];
    const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
    const bead = new THREE.SphereGeometry(0.07, 12, 8); geos.push(bead);
    list.forEach((p, i) => {
      const r = ringRadius(i, n, INNER, outer);
      const col = new THREE.Color(p.colour);
      const line = new THREE.TorusGeometry(r, 0.018, 6, 180); geos.push(line);
      const glow = new THREE.TorusGeometry(r, 0.07, 6, 180); geos.push(glow);
      const lm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8 }); mats.push(lm);
      const gm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }); mats.push(gm);
      const a = new THREE.Mesh(line, lm), b = new THREE.Mesh(glow, gm);
      a.rotation.x = b.rotation.x = Math.PI / 2;
      board.add(a, b);
      const bm = new THREE.MeshBasicMaterial({ color: col }); mats.push(bm);
      for (let s = 0; s < PER_RING; s++) {
        const holder = new THREE.Group();
        board.add(holder);
        const model = p.models[s] ?? null;
        const slot: Slot = { holder, model, ring: i, slot: s, size, hit: null, hover: false, ready: false };
        if (!model) holder.add(new THREE.Mesh(bead, bm));
        else {
          const wait = new THREE.Mesh(bead, bm); wait.scale.setScalar(1.6); holder.add(wait);
          void load(model.url).then((g) => {
            if (gone) return;
            const body = cloneRig(g.scene);
            const box = bodyBox(body);
            const dim = box.getSize(new THREE.Vector3());
            const k = size / Math.max(dim.x, dim.y, dim.z, 1e-3);
            body.scale.setScalar(k);
            const c = box.getCenter(new THREE.Vector3());
            body.position.set(-c.x * k, -c.y * k, -c.z * k);
            holder.remove(wait);
            holder.add(body);
            slot.ready = true;
            el.dataset.loaded = String(slots.filter((x) => x.ready).length);
          }).catch(() => { if (!gone) { el.dataset.failed = String(Number(el.dataset.failed ?? 0) + 1); } });
        }
        slots.push(slot);
      }
    });

    const v = new THREE.Vector3();
    const place = (x: number, z: number) => v.set(x, 0, z).applyMatrix4(board.matrixWorld).project(camera);
    const frame = (now: number) => {
      raf = 0;
      if (gone) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const vw = view.current;
      if (!vw.drag) {
        vw.yaw += vw.vyaw * dt; vw.tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, vw.tilt + vw.vtilt * dt));
        const damp = Math.exp(-dt * 2.4); vw.vyaw *= damp; vw.vtilt *= damp;
      }
      const W = el.clientWidth, Hh = cv.clientHeight;
      if (cv.width !== Math.round(W * renderer.getPixelRatio()) || cv.height !== Math.round(Hh * renderer.getPixelRatio())) { renderer.setSize(W, Hh, false); }
      camera.aspect = W / Math.max(1, Hh);
      /* Fit the outer ring to the width, and its near and far sides to the height. */
      const half = THREE.MathUtils.degToRad(camera.fov / 2);
      const fitW = (outer + size) / (Math.tan(half) * camera.aspect);
      const fitH = ((outer + size) * Math.sin(vw.tilt) + size * 1.2) / Math.tan(half);
      const D = Math.max(fitW, fitH) * 1.04;
      camera.position.set(0, D * Math.sin(vw.tilt), D * Math.cos(vw.tilt));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      board.rotation.y = vw.yaw;
      board.updateMatrixWorld(true);
      const ppu = Hh / (2 * Math.tan(half));
      for (const s of slots) {
        const r = ringRadius(s.ring, n, INNER, outer);
        const a = slotAngle(s.ring, s.slot, t);
        s.holder.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        s.holder.rotation.y = t * 0.5 + s.slot;
        const grow = s.hover ? 1.25 : 1;
        s.holder.scale.lerp(grown.setScalar(grow), Math.min(1, dt * 12));
        const hit = s.model ? hits.current.get(s.model.key) : null;
        if (hit) {
          s.holder.getWorldPosition(v);
          const dist = v.distanceTo(camera.position);
          v.project(camera);
          const px = Math.max(26, (s.size * ppu) / dist * 1.1);
          const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * Hh;
          hit.style.transform = `translate(${x - px / 2}px, ${y - px / 2}px)`;
          hit.style.width = hit.style.height = `${px}px`;
          hit.style.zIndex = String(10 + Math.round((1 - v.z) * 400));
        }
      }
      list.forEach((_, i) => {
        const m = marks.current[i];
        if (!m) return;
        const r = ringRadius(i, n, INNER, outer), a = markAngle(i, n);
        place(Math.cos(a) * r, Math.sin(a) * r);
        m.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * Hh}px) translate(-50%, -50%)`;
      });
      place(0, 0);
      if (sunRef.current) sunRef.current.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * Hh}px) translate(-50%, -50%)`;
      renderer.render(scene, camera);
      if (shown && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && shown && !document.hidden && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const io = new IntersectionObserver(([e]) => { shown = !!e?.isIntersecting; wake(); });
    io.observe(el);
    document.addEventListener("visibilitychange", wake);
    (el as HTMLDivElement & { __slots?: Slot[] }).__slots = slots;
    raf = requestAnimationFrame(frame);
    return () => {
      gone = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      renderer.dispose();
    };
  }, [shape]);

  const slotOf = (key: string): Slot | undefined => (wrap.current as (HTMLDivElement & { __slots?: Slot[] }) | null)?.__slots?.find((s) => s.model?.key === key);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    view.current.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    view.current.vyaw = view.current.vtilt = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = view.current.drag;
    if (!d) return;
    const now = performance.now(), dt = Math.max(1, now - d.t) / 1000;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    const vw = view.current;
    vw.yaw += dx * 0.006;
    vw.tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, vw.tilt + dy * 0.004));
    vw.vyaw = (dx * 0.006) / dt; vw.vtilt = (dy * 0.004) / dt;
    d.x = e.clientX; d.y = e.clientY; d.t = now;
  };
  const onUp = () => {
    const vw = view.current;
    if (vw.drag && performance.now() - vw.drag.t > 80) vw.vyaw = vw.vtilt = 0;
    vw.vyaw = Math.max(-6, Math.min(6, vw.vyaw)); vw.vtilt = Math.max(-2, Math.min(2, vw.vtilt));
    vw.drag = null;
  };
  const reset = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest("button")) return; Object.assign(view.current, { yaw: YAW0, tilt: TILT0, vyaw: 0, vtilt: 0 }); };

  return (
    <div ref={wrap} data-hub-rings="" data-rings={rings.length} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onDoubleClick={reset}
      title="Drag the board to turn it · double-click to put it back"
      style={{ position: "relative", width: "100%", height: H, flex: "none", overflow: "hidden", touchAction: "none", cursor: "grab", userSelect: "none" }}>
      <canvas ref={canvas} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      <div ref={sunRef} style={{ position: "absolute", left: 0, top: 0, zIndex: 5 }}>{sun}</div>
      {rings.map((p, i) => (
        <React.Fragment key={p.id}>
          <button type="button" ref={(b) => { marks.current[i] = b; }} data-hub-project={p.id} data-ring-models={p.models.length} title={p.title} onClick={p.onOpen}
            style={{ position: "absolute", left: 0, top: 0, zIndex: 600, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, width: 104, border: "none", background: "transparent", color: INK, padding: 0, cursor: "pointer" }}>
            {p.mark}
            <span style={{ font: `700 11.5px ${SANS}`, maxWidth: 104, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 1px 4px #000c" }}>{p.name}</span>
          </button>
          {p.models.map((m) => (
            <button key={m.key} type="button" ref={(b) => { if (b) hits.current.set(m.key, b); else hits.current.delete(m.key); }}
              data-hub-ring-model={m.key} data-ring={p.id} aria-label={`${m.name} · ${p.name}`} onClick={() => p.onModel(m)}
              onPointerEnter={(e) => { const s = slotOf(m.key); if (s) s.hover = true; const r = e.currentTarget.getBoundingClientRect(), o = wrap.current!.getBoundingClientRect(); setHover({ name: m.name, x: r.left - o.left + r.width / 2, y: r.bottom - o.top + 2 }); }}
              onPointerLeave={() => { const s = slotOf(m.key); if (s) s.hover = false; setHover(null); }}
              onFocus={() => { const s = slotOf(m.key); if (s) s.hover = true; }} onBlur={() => { const s = slotOf(m.key); if (s) s.hover = false; }}
              style={{ position: "absolute", left: 0, top: 0, width: 30, height: 30, borderRadius: "50%", border: "none", background: "transparent", padding: 0, cursor: "pointer", outlineOffset: 2 }} />
          ))}
        </React.Fragment>
      ))}
      {hover ? <span data-hub-ring-name="" style={{ position: "absolute", left: hover.x, top: hover.y, transform: "translateX(-50%)", zIndex: 700, pointerEvents: "none", padding: "3px 8px", borderRadius: 6, background: "rgba(10,8,26,0.9)", border: "1px solid rgba(190,200,255,0.22)", color: INK, font: `600 11.5px ${SANS}`, whiteSpace: "nowrap" }}>{hover.name}</span> : null}
    </div>
  );
}
