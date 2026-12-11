"use client";
/**
 * 🧪 MODELPIPE (J, 4 Dec: "start from marking up the size or shape of what i want in the sandbox from the view that
 * would be best for me"): the sandbox holds still, J draws over his own view, names it, ticks realism, sends. The send
 * is a model mark-up press (picture, camera, strokes in blocks) and a `model-round` note. Nothing else is asked.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { Mark3d, toBlender } from "@/features/markup/model/session";
import type { ModelStage } from "@/features/models/viewer";
import { askText, newModelId, roundPress, sizeInBlocks, type NewModel } from "./pipe";
import { press } from "./send";
import { keepModel } from "./store";
import { barsRise, modelBox } from "@/features/models/float/clear";

type Pt = [number, number];
const r3 = (v: number[]) => v.map((x) => Math.round(x * 1000) / 1000);
const INK = "#ffd23f";

/** Blocks from the eye to what stands under the drawing (its lowest middle point); 8 when it is drawn on sky. */
function depthAt(stage: ModelStage, x: number, y: number): number {
  const ray = new THREE.Raycaster();
  ray.ray.copy(stage.rayAt(x, y));
  ray.camera = stage.camera;
  const meshes: THREE.Object3D[] = [];
  stage.scene.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o); });
  const hit = ray.intersectObjects(meshes, false).find((h) => h.distance > 1 && h.distance < 200);
  return hit ? hit.distance : 8;
}

function webp(url: string, maxW = 1000): Promise<{ mime: string; data: string } | null> {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => {
    const k = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const [head, data] = c.toDataURL("image/webp", 0.85).split(",");
    return { mime: head!.slice(5, head!.indexOf(";")), data: data! };
  }).catch(() => null);
}

