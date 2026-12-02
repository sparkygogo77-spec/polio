"use client";
/**
 * MODELS: a Blender-like 360° look at a 3D model, inside the Builder (`/models`).
 *
 * Until the console drives Blender itself (the bridge lane), this is where a
 * pass is looked at from every side and marked up for the modeller, the way
 * the Lantern review site's 3D view did. A model fills the stage: drag orbits,
 * the wheel zooms, Shift + wheel (or Turntable) turns it, double-click frames
 * a part, and Front / Right / Top / Back are Blender's numpad 1 / 3 / 7.
 * A file dropped or picked stays in this browser: nothing is uploaded.
 * `/models?model=<url>` opens a model a server (the Helper) hands out.
 *
 * Mark up (🎯 MARK3D, J 15 Nov 2026: "a system that allows me to draw and
 * encourages me to give the most in depth interpretable corrections for the
 * AI"): Draw and Arrow draw ON the model. Each stroke is anchored on its
 * surface (`src/features/markup/model/`), so it turns with the model; a strip
 * of chips under it makes it one sentence (what, how much, toward what); the
 * meter nudges toward angles and amounts not given yet; Send saves the
 * corrections with their cameras and pictures for the Blender chat. Pick part
 * names a mesh; "Copy for the modeller" copies the words and downloads the view.
 */
