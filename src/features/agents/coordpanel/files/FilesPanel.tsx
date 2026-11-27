"use client";
/**
 * 📁 CPFILES: THE C-PANEL'S FILES (J, 27 Nov 2026, Builder note 21:29). The blue folder in the C-Panel's head opens
 * this in the panel itself, never over the board: folders only, two to a row going down the pane, until J opens one.
 *
 *   top          every project as a folder in its own colour: model projects first (Lanterns), then his Builder
 *                projects, then the builds in none, by kind
 *   a model one  every model in one scrolling grid, its groups as headings (Part 2), each with its picture (made
 *                once by the Helper) and name: a press opens it large in Models, stepping on through this list; a drag
 *                puts it on the board; ⧉ floats it beside the page; ⤓ gives it back as a .blend
 *   a Builder    its builds; a press opens that build
 *
 * The grid is laid out for now as two columns; J draws the grid he wants next (brief, part 3).
 */
import * as React from "react";
import { ArrowLeft, Box, Download, FolderOpen, PictureInPicture2, RefreshCw, X } from "lucide-react";
import { setCycle, type CycleItem } from "@/features/models/CycleBar";
import { useBuilds, type Project } from "@/features/builds/store";
import { ageOf, blendUrl, buildWords, modelUrl, MODEL_DRAG, onePerModel, previewUrl, projectFolders, usePreviewsOld, type ModelItem, readModelList, useModelFolders, type Folder, type ModelFile } from "./data";
import { closeFiles, goInto, goTop, goUp, useFiles } from "./store";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
const SANS = "Inter, system-ui, sans-serif";

function FolderGlyph({ tint, size = 46 }: { tint: string; size?: number }) {
  return (
    <svg width={size} height={size * 0.82} viewBox="0 0 24 20" aria-hidden>
      <path d="M2 4.2C2 3 3 2 4.2 2h4.3c.7 0 1.3.3 1.7.9l.9 1.3h8.7C21 4.2 22 5.2 22 6.4v9.4c0 1.2-1 2.2-2.2 2.2H4.2C3 18 2 17 2 15.8z" fill={tint} stroke="rgba(0,0,0,.55)" strokeWidth=".8" />
      <path d="M2 7h20" stroke="rgba(255,255,255,.55)" strokeWidth=".8" />
    </svg>
  );
}

const tile = (tint: string): React.CSSProperties => ({
  position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, minHeight: 104, padding: "10px 8px 8px",
  borderRadius: 10, border: `1px solid ${tint}66`, background: "rgba(8,6,18,.55)", boxShadow: `0 0 10px ${tint}22`, color: INK, fontFamily: SANS, cursor: "pointer", textAlign: "center",
});
const nameStyle: React.CSSProperties = { fontSize: 12.5, fontWeight: 800, color: "#fff", lineHeight: 1.2, overflowWrap: "anywhere", maxWidth: "100%" };
const small: React.CSSProperties = { fontSize: 10.5, color: DIM };
const iconBtn: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 22, borderRadius: 6, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" };

type FloatHook = { add: (list: { name: string; url: string }[], at?: { x: number; y: number }) => string[] };
const floats = () => (window as unknown as { __floatModels?: FloatHook }).__floatModels ?? null;

/** Press on a model: beside the page on the board, or (no board here) full screen in Models. */
function openModel(m: ModelFile, url: string) {
  const f = floats();
  if (f) { f.add([{ name: m.name, url }]); return "board"; }
  window.location.assign(`/models?model=${encodeURIComponent(url)}&name=${encodeURIComponent(m.name)}`);
  return "page";
}

