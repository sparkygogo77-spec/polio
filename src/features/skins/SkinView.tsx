"use client";
import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { lateSize } from "@/core/lib/lateSize";
import { SIZE, parts, rectOf, type Layer, type PartId, type Side } from "./layout";
import type { Px } from "./pixels";

/** three's BoxGeometry draws its sides in this order, each from its top left corner as seen from outside. */
const ORDER: Side[] = ["left", "right", "top", "bottom", "front", "back"];
const SWING: Partial<Record<PartId, number>> = { rightArm: -1, leftArm: 1, rightLeg: 1, leftLeg: -1 };

export interface SkinViewProps {
  px: Px; version: number; slim: boolean; layer: Layer; over: boolean; hidden: PartId[]; walk: boolean;
  /** a press or a drag on the figure, as pixels of the file; `first` starts a stroke */
  onPaint: (x: number, y: number, first: boolean) => void; onDone: () => void;
  /** goes up by one to turn the figure to a side */
  face: { yaw: number; n: number };
}

/** The skin on a body. A press on the body paints; a press beside it turns him. Draws only when something changed. */
export function SkinView(p: SkinViewProps) {
  const box = React.useRef<HTMLDivElement>(null), props = React.useRef(p), [bad, setBad] = React.useState(false);
  props.current = p;
  const api = React.useRef<{ paint: () => void; build: () => void; show: () => void; turn: (yaw: number) => void; zoom: (by: number) => void; walk: () => void } | null>(null);
  React.useEffect(() => {
    const el = box.current!; let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setBad(true); return; }
    let raf = 0, dead = false;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400), man = new THREE.Group(); scene.add(man);
    scene.add(new THREE.HemisphereLight(0xe6ecff, 0x5a5672, 2.3)); const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(20, 40, 36); cam.add(sun); scene.add(cam);
    const cv = document.createElement("canvas"); cv.width = cv.height = SIZE; const g = cv.getContext("2d")!;
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    const inner = new THREE.MeshLambertMaterial({ map: tex }), outer = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
    const bones = new Map<PartId, THREE.Group>(), meshes: THREE.Mesh[] = [];
    const draw = (t = 0) => {
      raf = 0; const on = props.current.walk, s = on ? Math.sin(t / 190) : 0;
      for (const [id, b] of bones) b.rotation.x = (SWING[id] ?? 0) * s * 0.6;
      late.settle(); r.render(scene, cam); if (on && !document.hidden) ask();
    };
    const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
    const clear = () => { for (const m of meshes) m.geometry.dispose(); meshes.length = 0; bones.clear(); man.clear(); };
    const show = () => { const { hidden, over, layer } = props.current; for (const m of meshes) { const { part, layer: l } = m.userData as { part: PartId; layer: Layer }; m.visible = !hidden.includes(part) && (l === "base" || over || layer === "over"); } ask(); };
    const build = () => {
      clear();
      for (const q of parts(props.current.slim)) {
        const bone = new THREE.Group(); bone.position.set(...q.pivot); bones.set(q.id, bone); man.add(bone);
        for (const layer of ["base", "over"] as Layer[]) {
          const grow = layer === "over" ? q.grow * 2 + (/Arm/.test(q.id) ? 0.06 : 0) : 0, geo = new THREE.BoxGeometry(q.size[0] + grow, q.size[1] + grow, q.size[2] + grow), uv = geo.attributes.uv as THREE.BufferAttribute;
          ORDER.forEach((side, f) => { const c = rectOf(q, layer, side), x0 = c.x / SIZE, x1 = (c.x + c.w) / SIZE, y0 = 1 - c.y / SIZE, y1 = 1 - (c.y + c.h) / SIZE; [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([u, v], i) => uv.setXY(f * 4 + i, u!, v!)); });
          const m = new THREE.Mesh(geo, layer === "base" ? inner : outer); m.position.set(q.at[0] - q.pivot[0], q.at[1] - q.pivot[1], q.at[2] - q.pivot[2]); m.userData = { part: q.id, layer }; bone.add(m); meshes.push(m);
        }
      }
      show();
    };
    const paint = () => { g.putImageData(new ImageData(new Uint8ClampedArray(props.current.px), SIZE, SIZE), 0, 0); tex.needsUpdate = true; ask(); };

    // painting comes before turning: the listener below is on the same element, and goes first
    const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let stroke: { x: number; y: number } | null = null;
    const hit = (cx: number, cy: number): [number, number] | null => {
      const b = r.domElement.getBoundingClientRect(); at.set(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2); ray.setFromCamera(at, cam);
      const want = props.current.layer, h = ray.intersectObjects(meshes.filter((m) => m.visible && m.userData.layer === want), false).find((x) => x.face && x.face.normal.clone().transformDirection(x.object.matrixWorld).dot(ray.ray.direction) < 0);
      return h?.uv ? [Math.min(SIZE - 1, Math.floor(h.uv.x * SIZE)), Math.min(SIZE - 1, Math.floor((1 - h.uv.y) * SIZE))] : null;
    };
    const down = (e: PointerEvent) => { if (e.button !== 0) return; const h = hit(e.clientX, e.clientY); if (!h) return; orbit.enabled = false; stroke = { x: e.clientX, y: e.clientY }; r.domElement.setPointerCapture(e.pointerId); props.current.onPaint(h[0], h[1], true); };
    const move = (e: PointerEvent) => {
      if (!stroke) { r.domElement.style.cursor = e.buttons ? "grabbing" : hit(e.clientX, e.clientY) ? "crosshair" : "grab"; return; }
      const n = Math.max(1, Math.ceil(Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) / 4));
      for (let i = 1; i <= n; i++) { const h = hit(stroke.x + ((e.clientX - stroke.x) * i) / n, stroke.y + ((e.clientY - stroke.y) * i) / n); if (h) props.current.onPaint(h[0], h[1], false); }
      stroke = { x: e.clientX, y: e.clientY };
    };
    const up = () => { if (stroke) { stroke = null; orbit.enabled = true; props.current.onDone(); } };
    const el2 = r.domElement; el2.addEventListener("pointerdown", down, true); el2.addEventListener("pointermove", move); el2.addEventListener("pointerup", up); el2.addEventListener("pointercancel", up);
    const orbit = new OrbitControls(cam, el2); orbit.enablePan = false; orbit.enableZoom = false; orbit.minDistance = 22; orbit.maxDistance = 130; orbit.addEventListener("change", ask);
    const zoom = (by: number) => { const d = cam.position.clone().sub(orbit.target); d.setLength(Math.max(22, Math.min(130, d.length() * by))); cam.position.copy(orbit.target).add(d); orbit.update(); ask(); };
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }; el2.addEventListener("wheel", wheel, { passive: false });
    const turn = (yaw: number) => { const a = (yaw * Math.PI) / 180, d = cam.position.distanceTo(orbit.target) || 74; cam.position.set(orbit.target.x + Math.sin(a) * d * 0.985, orbit.target.y + d * 0.17, Math.cos(a) * d * 0.985); orbit.update(); ask(); };
    orbit.target.set(0, 16, 0); cam.position.set(-28, 26, 66); orbit.update();
    el.appendChild(el2); el2.style.display = "block"; el2.style.touchAction = "none";
    const late = lateSize(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h); cam.aspect = w / h; cam.fov = Math.min(60, w / h < 0.72 ? 30 * (0.72 / (w / h)) : 30); cam.updateProjectionMatrix(); }, ask);
    const size = new ResizeObserver(late.mark); size.observe(el);
    const seen = () => ask(); document.addEventListener("visibilitychange", seen);
    api.current = { paint, build, show, turn, zoom, walk: ask }; build(); paint();
    return () => { dead = true; cancelAnimationFrame(raf); size.disconnect(); orbit.dispose(); document.removeEventListener("visibilitychange", seen); clear(); tex.dispose(); inner.dispose(); outer.dispose(); r.dispose(); r.forceContextLoss(); el2.remove(); api.current = null; };
  }, []);
  React.useEffect(() => { api.current?.build(); }, [p.slim]);
  React.useEffect(() => { api.current?.paint(); }, [p.version, p.px]);
  React.useEffect(() => { api.current?.show(); }, [p.hidden, p.over, p.layer]);
  React.useEffect(() => { api.current?.walk(); }, [p.walk]);
  React.useEffect(() => { if (p.face.n) api.current?.turn(p.face.yaw); }, [p.face]);
  return <div ref={box} data-skin-view={bad ? "bad" : "ready"} style={{ width: "100%", height: "100%", minHeight: 300, overflow: "hidden" }}>{bad ? <p style={{ padding: 14 }}>This browser will not draw 3D here. You can still paint on the flat skin.</p> : null}</div>;
}
