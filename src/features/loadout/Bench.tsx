"use client";
/** 🎒 LOADOUT: a plain workbench with the chosen item turning and bobbing above it, in a soft pool of light. */
import * as React from "react";
import * as THREE from "three";
import { lateSize } from "@/core/lib/lateSize";
import type { Box } from "./demo";

const box = ([x, y, z, w, h, d, colour]: Box) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.65, metalness: 0.15 }));
  mesh.position.set(x, y, z);
  return mesh;
};

/** Where each attachment sits, from the item's own bounds. */
function attachmentBoxes(id: string, b: THREE.Box3): Box[] {
  const { min, max } = b;
  if (id === "grip") return [[0, min.y + 0.3, 0, 0.27, 0.3, 0.27, "#6b4a33"]];
  if (id === "weight") return [[0, min.y - 0.08, 0, 0.34, 0.18, 0.34, "#5a6270"]];
  if (id === "long") return [[0, min.y - 0.35, 0, 0.12, 0.5, 0.12, "#8c6a45"]];
  if (id === "lamp") return [[max.x + 0.1, (min.y + max.y) / 2, 0, 0.18, 0.18, 0.18, "#fff2b0"]];
  return [[min.x - 0.08, min.y + 0.1, 0, 0.06, 0.4, 0.06, "#c25446"], [min.x - 0.08, min.y - 0.12, 0, 0.18, 0.06, 0.06, "#c25446"]];
}

function itemModel(boxes: Box[], attachments: string[]) {
  const model = new THREE.Group();
  boxes.forEach((b) => model.add(box(b)));
  const bounds = new THREE.Box3().setFromObject(model);
  attachments.forEach((a) => attachmentBoxes(a, bounds).forEach((b) => model.add(box(b))));
  /* Centred, and no taller or wider than the space over the bench. */
  const all = new THREE.Box3().setFromObject(model);
  const size = all.getSize(new THREE.Vector3()), centre = all.getCenter(new THREE.Vector3());
  const k = 1.75 / Math.max(size.x, size.y, size.z);
  model.scale.setScalar(k);
  model.position.copy(centre).multiplyScalar(-k);
  const holder = new THREE.Group();
  holder.add(model);
  return holder;
}

const free = (o: THREE.Object3D) => o.traverse((c) => {
  if (!(c instanceof THREE.Mesh)) return;
  c.geometry.dispose();
  const mat = c.material as THREE.MeshStandardMaterial;
  mat.map?.dispose();
  mat.dispose();
});

function pool() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const fade = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, "rgba(255,220,150,0.55)");
  fade.addColorStop(1, "rgba(255,220,150,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}

export function Bench({ id, boxes, attachments }: { id: string; boxes: Box[]; attachments: string[] }) {
  const host = React.useRef<HTMLDivElement>(null);
  const spot = React.useRef<THREE.Group | null>(null);
  const [off, setOff] = React.useState(false);

  React.useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setOff(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 1.9, 4.9);
    camera.lookAt(0, 0.65, 0);

    /* The bench: top at y = 0, a back board with a rail, four legs. */
    const bench: Box[] = [
      [0, -0.11, 0, 3.4, 0.22, 1.6, "#8a5f3c"], [0, 0.45, -0.86, 3.4, 1.35, 0.12, "#4a3a2e"], [0, 0.9, -0.76, 3.1, 0.07, 0.07, "#9aa7b4"],
      ...[[-1.5, 0.65], [1.5, 0.65], [-1.5, -0.65], [1.5, -0.65]].map(([x, z]): Box => [x!, -0.8, z!, 0.18, 1.2, 0.18, "#3b424d"]),
      [1.3, 0.09, 0.4, 0.4, 0.18, 0.28, "#c25446"], [-1.25, 0.04, 0.35, 0.6, 0.08, 0.12, "#9aa7b4"],
    ];
    bench.forEach((b) => scene.add(box(b)));
    scene.add(pool());
    scene.add(new THREE.HemisphereLight("#cfd8ff", "#2a2018", 1.1));
    const lamp = new THREE.SpotLight("#ffe2ad", 30, 8, Math.PI / 5, 0.8);
    lamp.position.set(0.4, 3.4, 1.2);
    scene.add(lamp);
    const fill = new THREE.DirectionalLight("#fff4e0", 1.2);
    fill.position.set(-1.5, 2.2, 3);
    scene.add(fill);
    const holder = new THREE.Group();
    scene.add(holder);
    spot.current = holder;

    const size = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      /* A narrow tab keeps the whole bench in view. */
      camera.fov = w / h < 1.2 ? 38 * Math.min(1.6, 1.2 / (w / h)) : 38;
      camera.updateProjectionMatrix();
    };
    size();
    const late = lateSize(size), watch = new ResizeObserver(late.mark);
    watch.observe(el);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const tick = (t: number) => {
      holder.position.y = 1.1 + (still ? 0 : Math.sin(t / 900) * 0.07);
      holder.rotation.y = still ? 0.5 : t / 2200;
      late.settle();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      spot.current = null;
      free(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  const fitted = attachments.join(" ");
  React.useEffect(() => {
    const holder = spot.current;
    if (!holder) return;
    const model = itemModel(boxes, fitted ? fitted.split(" ") : []);
    holder.add(model);
    return () => { holder.remove(model); free(model); };
  }, [boxes, fitted]);

  return (
    <div ref={host} data-bench="" data-bench-item={id} data-bench-fitted={fitted} className="relative h-72 w-full overflow-hidden rounded-lg border border-border bg-[#14161c] sm:h-96">
      {off && <p className="p-4 text-[11px] text-fg-muted">The 3D view could not start here. The menu still works.</p>}
    </div>
  );
}
