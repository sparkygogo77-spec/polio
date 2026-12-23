"use client";
/**
 * 🧭 ONEBAR step 0: the old Models page's own tools, kept in the workspace model's bar behind one button, so
 * nothing went with the page: Blender's views (Front / Right / Top / Back / Left / Bottom), Turntable, Reset view,
 * Material / Solid, Frame (one collection of a pass in the middle), and Open a file from this computer.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Box, Home, RotateCw, Upload } from "lucide-react";
import type { ModelStage, ViewName } from "../viewer";
import { openModel } from "./open";

const VIEWS: { id: ViewName; label: string; key: string }[] = [
  { id: "front", label: "Front", key: "1" },
  { id: "right", label: "Right", key: "3" },
  { id: "top", label: "Top", key: "7" },
  { id: "back", label: "Back", key: "Ctrl 1" },
  { id: "left", label: "Left", key: "Ctrl 3" },
  { id: "bottom", label: "Bottom", key: "Ctrl 7" },
];

const chip: React.CSSProperties = { height: 24, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)", fontSize: 11.5, fontWeight: 600, borderRadius: 6, padding: "0 6px", display: "inline-flex", alignItems: "center", gap: 4 };
const on = (v: boolean): React.CSSProperties => (v ? { ...chip, background: "rgba(63,182,255,.3)", border: "1px solid #3fb6ff" } : chip);

const MENU_W = 260;
/** Where the menu opens: just above its key, inside the window. */
export function menuSpot(key: { left: number; top: number }, W: number, H: number): { left: number; bottom: number; maxHeight: number } {
  return { left: Math.round(Math.max(8, Math.min(W - MENU_W - 8, key.left))), bottom: Math.round(H - key.top + 8), maxHeight: Math.max(80, Math.round(key.top - 16)) };
}

export function BlenderTools({ stage }: { stage: () => ModelStage | null }) {
  const [open, setOpen] = React.useState(false);
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const [framed, setFramed] = React.useState("");
  const file = React.useRef<HTMLInputElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  /* C123: the menu is drawn on the page itself. Inside the bar it could only ever be under the Rate panel beside it. */
  const menu = React.useRef<HTMLDivElement>(null);
  const [spot, setSpot] = React.useState<ReturnType<typeof menuSpot> | null>(null);
  React.useLayoutEffect(() => {
    if (!open) return;
    const fit = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r?.width) { setOpen(false); return; }
      const n = menuSpot(r, window.innerWidth, window.innerHeight);
      setSpot((o) => (o && o.left === n.left && o.bottom === n.bottom && o.maxHeight === n.maxHeight ? o : n));
    };
    fit();
    const t = window.setInterval(fit, 300);
    window.addEventListener("resize", fit);
    return () => { window.clearInterval(t); window.removeEventListener("resize", fit); };
  }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open]);
  const st = stage();
  /* The model may still be loading when the menu opens: look again until it is there. */
  React.useEffect(() => {
    if (!open || st) return;
    const t = setInterval(bump, 500);
    return () => clearInterval(t);
  }, [open, st]);
  const groups = open && st ? st.groups() : [];
  const onFiles = (files: FileList | null) => {
    for (const f of Array.from(files ?? []).filter((f) => /\.(glb|gltf)$/i.test(f.name))) openModel({ name: f.name.replace(/\.(glb|gltf)$/i, ""), url: URL.createObjectURL(f), ext: "glb" });
  };
  return (
    <div ref={box} data-model-tools={open ? "open" : "shut"} className="relative shrink-0">
      <button type="button" data-model-tools-toggle="" aria-expanded={open} title="Blender's views, Turntable, Reset view, Material, Frame, Open a file" className="tactile" style={on(open)} onClick={() => setOpen((v) => !v)}>
        <Box className="size-3.5" />View
      </button>
      <input ref={file} type="file" accept=".glb,.gltf" multiple hidden data-model-file="" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      {open && spot ? createPortal(
        <div ref={menu} role="menu" data-model-tools-menu="" data-markup-pass="" className="fixed flex flex-col gap-1.5 overflow-y-auto rounded-lg p-2" style={{ ...spot, width: MENU_W, /* over Rate & What's New */ zIndex: 2500, background: "rgba(10,6,20,.95)", border: "1px solid rgba(255,255,255,.2)", fontFamily: "Inter, system-ui, sans-serif" }}>
          <div className="flex flex-wrap gap-1">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" data-model-view={v.id} disabled={!st} title={`${v.label} (numpad ${v.key})`} className="tactile" style={chip} onClick={() => stage()?.view(v.id)}>{v.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" data-model-turntable="" disabled={!st} aria-pressed={!!st?.turntable} title="Turn the model on its stand (or Shift + scroll)" className="tactile" style={on(!!st?.turntable)}
              onClick={() => { const s = stage(); if (s) { s.turntable = !s.turntable; bump(); } }}><RotateCw className="size-3.5" />Turntable</button>
            <button type="button" data-model-reset="" disabled={!st} title="Reset view (Home)" className="tactile" style={chip} onClick={() => { stage()?.reset(); bump(); }}><Home className="size-3.5" />Reset view</button>
            <button type="button" data-model-look={st?.look ?? "material"} disabled={!st} title="Material: the model's own colours. Solid: Blender's flat grey, to judge the form." className="tactile" style={chip}
              onClick={() => { const s = stage(); if (s) { s.setLook(s.look === "material" ? "solid" : "material"); bump(); } }}>{st?.look === "solid" ? "Solid" : "Material"}</button>
          </div>
          {groups.length > 1 ? (
            <label className="flex items-center gap-1.5 text-[11.5px] text-white/80">
              Frame
              <select data-model-frame="" value={framed} className="h-6 min-w-0 flex-1 rounded border border-white/20 bg-black/40 px-1 text-[11.5px] text-white"
                onChange={(e) => { setFramed(e.target.value); const s = stage(); if (s) { s.turntable = false; s.frameGroup(e.target.value); } }}>
                <option value="">Everything</option>
                {groups.map((g) => <option key={g.name} value={g.name}>{`${g.name} (${g.meshes})`}</option>)}
              </select>
            </label>
          ) : null}
          <button type="button" data-model-open="" title="Open a .glb from this computer: it stays in this browser" className="tactile" style={chip} onClick={() => file.current?.click()}><Upload className="size-3.5" />Open a file</button>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
