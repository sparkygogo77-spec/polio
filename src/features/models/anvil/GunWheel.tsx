"use client";
/**
 * 🎡 PARTWHEEL (J, 13 Dec 2026): "lets make this right click menu my wheel … put the settings in there"; "i wanted to make the
 * barrel shiny, and wider"; "condense controls down to my mouse only right click left click super effectively and make things
 * buttons to press so i dont always need my keyboard". The lifted gun's right click: his wheel beside the part he clicked,
 * every number a slice he scrolls or drags. Stretch shuts it and lets him drag faces and edges of the gun itself; a right
 * click brings the wheel back.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowLeftRight, ArrowUpDown, Blend, Bone, Crosshair, Eye, FlipHorizontal2, Gauge, Hammer, Hand, Hash, Layers, Lock, MessageSquarePlus, MoveHorizontal, Palette, PackageOpen, Pin, Play, RotateCcw, RotateCw, Save, Scan, Settings2, Shapes, Sparkles, Spline, Square, Stamp, StretchHorizontal, Sun, Target, Undo2, Zap } from "lucide-react";
import { SmallWheel, rangeDial, type WheelKey } from "@/features/studio/radial/SmallWheel";
import { LOCK_WORD, setWheelLock, useWheelSet } from "@/features/studio/radial/wheelLooks";
import type { Quad } from "@/features/studio/radial/wheelLayout";
import { useStudio } from "@/features/studio/board/store";
import type { ModelStage } from "../viewer";
import { MAX_STEPS, addStep, partAxes, pieceOf, rigOf, setRig, sizeNow, type On, type Rig, type V3 } from "./blocks";
import { attachmentName } from "./gunParts";
import type { Setting } from "./forgeRules";
import { PickLight, TEXTURES, boundsOf, meshesOf, onScreen, touchAt, type Touch } from "./shape";
import { bumpAnvil } from "./store";
import { partSteps, partValues, remember, resetPart, saveVersion, setSteps, setValue, undo, undoCount, useTune, wearVersion, wornName } from "./tune";

type Level = "block" | "piece" | "part" | "gun";
const NEXT: Record<Level, Level> = { block: "piece", piece: "part", part: "gun", gun: "block" };
const LOOKS = new Set(["shine", "metal", "shade"]);
const plain = (mesh: string) => mesh.replace(/_mesh.*$/i, "").replace(/^root$/i, "frame").replace(/^a_/, "").replace(/_/g, " ");
export interface GunWheelProps {
  stage: ModelStage; url: string; name: string; touch: Touch; at: { x: number; y: number }; tune: () => void; shut: () => void;
  /** The gun's or the attachment's own numbers, and where they are kept. */ numbers: Setting[]; group: string;
  /** Its option's name and a press that sends words to its chat. */ polish: ((words: string) => Promise<string>) | null;
  flip: { on: boolean; run: () => void } | null; again: () => void;
}
export function GunWheel(p: GunWheelProps) {
  const { stage: st, url, touch } = p, root = st.anvil!.now!.root, hand = p.numbers.filter((s) => !LOOKS.has(s.id));
  const all = useTune((s) => s.all), lock = useWheelSet((s) => s.lock), shape = useStudio((s) => s.menuShape);
  const [level, setLevel] = React.useState<Level>(() => (/^(root|frame)/i.test(touch.name) ? "piece" : "part")), [pulling, setPulling] = React.useState(false), [pinning, setPinning] = React.useState(false);
  /* a mesh that is many things (the frame) starts at the piece he clicked */
  const piece = React.useMemo(() => { const g = meshesOf(root).find((o) => o.g.name === touch.name)?.g; return g ? pieceOf(g, touch.block) : [touch.block]; }, [root, touch]);
  const on = React.useMemo<On>(() => (level === "gun" ? [] : [{ m: touch.name, ...(level === "block" ? { b: [touch.block] } : level === "piece" ? { b: piece } : {}) }]), [level, touch, piece]);
  const what = level === "gun" ? "the whole gun" : level === "block" ? `one block of the ${plain(touch.name)}` : level === "piece" ? `this piece of the ${plain(touch.name)}` : `the ${plain(touch.name)}`;
  const lookKeys = level === "piece" ? piece.map((b) => `b:${touch.name}#${b}`) : null;
  const keys_ = level === "gun" ? "gun" : level === "block" || level === "piece" ? `b:${touch.name}#${touch.block}` : `m:${touch.name}`;

  const light = React.useRef<PickLight | null>(null);
  React.useEffect(() => { const l = (light.current ??= new PickLight()); l.show(root, level === "gun" ? null : on); st.dirty = true; return () => { l.show(null, null); st.dirty = true; }; }, [on, level, all, root, st]);
  /* clear of the whole gun while it fits beside the wheel, else of the part, else of the spot; worked out once, so the wheel does not walk */
  const [about] = React.useState(() => { const r = st.renderer.domElement.getBoundingClientRect(), fits = [onScreen(root, [], st.camera, r), onScreen(root, on, st.camera, r)].find((b) => b.w < 560 && b.h < 300 && b.x > 0 && b.y > 0); return fits ?? { x: p.at.x - 22, y: p.at.y - 22, w: 44, h: 44 }; });

  const change = (tag: string, run: () => void) => { remember(url, tag); run(); p.tune(); bumpAnvil(); };
  const v = { ...partValues(url, touch.group), ...(level !== "gun" ? partValues(url, `m:${touch.name}`) : {}), ...partValues(url, keys_) };
  const put = (id: string, x: number) => { for (const k of lookKeys ?? [keys_]) setValue(url, k, id, x); };
  const look = (id: string, label: string, icon: WheelKey["icon"], min: number, max: number): WheelKey => ({ id: `gun-${id}`, label, icon, dial: rangeDial(v[id] ?? 1, [min, max], 0.05, (x) => change(`${keys_}${id}`, () => put(id, x)), `${(v[id] ?? 1).toFixed(2)}×`) });
  const steps = partSteps(url);
  const picked = meshesOf(root).find(o => o.g.name === touch.name);
  const axes = partAxes(level !== "gun" && picked ? attachmentName(picked.mesh, root) : "");
  const size = (id: string, label: string, icon: WheelKey["icon"], ax: 0 | 1 | 2, from: number): WheelKey => { const k = sizeNow(steps, on, ax); return { id: `gun-${id}`, label, icon, dial: rangeDial(k, [0.4, 1.8], 0.02, (x) => change(`${keys_}${id}`, () => setSteps(url, addStep(partSteps(url), { t: "size", on, ax, k: x, from, follow: level === "part" }))), `${Math.round(k * 100)}%`) }; };
  const edge: V3[] = touch.edge ? [touch.face, touch.edge] : [touch.face], same = (n: V3[]) => n.map((x) => x.map((y) => y.toFixed(3)).join()).join("|");
  const last = steps.at(-1), round = last?.t === "round" && same(last.n) === same(edge) ? last.steps : 0;
  const tex = v.tex ?? -1, wear = (i: number) => change(`${keys_}tex`, () => put("tex", (i + TEXTURES.length) % TEXTURES.length));
  const turn = (dx: number, dy: number) => () => st.anvil?.spin(dx, dy);
  const act = (id: string, label: string, icon: WheelKey["icon"], run: () => void, stay = true): WheelKey => ({ id: `gun-${id}`, label, icon, stay, act: run });

  const rig: Rig = rigOf(steps, on) ?? { t: "rig", on, how: "turn", ax: 2, at: root.worldToLocal(touch.at.clone()).toArray(), far: 40 };
  const putRig = (c: Partial<Rig>) => change(`${keys_}rig`, () => setSteps(url, setRig(partSteps(url), on, { ...rig, ...c })));

  const keys: WheelKey[] = [
    { id: "gun-look", label: "Look", icon: Sparkles, title: `How ${what} looks`, keys: [
      look("shine", "Shine", Sparkles, 0, 4), look("metal", "Metal", Blend, 0, 3), look("shade", "Bright", Sun, 0.4, 2.5),
      { id: "gun-colour", label: "Colour", icon: Palette, swatch: v.tint === undefined ? undefined : `#${v.tint.toString(16).padStart(6, "0")}`, panel: () => <input type="color" data-gun-colour="" aria-label={`Colour of ${what}`} value={`#${(v.tint ?? 0x8b9099).toString(16).padStart(6, "0")}`} onChange={(e) => { const c = parseInt(e.target.value.slice(1), 16); change(`${keys_}tint`, () => put("tint", c)); }} style={{ width: "100%", height: 46, background: "transparent", border: 0, cursor: "pointer" }} /> },
      { id: "gun-tex", label: "Texture", icon: Layers, stay: true, act: () => wear(tex + 1), dial: { word: TEXTURES[tex]?.name ?? "its own", turn: (by) => wear(tex + by) } },
      act("plain", "As made", RotateCcw, () => change("reset", () => { for (const k of lookKeys ?? [keys_]) resetPart(url, k); })),
    ] },
    { id: "gun-size", label: "Size", icon: Scan, title: `Scroll or drag: ${what}`, keys: [...axes.map(({ label, ax, from }, i) => size(["long", "wide", "tall"][i]!, label, [MoveHorizontal, ArrowUpDown, ArrowLeftRight][ax]!, ax, from)),
      { id: "gun-round", label: touch.edge ? "Round edge" : "Round end", icon: Spline, title: touch.edge ? "The edge you clicked, one stair at a time" : "Every edge round the face you clicked", dial: rangeDial(round, [0, MAX_STEPS], 1, (x) => change(`${keys_}round`, () => { const now = partSteps(url), l = now.at(-1), mine = l?.t === "round" && same(l.n) === same(edge); setSteps(url, x ? addStep(now, { t: "round", on, n: edge, steps: x }) : mine ? now.slice(0, -1) : now); }), `${round} of ${MAX_STEPS}`) }] },
    { id: "gun-do", label: "Do", icon: Zap, title: "What the keyboard did", keys: [
      act("fire", "Fire", Target, () => st.anvil?.act("g_fire")), act("reload", "Reload", RotateCw, () => st.anvil?.act("g_reload")), act("inspect", "Inspect", Eye, () => st.anvil?.act("g_inspect")),
      act("turn", "Turn", RotateCcw, turn(52, 0)), act("over", "Flip", FlipHorizontal2, turn(314, 0)), act("hold", "Hold it", Hand, () => st.holdItem(), false), act("aim", "Aim", Crosshair, () => st.holdItem(true), false), act("down", "Put down", PackageOpen, () => st.anvil?.leave(), false),
    ] },
    { id: "gun-set", label: "Numbers", icon: Gauge, keys: [
      ...hand.map((s): WheelKey => { const x = partValues(url, p.group)[s.id] ?? s.value; return { id: `gun-${s.id}`, label: s.label.replace(/ speed| a minute/, ""), icon: Hash, title: s.label, dial: rangeDial(x, [s.min, s.max], s.step, (to) => change(`${p.group}${s.id}`, () => setValue(url, p.group, s.id, to)), `${Math.round(x * 100) / 100}${s.unit.length > 1 ? "" : s.unit}`) }; }),
      p.flip ? act("flip", p.flip.on ? "Take off" : "Put on", PackageOpen, () => { remember(url, "flip"); p.flip!.run(); }) : act("again", "Forge again", Hammer, p.again, false),
    ] },
    { id: "gun-rig", label: "Rig", icon: Bone, title: `What ${what} turns round, and see it move`, keys: [
      act("pin", "Turns round", Pin, () => setPinning(true)),
      act("how", rig.how === "turn" ? "It turns" : "It slides", rig.how === "turn" ? RotateCw : MoveHorizontal, () => putRig({ how: rig.how === "turn" ? "slide" : "turn", far: rig.how === "turn" ? 0.15 : 40 })),
      { id: "gun-rig-ax", label: "Way", icon: Shapes, stay: true, act: () => putRig({ ax: ((rig.ax + 1) % 3) as 0 | 1 | 2 }), dial: { word: ["along", "up", "across"][rig.ax]!, turn: (by) => putRig({ ax: ((rig.ax + by + 3) % 3) as 0 | 1 | 2 }) } },
      { id: "gun-rig-far", label: "How far", icon: Gauge, dial: rig.how === "turn" ? rangeDial(rig.far, [-180, 180], 5, (x) => putRig({ far: x }), `${Math.round(rig.far)}°`) : rangeDial(rig.far, [-0.5, 0.5], 0.01, (x) => putRig({ far: x }), `${Math.round(rig.far * 100)}%`) },
      act("swing", st.anvil?.swing ? "Stop" : "See it move", Play, () => { if (!rigOf(partSteps(url), on)) putRig({}); st.anvil?.setSwing(!st.anvil.swing); bumpAnvil(); }),
      act("unrig", "No rig", RotateCcw, () => { st.anvil?.setSwing(false); change("unrig", () => setSteps(url, setRig(partSteps(url), on, null))); }),
    ] },
    { id: "gun-pick", label: `Picked: ${level}`, icon: level === "block" ? Square : Shapes, inner: true, stay: true, title: "One block, the piece it is in, its part, or the whole gun", act: () => setLevel(NEXT[level]) },
    { id: "gun-undo", label: `Undo (${undoCount(url)})`, icon: Undo2, inner: true, stay: true, act: () => { if (undo(url)) { p.tune(); bumpAnvil(); } } },
    { id: "gun-keep", label: "Versions", icon: Save, inner: true, keys: [
      act("save", "Save new", Save, () => { saveVersion(url); bumpAnvil(); }),
      { id: "gun-version", label: "Wearing", icon: Stamp, stay: true, act: () => { wearVersion(url, 1); p.tune(); }, dial: { word: wornName(url), turn: (by) => { wearVersion(url, by); p.tune(); } } },
      ...(p.polish ? [{ id: "gun-polish", label: "Polish", icon: MessageSquarePlus, panel: () => <Polish send={p.polish!} /> }] : []),
    ] },
    { id: "gun-wheel", label: "This wheel", icon: Settings2, inner: true, keys: [
      { id: "gun-lock", label: "Opening", icon: Lock, stay: true, title: "Which way the empty quarter faces", act: () => setWheelLock(lock === null ? 0 : lock === 3 ? null : ((lock + 1) as Quad)), dial: { word: lock === null ? "to the part" : LOCK_WORD[lock], turn: (by) => { const n = (((lock ?? -1) + 1 + by + 5) % 5) - 1; setWheelLock(n < 0 ? null : (n as Quad)); } } },
      act("shape", shape === "round" ? "Square it" : "Round it", Shapes, () => useStudio.getState().setMenuShape(shape === "round" ? "square" : "round")),
    ] },
    { id: "gun-stretch", label: "Stretch", icon: StretchHorizontal, whole: true, stay: true, title: "Drag a face or an edge of the gun itself; right click comes back", act: () => setPulling(true) },
  ];
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (pulling) return <Stretch {...p} level={level} />;
  if (pinning) return <Pin1 stage={st} done={(at) => { if (at) { putRig({ at }); st.anvil?.setSwing(true); } setPinning(false); }} />;
  return createPortal(
    <div style={{ display: "contents" }} onPointerDown={stop} onPointerUp={stop} onClick={stop} onKeyDown={stop} onWheel={stop}>
      <SmallWheel data-gun-wheel={keys_} at={p.at} about={about} keys={keys} title={p.name} onClose={p.shut} head={<b data-gun-what="">{what}</b>} />
    </div>, document.fullscreenElement ?? document.body);
}

