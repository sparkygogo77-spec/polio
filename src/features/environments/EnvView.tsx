"use client";
/**
 * 🗂 ENVSPACES: a generated environment in 3D. The place is drawn by the sandbox's own place drawer (`PlaceWorld`: the
 * game's cube look, the villagers walking as stand-ins); asked creatures that are not stand-ins (the spider first) are
 * blocky figures where the generator set them. "Cut" empties the blocks in front of the cave's slice, so the village on
 * top and the spider in its cave under it are seen at once, and a thin line drops from the well to the spider.
 */
import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PlaceWorld } from "@/features/models/placeWorld";
import type { Env, MobKind } from "./envgen";

const LOOK: Record<MobKind, { body: string; size: [number, number, number] }> = {
  spider: { body: "#2a211d", size: [1.4, 0.6, 1.4] }, villager: { body: "#8a5a3c", size: [0.6, 1.9, 0.6] }, creeper: { body: "#3fae3a", size: [0.6, 1.7, 0.6] },
  cow: { body: "#4a3426", size: [0.9, 1.3, 1.6] }, crab: { body: "#d0502a", size: [0.9, 0.4, 0.7] }, shark: { body: "#6f8796", size: [1, 1, 3.2] },
  kraken: { body: "#7a2f6a", size: [3, 2.4, 3] }, mammoth: { body: "#6b4a30", size: [3, 3.4, 4.4] }, orangutan: { body: "#c0622a", size: [1, 1.6, 0.8] },
};

/** A blocky figure (J: "every mob is a cube model"). The spider gets eight legs and red eyes; its legs step in place. */
function figure(kind: MobKind): THREE.Group {
  const g = new THREE.Group(), L = LOOK[kind], mat = new THREE.MeshStandardMaterial({ color: L.body, roughness: 0.9 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  if (kind === "spider") {
    box(1.1, 0.6, 1.2, 0, 0.55, -0.35);
    box(0.8, 0.55, 0.7, 0, 0.55, 0.55);
    const eye = new THREE.MeshBasicMaterial({ color: "#ff2a2a" });
    for (const x of [-0.22, 0.22]) box(0.14, 0.12, 0.05, x, 0.65, 0.91, eye);
    for (let s = -1; s <= 1; s += 2) for (let n = 0; n < 4; n++) {
      const leg = new THREE.Group(); leg.position.set(s * 0.35, 0.6, 0.45 - n * 0.32); leg.rotation.z = s * 0.45; leg.name = `leg${s}${n}`;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), mat); seg.position.x = s * 0.7; seg.castShadow = true; leg.add(seg); g.add(leg);
    }
  } else {
    const [w, h, d] = L.size;
    box(w, h * 0.7, d, 0, h * 0.35, 0);
    box(Math.min(w, 0.8), h * 0.3, Math.min(d, 0.8), 0, h * 0.85, d * 0.3);
  }
  g.name = `env_figure_${kind}`;
  return g;
}

export type EnvViewHandle = { state: () => { cut: boolean; figures: number; walkers: number; calls: number; spiderUnder: boolean } };

export function EnvView({ env, cut }: { env: Env; cut: boolean }) {
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    const p = env.place, W = p.w, D = p.d, half = Math.floor(W / 2);
    const sp = env.holds.find((h) => h.kind === "spider")?.at[0] ?? env.cave ?? { x: 0, y: 0, z: 0 };
    const cutK = Math.floor(sp.z) + half + 1;
    /* the cut: a copy with every block in front of the slice gone, so the slice's face is drawn as solid blocks */
    let cells = p.cells;
    if (cut) { cells = p.cells.slice(); for (let j = 0; j < p.h; j++) for (let k = cutK; k < D; k++) cells.fill(0, (j * D + k) * W, (j * D + k) * W + W); }
    const mobs = cut ? p.mobs.filter((m) => m.z < cutK - half) : p.mobs;
    const world = new PlaceWorld({ ...p, cells, mobs } as typeof p);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#9cc8ef");
    scene.add(new THREE.HemisphereLight("#dfefff", "#6a5a48", 1.4));
    const sun = new THREE.DirectionalLight("#fff4dc", 2.2);
    sun.position.set(40, 80, 60); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 220 });
    scene.add(sun);
    scene.add(world.group);
    const figs: THREE.Group[] = [];
    for (const f of env.figures) {
      if (cut && f.z >= cutK - half) continue;
      const g = figure(f.kind); g.position.set(f.x, f.y, f.z); g.rotation.y = f.x * 1.7; scene.add(g); figs.push(g);
    }
    /* a glow where the spider is (it is dark down there) and the line from the well down to it */
    const lamp = new THREE.PointLight("#ffd9a0", 30, 16, 1.6);
    lamp.position.set(sp.x, sp.y + 3, sp.z + (cut ? 2 : 0)); scene.add(lamp);
    if (env.village && env.cave) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(env.village.x, env.village.y + 2, env.village.z), new THREE.Vector3(sp.x, sp.y + 1, sp.z)]),
        new THREE.LineDashedMaterial({ color: "#ffcf6a", dashSize: 0.8, gapSize: 0.5, depthTest: false, transparent: true }));
      line.computeLineDistances(); line.renderOrder = 10; scene.add(line);
    }
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
    const midY = env.village ? (env.village.y + sp.y) / 2 : sp.y;
    camera.position.set(sp.x + (cut ? 8 : 44), midY + (cut ? 10 : 40), sp.z + (cut ? 46 : 56));
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(sp.x, midY, sp.z);
    controls.enableDamping = true;
    const size = () => { const w = el.clientWidth || 600, h = el.clientHeight || 400; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    size();
    const ro = new ResizeObserver(size); ro.observe(el);
    let raf = 0, last = performance.now(), t = 0, visible = true;
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; }); io.observe(el);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      world.step(dt, { x: 9999, z: 9999 }, [], { x: camera.position.x, z: camera.position.z });
      for (const g of figs) g.children.forEach((c) => { if (c.name.startsWith("leg")) c.rotation.y = Math.sin(t * 3 + Number(c.name.slice(-1))) * 0.12; });
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);
    const handle: EnvViewHandle = { state: () => ({ cut, figures: figs.length, walkers: world.mobs.list.length, calls: world.stats().calls, spiderUnder: !!env.cave && !!env.village && sp.y < env.village.y - 6 }) };
    (el as HTMLDivElement & { __env?: EnvViewHandle }).__env = handle;
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose(); world.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && !o.name.startsWith("place")) m.geometry.dispose(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [env, cut]);
  return <div ref={host} data-env-view={cut ? "cut" : "whole"} style={{ position: "relative", width: "100%", height: "100%", minHeight: 320, borderRadius: 10, overflow: "hidden" }} />;
}
