"use client";
/**
 * 🗂 MODELFILES: the mod's models as a file system J runs from the Builder (rules: `folderRules.ts`).
 *
 *  - The path bar over the cards: All models › Lanterns › Red, each step a press back and a place to drop on; New folder.
 *  - Folder tiles first in the grid: a press opens one; its name renames on a double press; its bin deletes it (an empty
 *    one at once; a full one asks, and what was in it moves up a level; no model is ever deleted).
 *  - A card is dragged by its rim (anything but the picture, so the model is never turned by it) onto a folder or a step
 *    of the path. The folder button on a card does the same from a list, and makes "a folder for this one" (its family).
 *  - The same folders on Animations: the path bar and its folders as chips narrow the animal cards.
 */
import * as React from "react";
import { create } from "zustand";
import { ChevronRight, Folder as FolderIcon, FolderInput, FolderOpen, FolderPlus, Trash2 } from "lucide-react";
import {
  countIn, deleteFolder, EMPTY, folderFor, folderOf, foldersIn, makeFolder, moveFolder, moveThings, pathTo, readFiles, renameFolder,
  ROOT_NAME, seed, thingsIn, thingsUnder, familyOf, type Files, type Folder, type Thing,
} from "./folderRules";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const KEY = (mod: string) => `polio.modelfiles.${mod}`;
export const MODEL_DRAG = "application/x-polio-model";
const FOLDER_DRAG = "application/x-polio-folder";

type S = { files: Record<string, Files>; open: Record<string, string | null> };
export const useModelFiles = create<S>(() => ({ files: {}, open: {} }));

function filesOf(mod: string): Files {
  const had = useModelFiles.getState().files[mod];
  if (had) return had;
  let f: Files = { ...EMPTY };
  try { f = readFiles(localStorage.getItem(KEY(mod))); } catch { /* none kept */ }
  useModelFiles.setState((s) => ({ files: { ...s.files, [mod]: f } }));
  return f;
}
export function changeFiles(mod: string, fn: (f: Files) => Files) {
  const was = filesOf(mod);
  const next = fn(was);
  if (next === was) return;
  useModelFiles.setState((s) => ({ files: { ...s.files, [mod]: next } }));
  try { localStorage.setItem(KEY(mod), JSON.stringify(next)); } catch { /* this visit */ }
}
export const openFolder = (mod: string, id: string | null) => useModelFiles.setState((s) => ({ open: { ...s.open, [mod]: id } }));

/** The mod's folders (made on the first visit that has models; a new kind's when it first shows up), the folder open now, and what sits where. */
export function useModFiles<T extends Thing>(mod: string, things: readonly T[]) {
  const files = useModelFiles((s) => s.files[mod]) ?? EMPTY;
  const wanted = useModelFiles((s) => s.open[mod] ?? null);
  React.useEffect(() => { filesOf(mod); }, [mod]);
  React.useEffect(() => { if (things.length) changeFiles(mod, (f) => seed(f, things)); }, [mod, things]);
  /* A folder that went (deleted, or a first-visit one left empty) opens its nearest folder still there. */
  const shown = (id: string | null): boolean => id == null || foldersIn(files, files.folders.find((f) => f.id === id)?.parent ?? null, things).some((f) => f.id === id);
  let open = wanted;
  while (open != null && !shown(open)) open = files.folders.find((f) => f.id === open)?.parent ?? null;
  return {
    files, open,
    folders: foldersIn(files, open, things),
    here: thingsIn(files, open, things),
    under: thingsUnder(files, open, things),
  };
}

