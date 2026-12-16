"use client";
/**
 * 📐 PANECONTEXT item 3: paste, drop or pick a screenshot; it is cut into sections and rows (`dissect.ts`), drawn over
 * the picture, and listed for J to edit: each row's kind, its icon (cut from the picture), its words and its value.
 * "Copy list" puts the list on the clipboard as plain lines.
 *
 * 🧩 UIEDITOR (J, 16 Dec 2026, his Gemini pack's "Universal UI editor"): the picture is also a set of boxes he drags.
 *   - Boxes: every part is a box over the picture (a tree: a box carries what is inside it). Drag to move, the corner
 *     to resize, Delete to take it away. Each wears where it comes from: V (VISION, read from the picture), D (DOM: a
 *     window's own controls), M (MEASURED: tied to file:line).
 *   - ✨ Gemini: on his press only, the picture goes through the Gemini link (/ext/nano/make, his own plan); the JSON
 *     tree that comes back replaces the local cut, with the design tokens (colours, spacing, fonts) shown as a strip.
 *   - 🪟 Window: the Helper's POST /capture/window takes any window's picture and its Windows UI Automation tree.
 *   - ⬚ Area: drag a box over the picture; only the parts inside it stay to rearrange.
 *   - ⇢ Patch spec: what moved, as before/after geometry with file:line where known, into the prompt line (else the
 *     clipboard), for a chat to apply in one turn.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { dissect, editRows, type Dissected, type EditRow, type RowKind } from "./dissect";
import { boxesInArea, boxesOf, dropBox, fromDissect, fromUia, geminiAsk, moveBox, readGeminiTree, scaleTree, sizeBox, type Box, type Source, type Tokens, type UiaElement, type UiBox, type UiTree } from "./uiTree";
import { patchSpec, specText, specWords } from "./patchSpec";

const MAX_W = 520;
/** The longest side of the picture Gemini gets (bigger reads words better; boxes come back in its pixels). */
const GEMINI_PX = 1280;
const GEMINI_WAIT_MS = 6 * 60_000;
const INK = "#ece9f5", DIM = "#9a96a8";
export const SOURCE_LOOK: Record<Source, { letter: string; colour: string; says: string }> = {
  VISION: { letter: "V", colour: "#f59e0b", says: "VISION: read from the picture" },
  DOM: { letter: "D", colour: "#38bdf8", says: "DOM: the window's or page's own control" },
  MEASURED: { letter: "M", colour: "#3dffae", says: "MEASURED: tied to its code file and line" },
};

type Shot = { url: string; w: number; h: number; d: Dissected; k: number; what: string; img: HTMLImageElement };
type Gem = { state: "idle" | "asking" | "waiting" | "done" | "failed"; says: string };
type Drag = { id: string; how: "move" | "size"; x: number; y: number; from: UiBox[] } | { how: "area"; x0: number; y0: number } | null;

