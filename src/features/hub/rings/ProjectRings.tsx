"use client";
/**
 * 🏠 HOMEHUB5: Home's projects as the chat ring is drawn (J, 10-11 Dec 2026; `ringPlan.ts` has his words). New is a
 * small plain key in the middle; every project is a ring round it with its mark on it, and six of its models walk
 * round where the ring is (J, 11 Dec: "instead of orbiting models that are stuck, lets make the mobs walk around the
 * orbit where the ring would be"): a creature faces the way it walks and plays its walk, an item floats along. The
 * ring's line is hidden until the pointer is on it ("on hover of the ring the line of the ring then appears and connects
 * all the mobs"), and a press on the line opens the project. A project's presentation model (the Dark Lantern for
 * Lanterns) walks its ring first, plays its glowing charge as it goes, glows brighter on hover, and opens the project.
 * Dragging the empty board turns and tilts it, a fling settles; a double-click puts the view back.
 *
 * One WebGL canvas draws every ring and model (never one per model); the presses are buttons laid over each model,
 * moved to where it is every frame (pressable, keyboard-reachable, readable by the tests). Frames run only while the
 * board is on screen and the tab is shown; files load three at a time.
 */
import * as React from "react";
import * as THREE from "three";
import { letGo, watchContext } from "../floor/contextCare";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { bodyBox } from "@/features/models/poseTile";
import { chargeOf, ChargePlayer } from "@/features/models/float/charge";
import { watchInFrame } from "@/features/models/engine/sun";
import { atRest, onRest } from "@/core/lib/atRest";
import { markAngle, PER_RING, ringRadius, ringSpeed, slotAngle, type RingModel } from "./ringPlan";

const SANS = "Inter, system-ui, sans-serif";
const INK = "#f6f1ff";
const GLOW = "#9be342";

export type RingProject = {
  id: string; name: string; colour: string; models: RingModel[]; mark: React.ReactNode; title: string; isNew: boolean;
  onOpen: () => void; onModel: (m: RingModel) => void;
};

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
/** The clip a mob walks round its ring with: its walk, else a run or any move, else none (it floats). */
const WALK = [/walk/i, /run|trot|gallop/i, /move|crawl|swim|fly|hover|idle/i];
const walkOf = (clips: readonly THREE.AnimationClip[]) => { for (const re of WALK) { const c = clips.find((x) => re.test(x.name)); if (c) return c; } return null; };

const TILT0 = 0.42, YAW0 = 0;
/** The first ring stands clear of New and its mark. */
const INNER = 2.4;
const TILT_MIN = 0.12, TILT_MAX = 1.25;

type Slot = {
  holder: THREE.Group; model: RingModel; ring: number; slot: number; size: number; hover: boolean; ready: boolean;
  mixer: THREE.AnimationMixer | null; walking: boolean; charge: ChargePlayer | null; light: THREE.PointLight | null;
};
type Ring = { line: THREE.Mesh; lm: THREE.MeshBasicMaterial; gm: THREE.MeshBasicMaterial; hit: THREE.Mesh; shown: number };
type Board = HTMLDivElement & { __slots?: Slot[]; __rings?: Ring[]; __point?: (ring: number, angle: number) => { x: number; y: number } };

