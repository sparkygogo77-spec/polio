"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { lateSize } from "@/core/lib/lateSize";
import type { Part } from "./format";

const toneColour = (tone: number, l = 0.62) =>
  new THREE.Color().setHSL(((tone * 0.17 + 0.52) % 1), 0.85, l, THREE.SRGBColorSpace);

function meshOf(p: Part): THREE.Mesh | THREE.Line {
  if (p.kind === "link") {
    const a = new THREE.Vector3(...p.pos);
    const b = a.clone().add(new THREE.Vector3(...p.size));
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.25;
    const g = new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(20));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: toneColour(p.tone, 0.75), transparent: true, opacity: 0.9, depthTest: false }));
  }
  const g = p.kind === "pin" ? new THREE.SphereGeometry(p.size[0] / 2, 16, 12) : new THREE.BoxGeometry(...p.size);
  const colour = p.kind === "pin" ? new THREE.Color("#ffd35c") : toneColour(p.tone, p.kind === "tile" ? 0.72 : 0.55);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    color: colour, emissive: colour, emissiveIntensity: 0.15, roughness: 0.45,
    transparent: p.kind === "sheet", opacity: p.kind === "sheet" ? 0.55 : 1, depthWrite: p.kind !== "sheet",
  }));
  if (p.kind === "sheet") {
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: toneColour(p.tone, 0.8) })));
  }
  m.position.set(...p.pos);
  m.rotation.y = p.turn;
  return m;
}

function free(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
}

type Stage = { scene: THREE.Scene; group: THREE.Group; draw: () => void };

/** The folio as an object. Drag turns it, the wheel zooms, hover names a part, a click picks its block. */
export function ObjectView({ parts, picked, onPick }: { parts: Part[]; picked: string | null; onPick: (block: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [tip, setTip] = useState<{ x: number; y: number; part: Part } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x302050, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(3, 6, 5);
    scene.add(sun);
    const group = new THREE.Group();
    scene.add(group);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(2.4, 5.4, 6.4);
    const orbit = new OrbitControls(camera, canvas);
    orbit.target.set(0, 1.5, 0.6);
    orbit.minDistance = 2.5;
    orbit.maxDistance = 20;

    // Drawn only when something changes: a still paper costs nothing.
    let frame = 0;
    const late = lateSize(() => size(), () => draw());
    const draw = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; late.settle(); renderer.render(scene, camera); }); };
    orbit.addEventListener("change", draw);
    orbit.update();

    const size = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const watch = new ResizeObserver(late.mark);
    watch.observe(el);
    late.mark();

    const ray = new THREE.Raycaster();
    const under = (e: PointerEvent): Part | null => {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hits = ray.intersectObjects(group.children, false).filter((h) => h.object instanceof THREE.Mesh);
      // Sheets are see-through, so a tile or pin behind one still wins.
      const hit = hits.find((h) => (h.object.userData.part as Part).kind !== "sheet") ?? hits[0];
      return (hit?.object.userData.part as Part) ?? null;
    };
    let down: [number, number] | null = null;
    const move = (e: PointerEvent) => {
      const part = down ? null : under(e);
      const r = el.getBoundingClientRect();
      canvas.style.cursor = part ? "pointer" : "grab";
      setTip(part ? { x: e.clientX - r.left, y: e.clientY - r.top, part } : null);
    };
    const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; setTip(null); };
    const up = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
        const part = under(e);
        if (part) pick.current(part.block);
      }
      down = null;
    };
    const leave = () => setTip(null);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", press);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave);

    stage.current = { scene, group, draw };
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      orbit.dispose();
      free(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      stage.current = null;
    };
  }, []);

  // Parts change (an edit) or a block is picked: rebuild the meshes, keep the camera where he left it.
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    free(s.group);
    s.group.clear();
    for (const p of parts) {
      const m = meshOf(p);
      m.userData.part = p;
      if (p.block === picked && m instanceof THREE.Mesh && p.kind !== "sheet") {
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
        m.scale.setScalar(1.15);
      }
      s.group.add(m);
    }
    s.draw();
  }, [parts, picked]);

  const count = (k: Part["kind"]) => parts.filter((p) => p.kind === k).length;
  return (
    <div ref={box} className="fo-object" data-folio-object data-sheets={count("sheet")} data-tiles={count("tile")} data-pins={count("pin")} data-links={count("link")}>
      {failed && <div className="fo-quiet">This browser cannot draw 3D. Page and Slides still work.</div>}
      {tip && (
        <div className="fo-tip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          <b>{tip.part.kind === "sheet" ? "Section" : tip.part.kind === "pin" ? "Source" : "Claim"}</b> {tip.part.name.slice(0, 120)}
        </div>
      )}
    </div>
  );
}