const chip = (on: boolean, tint: string): React.CSSProperties => ({ display: "flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 7, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}22` : "transparent", color: on ? INK : DIM, font: `700 12px ${SANS}`, whiteSpace: "nowrap" });

/** Drop handlers for a place models and folders can go (a folder, or a step of the path; null: the top). */
function useDrop(mod: string, to: string | null) {
  const [over, setOver] = React.useState(false);
  const accepts = (e: React.DragEvent) => e.dataTransfer.types.includes(MODEL_DRAG) || e.dataTransfer.types.includes(FOLDER_DRAG);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => { if (!accepts(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (!over) setOver(true); },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => {
        setOver(false);
        const m = e.dataTransfer.getData(MODEL_DRAG), f = e.dataTransfer.getData(FOLDER_DRAG);
        if (!m && !f) return;
        e.preventDefault();
        if (m) changeFiles(mod, (x) => moveThings(x, [m], to));
        else if (f && f !== to) changeFiles(mod, (x) => moveFolder(x, f, to));
      },
    },
  };
}

function Crumb({ mod, id, name, last, tint }: { mod: string; id: string | null; name: string; last: boolean; tint: string }) {
  const d = useDrop(mod, id);
  return (
    <button type="button" data-files-crumb={id ?? ""} aria-current={last ? "location" : undefined} title={last ? `${name}: you are here` : `Back to ${name} (drop a card here to move it there)`}
      onClick={() => openFolder(mod, id)} className="tactile" {...d.props}
      style={{ ...chip(last || d.over, tint), borderStyle: d.over ? "dashed" : "solid" }}>
      {id == null ? <FolderOpen size={13} /> : <FolderIcon size={13} />}{name}
    </button>
  );
}

/** The path bar: where you are, each step a press back and a drop place, and New folder. */
export function FolderBar({ mod, files, open, tint, count, children }: { mod: string; files: Files; open: string | null; tint: string; count: number; children?: React.ReactNode }) {
  const path = pathTo(files, open);
  return (
    <div data-files-bar="" data-open={open ?? ""} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <Crumb mod={mod} id={null} name={ROOT_NAME} last={!path.length} tint={tint} />
      {path.map((f, i) => (
        <React.Fragment key={f.id}>
          <ChevronRight size={13} style={{ color: DIM }} />
          <Crumb mod={mod} id={f.id} name={f.name} last={i === path.length - 1} tint={tint} />
        </React.Fragment>
      ))}
      <span data-files-count="" style={{ color: DIM, font: `600 12px ${SANS}` }}>{count} model{count === 1 ? "" : "s"}</span>
      <button type="button" data-files-new="" title={`A new folder in ${path.at(-1)?.name ?? ROOT_NAME}`} className="tactile"
        onClick={() => { const before = new Set(filesOf(mod).folders.map((f) => f.id)); changeFiles(mod, (x) => makeFolder(x, open)); const made = filesOf(mod).folders.find((f) => !before.has(f.id)); if (made) useRename.setState({ id: made.id }); }}
        style={chip(false, tint)}><FolderPlus size={13} />New folder</button>
      {children}
    </div>
  );
}

/** The folder whose name is being typed (a new one starts so). */
const useRename = create<{ id: string | null }>(() => ({ id: null }));

/** One folder in the grid: its name, how many models, four of their pictures; open, rename, delete, drop, drag. */
function FolderTile({ mod, f, n, tint, round, pics }: { mod: string; f: Folder; n: number; tint: string; round: number; pics: React.ReactNode[] }) {
  const d = useDrop(mod, f.id);
  const typing = useRename((s) => s.id === f.id);
  const [sure, setSure] = React.useState(false);
  const [name, setName] = React.useState(f.name);
  React.useEffect(() => { if (typing) setName(f.name); }, [typing, f.name]);
  const done = () => { changeFiles(mod, (x) => renameFolder(x, f.id, name)); useRename.setState({ id: null }); };
  const del = () => changeFiles(mod, (x) => deleteFolder(x, f.id, thingsAll.current));
  /* A press on the name waits a moment: a second press renames instead of opening. */
  const wait = React.useRef(0);
  React.useEffect(() => () => window.clearTimeout(wait.current), []);
  return (
    <div data-files-folder={f.id} data-count={n} data-auto={f.auto ? "" : undefined} data-over={d.over ? "" : undefined} {...d.props}
      role="button" tabIndex={0} aria-label={`Open the folder ${f.name}, ${n} model${n === 1 ? "" : "s"}`}
      onKeyDown={(e) => { if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return; e.preventDefault(); openFolder(mod, f.id); }}
      draggable={!typing} onDragStart={(e) => { e.dataTransfer.setData(FOLDER_DRAG, f.id); e.dataTransfer.effectAllowed = "move"; }}
      onDoubleClick={(e) => { if (!(e.target as Element).closest("[data-files-name]")) return; window.clearTimeout(wait.current); useRename.setState({ id: f.id }); }}
      title={`${f.name}: ${n} model${n === 1 ? "" : "s"}. Press to open, double-press the name to rename, drop cards here to move them in`}
      style={{ alignSelf: "start", display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: round, cursor: "pointer", border: `1px ${n ? "solid" : "dashed"} ${d.over ? tint : `${tint}55`}`, background: d.over ? `${tint}26` : "rgba(10,8,26,0.5)", boxShadow: d.over ? `0 0 0 2px ${tint}` : "none", transition: "box-shadow 120ms ease, background 120ms ease" }}
      onClick={(e) => {
        const t = e.target as Element;
        if (t.closest("button, input, [data-files-sure]")) return;
        if (t.closest("[data-files-name]")) { window.clearTimeout(wait.current); if (e.detail < 2) wait.current = window.setTimeout(() => openFolder(mod, f.id), 260); return; }
        openFolder(mod, f.id);
      }}>
      <div data-files-pics="" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, aspectRatio: "2 / 1", borderRadius: Math.max(0, round - 4), overflow: "hidden", background: "rgba(0,0,0,.25)" }}>
        {pics.length ? pics.slice(0, 4).map((p, i) => <span key={i} style={{ display: "grid", minWidth: 0, minHeight: 0, overflow: "hidden" }}>{p}</span>)
          : <span style={{ gridColumn: "1 / -1", display: "grid", placeItems: "center", color: DIM, font: `600 12px ${SANS}` }}><FolderIcon size={26} style={{ color: tint, opacity: 0.6 }} />Empty: drag cards in by their edge</span>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <FolderIcon size={16} style={{ color: tint, flex: "none" }} />
        {typing ? (
          <input data-files-name-input="" autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={done} onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") done(); if (e.key === "Escape") useRename.setState({ id: null }); }}
            style={{ flex: 1, minWidth: 0, height: 26, padding: "0 8px", borderRadius: 7, border: `1px solid ${tint}`, background: "rgba(0,0,0,.5)", color: INK, font: `700 14px ${SANS}` }} />
        ) : (
          <span data-files-name="" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ color: INK, font: `800 15px ${SANS}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
            <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{n ? `${n} model${n === 1 ? "" : "s"}` : "Empty"}</span>
          </span>
        )}
        <button type="button" data-files-del={f.id} title={n ? `Delete the folder ${f.name} (its ${n} models move up a level; none is deleted)` : `Delete the empty folder ${f.name}`} aria-label={`Delete the folder ${f.name}`}
          onClick={() => (n ? setSure(true) : del())} className="tactile"
          style={{ marginLeft: "auto", display: "grid", placeItems: "center", width: 24, height: 24, flex: "none", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, cursor: "pointer" }}><Trash2 size={12} /></button>
      </div>
      {sure ? (
        <div data-files-sure={f.id} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", padding: "6px 8px", borderRadius: 9, border: "1px solid #ff6b6b88", background: "rgba(255,80,80,.1)", color: INK, font: `600 12px ${SANS}` }}>
          Delete {f.name}? Its {n} models move up a level.
          <button type="button" data-files-del-yes={f.id} onClick={() => { setSure(false); del(); }} className="tactile" style={{ marginLeft: "auto", height: 24, padding: "0 10px", borderRadius: 7, border: "1px solid #ff6b6b", background: "#ff6b6b33", color: INK, font: `700 12px ${SANS}`, cursor: "pointer" }}>Delete</button>
          <button type="button" data-files-del-no={f.id} onClick={() => setSure(false)} className="tactile" style={{ height: 24, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}`, cursor: "pointer" }}>Keep</button>
        </div>
      ) : null}
    </div>
  );
}

