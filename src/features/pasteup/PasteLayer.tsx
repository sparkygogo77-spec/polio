"use client";
/**
 * 🧩 PASTEUP (J, 27 Nov 2026: "I cant paste my snip on the screen like i assume id be able to … can I copy paste pieces
 * of two UIS side by side onto another? … i want the most natural one button press to queue a read of what I made").
 *
 *   1. Ctrl+V anywhere in the Builder (never while typing in a box) drops the picture at the pointer, over whatever is
 *      there, at its real size; a dropped picture file does the same.
 *   2. Each layer drags to move, stretches from any corner (Shift keeps its shape), crops (`CropPicker`), fades, goes
 *      forward or back and deletes. Layers sit anywhere: across two screens side by side.
 *   3. 👁 shows or hides every pasted layer at once (and the chats' pictures over screens), to edit what is under them.
 *   4. "Send this look" sends one press to the coordinator: the view with the layers on it, each layer's own picture
 *      and what it sits over, and the words in the message box if any.
 *   5. The layers are kept with the board (`store.ts`) and come back after a reload.
 *   6. ✏ MARKPROMPT (J, 29 Nov 2026: "I should be able to markup and place an image on the screen or most places
 *      really ( not model views or questions or other pages ofc"): with Mark up open, a picture pasted or dropped is
 *      placed at the pointer over any part of the Builder (a chat pane, a panel, the board), even while a mark's words
 *      box has the caret. The picture stays under the ink; its grip, corners and tools sit over Mark up, so it moves,
 *      stretches, crops and deletes while marking. Over a model view or a question it is left to them.
 */
import { createPortal } from "react-dom";
import { LAYERS } from "@/core/layers";
import * as React from "react";
import { CropPicker } from "@/features/studio/CropPicker";
import { elementMap } from "@/features/markup/register";
import { postPress } from "@/features/markup/MarkupLayer";
import { markSent, useMarkup } from "@/features/markup/store";
import { isOpen as pastePicOpen, openPastePic } from "@/features/studio/pastepic/store";
import { composeLook, layerRows, OWN, rowsWithPictures, rowWords } from "./compose";
import { useBuilds } from "@/features/builds/store";
import { addPicture, boardName, keepLayers, loadBoard, removeLayer, restack, select, siteName, toggleShown, updateLayer, usePasteup, type Layer } from "./store";

const EDGE = "rgba(127,211,255,.55)";
const LIT = "#7fd3ff";
const GO = "#3ddc84";
/** What the 👁 switch hides along with the pasted layers: the chats' pictures shown over screens. */
const OVER_SCREENS = "[data-look-frame], [data-over-screen]";