function Polish({ send }: { send: (words: string) => Promise<string> }) {
  const [w, setW] = React.useState(""), [said, setSaid] = React.useState("");
  return <div style={{ display: "grid", gap: 6 }}>
    <textarea data-forge-words="" aria-label="What to change" placeholder="What to change" rows={2} value={w} onChange={(e) => setW(e.target.value)} style={{ width: "100%", resize: "vertical", borderRadius: 7, background: "rgba(255,255,255,.06)", color: "#fff", padding: 6 }} />
    <button type="button" data-forge-polish="" title="The chat that made it gets it again, with your words and numbers" onClick={() => void send(w).then((x) => setSaid(x || "Sent: it is polished again at the end of this turn."))} style={{ height: 26, borderRadius: 6, color: "#fff", background: "rgba(255,157,60,.4)", border: 0, cursor: "pointer" }}>Polish again</button>
    {said ? <span role="status" data-forge-said="" style={{ color: "#b8f5c8" }}>{said}</span> : null}
  </div>;
}

/** The next left click on the gun is the point it turns round; a click beside it changes nothing. */
function Pin1({ stage: st, done }: { stage: ModelStage; done: (at: V3 | null) => void }) {
  const end = React.useRef(done); end.current = done;
  React.useEffect(() => {
    const canvas = st.renderer.domElement, root = st.anvil!.now!.root;
    const down = (e: PointerEvent) => { if (e.target !== canvas || e.button !== 0) return; e.stopImmediatePropagation(); e.preventDefault(); const t = touchAt(root, st.rayAt(e.clientX, e.clientY)); end.current(t ? root.worldToLocal(t.at).toArray() : null); };
    canvas.style.cursor = "crosshair"; canvas.dataset.gunPin = "";
    window.addEventListener("pointerdown", down, true);
    return () => { delete canvas.dataset.gunPin; canvas.style.cursor = "grab"; window.removeEventListener("pointerdown", down, true); };
  }, [st]);
  return null;
}