/* The whole list a delete reads (set by FolderTiles each render; tiles of one mod share it). */
const thingsAll: { current: readonly Thing[] } = { current: [] };

/** The folders inside the open one, as tiles at the head of the grid. */
export function FolderTiles({ mod, files, folders, things, tint, round, picOf }: { mod: string; files: Files; folders: Folder[]; things: readonly Thing[]; tint: string; round: number; picOf: (id: string) => React.ReactNode }) {
  thingsAll.current = things;
  return (
    <>
      {folders.map((f) => {
        const inside = thingsUnder(files, f.id, things);
        return <FolderTile key={f.id} mod={mod} f={f} n={countIn(files, f.id, things)} tint={tint} round={round} pics={inside.slice(0, 4).map((t) => picOf(t.id))} />;
      })}
    </>
  );
}

/** The folders inside the open one as chips (Animations), each a press in and a drop place. */
export function FolderChips({ mod, folders, files, things, tint }: { mod: string; folders: Folder[]; files: Files; things: readonly Thing[]; tint: string }) {
  return (
    <>
      {folders.map((f) => <FolderChip key={f.id} mod={mod} f={f} n={countIn(files, f.id, things)} tint={tint} />)}
    </>
  );
}
function FolderChip({ mod, f, n, tint }: { mod: string; f: Folder; n: number; tint: string }) {
  const d = useDrop(mod, f.id);
  return (
    <button type="button" data-files-chip={f.id} onClick={() => openFolder(mod, f.id)} className="tactile" {...d.props} title={`Open ${f.name}`} style={chip(d.over, tint)}>
      <FolderIcon size={13} />{f.name}<span style={{ color: DIM, fontWeight: 600 }}>{n}</span>
    </button>
  );
}

/**
 * A card's rim drags it (anything but its picture, so the model is never turned by a drag). Spread on the card; give the
 * picture `data-card-pic`.
 */
