"use client";
import * as React from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { lateSize } from "@/core/lib/lateSize";
import { Key, MADE, Row, SANS, Slide } from "./ui";

const big = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** The .glb made from the picture. Draws only when the view or a part changed. */
export function Model() {
  const box = React.useRef<HTMLDivElement>(null);
  const api = React.useRef<{ show: (hidden: string[]) => void; home: () => void } | null>(null);
  const [hidden, setHidden] = React.useState<string[]>([]);
  const [state, setState] = React.useState<"loading" | "ready" | "bad">("loading");
  React.useEffect(() => {
    const el = box.current!;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setState("bad"); return; }
    let dead = false, raf = 0;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 2, 0.1, 300);
    scene.add(new THREE.HemisphereLight(0xdcecff, 0x6b5a48, 2.1));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(-14, 26, 22); scene.add(sun);
    const lamp = new THREE.PointLight(0xffb45a, 60, 14); lamp.position.set(-1.5, 4.9, 6.6); scene.add(lamp);
    const orbit = new OrbitControls(cam, r.domElement); orbit.enableZoom = false; // the wheel stays the page's; pinch and the keys still work
    const draw = () => { raf = 0; late.settle(); r.render(scene, cam); };
    const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(draw); };
    const home = () => { cam.position.set(-9, 17, 41); orbit.target.set(0, 5, 0); orbit.update(); ask(); };
    orbit.addEventListener("change", ask);
    el.appendChild(r.domElement); r.domElement.style.display = "block";
    const late = lateSize(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }, ask);
    const size = new ResizeObserver(late.mark);
    size.observe(el); home();
    let root: THREE.Object3D | null = null;
    new GLTFLoader().load("/samples/village.glb", (g) => {
      if (dead) return;
      root = g.scene; scene.add(root);
      api.current = { home, show: (h) => { for (const n of root!.children) n.visible = !h.includes(n.name); lamp.visible = !h.includes("light"); ask(); } };
      setState("ready"); ask();
    }, undefined, () => { if (!dead) setState("bad"); });
    return () => {
      dead = true; cancelAnimationFrame(raf); size.disconnect(); orbit.dispose(); api.current = null;
      root?.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      r.dispose(); r.forceContextLoss(); r.domElement.remove();
    };
  }, []);
  React.useEffect(() => { api.current?.show(hidden); }, [hidden, state]);
  return (<>
    <div ref={box} data-sample-model={state} style={{ height: "clamp(280px, 46vh, 460px)", borderRadius: 8, overflow: "hidden", cursor: "grab", touchAction: "none" }}>{state === "bad" ? <p style={{ font: `600 13px ${SANS}`, padding: 12 }}>This browser will not draw 3D here. The file still downloads.</p> : null}</div>
    <Row>{MADE.model.parts.map((p) => <Key key={p} on={!hidden.includes(p)} colour="#b58cff" onClick={() => setHidden((h) => (h.includes(p) ? h.filter((x) => x !== p) : [...h, p]))}>{big(p)}</Key>)}<Key onClick={() => api.current?.home()}>First view</Key></Row>
  </>);
}