export function FilesPanel({ tone }: { tone: string }) {
  const at = useFiles((s) => s.at);
  const builds = useBuilds((s) => s.projects);
  const groups = useBuilds((s) => s.groups);
  const { list, state } = useModelFolders(true);
  const folders = React.useMemo(() => projectFolders(builds, groups, list), [builds, groups, list]);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 4000); return () => clearTimeout(t); }, [said]);

  const project = at[0] ? folders.find((f) => f.id === at[0]) ?? null : null;
  /* Part 2.1 (J: "make it one folder"): a model project opens straight onto every model, its groups as headings. */
  const group = null as { name: string } | null;
  /* Part 3: one tile per model, the same list the big view steps through. */
  const shown = React.useMemo(() => (project?.kind === "models" ? project.groups.map((g) => ({ name: g.name, models: onePerModel(g.models) })) : []), [project]);
  const all = React.useMemo(() => shown.flatMap((g) => g.models), [shown]);
  const noPictures = usePreviewsOld((s) => s.old);
  const pid = project?.kind === "models" ? project.id.replace(/^models:/, "") : "";
  const cycle = React.useMemo(() => all.map((m) => ({ name: m.name, url: modelUrl(pid, m.path) })), [all, pid]);
  /* A folder that went away (a build moved, a model folder emptied): back to where it was. */
  React.useEffect(() => { if (at[0] && !project && state !== "reading") goTop(); }, [at, project, state]);

  const title = group ? group.name : project ? project.name : "Projects";
  const crumbs = [project?.name, group?.name].filter(Boolean) as string[];

  return (
    <div data-cpanel-files={at.join("/") || "top"} className="flex min-h-0 flex-1 flex-col" style={{ fontFamily: SANS, color: INK }}>
      <header className="flex shrink-0 items-center gap-2" style={{ padding: "8px 10px", borderBottom: `1px solid ${tone}44` }}>
        {at.length ? <button type="button" data-cpanel-files-up="" aria-label="Back" title="Back one folder" style={iconBtn} onClick={() => goUp()}><ArrowLeft style={{ width: 14, height: 14 }} /></button> : <FolderOpen style={{ width: 16, height: 16, color: tone }} />}
        <b data-cpanel-files-title="" className="min-w-0 flex-1 truncate" style={{ fontSize: 14, color: project?.colour ?? "#fff" }} title={crumbs.join(" › ") || "Projects"}>{title}</b>
        {project?.kind === "models" || !at.length ? <button type="button" data-cpanel-files-refresh="" aria-label="Read the folders again" title="Read the folders again" style={iconBtn} onClick={() => void readModelList(true)}><RefreshCw style={{ width: 13, height: 13 }} /></button> : null}
        <button type="button" data-cpanel-files-close="" aria-label="Close files" title="Close: the chats come back" style={iconBtn} onClick={closeFiles}><X style={{ width: 14, height: 14 }} /></button>
      </header>
      {said ? <p data-cpanel-files-said="" role="status" className="m-0 shrink-0" style={{ padding: "5px 10px", fontSize: 11.5, color: "#b8f5c8" }}>{said}</p> : null}
      {/* Part 3: the scroll is its own box and the grid inside it grows with its tiles, so a tile never shrinks to fit. */}
      <div data-cpanel-files-scroll="" className="min-h-0 flex-1 overflow-y-auto">
      {project?.kind === "models" && noPictures ? <p data-cpanel-files-nopictures="" className="m-0" style={{ padding: "8px 10px 0", fontSize: 11.5, color: SOFT }}>Update Polio Helper for pictures: double-click <b style={{ color: "#fff" }}>Update Polio Helper</b> on your desktop.</p> : null}
      <div data-cpanel-files-grid="" style={{ padding: 10, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridAutoRows: "max-content", gap: 8, alignContent: "start" }}>
        {!project ? (
          <>
            {folders.map((f) => <FolderTile key={f.id} f={f} />)}
            {state === "off" ? <p data-cpanel-files-nohelper="off" className="m-0" style={{ gridColumn: "1 / -1", fontSize: 11.5, color: SOFT }}>Lanterns shows when the Polio Helper is running: double-click <b style={{ color: "#fff" }}>Polio Helper</b> on your desktop.</p> : null}
            {state === "old" ? <p data-cpanel-files-nohelper="old" className="m-0" style={{ gridColumn: "1 / -1", fontSize: 11.5, color: SOFT }}>Your Polio Helper is older than this: double-click <b style={{ color: "#fff" }}>Update Polio Helper</b> on your desktop, then press ↻ above.</p> : null}
            {state === "reading" && !list ? <p className="m-0" style={{ gridColumn: "1 / -1", fontSize: 11.5, color: DIM }}>Reading your model folders…</p> : null}
          </>
        ) : project.kind === "models" ? (
          shown.map((g) => (
            <React.Fragment key={g.name}>
              <h4 data-cpanel-files-group={g.name} className="m-0" style={{ gridColumn: "1 / -1", marginTop: 4, fontSize: 10.5, letterSpacing: ".06em", textTransform: "uppercase", color: project.colour }}>{g.name} · {g.models.length}</h4>
              {g.models.map((m) => <ModelTile key={m.path} m={m} project={pid} tint={project.colour} cycle={cycle} onSaid={setSaid} />)}
            </React.Fragment>
          ))
        ) : project.kind === "builds" ? (
          project.builds.length ? project.builds.map((b) => <BuildTile key={b.id} b={b} tint={project.colour} />) : <p className="m-0" style={{ gridColumn: "1 / -1", fontSize: 12, color: DIM }}>Nothing in this project yet.</p>
        ) : null}
      </div>
      </div>
    </div>
  );
}

function FolderTile({ f }: { f: Folder }) {
  return (
    <button type="button" data-cpanel-files-folder={f.id} data-kind={f.kind} style={tile(f.colour)} onClick={() => goInto(f.id)} title={`${f.name}: ${f.count} ${f.kind === "models" ? "models" : f.count === 1 ? "build" : "builds"}`}>
      <FolderGlyph tint={f.colour} />
      <span style={nameStyle}>{f.name}</span>
      <span style={small}>{f.count} {f.kind === "models" ? "models" : f.count === 1 ? "build" : "builds"}</span>
    </button>
  );
}