/* Where the last press began (one pointer at a time); outside the card so a re-render between press and drag keeps it. */
let fromPic = false;
export function rimDrag(id: string) {
  return {
    draggable: true,
    onPointerDownCapture: (e: React.PointerEvent) => { fromPic = !!(e.target as Element).closest("[data-card-pic], input, textarea"); },
    onDragStart: (e: React.DragEvent) => {
      if (fromPic) { e.preventDefault(); return; }
      e.dataTransfer.setData(MODEL_DRAG, id);
      e.dataTransfer.setData("text/plain", id);
      e.dataTransfer.effectAllowed = "move";
      (e.currentTarget as HTMLElement).setAttribute("data-dragging", "");
    },
    onDragEnd: (e: React.DragEvent) => { (e.currentTarget as HTMLElement).removeAttribute("data-dragging"); },
  };
}
/** The rim shows it can be held: a grab hand on the card's edge and a faint ring on hover. */
export const RIM_CSS = `[data-files-card]{cursor:grab}[data-files-card]:hover{outline:1px dashed rgba(190,200,255,.28);outline-offset:2px}[data-files-card] [data-card-pic]{cursor:pointer}[data-files-card][data-dragging]{opacity:.45}`;

/** The folder button on a card: move it to any folder, the top, or a new folder for its family. */
export function MoveTo({ mod, t, things, files, tint }: { mod: string; t: Thing; things: readonly Thing[]; files: Files; tint: string }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [open]);
  const at = folderOf(files, t);
  const fam = familyOf(t.name);
  const rows: { id: string | null; name: string; depth: number }[] = [{ id: null, name: ROOT_NAME, depth: 0 }];
  const walk = (parent: string | null, depth: number) => { for (const f of foldersIn(files, parent, things)) { rows.push({ id: f.id, name: f.name, depth }); walk(f.id, depth + 1); } };
  walk(null, 1);
  const go = (to: string | null) => { changeFiles(mod, (x) => moveThings(x, [t.id], to)); setOpen(false); };
  return (
    <span ref={box} style={{ position: "relative", display: "inline-flex" }}>
      <button type="button" data-files-move={t.id} aria-expanded={open} title={`Move ${t.name} to a folder`} aria-label={`Move ${t.name} to a folder`} onClick={() => setOpen(!open)} className="tactile"
        style={{ display: "grid", placeItems: "center", width: 24, height: 24, borderRadius: 7, border: `1px solid ${open ? tint : EDGE}`, background: "transparent", color: open ? INK : DIM, cursor: "pointer" }}><FolderInput size={12} /></button>
      {open ? (
        <div data-files-menu={t.id} role="menu" style={{ position: "absolute", right: 0, top: 28, zIndex: 30, minWidth: 200, maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2, padding: 6, borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(12,10,28,0.97)", boxShadow: "0 10px 30px rgba(0,0,0,.6)" }}>
          <button type="button" role="menuitem" data-files-family={t.id} title={`A new folder "${fam}" holding ${t.name} and every ${fam} beside it`} className="tactile"
            onClick={() => { const r = folderFor(filesOf(mod), t, things); changeFiles(mod, () => r.files); setOpen(false); }}
            style={{ display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 8px", borderRadius: 7, border: `1px solid ${tint}66`, background: `${tint}18`, color: INK, font: `700 12px ${SANS}`, cursor: "pointer", textAlign: "left" }}><FolderPlus size={13} />A folder for {fam}</button>
          {rows.map((r) => (
            <button key={r.id ?? "top"} type="button" role="menuitem" data-files-to={r.id ?? ""} disabled={r.id === at} onClick={() => go(r.id)} className="tactile"
              style={{ display: "flex", alignItems: "center", gap: 6, height: 26, padding: `0 8px 0 ${8 + r.depth * 12}px`, borderRadius: 7, border: "none", background: "transparent", color: r.id === at ? tint : INK, opacity: r.id === at ? 0.7 : 1, font: `600 12px ${SANS}`, cursor: r.id === at ? "default" : "pointer", textAlign: "left" }}>
              {r.id == null ? <FolderOpen size={12} /> : <FolderIcon size={12} />}{r.name}{r.id === at ? " (here)" : ""}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}

/** For the check (tests/modelfiles.mjs). */
if (typeof window !== "undefined") {
  (window as unknown as { __modelFiles?: unknown }).__modelFiles = {
    state: (mod: string) => JSON.parse(JSON.stringify({ files: useModelFiles.getState().files[mod] ?? null, open: useModelFiles.getState().open[mod] ?? null })),
    reset: (mod: string) => { try { localStorage.removeItem(KEY(mod)); } catch { /* none */ } useModelFiles.setState((s) => { const files = { ...s.files }; delete files[mod]; return { files, open: { ...s.open, [mod]: null } }; }); },
  };
}