/** Faces and edges of the gun, dragged with the left button. Beside the gun a drag still turns it; right click: the wheel again. */
function Stretch({ stage: st, url, tune, level }: GunWheelProps & { level: Level }) {
  React.useEffect(() => {
    const canvas = st.renderer.domElement, root = st.anvil!.now!.root, light = new PickLight();
    const of = (t: Touch): On => (level === "gun" ? [] : [{ m: t.name, ...(level === "block" ? { b: [t.block] } : level === "piece" ? { b: pieceOf(meshesOf(root).find((o) => o.g.name === t.name)!.g, t.block) } : {}) }]);
    let drag: { t: Touch; on: On; n: V3[]; px: [number, number][]; x: number; y: number } | null = null, raf = 0;
    const touch = (e: PointerEvent) => touchAt(root, st.rayAt(e.clientX, e.clientY));
    const down = (e: PointerEvent) => {
      if (e.target !== canvas || e.button !== 0) return;
      const t = touch(e);
      if (!t) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const n = t.edge ? [t.face, t.edge] : [t.face], r = canvas.getBoundingClientRect(), b = boundsOf(root, []), unit = Math.max(b.max.x - b.min.x, 1e-6) / 20;
      const spot = (v: typeof t.at) => { const s = v.clone().project(st.camera); return [((s.x + 1) / 2) * r.width, ((1 - s.y) / 2) * r.height] as const; }, a = spot(t.at);
      /* how many pixels a twentieth of the gun is, that way, on the screen */
      const px = n.map((d): [number, number] => { const q = spot(root.localToWorld(root.worldToLocal(t.at.clone()).add(t.at.clone().set(...d).multiplyScalar(unit)))); return [(q[0] - a[0]) / unit, (q[1] - a[1]) / unit]; });
      remember(url, `pull ${Date.now()}`);
      drag = { t, on: of(t), n, px, x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!drag) { if (e.target === canvas && !e.buttons && !raf) raf = requestAnimationFrame(() => { raf = 0; const t = touch(e); light.show(root, t ? of(t) : null); canvas.style.cursor = t ? (t.edge ? "move" : "ew-resize") : "grab"; st.dirty = true; }); return; }
      e.stopImmediatePropagation();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      const by = drag.px.map(([x, y]) => { const l = x * x + y * y, far = Math.hypot(...drag!.px[0]!) || 1; return Math.sqrt(l) < far * 0.12 ? 0 : (dx * x + dy * y) / l; });
      /* an edge follows the way the drag goes most */
      if (by.length > 1) { const k = drag.px.map(([x, y]) => Math.abs(dx * x + dy * y) / (Math.hypot(x, y) || 1)); by[k[0]! >= k[1]! ? 1 : 0] = 0; }
      setSteps(url, addStep(partSteps(url), { t: "pull", on: drag.on, n: drag.n, by })); tune();
    };
    const up = (e: PointerEvent) => { if (!drag) return; drag = null; e.stopImmediatePropagation(); bumpAnvil(); };
    window.addEventListener("pointerdown", down, true); window.addEventListener("pointermove", move, true); window.addEventListener("pointerup", up, true);
    canvas.dataset.gunStretch = level;
    return () => { cancelAnimationFrame(raf); delete canvas.dataset.gunStretch; light.show(null, null); window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerup", up, true); };
  }, [st, url, tune, level]);
  return null;
}