/** ✏ MARKPROMPT: where a picture is not placed (model views and questions take their own). */
export const NOT_HERE = "[data-float-model], [data-models-page], [data-model-stage], [data-chat-question], [data-question-row], [data-question-chip]";
/* By box, not by what the pointer reaches: Mark up's layer lies over them all. */
const notHere = (x: number, y: number) => [...document.querySelectorAll<HTMLElement>(NOT_HERE)].some((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
const typing = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
const imagesIn = (list: FileList | DataTransferItemList | null | undefined): File[] => {
  if (!list) return [];
  const out: File[] = [];
  for (const it of Array.from(list as ArrayLike<File | DataTransferItem>)) {
    const f = it instanceof File ? it : it.kind === "file" ? it.getAsFile() : null;
    if (f && f.type.startsWith("image/")) out.push(f);
  }
  return out;
};

type Grip = { id: string; kind: "move" | "corner"; sx: number; sy: number; from: Layer; cx?: -1 | 1; cy?: -1 | 1 };

export function PasteLayer() {
  const layers = usePasteup((s) => s.layers);
  const urls = usePasteup((s) => s.urls);
  const shown = usePasteup((s) => s.shown);
  const selected = usePasteup((s) => s.selected);
  const marking = useMarkup((s) => s.on);
  const [cropping, setCropping] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const trouble = usePasteup((s) => s.trouble);
  React.useEffect(() => { if (trouble) { setSaid(trouble); usePasteup.setState({ trouble: "" }); } }, [trouble]);
  const pointer = React.useRef({ x: 0, y: 0 });
  const grip = React.useRef<Grip | null>(null);
  /* ✏️ MARKSNAP (J, 8 Dec 02:16: "stuck right side box that shouldnt exist"): what the last press did says so for 8 s,
     then the bar goes with it when no pictures are left (it stayed up for good after a send). */
  React.useEffect(() => {
    if (!said || busy) return;
    const t = window.setTimeout(() => setSaid(""), 8000);
    return () => window.clearTimeout(t);
  }, [said, busy]);
  /* ✏️ MARKSNAP: the picture last picked keeps the dim on while Mark up is open (a stroke un-picks it), never an old
     picture nobody touched this time. */
  const [focus, setFocus] = React.useState<string | null>(null);
  React.useEffect(() => { if (selected) setFocus(selected); else if (!marking) setFocus(null); }, [selected, marking]);

  /* 5: the board's layers come back; a new board brings its own. */
  React.useEffect(() => {
    pointer.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    void loadBoard();
    return useBuilds.subscribe(() => { if (boardName() !== usePasteup.getState().board) void loadBoard(); });
  }, []);

  /* 1: paste and drop. A paste another part took (a picture well, the prompt) is left to it. */
  React.useEffect(() => {
    const track = (e: PointerEvent) => { pointer.current = { x: e.clientX, y: e.clientY }; };
    const take = (files: File[], at: { x: number; y: number }) => {
      for (const [i, f] of files.entries()) void addPicture(f, { x: at.x + i * 24, y: at.y + i * 24 }).catch((e: unknown) => setSaid(`Not pasted: ${(e as Error).message}.`));
    };
    const paste = (e: ClipboardEvent) => {
      /* 🖼 PROMPTPICS2 (J, 7 Dec): a paste into any text box belongs to that box, Mark up open or not. */
      if (typing(e.target) || typing(document.activeElement)) return;
      const files = imagesIn(e.clipboardData?.files);
      if (!files.length) return;
      const at = { ...pointer.current };
      /* Only a picture placed at the pointer (Mark up open) is kept off a model view or a question; the editor opens over either. */
      if (useMarkup.getState().on && notHere(at.x, at.y)) return;
      window.setTimeout(() => {
        if (e.defaultPrevented) return;
        /* 🖼 PASTEPIC (J, 11 Dec): a paste in the workspace opens the picture over it, dark behind, editable and in the
           prompt. With Mark up open it is still placed at the pointer (✏ MARKPROMPT). */
        if (!useMarkup.getState().on || pastePicOpen()) { void openPastePic(files[0]!, "pasted", at).then((ok) => { if (!ok) setSaid("Not pasted: not a picture this browser can read."); }); return; }
        take(files, at);
      }, 0);
    };
    /* 📋 PASTECHIP (J, 12 Dec 02:29: "i want it to only do that when i paste in the workspace and when i paste in the prompt
       line i want it to be inserted as a chip"; replaces CROSSCHIP's editor for a paste in a box): a box keeps its own paste and
       nothing opens. Two pastes are still the editor's: one typed in the editor's own boxes (its next step), and one after a press
       in the workspace that left the caret behind in a box (a model view holds the press, so the box never loses the caret). */
    let leftIn: Element | null = null;
    /* Read at the press, not after it: a quick Ctrl+V comes before any timer. If the press does take the caret away, the box
       is no longer the one typed in and `paste` below opens the editor. */
    const pressed = (e: PointerEvent) => {
      const t = e.target as Element | null, el = document.activeElement;
      leftIn = typing(el) && !!t && !el!.contains(t) && !t.closest("[data-agents-left], label, button, form, [role=dialog], [data-studio-bar], [data-app-topbar]") ? el : null;
    };
    const stayed = () => { leftIn = null; };
    const typedPaste = (e: ClipboardEvent) => {
      const el = (typing(e.target) ? e.target : document.activeElement) as HTMLElement | null;
      if (!typing(el) || useMarkup.getState().on || !(el!.closest("[data-pastepic]") || leftIn === el)) return;
      const files = imagesIn(e.clipboardData?.files);
      if (!files.length || e.clipboardData?.getData("text/plain").trim()) return;
      e.preventDefault(); e.stopPropagation();
      void openPastePic(files[0]!, "pasted").then((ok) => { if (!ok) setSaid("Not pasted: not a picture this browser can read."); });
    };
    window.addEventListener("pointerdown", pressed, true);
    window.addEventListener("focusin", stayed);
    window.addEventListener("input", stayed, true);
    window.addEventListener("paste", typedPaste, true);
    const over = (e: DragEvent) => { if (!e.defaultPrevented && e.dataTransfer?.types.includes("Files")) e.preventDefault(); };
    /* A picture dropped on the board is still a picture part of the page (the board takes it first); with Alt held, or
       dropped anywhere else, it is a pasted layer. */
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented) return;
      const files = imagesIn(e.dataTransfer?.files);
      if (!files.length) return;
      if (notHere(e.clientX, e.clientY)) return;
      e.preventDefault();
      take(files, { x: e.clientX, y: e.clientY });
    };
    const key = (e: KeyboardEvent) => {
      const id = usePasteup.getState().selected;
      if (!id || typing(e.target) || useMarkup.getState().on || pastePicOpen()) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); e.stopPropagation(); removeLayer(id); setCropping(null); }
      else if (e.key === "Escape") { select(null); setCropping(null); }
    };
    const away = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.(OWN)) { if (usePasteup.getState().selected) select(null); setCropping(null); } };
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    const altDrop = (e: DragEvent) => { if (e.altKey) { e.stopPropagation(); drop(e); } };
    window.addEventListener("drop", altDrop, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("paste", paste);
      window.removeEventListener("paste", typedPaste, true);
      window.removeEventListener("pointerdown", pressed, true);
      window.removeEventListener("focusin", stayed);
      window.removeEventListener("input", stayed, true);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("drop", altDrop, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);

  /* 2: move and stretch. */
  const down = (e: React.PointerEvent, l: Layer, kind: Grip["kind"], cx?: -1 | 1, cy?: -1 | 1) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    select(l.id);
    grip.current = { id: l.id, kind, sx: e.clientX, sy: e.clientY, from: l, cx, cy };
  };
  const move = (e: React.PointerEvent) => {
    const g = grip.current;
    if (!g) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy, f = g.from;
    if (g.kind === "move") { updateLayer(g.id, { x: Math.round(f.x + dx), y: Math.round(f.y + dy) }, false); return; }
    const cx = g.cx!, cy = g.cy!;
    let w = Math.max(16, f.w + cx * dx), h = Math.max(16, f.h + cy * dy);
    if (e.shiftKey) { const kw = w / f.w, kh = h / f.h, k = Math.abs(kw - 1) >= Math.abs(kh - 1) ? kw : kh; w = Math.max(16, f.w * k); h = Math.max(16, f.h * k); }
    const x = cx < 0 ? f.x + f.w - w : f.x, y = cy < 0 ? f.y + f.h - h : f.y;
    updateLayer(g.id, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }, false);
  };
  const up = () => { if (grip.current) { grip.current = null; keepLayers(); } };

  /* 4: one press sends the look. */
  const send = async () => {
    if (busy) return;
    setBusy(true); setSaid("Sending the look…");
    const missing = new Set<string>();
    const rows = layerRows();
    const words = useMarkup.getState().words.trim();
    const list = rowWords(rows);
    const note = [words, rows.length ? `The look: ${rows.length} pasted ${rows.length === 1 ? "picture" : "pictures"} over the Builder.\n${list}` : "The look: no pasted pictures shown."].filter(Boolean).join("\n\n");
    const picture = await composeLook(missing);
    const withPics = await rowsWithPictures(rows);
    const view = { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname, site: siteName() ?? boardName() };
    const r = await postPress({ kind: "snapshot", target: "coordinator", look: true, note, picture, layers: withPics, map: elementMap(), missing: [...missing], view });
    setBusy(false);
    if (r) { setSaid(r); return; }
    if (words) markSent(note);
    setSaid(`Sent the look${rows.length ? ` with ${rows.length} pasted ${rows.length === 1 ? "picture" : "pictures"}` : ""}: the coordinator reads it on its next turn.`);
  };

  if (!layers.length && !said) return null;
  const order = [...layers].sort((a, b) => a.z - b.z);
  const sel = shown ? layers.find((l) => l.id === selected) : undefined;
  /* The bar sits under the layers' bottom right, on screen. */
  const right = layers.length ? Math.max(...layers.map((l) => l.x + l.w)) : window.innerWidth - 16;
  const bottom = layers.length ? Math.max(...layers.map((l) => l.y + l.h)) : 80;
  const barAt = { left: Math.max(8, Math.min(window.innerWidth - 330, right - 320)), top: Math.max(56, Math.min(window.innerHeight - 40, bottom + 6)) };
  const btn: React.CSSProperties = { height: 24, minWidth: 24, padding: "0 6px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: "#f6f1ff", background: "transparent", border: `1px solid ${EDGE}`, cursor: "pointer", whiteSpace: "nowrap" };

  const controls = (
    <>
        {sel ? <Handles l={sel} down={down} move={move} up={up} /> : null}
        {sel ? (
          <div data-pasteup-tools={sel.id} className="pointer-events-auto absolute flex items-center gap-1" style={{ left: Math.max(4, Math.min(window.innerWidth - 300, sel.x)), top: sel.y > 40 ? sel.y - 32 : sel.y + sel.h + 6, padding: 3, borderRadius: 8, background: "rgba(8,6,14,.92)", border: `1px solid ${EDGE}` }} onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" data-pasteup-tool="crop" aria-label="Crop picture" title="Crop: keep only part of the picture" aria-pressed={cropping === sel.id} style={{ ...btn, ...(cropping === sel.id ? { background: LIT, color: "#04121c" } : {}) }} onClick={() => setCropping(cropping === sel.id ? null : sel.id)}>✂</button>
            <label title="See-through" className="flex items-center gap-1" style={{ fontSize: 10.5, color: "#f6f1ff" }}>
              <span aria-hidden>◐</span>
              <input data-pasteup-tool="fade" aria-label="See-through" type="range" min={10} max={100} value={Math.round(sel.opacity * 100)} style={{ width: 70 }} onChange={(e) => updateLayer(sel.id, { opacity: Number(e.target.value) / 100 })} />
            </label>
            <button type="button" data-pasteup-tool="forward" aria-label="Bring picture forward" title="Forward: in front of the one above" style={btn} onClick={() => restack(sel.id, 1)}>▲</button>
            <button type="button" data-pasteup-tool="back" aria-label="Send picture back" title="Back: behind the one below" style={btn} onClick={() => restack(sel.id, -1)}>▼</button>
            <button type="button" data-pasteup-tool="delete" aria-label="Delete this picture" title="Delete this picture" style={{ ...btn, borderColor: "#ff5a6e", color: "#ff8a9a" }} onClick={() => { removeLayer(sel.id); setCropping(null); }}>✕</button>
          </div>
        ) : null}
        {sel && cropping === sel.id && urls[sel.id] ? (
          <div data-pasteup-crop={sel.id} className="pointer-events-auto absolute" style={{ left: Math.max(4, Math.min(window.innerWidth - 300, sel.x)), top: Math.min(window.innerHeight - 320, sel.y + 6), width: 280, padding: 8, borderRadius: 8, background: "rgba(8,6,14,.96)", border: `1px solid ${EDGE}` }} onPointerDown={(e) => e.stopPropagation()}>
            <CropPicker src={urls[sel.id]!} crop={sel.crop} onChange={(next) => {
              /* The kept part stays the same size on screen: the box grows or shrinks with the crop. */
              const was = sel.crop ?? { x: 0, y: 0, w: 1, h: 1 }, c = next ?? { x: 0, y: 0, w: 1, h: 1 };
              const k = sel.w / (was.w * sel.nw);
              updateLayer(sel.id, { crop: next, w: Math.max(16, Math.round(c.w * sel.nw * k)), h: Math.max(16, Math.round(c.h * sel.nh * k)) });
            }} />
          </div>
        ) : null}
    </>
  );
  /* 🧱 LAYERS: drawn at the page root, so its rung is real (inside the top bar it ranked under the round). */
  return createPortal(
    <>
      {!shown ? <style data-pasteup-hidden="">{`${OVER_SCREENS} { visibility: hidden !important; }`}</style> : null}
      <div data-pasteup-layers={layers.length} data-pasteup-shown={shown ? "1" : "0"} className="pointer-events-none fixed inset-0" style={{ zIndex: LAYERS.pasteup, display: shown ? undefined : "none" }}>
        {/* ✏️ MARKSNAP (J, 8 Dec 19:58: "the import of the snapshot is fine … when it opens it should darken the area around
            it so i can mark it up"): while a pasted picture is picked, or Mark up is on, all around the pictures dims. */}
        {(sel || (marking && focus && layers.some((l) => l.id === focus))) && layers.length ? (
          <svg data-pasteup-dim={sel ? "picked" : "marking"} aria-hidden className="pointer-events-none absolute inset-0" width="100%" height="100%">
            {/* A mask, not an even-odd path: two pictures that overlap stay clear where they meet. */}
            <mask id="pasteup-dim-mask">
              <rect width="100%" height="100%" fill="#fff" />
              {order.map((l) => <rect key={l.id} x={l.x} y={l.y} width={l.w} height={l.h} fill="#000" />)}
            </mask>
            <rect width="100%" height="100%" fill="rgba(0,0,0,.58)" mask="url(#pasteup-dim-mask)" />
          </svg>
        ) : null}
        {order.map((l) => {
          const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
          const on = l.id === selected;
          return (
            <div key={l.id} data-pasteup-layer={l.id} className="pointer-events-auto absolute" onPointerDown={(e) => down(e, l, "move")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ left: l.x, top: l.y, width: l.w, height: l.h, opacity: l.opacity, overflow: "hidden", cursor: "move", touchAction: "none", outline: on ? `1px solid ${LIT}` : undefined, boxShadow: on ? `0 0 10px ${LIT}66` : undefined }}>
              {urls[l.id]
                ? <img src={urls[l.id]} alt="" draggable={false} style={{ position: "absolute", left: (-c.x * l.w) / c.w, top: (-c.y * l.h) / c.h, width: l.w / c.w, height: l.h / c.h, maxWidth: "none", userSelect: "none", pointerEvents: "none" }} />
                : <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11, color: "#f6f1ff", background: "rgba(8,6,14,.8)", border: `1px dashed ${EDGE}` }}>This picture isn't in this browser</div>}
            </div>
          );
        })}
        {marking ? null : controls}
      </div>
      {/* 6: in Mark up, each picture's grip (and the picked one's corners and tools) over Mark up's layer. */}
      {marking && shown && layers.length ? (
        <div data-pasteup-grips={layers.length} className="pointer-events-none fixed inset-0" style={{ zIndex: LAYERS.markup + 1 }}>
          {order.map((l) => (
            <button key={l.id} type="button" data-pasteup-grip={l.id} aria-label="Move this picture (press to pick it)" title="Drag to move this picture; press to pick it (corners stretch it, ✕ deletes it)"
              className="pointer-events-auto absolute" onPointerDown={(e) => down(e, l, "move")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ left: l.x + 3, top: l.y + 3, width: 18, height: 18, padding: 0, borderRadius: 5, fontSize: 11, lineHeight: "16px", color: "#04121c", background: LIT, border: "1px solid #04121c", cursor: "move", touchAction: "none", opacity: l.id === selected ? 1 : 0.85 }}>✥</button>
          ))}
          {controls}
        </div>
      ) : null}
      {/* 3 and 4: the switch and the press, beside the layers. */}
      <div data-pasteup-bar="" className="fixed flex items-center gap-1" style={{ zIndex: LAYERS.pasteupBar, ...barAt, padding: 3, borderRadius: 8, background: "rgba(8,6,14,.92)", border: `1px solid ${EDGE}`, boxShadow: `0 0 8px ${LIT}33`, maxWidth: 420 }}>
        <span title="Pasted pictures on this board" style={{ fontSize: 11, fontWeight: 800, color: LIT, padding: "0 4px" }}>🧩 {layers.length}</span>
        <button type="button" data-pasteup-toggle="" aria-pressed={shown} title={shown ? "Hide every pasted picture (and the chats' pictures over screens), to edit what is under them" : "Show the pasted pictures again"} style={{ ...btn, ...(shown ? {} : { opacity: 0.6 }) }} onClick={() => toggleShown()}>{shown ? "👁" : "🙈"}</button>
        <button type="button" data-pasteup-send="" disabled={busy} title="Send this look to the coordinator: the view with your pictures on it, each picture and what it sits over, and the words in your message box" style={{ ...btn, background: GO, borderColor: GO, color: "#04121c" }} onClick={() => void send()}>Send this look</button>
        {said ? <span data-pasteup-said="" role="status" style={{ fontSize: 10.5, color: "#f6f1ff", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={said}>{said}</span> : null}
      </div>
    </>,
    document.body,
  );
}

function Handles({ l, down, move, up }: { l: Layer; down: (e: React.PointerEvent, l: Layer, kind: "corner", cx: -1 | 1, cy: -1 | 1) => void; move: (e: React.PointerEvent) => void; up: () => void }) {
  const corners: [-1 | 1, -1 | 1][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return (
    <>
      {corners.map(([cx, cy]) => (
        <div key={`${cx}${cy}`} data-pasteup-corner={`${cy < 0 ? "top" : "bottom"}-${cx < 0 ? "left" : "right"}`} data-pasteup-layer-handle="" className="pointer-events-auto absolute"
          onPointerDown={(e) => down(e, l, "corner", cx, cy)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          style={{ left: (cx < 0 ? l.x : l.x + l.w) - 5, top: (cy < 0 ? l.y : l.y + l.h) - 5, width: 10, height: 10, borderRadius: 3, background: LIT, border: "1px solid #04121c", cursor: cx === cy ? "nwse-resize" : "nesw-resize", touchAction: "none" }} />
      ))}
    </>
  );
}