async function helper(path: string, body?: unknown, waitMs = 30_000): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: stop.signal });
    const j = await r.json().catch(() => null);
    return j ?? { ok: false, error: r.status === 404 ? "the Helper on this PC is older than this Builder: press Update Polio Helper" : `the Helper answered ${r.status}` };
  } catch { return { ok: false, error: stop.signal.aborted ? "the Helper took too long" : "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}

/** What the panel opens with: a picture, what it is, its tree at the shown size, and (optionally) its own pixels per shown pixel. */
export interface Seed { url: string; what: string; tree?: (w: number, h: number, shownPerNatural: number) => UiTree | null; unit?: (w: number) => number }

export function PictureToInterface({ onClose, seed }: { onClose: () => void; seed?: Seed }) {
  const [rows, setRows] = React.useState<EditRow[]>([]);
  const [shot, setShot] = React.useState<Shot | null>(null);
  const [said, setSaid] = React.useState("");
  const [view, setView] = React.useState<"boxes" | "rows">("boxes");
  const [boxes, setBoxes] = React.useState<UiBox[]>([]);
  const [start, setStart] = React.useState<UiBox[]>([]);
  const [tokens, setTokens] = React.useState<Tokens | null>(null);
  const [notes, setNotes] = React.useState<string[]>([]);
  const [sel, setSel] = React.useState<string | null>(null);
  const [tool, setTool] = React.useState<"move" | "area">("move");
  const [area, setArea] = React.useState<Box | null>(null);
  const [areaIds, setAreaIds] = React.useState<Set<string> | null>(null);
  const [gem, setGem] = React.useState<Gem>({ state: "idle", says: "" });
  const [winTitle, setWinTitle] = React.useState("");
  const [windows, setWindows] = React.useState<{ handle: number; title: string; process: string }[] | null>(null);
  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const icons = React.useRef<Record<string, string>>({});
  const drag = React.useRef<Drag>(null);
  const stage = React.useRef<HTMLDivElement | null>(null);
  const alive = React.useRef(true);
  React.useEffect(() => () => { alive.current = false; }, []);

  const applyTree = React.useCallback((t: UiTree) => {
    const b = boxesOf(t);
    setBoxes(b); setStart(b); setSel(null); setArea(null); setAreaIds(null);
    setTokens(Object.keys(t.tokens.colours).length || t.tokens.fonts.length || t.tokens.spacing.length ? t.tokens : null);
    setNotes(t.notes);
  }, []);

  /** A picture in (pasted, dropped, picked, or a window's): cut locally at once; `tree` replaces the cut when given. */
  const load = React.useCallback((url: string, what: string, tree?: (w: number, h: number, k: number) => UiTree | null, unit?: (w: number) => number) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, MAX_W / img.naturalWidth), w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
      const c = canvas.current ?? document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      g.drawImage(img, 0, 0, w, h);
      const d = dissect(g.getImageData(0, 0, w, h).data, w, h);
      const out: Record<string, string> = {};
      const cut = document.createElement("canvas");
      for (const r of editRows(d)) {
        if (!r.icon) continue;
        cut.width = r.icon.w; cut.height = r.icon.h;
        cut.getContext("2d")?.drawImage(c, r.icon.x, r.icon.y, r.icon.w, r.icon.h, 0, 0, r.icon.w, r.icon.h);
        out[r.id] = cut.toDataURL("image/png");
      }
      icons.current = out;
      setShot({ url, w, h, d, k: unit?.(w) ?? img.naturalWidth / w, what, img });
      setRows(editRows(d));
      setGem({ state: "idle", says: "" });
      const t = tree?.(w, h, s) ?? null;
      applyTree(t ?? fromDissect(d));
      setView("boxes");
      setSaid(t ? `${boxesOf(t).length} parts from ${what}.` : `${d.sections.length} section${d.sections.length === 1 ? "" : "s"}, ${editRows(d).length} rows found. Press ✨ Gemini to read it as real components.`);
    };
    img.onerror = () => setSaid("The picture would not open.");
    img.src = url;
  }, [applyTree]);

  React.useEffect(() => { if (seed) load(seed.url, seed.what, seed.tree, seed.unit); }, [seed, load]);

  const take = React.useCallback((file: File | Blob | null | undefined) => {
    if (!file || !file.type.startsWith("image/")) { setSaid("That is not a picture."); return; }
    load(URL.createObjectURL(file), "the pasted picture");
  }, [load]);

  React.useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); take(f); } };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [take]);

  /* ---------- ✨ Gemini: on J's press only ---------- */
  const askGemini = async () => {
    if (!shot || gem.state === "asking" || gem.state === "waiting") return;
    const k = Math.min(1, GEMINI_PX / Math.max(shot.img.naturalWidth, shot.img.naturalHeight));
    const gw = Math.max(1, Math.round(shot.img.naturalWidth * k)), gh = Math.max(1, Math.round(shot.img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = gw; c.height = gh;
    c.getContext("2d")?.drawImage(shot.img, 0, 0, gw, gh);
    const data = c.toDataURL("image/png");
    setGem({ state: "asking", says: "Sending the picture to Gemini…" });
    const j = await helper("/ext/nano/make", { prompt: geminiAsk(gw, gh), fresh: true, pictures: [{ mime: "image/png", data: data.slice(data.indexOf(",") + 1) }] }, 60_000);
    if (!j.ok || typeof j.id !== "string") { setGem({ state: "failed", says: `Not sent to Gemini: ${j.error ?? "no answer"}. Open 🍌 Nano Banana to start its window.` }); return; }
    const id = j.id;
    setGem({ state: "waiting", says: "Gemini is reading the picture…" });
    const until = Date.now() + GEMINI_WAIT_MS;
    while (alive.current && Date.now() < until) {
      await new Promise((r) => setTimeout(r, 3000));
      const s = await helper("/ext/nano", undefined, 10_000);
      const all = [s.now, ...((s.waiting as unknown[]) ?? []), ...((s.runs as unknown[]) ?? [])] as ({ id?: string; state?: string; step?: string; text?: string; error?: string } | null)[];
      const run = all.find((r) => r && r.id === id);
      if (!run) continue;
      if (run.state === "failed") { setGem({ state: "failed", says: `Gemini stopped: ${run.error ?? run.step ?? "no reason given"}` }); return; }
      if (run.state !== "done") { setGem({ state: "waiting", says: `Gemini: ${run.step ?? "working"}…` }); continue; }
      const t = readGeminiTree(run.text ?? "", gw, gh);
      if (!t) { setGem({ state: "failed", says: "Gemini answered, but not with a component tree: press ✨ again." }); return; }
      const shown = scaleTree(t, shot.w / gw);
      applyTree(shown);
      setGem({ state: "done", says: `Gemini found ${boxesOf(shown).length} parts${Object.keys(t.tokens.colours).length ? ` and ${Object.keys(t.tokens.colours).length} colours` : ""}.` });
      return;
    }
    if (alive.current) setGem({ state: "failed", says: "Gemini took over 6 minutes: press ✨ again." });
  };

  /* ---------- 🪟 a window on this PC, through the Helper ---------- */
  const listWindows = async () => {
    const j = await helper("/capture/windows");
    if (!j.ok) { setSaid(`No window list: ${j.error ?? "no answer"}`); return; }
    setWindows((j.windows as { handle: number; title: string; process: string }[]) ?? []);
  };
  const captureWindow = async (pick?: { handle?: number; title?: string }) => {
    const title = pick?.title ?? winTitle.trim();
    if (!pick?.handle && !title) { void listWindows(); return; }
    setSaid(`Taking "${title}"…`);
    const j = await helper("/capture/window", pick?.handle ? { handle: pick.handle } : { title });
    const b = j.bundle as { w: number; h: number; picture: string; elements: UiaElement[]; window: { title: string } } | undefined;
    if (!j.ok || !b) { setSaid(`No window taken: ${j.error ?? "no answer"}`); return; }
    setWindows(null);
    load(b.picture, `the window "${b.window.title}"`, (_w, _h, s) => fromUia(b, s));
  };

  /* ---------- dragging ---------- */
  const at = (e: { clientX: number; clientY: number }) => { const r = stage.current?.getBoundingClientRect(); return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }; };
  const down = (e: React.PointerEvent, id: string | null, how: "move" | "size") => {
    e.preventDefault(); e.stopPropagation();
    const p = at(e);
    if (tool === "area" || !id) { drag.current = { how: "area", x0: p.x, y0: p.y }; setArea({ x: p.x, y: p.y, w: 0, h: 0 }); }
    else { drag.current = { id, how, x: p.x, y: p.y, from: boxes }; setSel(id); }
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (d.how === "area") { setArea({ x: Math.min(d.x0, p.x), y: Math.min(d.y0, p.y), w: Math.abs(p.x - d.x0), h: Math.abs(p.y - d.y0) }); return; }
    const was = d.from.find((b) => b.id === d.id);
    if (!was) return;
    setBoxes(d.how === "move" ? moveBox(d.from, d.id, p.x - d.x, p.y - d.y) : sizeBox(d.from, d.id, was.w + p.x - d.x, was.h + p.y - d.y));
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.how !== "area") return;
    const a = area;
    setTool("move");
    if (!a || a.w < 6 || a.h < 6) { setArea(null); setAreaIds(null); return; }
    const ids = new Set(boxesInArea(boxes, a).map((b) => b.id));
    setAreaIds(ids.size ? ids : null);
    if (!ids.size) setArea(null);
    setSaid(ids.size ? `${ids.size} part${ids.size === 1 ? "" : "s"} in the area: rearrange them, then ⇢ Patch spec.` : "No whole part inside that area.");
  };

  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!sel || (e.key !== "Delete" && e.key !== "Backspace") || (e.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      e.preventDefault(); setBoxes((bs) => dropBox(bs, sel)); setSel(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sel]);

  const shown = areaIds ? boxes.filter((b) => areaIds.has(b.id)) : boxes;
  const spec = React.useMemo(() => {
    if (!shot) return null;
    const k = shot.k;
    const asSpec = (b: UiBox) => ({ id: b.id, name: b.label ? `${b.role} "${b.label}"` : b.role, source: b.source, ...(b.where ? { where: b.where } : {}), parent: b.parent, x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k });
    const keep = (b: UiBox) => !areaIds || areaIds.has(b.id);
    return patchSpec(shot.what + (area ? ` (the area ${Math.round(area.x * k)},${Math.round(area.y * k)} ${Math.round(area.w * k)}×${Math.round(area.h * k)})` : ""), start.filter(keep).map(asSpec), boxes.filter(keep).map(asSpec),
      { size: [Math.round(shot.w * k), Math.round(shot.h * k)], ...(tokens ? { tokens } : {}) });
  }, [shot, start, boxes, areaIds, area, tokens]);
  const sendSpec = async () => {
    if (!spec || !spec.changes.length) { setSaid("Nothing moved yet: drag a box first."); return; }
    const { specToPrompt } = await import("@/features/studio/interface/pick/toPrompt");
    const went = await specToPrompt(specText(spec));
    setSaid(went === "line" ? `The patch spec (${spec.changes.length} change${spec.changes.length === 1 ? "" : "s"}) is in the prompt line.` : went === "clipboard" ? "No prompt line open: the patch spec is on the clipboard." : "The clipboard was refused.");
  };

  const set = (id: string, patch: Partial<EditRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const copy = () => {
    const text = rows.map((r) => (r.kind === "heading" ? `\n## ${r.words || "(heading)"}` : r.kind === "bar" ? "[bar]" : `- ${r.words || "(option)"}${r.value ? ` · ${r.value}` : ""}`)).join("\n").trim();
    void navigator.clipboard?.writeText(text).then(() => setSaid("Copied the list."), () => setSaid("Copy was refused."));
  };
  const btn = (on: boolean): React.CSSProperties => ({ padding: "2px 8px", borderRadius: 6, fontWeight: 700, fontSize: 11.5, background: on ? "#3b2f6b" : "#2a2a30", color: on ? "#fff" : INK, border: `1px solid ${on ? "#8b7bff" : "#3a3a42"}` });
  const busy = gem.state === "asking" || gem.state === "waiting";
  const selBox = sel ? boxes.find((b) => b.id === sel) : undefined;
  const changed = spec?.changes.length ?? 0;

  return (
    <div data-picture-interface="" role="dialog" aria-label="Picture to interface" onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]); }}
      className="fixed z-[90] flex flex-col gap-2" style={{ left: "50%", top: 60, transform: "translateX(-50%)", width: "min(940px, 94vw)", maxHeight: "84vh", overflow: "auto", background: "#1f1f22", border: "1px solid rgba(255,255,255,.18)", borderRadius: 10, padding: 12, color: INK, fontSize: 12, boxShadow: "0 10px 40px rgba(0,0,0,.6)" }}>
      <div className="flex flex-wrap items-center gap-2">
        <b style={{ fontSize: 13 }}>Picture → interface</b>
        <span style={{ color: DIM }}>Paste a screenshot (Ctrl+V), drop one here, or</span>
        <label className="cursor-pointer font-bold" style={{ color: "#9fe3ff" }}>pick a file<input data-picture-interface-file="" type="file" accept="image/*" hidden onChange={(e) => take(e.target.files?.[0])} /></label>
        <span style={{ color: DIM }}>or a window:</span>
        <input data-picture-interface-window="" value={winTitle} onChange={(e) => setWinTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void captureWindow(); }} placeholder="its title" style={{ width: 110, background: "#111", color: INK, border: "1px solid #333", borderRadius: 4, padding: "1px 6px" }} />
        <button type="button" data-picture-interface-take-window="" title="Take this window's picture and its controls (Windows UI Automation) through the Helper; empty lists the open windows" onClick={() => void captureWindow()} style={btn(false)}>🪟</button>
        <span className="flex-1" />
        {rows.length ? <button type="button" data-picture-interface-copy="" onClick={copy} className="font-bold" style={{ color: "#3dffae" }}>Copy list</button> : null}
        <button type="button" aria-label="Close" onClick={onClose} className="font-bold" style={{ color: DIM, fontSize: 14 }}>✕</button>
      </div>
      {windows ? (
        <div data-picture-interface-windows="" className="flex flex-wrap gap-1">
          {windows.length ? windows.slice(0, 30).map((w) => <button key={w.handle} type="button" onClick={() => void captureWindow({ handle: w.handle, title: w.title })} title={w.process} style={{ ...btn(false), fontWeight: 400, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.title}</button>) : <span style={{ color: DIM }}>No windows open.</span>}
        </div>
      ) : null}
      <p className="m-0" data-picture-interface-cannot="" style={{ color: DIM, fontSize: 11 }}>
        Boxes: drag to move, the white corner to resize, Delete to take away. The local cut finds sections, rows and icons only; ✨ Gemini reads real components, words and colours. Window capture works on Windows through the Helper.
      </p>
      {shot ? (
        <div className="flex flex-wrap items-center gap-1.5" data-picture-interface-tools="">
          <button type="button" data-picture-interface-view="boxes" onClick={() => setView("boxes")} style={btn(view === "boxes")}>▦ Boxes</button>
          <button type="button" data-picture-interface-view="rows" onClick={() => setView("rows")} style={btn(view === "rows")}>☰ Rows</button>
          <span style={{ width: 8 }} />
          <button type="button" data-picture-interface-gemini="" disabled={busy} title="Send this picture to Gemini (your own plan, through the Helper) and get its components back as boxes, with the design tokens" onClick={() => void askGemini()} style={{ ...btn(busy), opacity: busy ? 0.7 : 1 }}>✨ {busy ? "Gemini…" : "Analyze with Gemini"}</button>
          <button type="button" data-picture-interface-area="" title="Drag a box over the picture: only the parts inside it stay to rearrange" onClick={() => { setView("boxes"); setTool((t) => (t === "area" ? "move" : "area")); }} style={btn(tool === "area")}>⬚ Area</button>
          {areaIds ? <button type="button" data-picture-interface-whole="" onClick={() => { setArea(null); setAreaIds(null); }} style={btn(false)}>Whole picture</button> : null}
          <button type="button" data-picture-interface-reset="" disabled={!changed} onClick={() => { setBoxes(start); setSel(null); }} style={{ ...btn(false), opacity: changed ? 1 : 0.5 }}>↺ Undo moves</button>
          <button type="button" data-picture-interface-spec="" data-changes={changed} title={spec && changed ? specWords(spec).join("\n") : "Drag a box first"} onClick={() => void sendSpec()} style={{ ...btn(!!changed), opacity: changed ? 1 : 0.5 }}>⇢ Patch spec{changed ? ` (${changed})` : ""}</button>
          <span className="flex-1" />
          {(Object.keys(SOURCE_LOOK) as Source[]).map((s) => <span key={s} title={SOURCE_LOOK[s].says} style={{ fontSize: 10.5, color: SOURCE_LOOK[s].colour, fontWeight: 700 }}>{SOURCE_LOOK[s].letter} {s.toLowerCase()}</span>)}
        </div>
      ) : null}
      {said ? <span data-picture-interface-said="" style={{ color: "#b9c6d8" }}>{said}</span> : null}
      {gem.says ? <span data-picture-interface-gem={gem.state} style={{ color: gem.state === "failed" ? "#fca5a5" : "#c4b5fd" }}>{gem.says}</span> : null}
      {tokens ? (
        <div data-picture-interface-tokens="" className="flex flex-wrap items-center gap-2" style={{ fontSize: 11 }}>
          {Object.entries(tokens.colours).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1" title={`${k} ${c}`}><span style={{ width: 12, height: 12, borderRadius: 3, background: c, border: "1px solid #555" }} />{k}</span>)}
          {tokens.spacing.length ? <span style={{ color: DIM }}>spacing {tokens.spacing.join(" · ")}</span> : null}
          {tokens.radii.length ? <span style={{ color: DIM }}>radius {tokens.radii.join(" · ")}</span> : null}
          {tokens.fonts.length ? <span style={{ color: DIM }}>{tokens.fonts.join(" · ")}</span> : null}
        </div>
      ) : null}
      {notes.length ? <ul data-picture-interface-notes="" className="m-0 pl-4" style={{ color: DIM, fontSize: 11 }}>{notes.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
      <canvas ref={canvas} hidden />
      {shot ? (
        <div className="flex items-start gap-3">
          <div ref={stage} data-picture-interface-stage="" className="relative shrink-0" style={{ width: shot.w, height: shot.h, cursor: view === "boxes" && tool === "area" ? "crosshair" : "default", touchAction: "none" }}
            onPointerDown={view === "boxes" ? (e) => { setSel(null); if (tool === "area") down(e, null, "move"); } : undefined} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt="Your picture" width={shot.w} height={shot.h} draggable={false} style={{ display: "block", opacity: view === "boxes" && changed ? 0.35 : 1 }} />
            {view === "rows" ? (
              <>
                {shot.d.sections.map((s, i) => <div key={`s${i}`} data-picture-interface-section={i} className="pointer-events-none absolute" style={{ left: s.box.x - 3, top: s.box.y - 3, width: s.box.w + 6, height: s.box.h + 6, border: "1px dashed #f59e0b" }} />)}
                {rows.map((r) => <div key={r.id} className="pointer-events-none absolute" style={{ left: r.box.x, top: r.box.y, width: r.box.w, height: r.box.h, outline: `1px solid ${r.kind === "heading" ? "#3dffae" : r.kind === "bar" ? "#3b82f6" : "rgba(159,227,255,.7)"}` }} />)}
              </>
            ) : (
              <>
                {area ? <div data-picture-interface-area-box="" className="pointer-events-none absolute" style={{ left: area.x, top: area.y, width: area.w, height: area.h, border: "2px dashed #f472b6", background: "rgba(244,114,182,.06)" }} /> : null}
                {shown.map((b) => {
                  const look = SOURCE_LOOK[b.source], on = b.id === sel;
                  const was = start.find((s) => s.id === b.id);
                  const moved = !!was && (was.x !== b.x || was.y !== b.y || was.w !== b.w || was.h !== b.h);
                  return (
                    <div key={b.id} data-ui-box={b.id} data-ui-source={b.source} data-ui-depth={b.depth} title={`${b.role}${b.label ? ` "${b.label}"` : ""}\n${look.says}${b.where ? `\n${b.where}` : ""}`}
                      onPointerDown={tool === "move" ? (e) => down(e, b.id, "move") : undefined}
                      className="absolute" style={{ left: b.x, top: b.y, width: b.w, height: b.h, outline: `${on ? 2 : 1}px solid ${on ? "#fff" : look.colour}`, outlineOffset: -1, cursor: tool === "move" ? "move" : "crosshair", pointerEvents: tool === "move" ? "auto" : "none",
                        backgroundColor: moved ? "transparent" : "rgba(0,0,0,0)", backgroundImage: moved && was ? `url(${shot.url})` : undefined, backgroundSize: moved && was ? `${(shot.w * b.w) / was.w}px ${(shot.h * b.h) / was.h}px` : undefined, backgroundPosition: moved && was ? `${(-was.x * b.w) / was.w}px ${(-was.y * b.h) / was.h}px` : undefined }}>
                      <span className="pointer-events-none absolute" style={{ left: 0, top: 0, fontSize: 8.5, lineHeight: "10px", padding: "0 2px", fontWeight: 800, color: "#111", background: look.colour, opacity: on || b.depth === 0 ? 1 : 0.75 }}>{look.letter}</span>
                      {on ? <span data-ui-box-size="" onPointerDown={(e) => down(e, b.id, "size")} className="absolute" style={{ right: -4, bottom: -4, width: 9, height: 9, background: "#fff", borderRadius: 2, cursor: "nwse-resize" }} /> : null}
                    </div>
                  );
                })}
              </>
            )}
          </div>
          {view === "rows" ? (
            <ol data-picture-interface-rows="" className="m-0 flex min-w-0 flex-1 list-none flex-col gap-1 p-0">
              {rows.map((r, i) => (
                <li key={r.id} data-picture-interface-row={r.kind} className="flex items-center gap-1.5" style={{ marginTop: i && rows[i - 1]!.section !== r.section ? 8 : 0 }}>
                  <select value={r.kind} onChange={(e) => set(r.id, { kind: e.target.value as RowKind })} aria-label="Kind" style={{ background: "#111", color: INK, fontSize: 11, borderRadius: 4 }}>
                    <option value="heading">Heading</option><option value="option">Option</option><option value="bar">Bar</option>
                  </select>
                  <span className="inline-flex shrink-0 items-center justify-center" style={{ width: 18, height: 18 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {icons.current[r.id] ? <img src={icons.current[r.id]} alt="" style={{ maxWidth: 18, maxHeight: 18 }} /> : null}
                  </span>
                  <input value={r.words} onChange={(e) => set(r.id, { words: e.target.value })} placeholder={r.kind === "heading" ? "Heading words" : r.kind === "bar" ? "What the bar shows" : "Option words"}
                    className="min-w-0 flex-1" style={{ background: "#111", color: INK, border: "1px solid #333", borderRadius: 4, padding: "2px 6px", fontWeight: r.kind === "heading" ? 700 : 400 }} />
                  {r.kind === "option" ? <input value={r.value} onChange={(e) => set(r.id, { value: e.target.value })} placeholder="value" style={{ width: 80, background: "#111", color: INK, border: "1px solid #333", borderRadius: 4, padding: "2px 6px" }} /> : null}
                </li>
              ))}
            </ol>
          ) : (
            <ol data-picture-interface-parts="" className="m-0 flex min-w-0 flex-1 list-none flex-col gap-0.5 p-0" style={{ maxHeight: Math.max(160, shot.h), overflow: "auto" }}>
              {shown.map((b) => (
                <li key={b.id}>
                  <button type="button" data-ui-part={b.id} onClick={() => setSel(b.id)} className="flex w-full items-center gap-1.5 text-left" style={{ paddingLeft: b.depth * 10, background: b.id === sel ? "#2e2a45" : "transparent", borderRadius: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 800, color: "#111", background: SOURCE_LOOK[b.source].colour, padding: "0 3px", borderRadius: 2 }}>{SOURCE_LOOK[b.source].letter}</span>
                    <span style={{ fontWeight: 700 }}>{b.role}</span>
                    {b.label ? <span className="min-w-0 truncate" style={{ color: DIM }}>{b.label}</span> : null}
                    {b.where ? <span className="truncate" style={{ color: "#6ee7b7", fontSize: 10 }}>{b.where}</span> : null}
                  </button>
                </li>
              ))}
              {selBox ? <li style={{ color: DIM, fontSize: 10.5, marginTop: 6 }}>Selected: {selBox.role} at {selBox.x},{selBox.y} {selBox.w}×{selBox.h}. Delete takes it away.</li> : null}
            </ol>
          )}
        </div>
      ) : <div className="flex items-center justify-center" style={{ height: 120, border: "1px dashed #444", borderRadius: 8, color: DIM }}>Your screenshot goes here</div>}
    </div>
  );
}