export function ProjectRings({ rings, sun, pruning = false, onPrune }: { rings: RingProject[]; sun: React.ReactNode; pruning?: boolean; onPrune?: (id: string) => void }) {
  const wrap = React.useRef<Board>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const sunRef = React.useRef<HTMLDivElement>(null);
  const marks = React.useRef<(HTMLDivElement | null)[]>([]);
  const hits = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const [w, setW] = React.useState(900);
  const [hover, setHover] = React.useState<{ name: string; x: number; y: number } | null>(null);
  const H = Math.round(Math.max(340, Math.min(540, w * 0.4 + rings.length * 8)));
  const view = React.useRef({ yaw: YAW0, tilt: TILT0, vyaw: 0, vtilt: 0, drag: null as null | { x: number; y: number; t: number; moved: boolean } });
  /** The ring the pointer is on (its line shows), and the one a mark or model of it is hovered through. */
  const point = React.useRef<{ ring: number; via: number; x: number; y: number; on: boolean }>({ ring: -1, via: -1, x: 0, y: 0, on: false });
  const pruningRef = React.useRef(pruning);
  pruningRef.current = pruning;

  /* The key of every ring's models, so the scene is built again only when what walks changes. */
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
    const board = new THREE.Group(); scene.add(board);
    let gone = false, raf = 0, last = performance.now(), t = 0, go = 1, shown = true;
    const grown = new THREE.Vector3();

    const n = list.length;
    const outer = Math.max(4.6, INNER + 0.6 + n * 0.95);
    const gap = n > 1 ? (outer - INNER) / (n - 1) : 2;
    const size = Math.min(0.85, Math.max(0.5, gap * 0.8));
    const slots: Slot[] = [];
    const ringsOut: Ring[] = [];
    const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
    const mixers: THREE.AnimationMixer[] = [];
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }); mats.push(hitMat);
    list.forEach((p, i) => {
      const r = ringRadius(i, n, INNER, outer);
      const col = new THREE.Color(p.colour);
      const lineG = new THREE.TorusGeometry(r, 0.02, 6, 180); geos.push(lineG);
      const glowG = new THREE.TorusGeometry(r, 0.08, 6, 180); geos.push(glowG);
      const hitG = new THREE.TorusGeometry(r, Math.min(0.3, gap * 0.35), 6, 120); geos.push(hitG);
      const lm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false }); mats.push(lm);
      const gm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); mats.push(gm);
      const line = new THREE.Mesh(lineG, lm), glow = new THREE.Mesh(glowG, gm), hit = new THREE.Mesh(hitG, hitMat);
      line.rotation.x = glow.rotation.x = hit.rotation.x = Math.PI / 2;
      hit.userData.ring = i;
      board.add(line, glow, hit);
      ringsOut.push({ line, lm, gm, hit, shown: 0 });
      p.models.slice(0, PER_RING).forEach((model, s) => {
        const holder = new THREE.Group();
        board.add(holder);
        const slot: Slot = { holder, model, ring: i, slot: s, size: model.from === "present" ? size * 1.15 : size, hover: false, ready: false, mixer: null, walking: false, charge: null, light: null };
        void load(model.url).then((g) => {
          if (gone) return;
          const body = cloneRig(g.scene);
          const box = bodyBox(body);
          const dim = box.getSize(new THREE.Vector3());
          const k = slot.size / Math.max(dim.x, dim.y, dim.z, 1e-3);
          body.scale.setScalar(k);
          const c = box.getCenter(new THREE.Vector3());
          body.position.set(-c.x * k, -c.y * k, -c.z * k);
          holder.add(body);
          if (model.from === "present") {
            const tl = chargeOf(g.parser?.json);
            if (tl) { slot.charge = new ChargePlayer(tl, body); }
            slot.light = new THREE.PointLight(GLOW, 0.6, size * 4, 2);
            holder.add(slot.light);
          } else {
            const clip = walkOf(g.animations ?? []);
            if (clip) { slot.mixer = new THREE.AnimationMixer(body); slot.mixer.clipAction(clip).play(); slot.walking = true; mixers.push(slot.mixer); }
          }
          slot.ready = true;
          el.dataset.loaded = String(slots.filter((x) => x.ready).length);
          el.dataset.walking = String(slots.filter((x) => x.walking).length);
        }).catch(() => { if (!gone) el.dataset.failed = String(Number(el.dataset.failed ?? 0) + 1); });
        slots.push(slot);
      });
    });

    const v = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    const place = (x: number, z: number) => v.set(x, 0, z).applyMatrix4(board.matrixWorld).project(camera);
    const frame = (now: number) => {
      raf = 0;
      if (gone) return;
      const gap = Math.max(0, (now - last) / 1000), real = Math.min(0.05, gap); last = now;
      /* ⚡ BUILDERFAST: nobody here: the walk slows to a stand over a second, and then no frame is drawn at all. */
      const rest = atRest("calm") && !view.current.drag;
      go = rest ? Math.max(0, go - gap) : Math.min(1, go + real * 3);
      const dt = real, walk = real * go;
      t += walk;
      const vw = view.current;
      if (!vw.drag) {
        vw.yaw += vw.vyaw * dt; vw.tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, vw.tilt + vw.vtilt * dt));
        const damp = Math.exp(-dt * 2.4); vw.vyaw *= damp; vw.vtilt *= damp;
      }
      const W = el.clientWidth, Hh = cv.clientHeight;
      if (cv.width !== Math.round(W * renderer.getPixelRatio()) || cv.height !== Math.round(Hh * renderer.getPixelRatio())) renderer.setSize(W, Hh, false);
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

      /* Which ring the pointer is on: its line shows (or the ring of a hovered mark or model). */
      const pt = point.current;
      let on = -1;
      /* A press that has not moved yet keeps the ring it went down on (it may be a press on the line). */
      if (vw.drag) { if (!vw.drag.moved) on = pt.ring; } else if (pt.on) {
        ray.setFromCamera(new THREE.Vector2((pt.x / W) * 2 - 1, -(pt.y / Hh) * 2 + 1), camera);
        const hitRing = ray.intersectObjects(ringsOut.map((r) => r.hit), false)[0];
        on = hitRing ? (hitRing.object.userData.ring as number) : -1;
      }
      pt.ring = on;
      const lit = on >= 0 ? on : pt.via;
      const cut = pruningRef.current;
      ringsOut.forEach((r, i) => {
        r.shown += ((i === lit ? 1 : 0) - r.shown) * Math.min(1, dt * 10);
        r.lm.opacity = r.shown * 0.9; r.gm.opacity = r.shown * 0.22;
        r.lm.color.set(cut && i === lit ? "#ff6b6b" : list[i]!.colour); r.gm.color.copy(r.lm.color);
        r.line.visible = r.shown > 0.01; (r.gm as THREE.Material).visible = r.shown > 0.01;
      });
      const ringId = lit >= 0 ? list[lit]!.id : "", cur = on >= 0 ? "pointer" : vw.drag ? "grabbing" : "grab";
      if (el.dataset.hoverRing !== ringId) el.dataset.hoverRing = ringId;
      if (el.style.cursor !== cur) el.style.cursor = cur;

      for (const m of mixers) m.update(walk);
      const ppu = Hh / (2 * Math.tan(half));
      for (const s of slots) {
        const r = ringRadius(s.ring, n, INNER, outer);
        const a = slotAngle(s.ring, s.slot, t);
        const dir = Math.sign(ringSpeed(s.ring)) || 1;
        const bob = s.walking ? 0 : Math.sin(t * 1.6 + s.slot * 1.7) * s.size * 0.08;
        s.holder.position.set(Math.cos(a) * r, bob, Math.sin(a) * r);
        /* Facing the way it walks round (a model's front is its +Z). */
        const tx = -Math.sin(a) * dir, tz = Math.cos(a) * dir;
        s.holder.rotation.y = s.walking ? Math.atan2(tx, tz) : Math.atan2(tx, tz) + Math.sin(t * 0.8 + s.slot) * 0.5;
        if (s.charge) { s.charge.tick(walk * (s.hover ? 1.6 : 1)); el.dataset.charge = String((s.charge.state() as { time?: number }).time ?? ""); }
        if (s.light) s.light.intensity += ((s.hover ? 6 : 0.6) - s.light.intensity) * Math.min(1, dt * 8);
        const grow = s.hover ? 1.25 : 1;
        s.holder.scale.lerp(grown.setScalar(grow), Math.min(1, dt * 12));
        const hit = hits.current.get(s.model.key);
        if (hit) {
          s.holder.getWorldPosition(v);
          const dist = v.distanceTo(camera.position);
          v.project(camera);
          const px = Math.max(26, (s.size * ppu) / dist * 1.1);
          const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * Hh;
          /* ⚡ BUILDERFAST: sized by its transform (30 px, scaled): a new width on 36 buttons laid the page out again on every frame. */
          hit.style.transform = `translate(${(x - px / 2).toFixed(1)}px, ${(y - px / 2).toFixed(1)}px) scale(${(px / 30).toFixed(3)})`;
          /* 🏠 HOMEFLOAT: in the narrower panel a mark may pass over the presentation model: the model takes the press. */
          const z = s.model.from === "present" ? "650" : String(10 + Math.round((1 - v.z) * 400));
          if (hit.style.zIndex !== z) hit.style.zIndex = z;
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
      if (shown && !document.hidden && !(rest && go === 0)) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && shown && !document.hidden && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    /* ⚡ BUILDERFAST: also told when a page stands over Home (hidden by a style, which an observer alone does not see). */
    const unwatch = watchInFrame(el, (on) => { shown = on; wake(); });
    const unrest = onRest("calm", (r) => { if (!r) wake(); });
    const care = watchContext(cv, { onRestored: () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } wake(); } });
    el.__slots = slots;
    el.__rings = ringsOut;
    /* For the checks: where on screen a point of ring `i` is, at angle `a` (board turn included). */
    el.__point = (i, a) => { const r = ringRadius(i, n, INNER, outer); place(Math.cos(a) * r, Math.sin(a) * r); return { x: (v.x * 0.5 + 0.5) * el.clientWidth, y: (-v.y * 0.5 + 0.5) * cv.clientHeight }; };
    raf = requestAnimationFrame(frame);
    return () => {
      gone = true;
      if (raf) cancelAnimationFrame(raf);
      unwatch(); unrest();
      for (const m of mixers) m.stopAllAction();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      care.stop();
      letGo(renderer);
    };
  }, [shape]);

  const slotOf = (key: string): Slot | undefined => wrap.current?.__slots?.find((s) => s.model.key === key);
  const local = (e: { clientX: number; clientY: number }) => { const o = wrap.current!.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    view.current.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    view.current.vyaw = view.current.vtilt = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const p = local(e);
    point.current.x = p.x; point.current.y = p.y; point.current.on = !(e.target as HTMLElement).closest("button");
    const d = view.current.drag;
    if (!d) return;
    const now = performance.now(), dt = Math.max(1, now - d.t) / 1000;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (!d.moved) return;
    const vw = view.current;
    vw.yaw += dx * 0.006;
    vw.tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, vw.tilt + dy * 0.004));
    vw.vyaw = (dx * 0.006) / dt; vw.vtilt = (dy * 0.004) / dt;
    d.x = e.clientX; d.y = e.clientY; d.t = now;
  };
  const onUp = () => {
    const vw = view.current;
    const d = vw.drag;
    if (d && performance.now() - d.t > 80) vw.vyaw = vw.vtilt = 0;
    vw.vyaw = Math.max(-6, Math.min(6, vw.vyaw)); vw.vtilt = Math.max(-2, Math.min(2, vw.vtilt));
    vw.drag = null;
    /* A press on a ring's line (not a drag) opens its project, or cuts it while pruning. */
    if (d && !d.moved && point.current.ring >= 0) {
      const p = ringsRef.current[point.current.ring];
      if (p) { if (pruningRef.current) onPrune?.(p.id); else p.onOpen(); }
    }
  };
  const reset = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest("button")) return; Object.assign(view.current, { yaw: YAW0, tilt: TILT0, vyaw: 0, vtilt: 0 }); };
  const via = (i: number) => { point.current.via = i; };

  return (
    <div ref={wrap} data-hub-rings="" data-rings={rings.length} data-pruning={pruning ? "" : undefined} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { view.current.drag = null; }}
      onPointerLeave={() => { point.current.on = false; }} onDoubleClick={reset}
      title={pruning ? "Press a ring's line or a project's × to cut it off Home" : "Drag the board to turn it · a ring's line opens its project · double-click to put it back"}
      style={{ position: "relative", width: "100%", height: H, flex: "none", overflow: "hidden", touchAction: "none", cursor: "grab", userSelect: "none" }}>
      <canvas ref={canvas} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      <div ref={sunRef} style={{ position: "absolute", left: 0, top: 0, zIndex: 5 }}>{sun}</div>
      {rings.map((p, i) => (
        <React.Fragment key={p.id}>
          <div ref={(b) => { marks.current[i] = b; }} style={{ position: "absolute", left: 0, top: 0, zIndex: 600, width: 104 }} onPointerEnter={() => via(i)} onPointerLeave={() => via(-1)}>
            <button type="button" data-hub-project={p.id} data-new={p.isNew ? "" : undefined} data-ring-models={p.models.length} title={p.title} onClick={p.onOpen}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, width: 104, border: "none", background: "transparent", color: INK, padding: 0, cursor: "pointer" }}>
              <span style={{ position: "relative", display: "grid" }}>
                {p.mark}
                {p.isNew ? <span data-hub-new-mark="" title="New: you have not opened this project yet" style={{ position: "absolute", top: -6, right: -16, padding: "1px 5px", borderRadius: 6, background: "#ffcf6a", color: "#140b02", font: `800 11px ${SANS}`, letterSpacing: 0.4 }}>NEW</span> : null}
              </span>
              <span style={{ font: `700 11.5px ${SANS}`, maxWidth: 104, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 1px 4px #000c" }}>{p.name}</span>
            </button>
            {pruning ? <button type="button" data-hub-prune={p.id} aria-label={`Cut ${p.name} off Home`} title={`Cut ${p.name} off Home (Put back brings it again)`} onClick={() => onPrune?.(p.id)}
              style={{ position: "absolute", top: -4, left: 24, width: 20, height: 20, borderRadius: 10, border: "1px solid #ff6b6b", background: "#2a0b12", color: "#ff8a8a", font: `800 12px ${SANS}`, lineHeight: "18px", padding: 0, cursor: "pointer" }}>×</button> : null}
          </div>
          {p.models.map((m) => (
            <button key={m.key} type="button" ref={(b) => { if (b) hits.current.set(m.key, b); else hits.current.delete(m.key); }}
              data-hub-ring-model={m.key} data-ring={p.id} data-present={m.from === "present" ? "" : undefined}
              aria-label={m.from === "present" ? `${m.name} · open ${p.name}` : `${m.name} · ${p.name}`} onClick={() => (m.from === "present" ? p.onOpen() : p.onModel(m))}
              onPointerEnter={(e) => { via(i); const s = slotOf(m.key); if (s) s.hover = true; const r = e.currentTarget.getBoundingClientRect(), o = wrap.current!.getBoundingClientRect(); setHover({ name: m.from === "present" ? `${m.name} · ${p.name}` : m.name, x: r.left - o.left + r.width / 2, y: r.bottom - o.top + 2 }); }}
              onPointerLeave={() => { via(-1); const s = slotOf(m.key); if (s) s.hover = false; setHover(null); }}
              onFocus={() => { const s = slotOf(m.key); if (s) s.hover = true; }} onBlur={() => { const s = slotOf(m.key); if (s) s.hover = false; }}
              style={{ position: "absolute", left: 0, top: 0, width: 30, height: 30, transformOrigin: "0 0", borderRadius: "50%", border: "none", background: "transparent", padding: 0, cursor: "pointer", outlineOffset: 2 }} />
          ))}
        </React.Fragment>
      ))}
      {hover ? <span data-hub-ring-name="" style={{ position: "absolute", left: hover.x, top: hover.y, transform: "translateX(-50%)", zIndex: 700, pointerEvents: "none", padding: "3px 8px", borderRadius: 6, background: "rgba(10,8,26,0.9)", border: "1px solid rgba(190,200,255,0.22)", color: INK, font: `600 11.5px ${SANS}`, whiteSpace: "nowrap" }}>{hover.name}</span> : null}
    </div>
  );
}