export function NewOverlay({ stage, onClose }: { stage: ModelStage; onClose: (said?: string) => void }) {
  const [box] = React.useState(() => stage.renderer.domElement.getBoundingClientRect());
  /* 🖼 SANDFRAME (🧫 SIMTEST bug 13): the words box stands just above the sandbox's bars, never on them. */
  const [lift] = React.useState(() => barsRise(modelBox(stage.renderer.domElement), box.bottom, "[data-rig-timeline]"));
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const strokes = React.useRef<Pt[][]>([]);
  const [count, setCount] = React.useState(0);
  const [words, setWords] = React.useState("");
  const [realism, setRealism] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  /* The sandbox holds still and gives the mouse back while he draws. */
  React.useEffect(() => {
    const was = stage.paused;
    stage.paused = true;
    stage.flyer?.freeMouse();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    /* Keys typed into the words box must not walk the player. */
    window.addEventListener("keydown", esc, true);
    return () => { stage.paused = was; stage.isDirty = true; window.removeEventListener("keydown", esc, true); };
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const paint = () => {
    const g = canvas.current!.getContext("2d")!;
    g.clearRect(0, 0, box.width, box.height);
    g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = g.lineCap = "round";
    for (const s of strokes.current) { g.beginPath(); s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  };
  const at = (e: React.PointerEvent): Pt => [e.clientX - box.left, e.clientY - box.top];
  const live = React.useRef<Pt[] | null>(null);
  const down = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); live.current = [at(e)]; strokes.current.push(live.current); };
  const move = (e: React.PointerEvent) => { if (live.current) { live.current.push(at(e)); paint(); } };
  const up = () => {
    if (live.current && live.current.length < 2) strokes.current.pop();
    live.current = null;
    setCount(strokes.current.length);
  };
  const undo = () => { strokes.current.pop(); setCount(strokes.current.length); paint(); };

  const send = async () => {
    if (busy || !count || !words.trim()) return;
    setBusy(true);
    try {
      const all = strokes.current.flat();
      const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
      const drawn = { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      const depth = depthAt(stage, box.left + Math.min(...xs) + drawn.w / 2, box.top + Math.max(...ys));
      const size = sizeInBlocks(drawn, { w: box.width, h: box.height }, stage.camera.fov, depth);
      const now = new Date();
      const model: NewModel = { id: newModelId(words, now), words: words.trim(), realism, at: now.toISOString(), ...size };

      const forward = stage.camera.getWorldDirection(new THREE.Vector3());
      const eye = stage.camera.getWorldPosition(new THREE.Vector3());
      /* The same camera record a model mark-up sends, aimed at where he is looking now. */
      const camera = { ...Mark3d.prototype.camera.call({ stage } as unknown as Mark3d), target: r3(toBlender(eye.clone().addScaledVector(forward, depth))), distance: Math.round(depth * 100) / 100 };
      /* Each drawn point put on the upright pane at that depth: positions are in blocks. */
      const world = ([x, y]: Pt) => {
        const ray = stage.rayAt(box.left + x, box.top + y);
        return r3(toBlender(ray.at(depth / Math.max(0.05, ray.direction.dot(forward)), new THREE.Vector3())));
      };
      const n = r3(toBlender(forward.clone().negate()));
      const lines = strokes.current.map((s, i) => {
        const step = Math.max(1, Math.ceil(s.length / 150));
        const pts = s.filter((_, k) => k % step === 0 || k === s.length - 1);
        const closed = Math.hypot(s[0]![0] - s[s.length - 1]![0], s[0]![1] - s[s.length - 1]![1]) < 24;
        return { id: i + 1, shape: closed ? "loop" : "line", camera, anchors: pts.map((p) => ({ p: world(p), n, on: false })), screen: pts.map(([x, y]) => [x / box.width, y / box.height]) };
      });
      const sentence = askText(model).replace(/\n/g, ". ");
      const corrections = [];
      for (let i = 0; i < lines.length && corrections.length < 30; i += 6) corrections.push({ n: corrections.length + 1, verb: "add", sentence, words: model.words, camera, strokes: lines.slice(i, i + 6) });
      const body = {
        kind: "markup-model", target: "coordinator", note: askText(model),
        model: { name: `New model: ${model.words.slice(0, 120)} [${model.id}]`, unit: "block", axes: "blender" },
        corrections,
        picture: await webp(stage.snapshot(canvas.current)),
      };
      (window as unknown as { __modelpipeLast?: unknown }).__modelpipeLast = body;
      const failed = (await press(body)) ?? (await press(roundPress(model, 1)));
      if (failed) { setSaid(failed); return; }
      keepModel(model);
      onClose(`Sent: ${model.words}. Research round first.`);
    } finally { setBusy(false); }
  };

  const btn: React.CSSProperties = { height: 28, padding: "0 10px", borderRadius: 6, fontSize: 12, fontWeight: 700, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.22)" };
  return createPortal(
    <div data-modelpipe-draw="" role="dialog" aria-label="New model: draw its size or shape" style={{ position: "fixed", left: box.left, top: box.top, width: box.width, height: box.height, zIndex: 60 }}
      onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
      <canvas ref={canvas} data-modelpipe-ink={count} width={box.width} height={box.height} style={{ display: "block", cursor: "crosshair", touchAction: "none" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div data-modelpipe-form="" style={{ position: "absolute", left: "50%", bottom: lift + 10, transform: "translateX(-50%)", display: "flex", gap: 6, alignItems: "center", padding: 6, borderRadius: 10, background: "rgba(10,6,20,.9)", border: "1px solid rgba(160,140,255,.5)", whiteSpace: "nowrap" }}>
        <input data-modelpipe-words="" autoFocus value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
          placeholder="Draw it, then name it" style={{ ...btn, width: 220, fontWeight: 500 }} />
        <label style={{ ...btn, display: "inline-flex", alignItems: "center", gap: 5 }}><input data-modelpipe-realism="" type="checkbox" checked={realism} onChange={(e) => setRealism(e.target.checked)} />Realism</label>
        <button type="button" data-modelpipe-undo="" style={btn} disabled={!count} onClick={undo}>Undo</button>
        <button type="button" data-modelpipe-send="" disabled={busy || !count || !words.trim()} onClick={() => void send()} style={{ ...btn, color: "#120814", background: INK, opacity: busy || !count || !words.trim() ? 0.5 : 1 }}>Send</button>
        <button type="button" data-modelpipe-cancel="" aria-label="Close (Esc)" style={btn} onClick={() => onClose()}>×</button>
        {said ? <span role="status" data-modelpipe-said="" style={{ position: "absolute", left: 6, bottom: "100%", fontSize: 12, color: "#fff" }}>{said}</span> : null}
      </div>
    </div>,
    document.body,
  );
}