/**
 * Part 2.2: the model's picture, made once by the Helper. Asked only once the tile is in view; while Blender draws
 * it (202) it asks again every few seconds; with none, the cube stands in.
 */
function usePreview(url: string) {
  const box = React.useRef<HTMLDivElement>(null);
  const [src, setSrc] = React.useState<string | null>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  React.useEffect(() => {
    if (!seen || usePreviewsOld.getState().old) return;
    let gone = false, t = 0, made: string | null = null;
    const ask = async () => {
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (gone) return;
        if (r.status === 202) { t = window.setTimeout(ask, 3000); return; }
        /* An older Helper: a 403 that reaches the page, or (below) one that does not. */
        if (r.status === 403) { usePreviewsOld.setState({ old: true }); return; }
        if (!r.ok) return;
        made = URL.createObjectURL(await r.blob());
        if (!gone) setSrc(made);
      } catch {
        /* A Helper from before pictures refuses the route without the header the page needs: say it once, ask no more. */
        usePreviewsOld.setState({ old: true });
      }
    };
    void ask();
    return () => { gone = true; window.clearTimeout(t); if (made) URL.revokeObjectURL(made); };
  }, [seen, url]);
  return { box, src };
}

function ModelTile({ m, project, tint, cycle, onSaid }: { m: ModelItem; project: string; tint: string; cycle: CycleItem[]; onSaid: (s: string) => void }) {
  const url = modelUrl(project, m.path);
  const { box, src } = usePreview(previewUrl(project, m.path));
  /* Part 2.3: a press opens it large in Models, with this folder's list to step through. */
  const openLarge = () => { setCycle(cycle); window.location.assign(`/models?model=${encodeURIComponent(url)}&name=${encodeURIComponent(m.name)}`); };
  return (
    <div ref={box} role="button" tabIndex={0} draggable data-cpanel-files-model={m.path} data-ext={m.ext} data-preview={src ? "1" : "0"} style={{ ...tile(tint), minHeight: 0, padding: 6, justifyContent: "flex-start", gap: 3 }} title={`${m.name}.${m.ext}: press to open it large; drag it onto the board`}
      onDragStart={(e) => { e.dataTransfer.setData(MODEL_DRAG, JSON.stringify({ name: m.name, url })); e.dataTransfer.setData("text/plain", m.name); e.dataTransfer.effectAllowed = "copy"; }}
      onClick={openLarge}
      onKeyDown={(e) => { if (e.key === "Enter") openLarge(); }}>
      {/* Part 3: the picture box keeps its square whether or not a picture comes; a calm cube stands in meanwhile. */}
      <span data-cpanel-files-picbox="" className="flex w-full shrink-0 items-center justify-center overflow-hidden" style={{ aspectRatio: "1 / 1", borderRadius: 7, background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.08), rgba(0,0,0,.25))" }}>
        {src ? <img data-cpanel-files-preview="" src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Box style={{ width: 30, height: 30, color: tint, opacity: 0.7 }} />}
      </span>
      <span style={{ ...nameStyle, fontSize: 12 }}>{m.name}</span>
      <span style={small}>{m.both ? <><b style={{ color: "#3fb6ff" }}>.glb</b> + <b style={{ color: "#ff9238" }}>.blend</b></> : <b style={{ color: m.ext === "blend" ? "#ff9238" : "#3fb6ff" }}>.{m.ext}</b>} · {ageOf(m.at)}</span>
      <span className="absolute flex gap-1" style={{ top: 8, right: 8 }}>
        <button type="button" data-cpanel-files-float="" aria-label="Float it beside the page" title="Float it beside the page on the board" style={iconBtn} onClick={(e) => { e.stopPropagation(); if (openModel(m, url) === "board") onSaid(`${m.name} is beside the page`); }}><PictureInPicture2 style={{ width: 12, height: 12 }} /></button>
        <a data-cpanel-files-blend="" href={blendUrl(project, m.blendPath)} download={`${m.name}.blend`} aria-label="Save as .blend" title="Save as .blend" style={iconBtn} onClick={(e) => e.stopPropagation()}><Download style={{ width: 12, height: 12 }} /></a>
      </span>
    </div>
  );
}
function BuildTile({ b, tint }: { b: Project; tint: string }) {
  const active = useBuilds((s) => s.activeId === b.id);
  return (
    <button type="button" data-cpanel-files-build={b.id} aria-current={active || undefined} style={{ ...tile(tint), outline: active ? `2px solid ${tint}` : undefined }} title={`${b.name}: press to open it`}
      onClick={() => { void useBuilds.getState().open(b.id); if (!/^\/(builder|interface)/.test(window.location.pathname)) window.location.assign("/builder"); }}>
      <FolderGlyph tint={tint} size={34} />
      <span style={nameStyle}>{b.name}</span>
      <span style={small}>{buildWords(b)} · {ageOf(b.updatedAt)}</span>
    </button>
  );
}