/* ---- World maker: the same place from five numbers, drawn as little cubes on a flat canvas ---- */
const TONE: Record<string, [number, number, number]> = { stone: [118, 116, 113], dirt: [112, 70, 40], sand: [222, 204, 152], sandstone: [214, 190, 126], grass: [104, 156, 58], log: [80, 64, 56], leaves: [70, 116, 36], lamp: [255, 214, 130], spider: [48, 20, 22] };
const W = 30, D = 10;
export interface World { towers: number; trees: number; depth: number; width: number; night: number }
export function buildWorld(o: World): Map<string, string> {
  const m = new Map<string, string>(), put = (x: number, y: number, z: number, k: string) => m.set(`${x},${y},${z}`, k);
  const top = 9, x0 = Math.round(W / 2 - o.width / 2), roof = top - 1 - o.depth;
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) for (let y = 0; y < top; y++) {
    if (x >= x0 && x < x0 + o.width && z < 4 && y <= roof && y > roof - 2) continue;
    const left = x < 6 || z > 7;
    put(x, y, z, y < top - 3 ? "stone" : y === top - 1 && left ? "grass" : left ? "dirt" : "sand");
  }
  const gap = W / o.towers;
  for (let i = 0; i < o.towers; i++) {
    const tx = Math.min(W - 4, Math.max(0, Math.round(gap * (i + 0.5) - 2))), tall = 4 + ((i * 2) % 3);
    for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) for (let y = 0; y <= tall; y++) {
      if (x % 3 && z % 3) continue;
      if (y === tall && (x + z) % 2) continue;
      put(tx + x, top + y, 2 + z, z === 0 && x === 1 && y === 2 ? "lamp" : "sandstone");
    }
  }
  for (let i = 0; i < o.trees; i++) {
    const tx = 2 + ((i * 11) % (W - 4)), tall = 3 + (i % 3);
    for (let y = 0; y < tall; y++) put(tx, top + y, 8, "log");
    for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) if (tx + a >= 0 && tx + a < W) put(tx + a, top + tall, 8 + b, "leaves");
  }
  const sx = x0 + o.width - 2;
  put(sx, roof, 1, "lamp"); put(sx - 2, roof - 1, 1, "spider"); put(sx - 1, roof - 1, 1, "spider");
  return m;
}
export function WorldMaker() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [o, setO] = React.useState<World>({ towers: 3, trees: 6, depth: 2, width: 12, night: 0 });
  const world = React.useMemo(() => buildWorld(o), [o]);
  React.useEffect(() => {
    const c = ref.current, g = c?.getContext("2d"); if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    const s = 20, ox = 60, oy = 452, sx = 9, sy = 7; // a block is s wide and tall on its face; each step back moves it by sx, sy
    const n = o.night / 100;
    const ink = (k: string, f: number) => { const t = TONE[k]!, lit = k === "lamp"; return `rgb(${t.map((v, i) => Math.round(v * f * (lit ? 1 : 1 - n * [0.78, 0.7, 0.46][i]!))).join(",")})`; };
    const has = (x: number, y: number, z: number) => world.has(`${x},${y},${z}`);
    for (let z = D; z >= 0; z--) for (let y = 0; y < 20; y++) for (let x = 0; x < W; x++) {
      const k = world.get(`${x},${y},${z}`); if (!k) continue;
      const px = ox + x * s + z * sx, py = oy - y * s - z * sy, v = 0.95 + (((x * 7 + y * 13 + z * 5) % 7) / 7) * 0.09;
      const face = (f: number, pts: number[][]) => { g.fillStyle = ink(k, f); g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a!, b!) : g.moveTo(a!, b!))); g.fill(); };
      if (!has(x, y + 1, z)) face(1.12 * v, [[px, py - s], [px + sx, py - s - sy], [px + s + sx + 0.5, py - s - sy], [px + s + 0.5, py - s]]);
      if (!has(x + 1, y, z)) face(0.66 * v, [[px + s, py + 0.5], [px + s, py - s], [px + s + sx, py - s - sy], [px + s + sx, py - sy + 0.5]]);
      if (!has(x, y, z - 1)) face(0.88 * v, [[px, py + 0.5], [px, py - s], [px + s + 0.5, py - s], [px + s + 0.5, py + 0.5]]);
    }
    g.globalCompositeOperation = "lighter";
    for (const [k, v] of world) if (v === "lamp") {
      const [x, y, z] = k.split(",").map(Number) as [number, number, number], px = ox + x * s + z * sx + s / 2, py = oy - y * s - z * sy - s / 2, r = 70 + n * 50;
      const q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(255,180,80,${0.16 + n * 0.45})`); q.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
  }, [world, o.night]);
  const set = (k: keyof World) => (n: number) => setO((w) => ({ ...w, [k]: n }));
  return (<>
    <canvas ref={ref} data-sample-world={world.size} width={800} height={470} role="img" aria-label={`${o.towers} towers, ${o.trees} trees, a cave ${o.width} wide`} style={{ width: "100%", maxWidth: 860, margin: "0 auto", display: "block", borderRadius: 8 }} />
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "7px 20px" }}>
      <Slide label="Towers" value={o.towers} min={1} max={6} set={set("towers")} /><Slide label="Trees" value={o.trees} min={0} max={12} set={set("trees")} />
      <Slide label="Cave roof" value={o.depth} min={1} max={5} set={set("depth")} /><Slide label="Cave width" value={o.width} min={4} max={24} set={set("width")} /><Slide label="Night" value={o.night} min={0} max={100} set={set("night")} />
    </div>
  </>);
}