import { CycleBar } from "./CycleBar";
import { simFor } from "@/features/hub/hubData";
import { PlayBar } from "./PlayBar";
import { ClipSounds } from "@/features/sound/ClipSounds";
import { ViewBar } from "./ViewBar";
import * as React from "react";
import { Box, Copy, Crosshair, Hand, Home, MoveUpRight, PenLine, RotateCw, Trash2, Undo2, Upload, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/lib/cn";
import type { CameraInfo, Look, ModelStage, ViewName } from "./viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { Mark3dStrip } from "@/features/markup/model/Mark3dStrip";
import { Mark3dPanel } from "@/features/markup/model/Mark3dPanel";
import { MarkWords3d, type WordSpot } from "@/features/markup/model/MarkWords3d";
import { sentence } from "@/features/markup/model/correction";

type Tool = "orbit" | "pick" | "pen" | "arrow";
type Mark = { shape: "line" | "loop" | "arrow" };
type Pt = [number, number];

/** Small samples served from `public/models`: the catalogue's dark lantern (1.7 MB) and J's in-game Dark Lantern L1 (one mesh, per-face colours). */
export const SAMPLES = [
  { id: "dark_lantern", label: "Dark lantern", url: "/models/dark_lantern.glb" },
  { id: "dark_lantern_L1", label: "Dark lantern L1", url: "/models/dark_lantern_L1.glb" },
] as const;
const INK = "#ff3b6b";
const VIEWS: { id: ViewName; label: string; key: string }[] = [
  { id: "front", label: "Front", key: "1" },
  { id: "right", label: "Right", key: "3" },
  { id: "top", label: "Top", key: "7" },
  { id: "back", label: "Back", key: "Ctrl 1" },
  { id: "left", label: "Left", key: "Ctrl 3" },
  { id: "bottom", label: "Bottom", key: "Ctrl 7" },
];

export function angleLine(c: CameraInfo): string {
  return `orbit ${c.azimuth}° round, ${c.polar}° from the top, ${c.distance} away, looking at (${c.target.join(", ")})`;
}

/** The words that go to the modeller: what model, which parts, from where, the corrections, and the note. */
export function modellerText(o: { model: string; parts: string[]; camera: CameraInfo; marks: Mark[]; note: string; png: string; corrections?: string[] }): string {
  const count = (t: Mark["shape"]) => o.marks.filter((m) => m.shape === t).length;
  const marks = [["line", count("line")], ["loop", count("loop")], ["arrow", count("arrow")]]
    .filter(([, n]) => n)
    .map(([w, n]) => `${n} ${w}${n === 1 ? "" : "s"}`)
    .join(", ");
  return [
    `Model: ${o.model}`,
    `View: ${angleLine(o.camera)}`,
    `Parts: ${o.parts.length ? o.parts.join(", ") : "none picked"}`,
    `Marks: ${marks || "none"}${marks ? ` (on the picture ${o.png})` : ""}`,
    ...(o.corrections?.length ? ["Corrections:", ...o.corrections.map((c, i) => `${i + 1}. ${c}`)] : []),
    `Change: ${o.note.trim() || "(no note)"}`,
  ].join("\n");
}

/** SHA-256 of a model's bytes, hex: which file the corrections were drawn on. */
async function sha256(buf: ArrayBuffer): Promise<string | undefined> {
  try {
    const d = await crypto.subtle.digest("SHA-256", buf);
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return undefined;
  }
}

export function ModelsPage() {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const inkRef = React.useRef<HTMLCanvasElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const stageRef = React.useRef<ModelStage | null>(null);
  const [session, setSession] = React.useState<Mark3d | null>(null);
  const sessionRef = React.useRef<Mark3d | null>(null);
  const [ready, setReady] = React.useState(false);
  const [status, setStatus] = React.useState("Loading the 3D view…");
  const [model, setModel] = React.useState<{ name: string; meshes: number; parts: string[]; groups: { name: string; meshes: number }[] } | null>(null);
  const [framed, setFramed] = React.useState("");
  const [cam, setCam] = React.useState<CameraInfo | null>(null);
  /* ✏ MARKPROMPT: the marks' words boxes, where each one's ink is on the screen now. */
  const [words, setWords] = React.useState<{ spots: WordSpot[]; width: number }>({ spots: [], width: 0 });
  const [turntable, setTurntable] = React.useState(false);
  const [look, setLookState] = React.useState<Look>("material");
  const [tool, setTool] = React.useState<Tool>("orbit");
  const [parts, setParts] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [dragOver, setDragOver] = React.useState(false);
  /* 🏮 MODELBOARD part 6 (J: "i also cant close this menu"): the mark-up panel closes with × or Escape; Mark up opens it again. */
  const [aside, setAside] = React.useState(true);
  const drawing = React.useRef<Pt[] | null>(null);
  /* The mark-up's own changes (a stroke, a chip) redraw this page too: the tool's hint, the copy text. */
  const noSub = React.useCallback(() => () => {}, []);
  const noSnap = React.useCallback(() => null, []);
  React.useSyncExternalStore(session?.subscribe ?? noSub, session?.getSnapshot ?? noSnap, session?.getSnapshot ?? noSnap);

  /* 📁 CPFILES Part 2.3: the address of the model in view, so the C-Panel folder's list can step on from it. */
  const [openUrl, setOpenUrl] = React.useState<string | null>(null);
  const open = React.useCallback(async (src: string | File[], name?: string) => {
    const st = stageRef.current;
    if (!st) return;
    setOpenUrl(typeof src === "string" ? src : null);
    setStatus(`Opening ${name ?? "the model"}…`);
    try {
      const got = await st.load(src, name);
      /* 🌊 SIMVIEW (J: "I need my simulated environment for everything … that will be the standard view"): a creature opened on this page lives in its world too. */
      const sim = typeof src === "string" ? simFor(src) : null;
      if (sim) await st.setWorld(sim.world).catch(() => setStatus(`${sim.label} did not load: the ${sim.name} shows alone`));
      setModel({ name: st.name, ...got, groups: st.groups() });
      setFramed("");
      setParts([]);
      setTurntable(false);
      const mk = sessionRef.current;
      if (mk) {
        mk.setModel({ name: st.name, ...(typeof src === "string" ? { url: src } : {}) });
        /* Which file it was, to the byte: the Blender chat checks it has the same one. */
        const main = typeof src === "string" ? null : src.find((f) => /\.(glb|gltf)$/i.test(f.name));
        void (main ? main.arrayBuffer() : fetch(src as string).then((r) => r.arrayBuffer()))
          .then(async (buf) => {
            const h = await sha256(buf);
            if (h && sessionRef.current === mk && mk.model?.name === st.name) mk.setHash(h, buf.byteLength);
          })
          .catch(() => {});
      }
      setStatus("Drag to orbit · scroll to zoom · Shift + scroll to turn · Draw or Arrow to mark it up");
    } catch (e) {
      setStatus(`That model could not open: ${(e as Error).message}`);
    }
  }, []);

  /* The stage, three.js and all, loads with this page only. */
  React.useEffect(() => {
    let st: ModelStage | null = null;
    let gone = false;
    void Promise.all([import("./viewer"), import("@/features/markup/model/session")]).then(([{ ModelStage }, { Mark3d, fromBlender }]) => {
      if (gone || !hostRef.current) return;
      st = new ModelStage(hostRef.current);
      stageRef.current = st;
      const mk = new Mark3d(st);
      sessionRef.current = mk;
      setSession(mk);
      let pending = 0;
      st.onChange = () => {
        if (pending) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          if (stageRef.current) setCam(stageRef.current.cameraInfo());
          mk.look();
          spotWords();
        });
      };
      const spotWords = () => {
        const r = hostRef.current?.getBoundingClientRect();
        setWords({ spots: mk.wordSpots().map((a) => ({ ...a, x: a.x - (r?.left ?? 0), y: a.y - (r?.top ?? 0) })), width: r?.width ?? 0 });
      };
      mk.subscribe(() => requestAnimationFrame(spotWords));
      /* For the checks (tests/models-view.mjs): read and drive the stage. */
      (window as unknown as { __polioModels?: unknown }).__polioModels = {
        camera: () => st!.cameraInfo(),
        model: () => ({ name: st!.name, meshes: st!.meshes().length, parts: st!.parts(), groups: st!.groups() }),
        turntable: () => st!.turntable,
        open: (url: string, name?: string) => open(url, name),
        /* 🎞 VIEWER (tests/viewer.mjs): where the camera is, the game camera it rides, the take's clock. */
        pose: () => ({ p: st!.camera.position.toArray(), t: st!.controls.target.toArray(), fov: st!.camera.fov, follow: st!.follow }),
        timeline: () => st!.timeline(),
        takeTime: () => st!.takeTime(),
        /* 🐢 STUTTER (tests/stutter-firstperson.mjs): ride a game camera, and the canvas as drawn now. */
        follow: (c: "1P" | "3P-BACK" | "3P-FRONT" | null) => st!.setFollow(c),
        hidden: () => st!.hiddenInFirst(),
        still: () => { st!.draw(); return st!.renderer.domElement.toDataURL("image/png"); },
        /* 🎮 PLAYTEST (tests/playtest-aim.mjs): hold the take at a time, to see the aim marker after a shot. */
        hold: (seconds: number) => { st!.seek(seconds); st!.paused = true; st!.dirty = true; },
        /* 🐙 KRAKENVIEW (tests/krakenview.mjs): one clip of a many-clip creature, as the floating pane plays it. */
        only: (name?: string) => { const n = name ?? st!.clipList()[0]?.name; if (n) st!.playOnly(n); return n ?? null; },
        /* 🐙 KRAKENVIEW (tests/krakenview-scenes.mjs): one animation's parts together, and the scene's own shots. */
        group: (key: string) => { st!.playGroup(key); return st!.clipList().filter((c) => c.running).length; },
        clips: () => st!.clipList().map((c) => c.name),
        shots: () => st!.sceneCameras(),
        shot: (name: string) => st!.fromCamera(name),
        facing: (name: string) => st!.facing(name),
      };
      /* For the checks (tests/mark3d.mjs): the mark-up, and points of the model on the screen. */
      (window as unknown as { __mark3d?: unknown }).__mark3d = {
        ready: () => !!mk.surface && mk.surface.triangles > 0,
        model: () => mk.model,
        corrections: () => JSON.parse(JSON.stringify(mk.corrections)),
        meter: () => mk.meter(),
        faceAt: (x: number, y: number) => mk.faceAt(x, y),
        onSurface: (p: [number, number, number], n: [number, number, number]) => mk.onSurface(p, n),
        /* 💡 LIGHTLOOP: how the current correction's marks sit ("drawn" by default; "surface" is MARK3D's own). */
        setAdhere: (m: "drawn" | "hug" | "surface", n?: number) => mk.setAdhere(m, n ?? mk.current),
        inkPoints: (id: number) => mk.inkPoints(id),
        overlay: () => st!.overlay.children.length,
        toScreen: (p: [number, number, number]) => st!.toScreen(fromBlender(p)),
        spin: (deg: number) => st!.spin(deg),
        camera: () => mk.camera(),
      };
      setReady(true);
      const asked = new URLSearchParams(window.location.search).get("model");
      const named = new URLSearchParams(window.location.search).get("name");
      const first = asked && /^(\/[^/]|https?:\/\/)/.test(asked) ? { url: asked, label: named || decodeURIComponent(asked.split("/").pop() || "model") } : { url: SAMPLES[0].url, label: `${SAMPLES[0].label} (sample)` };
      void open(first.url, first.label);
    });
    return () => {
      gone = true;
      st?.dispose();
      stageRef.current = null;
      sessionRef.current = null;
      delete (window as unknown as { __polioModels?: unknown }).__polioModels;
      delete (window as unknown as { __mark3d?: unknown }).__mark3d;
    };
  }, [open]);

  React.useEffect(() => {
    const st = stageRef.current;
    if (st) st.turntable = turntable;
  }, [turntable]);

  /* The strokes sit on the model, so it turns freely whatever the tool; dragging orbits only with Move model. */
  const armed = session?.armed?.kind;
  const picking = armed === "colour" || armed === "part";
  React.useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    st.controls.enabled = tool === "orbit" && !picking;
  }, [tool, ready, picking]);

  /* Blender's keys: numpad 1 / 3 / 7 (Ctrl for the far side), Home to reset, numpad . to frame the picked part. */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
      const st = stageRef.current;
      if (!st) return;
      const k = e.code;
      const n = k === "Numpad1" || k === "Digit1" ? 1 : k === "Numpad3" || k === "Digit3" ? 3 : k === "Numpad7" || k === "Digit7" ? 7 : 0;
      if (n) {
        e.preventDefault();
        st.view(n === 1 ? (e.ctrlKey ? "back" : "front") : n === 3 ? (e.ctrlKey ? "left" : "right") : e.ctrlKey ? "bottom" : "top");
      } else if (k === "Home") {
        e.preventDefault();
        st.reset();
        setTurntable(false);
      } else if (k === "NumpadDecimal" && parts.length) {
        const m = st.meshes().find((x) => parts.includes(x.name) || parts.includes(x.parent?.name ?? ""));
        if (m) st.frame(m);
      } else if (k === "Escape" && sessionRef.current?.armed) {
        sessionRef.current.arm(null);
      } else if (k === "Escape") {
        setAside(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [parts]);

  /* The ink canvas shows only the stroke being drawn: once it ends, it lives on the model. */
  const redraw = React.useCallback(() => {
    const c = inkRef.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const d = window.devicePixelRatio || 1;
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) {
      c.width = Math.round(r.width * d);
      c.height = Math.round(r.height * d);
    }
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    const pts = drawing.current;
    if (pts && pts.length > 1) drawLive(g, pts.map(([x, y]) => [(x - r.left) * d, (y - r.top) * d] as Pt), tool === "arrow", d);
  }, [tool]);
  React.useEffect(() => {
    redraw();
    window.addEventListener("resize", redraw);
    return () => window.removeEventListener("resize", redraw);
  }, [redraw]);

  const onInkDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stageRef.current;
    if (!st || e.button !== 0) return;
    e.preventDefault();
    if (picking) {
      setSaid(sessionRef.current?.pickAt(e.clientX, e.clientY) ? "" : "That spot misses the model: click on it.");
      return;
    }
    if (tool === "pick") {
      const hit = st.pick(e.clientX, e.clientY);
      if (!hit) {
        setSaid("That spot misses the model.");
        return;
      }
      st.mark(hit.mesh);
      setParts((p) => (p.includes(hit.name) ? p : [...p, hit.name]));
      setSaid(`Picked ${hit.name}`);
      return;
    }
    if (tool === "orbit") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setTurntable(false);
    drawing.current = [[e.clientX, e.clientY]];
  };
  const onInkMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pts = drawing.current;
    if (!pts) return;
    const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
    for (const x of events.length ? events : [e]) pts.push([x.clientX, x.clientY]);
    redraw();
  };
  const onInkUp = () => {
    const pts = drawing.current;
    drawing.current = null;
    redraw();
    if (!pts || pts.length < 2) return;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    if (Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 4) return;
    const s = sessionRef.current?.addStroke(pts, tool === "arrow" ? "arrow" : "draw");
    setSaid(s ? (s.anchors.some((a) => a.on) ? "" : "That stroke missed the model: it is kept in the air in front of it.") : "Too many corrections in one send: send these first.");
  };
  /* While drawing, the wheel still zooms and Shift + wheel still turns. */
  const onInkWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const st = stageRef.current;
    if (!st) return;
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (e.shiftKey) st.spin(Math.sign(d) * Math.min(30, Math.abs(d) / 4 + 2));
    else st.zoom(d > 0 ? 1.1 : 1 / 1.1);
  };

  const strokes = (session?.corrections ?? []).flatMap((c) => c.strokes);
  const copyForModeller = async () => {
    const st = stageRef.current;
    if (!st || !model) return;
    const base = model.name.replace(/\.(glb|gltf)$/i, "").replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "") || "model";
    const png = `${base}-markup.png`;
    const url = st.snapshot();
    const a = document.createElement("a");
    a.href = url;
    a.download = png;
    a.setAttribute("data-model-png", "");
    document.body.appendChild(a);
    a.click();
    a.remove();
    const text = modellerText({ model: model.name, parts, camera: st.cameraInfo(), marks: strokes, note, png, corrections: (session?.corrections ?? []).map(sentence) });
    (window as unknown as { __polioModelsLast?: unknown }).__polioModelsLast = { text, png, dataUrl: url.length };
    try {
      await navigator.clipboard.writeText(text);
      setSaid(`Copied the note and downloaded ${png}: paste the words and attach the picture for the modeller.`);
    } catch {
      setSaid(`Downloaded ${png}. The clipboard is closed to this page: the words are below to copy by hand.`);
    }
  };

  const onFiles = (files: FileList | File[] | null) => {
    const list = files ? [...files] : [];
    if (!list.length) return;
    if (!list.some((f) => /\.(glb|gltf)$/i.test(f.name))) {
      setStatus("Drop a .glb or .gltf file (with its .bin and pictures, for a .gltf).");
      return;
    }
    void open(list);
  };

  const st = stageRef.current;
  const playStage = React.useCallback(() => stageRef.current, []);
  const toolKey = (id: Tool, label: string, Icon: typeof Hand, title: string) => (
    <Button key={id} size="sm" variant={tool === id ? "subtle" : "ghost"} aria-pressed={tool === id} data-model-tool={id} title={title} onClick={() => { setTool(id); if (session?.armed?.kind !== "target") session?.arm(null); }}>
      <Icon />
      {label}
    </Button>
  );
  const inkLive = tool !== "orbit" || picking;
  /* The strip sits clear of the stroke it is about: at the top when the stroke is in the lower half of the view. */
  const cur = session && session.current !== null ? session.get(session.current) : undefined;
  const ys = cur?.strokes[0]?.screen.map((p) => p[1]) ?? [];
  const stripTop = ys.length > 0 && ys.reduce((a, b) => a + b, 0) / ys.length > 0.5;
  const strip = session ? <div className="pointer-events-auto self-start" style={{ maxWidth: "min(100%, 760px)" }} data-mark3d-strip-at={stripTop ? "top" : "bottom"}><Mark3dStrip session={session} /></div> : null;

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-[480px] flex-col gap-2 p-3" data-models-page="">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-lg font-semibold text-fg">Models</h1>
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} data-model-open="">
          <Upload />
          Open a model
        </Button>
        <input ref={fileRef} type="file" accept=".glb,.gltf,.bin,image/*" multiple hidden data-model-file="" onChange={(e) => onFiles(e.target.files)} />
        {SAMPLES.map((s) => (
          <Button key={s.id} size="sm" variant="ghost" data-model-sample={s.id} onClick={() => void open(s.url, `${s.label} (sample)`)}>
            <Box />
            {s.label}
          </Button>
        ))}
        <span className="truncate text-xs text-fg-muted" data-model-name="">
          {model ? `${model.name} · ${model.meshes} meshes` : ""}
        </span>
        {/* A pass holds several takes on shelves: Frame puts one of them in the middle (Blender's collections, kept by the export). */}
        {model && model.groups.length > 1 && (
          <label className="ml-auto flex items-center gap-1.5 text-xs text-fg-muted">
            Frame
            <select
              className="h-7 max-w-64 rounded-md border border-border bg-elevated px-1.5 text-xs text-fg"
              value={framed}
              data-model-frame=""
              onChange={(e) => {
                setFramed(e.target.value);
                setTurntable(false);
                stageRef.current?.frameGroup(e.target.value);
              }}
            >
              <option value="">Everything</option>
              {model.groups.map((g) => (
                <option key={g.name} value={g.name}>{`${g.name} (${g.meshes})`}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div
          className={cn("relative min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-[#303030]", dragOver && "ring-2 ring-accent")}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            onFiles(e.dataTransfer.files);
          }}
          data-model-stage=""
        >
          <div ref={hostRef} className="absolute inset-0" />
          <CycleBar url={openUrl} onOpen={(i) => void open(i.url, i.name)} />
          {ready ? <ViewBar stage={playStage} model={openUrl ?? model?.name ?? "model"} style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: 116, zIndex: 20, pointerEvents: "auto", padding: "3px 4px", borderRadius: 7, background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)" }} /> : null}
          {ready ? <PlayBar stage={playStage} className="pointer-events-auto absolute left-1/2 z-20 -translate-x-1/2" style={{ bottom: 76, width: "min(520px, 70%)" }} marks={session} /> : null}
          {/* 🔊 SOUNDSTUDIO: the model's sounds play in step with its clips; the speaker turns them off. */}
          {ready ? <ClipSounds stage={playStage} model={model?.name ?? ""} className="pointer-events-auto absolute z-20" style={{ bottom: 78, left: "calc(50% + min(260px, 35%) + 8px)" }} /> : null}
          <canvas
            ref={inkRef}
            className="absolute inset-0 h-full w-full"
            style={{ pointerEvents: inkLive ? "auto" : "none", cursor: picking || tool === "pick" ? "crosshair" : tool === "orbit" ? "default" : "cell", touchAction: "none" }}
            onPointerDown={onInkDown}
            onPointerMove={onInkMove}
            onPointerUp={onInkUp}
            onPointerCancel={onInkUp}
            onWheel={onInkWheel}
            data-model-ink=""
          />
          {session ? <MarkWords3d session={session} spots={words.spots} width={words.width} /> : null}
          {stripTop && <div className="pointer-events-none absolute left-2 top-2 flex flex-col" style={{ right: 340 }}>{strip}</div>}
          {/* Blender's view buttons, top right, and the angle readout bottom left. */}
          <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
            <div className="flex flex-wrap justify-end gap-1">
              {VIEWS.map((v) => (
                <Button key={v.id} size="xs" variant="default" title={`${v.label} (numpad ${v.key})`} disabled={!ready} data-model-view={v.id} onClick={() => st?.view(v.id)}>
                  {v.label}
                </Button>
              ))}
            </div>
            <div className="flex gap-1">
              <Button size="xs" variant={turntable ? "subtle" : "default"} aria-pressed={turntable} disabled={!ready} data-model-turntable="" title="Turn the model on its stand (or Shift + scroll)" onClick={() => setTurntable((t) => !t)}>
                <RotateCw />
                Turntable
              </Button>
              <Button size="xs" variant="default" disabled={!ready} data-model-reset="" title="Reset view (Home)" onClick={() => { setTurntable(false); st?.reset(); }}>
                <Home />
                Reset view
              </Button>
              <Button
                size="xs"
                variant="default"
                data-model-look={look}
                title="Material: the model's own colours. Solid: Blender's flat grey, to judge the form."
                onClick={() => {
                  const next = look === "material" ? "solid" : "material";
                  setLookState(next);
                  st?.setLook(next);
                }}
              >
                {look === "material" ? "Material" : "Solid"}
              </Button>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-col gap-1 text-[11px] text-white/70">
            {!stripTop && strip}
            <span data-model-status="">{picking ? (armed === "colour" ? "Click the model where the colour is (Esc to stop)" : "Click the part it should be like (Esc to stop)") : status}</span>
            {cam && <span data-model-angle="">{angleLine(cam)}</span>}
          </div>
          {dragOver && <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/40 text-sm text-white">Drop to open: it stays in this browser</div>}
        </div>

        {aside ? <aside className="flex w-80 shrink-0 flex-col gap-2 overflow-y-auto rounded-lg border border-border p-3" aria-label="Mark up for the modeller" data-model-markup="">
          <div className="flex items-center">
            <h2 className="flex-1 text-sm font-semibold text-fg">Mark up for the modeller</h2>
            <Button size="iconXs" variant="ghost" aria-label="Close the mark-up panel" title="Close (Esc)" data-model-markup-close="" onClick={() => setAside(false)}>
              <X />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {toolKey("orbit", "Move model", Hand, "Drag to turn the model")}
            {toolKey("pen", "Draw", PenLine, "Draw on the model: a line along something, or a loop round it")}
            {toolKey("arrow", "Arrow", MoveUpRight, "Draw an arrow on the model: move this, this far, this way")}
            {toolKey("pick", "Pick part", Crosshair, "Click the model to name a part")}
            <span className="flex-1" />
            <Button size="iconXs" variant="ghost" aria-label="Undo the last stroke" disabled={!strokes.length} onClick={() => session?.undo()}>
              <Undo2 />
            </Button>
            <Button size="iconXs" variant="ghost" aria-label="Clear the marks and parts" data-model-clear="" disabled={!strokes.length && !parts.length} onClick={() => { session?.clear(); setParts([]); stageRef.current?.mark(null); }}>
              <Trash2 />
            </Button>
          </div>
          {(tool === "pen" || tool === "arrow") && <p className="text-xs text-fg-muted">Strokes stay on the model: scroll to zoom, Shift + scroll or the view buttons to turn it.</p>}
          <div className="flex flex-wrap gap-1" data-model-parts="">
            {parts.map((p) => (
              <span key={p} className="rounded bg-elevated px-1.5 py-0.5 text-xs text-fg">{p}</span>
            ))}
          </div>
          {session && <Mark3dPanel session={session} note={note} onSent={() => setNote("")} />}
          <textarea
            className="min-h-14 rounded-md border border-border bg-transparent p-2 text-sm text-fg"
            placeholder="Anything else for the modeller (optional)"
            aria-label="Note for the modeller"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            data-model-note=""
          />
          <Button size="sm" variant="outline" disabled={!model} onClick={() => void copyForModeller()} data-model-copy="">
            <Copy />
            Copy for the modeller
          </Button>
          {said && <p className="text-xs text-fg-muted" data-model-said="">{said}</p>}
          {model && cam && (
            <details className="text-[11px] text-fg-muted">
              <summary className="cursor-pointer">The words Copy gives</summary>
              <pre className="whitespace-pre-wrap rounded bg-elevated p-2" data-model-text="">
                {modellerText({ model: model.name, parts, camera: cam, marks: strokes, note, png: "(downloaded with Copy)", corrections: (session?.corrections ?? []).map(sentence) })}
              </pre>
            </details>
          )}
        </aside> : (
          <Button size="sm" variant="outline" className="shrink-0 self-start" data-model-markup-open="" onClick={() => setAside(true)}>
            <PenLine />
            Mark up
          </Button>
        )}
      </div>
    </div>
  );
}

/** The stroke being drawn, on the screen, until it lands on the model. */
function drawLive(g: CanvasRenderingContext2D, P: Pt[], arrow: boolean, d: number) {
  g.strokeStyle = INK;
  g.lineWidth = 3 * d;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  if (arrow && P.length > 1) {
    const [x1, y1] = P[P.length - 1]!;
    const [x0, y0] = [...P].reverse().find(([x, y]) => Math.hypot(x - x1, y - y1) > 12 * d) ?? P[0]!;
    const a = Math.atan2(y1 - y0, x1 - x0);
    const s = 14 * d;
    g.beginPath();
    g.moveTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45));
    g.lineTo(x1, y1);
    g.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45));
    g.stroke();
  }
}
