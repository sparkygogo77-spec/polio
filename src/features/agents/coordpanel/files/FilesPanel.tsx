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
import { ACTIONS, actionOf, ageOf, blendUrl, buildWords, countWords, modelUrl, MODEL_DRAG, previewUrl, shelvesOf, sizeWords, sortModels, SORTS, type SortBy, type TypeFilter, projectFolders, usePreview, usePreviewsOld, type ModelItem, readModelList, useModelFolders, type Folder, type ModelFile, type ModelList } from "./data";
import { closeFiles, goInto, goTop, goUp, useFiles } from "./store";
import { useFloatModels } from "@/features/models/float/store";
import { cancelCompare, compareWith, startCompare, useCompare } from "@/features/models/split/compare";
import { BASE_PATH, NewModel } from "@/features/models/NewModel";
import { QuestionCards, type TileView } from "../cycler/QuestionCards";
import { RoundFiles } from "./RoundFiles";
import { openModel as openWorkspaceModel, toWorkspace } from "@/features/models/float/open";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
/** A Blender file's colour (Blender's own orange), the same in the tiles, the cycler and the play bar. */
const BLEND = "#ff9238";
const chipStyle = (on: boolean, c: string): React.CSSProperties => ({ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 800, border: `1px solid ${c}`, background: on ? c : "transparent", color: on ? "#0b0614" : INK });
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

type Tag = { project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb" };
type FloatHook = { add: (list: ({ name: string; url: string } & Tag)[], at?: { x: number; y: number }) => string[]; view?: (src: { name: string; url: string } & Tag) => string | null };
const floats = () => (window as unknown as { __floatModels?: FloatHook }).__floatModels ?? null;

/** Press on a model: beside the page on the board, or (no board here) full screen in Models. */
function openModel(m: ModelFile, url: string, tag: Tag = {}) {
  const f = floats();
  if (f) { toWorkspace(); f.add([{ name: m.name, url, ...tag }]); return "board"; }
  openWorkspaceModel({ name: m.name, url: url });
  return "page";
}

/**
 * 📦 GITSHELF (J, 9 Dec): the GitHub shelf's state in one line (where it is from, or why it couldn't be reached), and in
 * the shelf, one line per uploaded folder that is missing something, so J knows what to tell Gemini.
 */
function ShelfLines({ project, list, state }: { project: Folder | null; list: ModelList | null; state: string }) {
  const shelf = list?.shelf;
  if (!shelf) return null;
  const inShelf = project?.kind === "models" && project.id === "models:shelf";
  if (project && !inShelf) return null;
  const from = shelf.url.replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "");
  const problems = inShelf && project?.kind === "models" ? project.problems ?? [] : [];
  return (
    <div data-cpanel-files-shelf={shelf.error ? "error" : shelf.there ? "ok" : "none"} style={{ padding: "6px 10px 0", fontSize: 11.5, color: SOFT }}>
      {shelf.error ? <p data-cpanel-files-shelf-error="" className="m-0" style={{ color: "#ffb4a8" }}>GitHub shelf ({from}): {shelf.error}</p>
        : inShelf ? <p className="m-0">From GitHub: <b style={{ color: "#fff" }}>{from}</b>{shelf.head ? <> · {shelf.head}</> : null}{state === "reading" ? " · getting what's new…" : " · ↻ gets what's new"}</p>
        : null}
      {problems.length ? (
        <ul data-cpanel-files-shelf-problems={problems.length} className="m-0" style={{ padding: "4px 0 0 16px", display: "grid", gap: 2 }}>
          {problems.map((p) => <li key={p.folder} data-cpanel-files-shelf-problem={p.folder}><b style={{ color: "#ffcf3a" }}>{p.folder}</b>: {p.says.join("; ")}</li>)}
        </ul>
      ) : null}
    </div>
  );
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
  /* 🏮 MODELBOARD part 5: animations, then models, each area's series together; the file type a filter (`shelvesOf`). */
  const [type, setType] = React.useState<TypeFilter>("all");
  /* 🏮 MODELBOARD 2 (J: "sort by type of action animation, file size, length, or complexity"): an action filter and an order. */
  const [action, setAction] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<SortBy>("newest");
  /* 🛰 WORKPEEK (NEONCPANEL): another project starts unfiltered; a filter it has no model for showed it empty. */
  const projectId = project?.id ?? "";
  React.useEffect(() => { setType("all"); setAction("all"); setSortBy("newest"); }, [projectId]);
  const groupsShown = React.useMemo(() => (project?.kind === "models" ? project.groups.map((g) => ({ ...g, models: action === "all" ? g.models : g.models.filter((m) => actionOf(m) === action) })) : []), [project, action]);
  const actionsHere = React.useMemo(() => (project?.kind === "models" ? ACTIONS.filter((a) => project.groups.some((g) => g.models.some((m) => actionOf(m) === a.id))) : []), [project]);
  const shelves = React.useMemo(() => (project?.kind === "models" ? shelvesOf(groupsShown, type) : []), [project, groupsShown, type]);
  const sorted = React.useMemo(() => (sortBy === "newest" ? [] : sortModels(shelves.flatMap((g) => g.series.flatMap((x) => x.models)), sortBy)), [shelves, sortBy]);
  const all = React.useMemo(() => (sortBy === "newest" ? shelves.flatMap((g) => g.series.flatMap((x) => x.models)) : sorted), [shelves, sorted, sortBy]);
  const noPictures = usePreviewsOld((s) => s.old);
  /* 🎞 VIEWER parts 5 and 6: a take picked to compare, and the New model form. */
  const comparing = useCompare((s) => s.from);
  const [making, setMaking] = React.useState(false);
  const baseModel = React.useMemo(() => (project?.kind === "models" ? project.groups.flatMap((g) => g.models).find((m) => m.ext === "glb" && (m.path === BASE_PATH || m.path.endsWith("/base_standing.glb"))) ?? null : null), [project]);
  const pid = project?.kind === "models" ? project.id.replace(/^models:/, "") : "";
  const cycle = React.useMemo(() => all.map((m) => ({ name: m.name, url: modelUrl(pid, m.path) })), [all, pid]);
  /* A folder that went away (a build moved, a model folder emptied): back to where it was. */
  /* 🧭 WORKSPACE3: only once the folders are read ("idle" before the first read sent a followed model back to the top). */
  React.useEffect(() => { if (at[0] && !project && state !== "reading" && state !== "idle") goTop(); }, [at, project, state]);

  /* 🏮 MODELBOARD part 6 (J: "i also cant close this menu"): Escape closes Files too, after anything open over it. */
  React.useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[data-markup-layer], [data-cpanel-cycler-list], [data-model-focus-stage]")) return;
      if ((e.target as Element | null)?.closest?.("input, textarea, [contenteditable=true]")) return;
      closeFiles();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const title = group ? group.name : project ? project.name : "Projects";
  const crumbs = [project?.name, group?.name].filter(Boolean) as string[];

  return (
    <div data-cpanel-files={at.join("/") || "top"} className="flex min-h-0 flex-1 flex-col" style={{ fontFamily: SANS, color: INK }}>
      <header className="flex shrink-0 items-center gap-2" style={{ padding: "8px 10px", borderBottom: `1px solid ${tone}44` }}>
        {at.length ? <button type="button" data-cpanel-files-up="" aria-label="Back" title="Back one folder" style={iconBtn} onClick={() => goUp()}><ArrowLeft style={{ width: 14, height: 14 }} /></button> : <FolderOpen style={{ width: 16, height: 16, color: tone }} />}
        <b data-cpanel-files-title="" className="min-w-0 flex-1 truncate" style={{ fontSize: 14, color: project?.colour ?? "#fff" }} title={crumbs.join(" › ") || "Projects"}>{title}</b>
        {project?.kind === "models" || !at.length ? <button type="button" data-cpanel-files-refresh="" aria-label="Read the folders again" title="Read the folders again, and get what's new on the GitHub shelf" style={iconBtn} onClick={() => void readModelList(true, true)}><RefreshCw style={{ width: 13, height: 13 }} /></button> : null}
        <button type="button" data-cpanel-files-close="" aria-label="Close files" title="Close: the chats come back" style={iconBtn} onClick={closeFiles}><X style={{ width: 14, height: 14 }} /></button>
      </header>
      {said ? <p data-cpanel-files-said="" role="status" className="m-0 shrink-0" style={{ padding: "5px 10px", fontSize: 11.5, color: "#b8f5c8" }}>{said}</p> : null}
      {/* Part 3: the scroll is its own box and the grid inside it grows with its tiles, so a tile never shrinks to fit. */}
      <div data-cpanel-files-scroll="" className="min-h-0 flex-1 overflow-y-auto">
      {/* 💬 QHUB6 item 5: the takes by chat and round first, the round J is in marked. */}
      {!project ? <RoundFiles onSaid={setSaid} /> : null}
      <ShelfLines project={project} list={list} state={state} />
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
          <>
            <div data-cpanel-files-types="" role="group" aria-label="File type" className="flex flex-wrap items-center" style={{ gridColumn: "1 / -1", gap: 4 }}>
              {(["all", "blend", "glb"] as const).map((t) => (
                <button key={t} type="button" data-cpanel-files-type={t} aria-pressed={type === t} onClick={() => setType(t)} style={chipStyle(type === t, t === "blend" ? BLEND : t === "glb" ? "#3fb6ff" : "rgba(255,255,255,.85)")}>
                  {t === "all" ? "All" : `.${t}`}
                </button>
              ))}
              <button type="button" data-cpanel-files-new-model="" aria-pressed={making} title="A new model, starting from you standing, with what stands beside you" onClick={() => setMaking((v) => !v)} style={chipStyle(making, "#3fb6ff")}>+ New model</button>
              <span style={{ width: 6 }} />
              {SORTS.map((o) => (
                <button key={o.id} type="button" data-cpanel-files-sort={o.id} aria-pressed={sortBy === o.id} onClick={() => setSortBy(o.id)} style={chipStyle(sortBy === o.id, "#b483ff")}>{o.label}</button>
              ))}
            </div>
            {making ? <NewModel base={baseModel ? modelUrl(pid, baseModel.path) : null} onClose={() => setMaking(false)}
              onOpenBase={() => { if (!baseModel) return; const url = modelUrl(pid, baseModel.path); const f = floats(); const src = { name: baseModel.name, url, project: { id: `models:${pid}`, name: project.name, colour: project.colour }, ext: "glb" as const }; if (f?.view) { toWorkspace(); f.view(src); } else openWorkspaceModel({ name: baseModel.name, url: url }); }} /> : null}
            {comparing ? (
              <p data-cpanel-files-comparing={comparing.name} className="m-0 flex items-center gap-2" style={{ gridColumn: "1 / -1", fontSize: 12, color: "#fff", padding: "4px 8px", borderRadius: 7, background: "rgba(63,182,255,.18)", border: "1px solid rgba(63,182,255,.5)" }}>
                <span style={{ flex: 1 }}>Press the second take to put beside <b>{comparing.name}</b></span>
                <button type="button" data-cpanel-files-compare-cancel="" onClick={cancelCompare} style={chipStyle(false, "#fff")}>Cancel</button>
              </p>
            ) : null}
            {actionsHere.length ? (
              <div data-cpanel-files-actions="" role="group" aria-label="Kind of action" className="flex flex-wrap items-center" style={{ gridColumn: "1 / -1", gap: 4 }}>
                {[{ id: "all", label: "Every action" }, ...actionsHere, { id: "other", label: "Other" }].map((a) => (
                  <button key={a.id} type="button" data-cpanel-files-action={a.id} aria-pressed={action === a.id} onClick={() => setAction(a.id)} style={chipStyle(action === a.id, project.colour)}>{a.label}</button>
                ))}
              </div>
            ) : null}
            {sortBy !== "newest" ? (
              <>
                <h4 data-cpanel-files-sorted={sortBy} className="m-0" style={{ gridColumn: "1 / -1", marginTop: 4, fontSize: 10.5, letterSpacing: ".06em", textTransform: "uppercase", color: project.colour }}>By {SORTS.find((o) => o.id === sortBy)!.label.toLowerCase()}, biggest first · {sorted.length}</h4>
                {sorted.map((m) => <ModelTile key={m.path} m={m} project={pid} projectName={project.name} tint={project.colour} cycle={cycle} onSaid={setSaid} />)}
              </>
            ) : (
              /* 🗂 QCARDS (J, 28 Nov): each question its own box, its model files the answers, never mixed. */
              <QuestionCards files={all} tint={project.colour} project={project.name} renderTile={(m, inBox, view) => <ModelTile m={m} project={pid} projectName={project.name} tint={project.colour} cycle={inBox.length > 1 ? inBox.map((x) => ({ name: x.name, url: modelUrl(pid, x.path) })) : cycle} onSaid={setSaid} view={view} />} />
            )}
          </>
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

function ModelTile({ m, project, projectName, tint, cycle, onSaid, view }: { m: ModelItem; project: string; projectName: string; tint: string; cycle: CycleItem[]; onSaid: (s: string) => void; view?: TileView }) {
  const url = modelUrl(project, m.path);
  const { box, src } = usePreview(previewUrl(project, m.path));
  const tag: Tag = { project: { id: `models:${project}`, name: projectName, colour: tint }, ext: m.both || m.ext === "blend" ? "blend" : "glb" };
  /*
   * Part 2.3: a press opens it large, with this folder's list to step through. 🏮 MODELBOARD (J, 28 Nov 2026: "i need
   * it in the workspace beside the coordinator now"): with a board here it opens in the workspace, alone over the
   * nebula beside the C-Panel; only with no board does it go to the Models page.
   */
  const viewing = useFloatModels((s) => s.models.some((x) => x.url === url && x.id === s.focused));
  const [menu, setMenu] = React.useState<{ x: number; y: number } | null>(null);
  React.useEffect(() => {
    if (!menu) return;
    const off = (e: Event) => { if (!(e.target as Element | null)?.closest?.("[data-cpanel-files-menu]")) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setMenu(null); } };
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc, true); };
  }, [menu]);
  const openLarge = () => {
    /* 🎞 VIEWER part 5: the second take of a compare stands beside the first, in step. */
    const from = useCompare.getState().from;
    if (from && from.url !== url) { if (compareWith({ name: m.name, url, ...tag })) onSaid(`${from.name} and ${m.name} side by side, in step`); return; }
    if (from) { cancelCompare(); return; }
    setCycle(cycle);
    const f = floats();
    if (f?.view) { toWorkspace(); f.view({ name: m.name, url, ...tag }); return; }
    openWorkspaceModel({ name: m.name, url: url });
  };
  /* 🧱 TILE LOOKS: the same take, its presses and its menu, in one of five containers (cycler/tileLook.ts). */
  const look = view?.look ?? "now";
  const sz = view?.size ?? "normal";
  const letter = view?.letter ?? "";
  const faces = m.stats ? `${countWords(m.stats.faces || m.stats.verts)} faces` : "";
  const numbers = [sizeWords(m.size), m.stats?.frames ? `${m.stats.frames} f` : "", faces, ageOf(m.at)].filter(Boolean).join(" · ");
  const extWords = m.both ? <><b style={{ color: "#3fb6ff" }}>.glb</b> + <b style={{ color: "#ff9238" }}>.blend</b></> : <b style={{ color: m.ext === "blend" ? "#ff9238" : "#3fb6ff" }}>.{m.ext}</b>;
  const ring = viewing ? `2px solid ${BLEND}` : undefined;
  const pic = (style: React.CSSProperties, cube = 30) => (
    <span data-cpanel-files-picbox="" className="flex shrink-0 items-center justify-center overflow-hidden" style={{ background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.08), rgba(0,0,0,.25))", ...style }}>
      {src ? <img data-cpanel-files-preview="" src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: look === "orbs" ? "cover" : "contain" }} /> : <Box style={{ width: cube, height: cube, color: tint, opacity: 0.7 }} />}
    </span>
  );
  const chip = letter ? <b data-tile-letter={letter} style={{ fontSize: 11, fontWeight: 900, color: "#0b0614", background: tint, borderRadius: 5, padding: "0 5px", lineHeight: "16px" }}>{letter}</b> : null;
  const rootStyle: React.CSSProperties =
    look === "gallery" ? { position: "relative", display: "block", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", border: `1px solid ${tint}44`, background: "#05030c", cursor: "pointer", outline: ring, fontFamily: SANS }
    : look === "orbs" ? { position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: 4, cursor: "pointer", outline: ring, borderRadius: 12, fontFamily: SANS, color: INK, textAlign: "center" }
    : look === "rows" ? { position: "relative", display: "flex", alignItems: "center", gap: 8, padding: "4px 6px", borderRadius: 8, border: `1px solid ${tint}33`, background: "rgba(8,6,18,.5)", cursor: "pointer", outline: ring, fontFamily: SANS, color: INK, minWidth: 0 }
    : look === "stage" && sz === "small" ? { position: "relative", display: "block", aspectRatio: "1 / 1", borderRadius: 8, overflow: "hidden", border: `1px solid ${tint}44`, background: "#05030c", cursor: "pointer", outline: ring }
    : look === "stage" ? { position: "relative", display: "flex", flexDirection: "column", gap: 4, padding: 6, borderRadius: 11, border: `1px solid ${tint}66`, background: "rgba(8,6,18,.55)", boxShadow: `0 0 14px ${tint}33`, cursor: "pointer", outline: ring, fontFamily: SANS, color: INK }
    : { ...tile(tint), minHeight: 0, padding: 6, justifyContent: "flex-start", gap: 3, outline: ring };
  const body =
    look === "gallery" ? (
      <>
        {pic({ position: "absolute", inset: 0 })}
        <span data-tile-caption="" className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100" style={{ padding: "14px 7px 6px", background: "linear-gradient(transparent, rgba(0,0,0,.85))" }}>
          {chip}<span style={{ ...nameStyle, fontSize: 11.5, textAlign: "left" }}>{m.name}</span>
        </span>
      </>
    ) : look === "orbs" ? (
      <>
        {pic({ width: "100%", aspectRatio: "1 / 1", borderRadius: "50%", border: `1px solid ${tint}99`, boxShadow: `0 0 16px ${tint}55, inset 0 0 18px rgba(0,0,0,.6)` })}
        <span className="flex items-center gap-1" style={{ maxWidth: "100%" }}>{chip}<span style={{ ...nameStyle, fontSize: 11 }}>{m.name}</span></span>
      </>
    ) : look === "rows" ? (
      <>
        {pic({ width: 40, height: 40, borderRadius: 6 }, 18)}
        {chip}
        <span className="flex min-w-0 flex-1 flex-col" style={{ gap: 1 }}>
          <span className="truncate" style={{ ...nameStyle, fontSize: 12.5 }}>{m.name}</span>
          <span data-cpanel-files-stats="" className="truncate" style={small}>{extWords} · {numbers}</span>
        </span>
      </>
    ) : look === "stage" && sz === "small" ? (
      <>
        {pic({ position: "absolute", inset: 0 }, 16)}
        {letter ? <span className="absolute" style={{ left: 3, bottom: 3 }}>{chip}</span> : null}
      </>
    ) : look === "stage" ? (
      <>
        {pic({ width: "100%", aspectRatio: "16 / 10", borderRadius: 8 }, 40)}
        <span className="flex items-center gap-2" style={{ minWidth: 0 }}>{chip}<span className="min-w-0 flex-1 truncate" style={{ ...nameStyle, fontSize: 13.5 }}>{m.name}</span></span>
        <span data-cpanel-files-stats="" style={{ ...small, textAlign: "left" }}>{extWords} · {numbers}</span>
      </>
    ) : (
      <>
        {/* Part 3: the picture box keeps its square whether or not a picture comes; a calm cube stands in meanwhile. */}
        {pic({ width: "100%", aspectRatio: "1 / 1", borderRadius: 7 })}
        <span style={{ ...nameStyle, fontSize: 12 }}>{m.name}</span>
        <span style={small}>{extWords} · {ageOf(m.at)}</span>
        <span data-cpanel-files-stats="" style={small}>{sizeWords(m.size)}{m.stats?.frames ? ` · ${m.stats.frames} f` : ""}{m.stats ? ` · ${faces}` : ""}</span>
      </>
    );
  /* The float and save keys: on the card as before; over the picture on hover where the picture is the whole tile. */
  const keysOnHover = look === "gallery" || look === "orbs" || (look === "stage" && sz === "small");
  return (
    <div ref={box} role="button" tabIndex={0} draggable data-cpanel-files-model={m.path} data-tile-look={look} data-tile-size={sz} data-ext={m.ext} data-preview={src ? "1" : "0"} data-viewing={viewing ? "" : undefined} aria-current={viewing || undefined} className="group" style={rootStyle}
      title={look === "now" ? `${m.name}.${m.ext}: press to open it in the workspace; drag it onto the board` : `${m.name}.${m.both ? "glb + .blend" : m.ext} · ${numbers}: press to open it in the workspace; drag it onto the board`}
      onDragStart={(e) => { e.dataTransfer.setData(MODEL_DRAG, JSON.stringify({ name: m.name, url })); e.dataTransfer.setData("text/plain", m.name); e.dataTransfer.effectAllowed = "copy"; }}
      onClick={openLarge}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: e.clientX - r.left, y: e.clientY - r.top }); }}
      onKeyDown={(e) => { if (e.key === "Enter") openLarge(); }}>
      {body}
      {menu ? (
        <span data-cpanel-files-menu="" role="menu" className="absolute flex flex-col" style={{ left: Math.min(menu.x, 60), top: menu.y, zIndex: 5, minWidth: 140, padding: 3, borderRadius: 7, background: "rgba(10,6,20,.96)", border: "1px solid rgba(255,255,255,.25)", boxShadow: "0 6px 18px rgba(0,0,0,.5)", textAlign: "left" }}
          onClick={(e) => e.stopPropagation()}>
          <button type="button" role="menuitem" data-cpanel-files-compare="" className="rounded px-2 py-1 text-left hover:bg-white/10" style={{ fontSize: 12, color: "#fff" }}
            onClick={() => { setMenu(null); startCompare({ name: m.name, url, ...tag }); onSaid(`Now press the take to compare ${m.name} with`); }}>Compare with…</button>
          <button type="button" role="menuitem" data-cpanel-files-open="" className="rounded px-2 py-1 text-left hover:bg-white/10" style={{ fontSize: 12, color: "#fff" }} onClick={() => { setMenu(null); openLarge(); }}>Open</button>
        </span>
      ) : null}
      <span className={look === "rows" ? "flex shrink-0 gap-1" : keysOnHover ? "absolute flex gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100" : "absolute flex gap-1"} style={look === "rows" ? { marginRight: 20 } : { top: look === "orbs" ? 4 : 8, right: look === "orbs" ? 4 : 8 }}>
        <button type="button" data-cpanel-files-float="" aria-label="Float it beside the page" title="Float it beside the page on the board" style={iconBtn} onClick={(e) => { e.stopPropagation(); if (openModel(m, url, tag) === "board") onSaid(`${m.name} is beside the page`); }}><PictureInPicture2 style={{ width: 12, height: 12 }} /></button>
        <a data-cpanel-files-blend="" href={blendUrl(project, m.blendPath)} download={`${m.name}.blend`} aria-label="Save as .blend" title="Save as .blend" style={iconBtn} onClick={(e) => e.stopPropagation()}><Download style={{ width: 12, height: 12 }} /></a>
      </span>
    </div>
  );
}
function BuildTile({ b, tint }: { b: Project; tint: string }) {
  const active = useBuilds((s) => s.activeId === b.id);
  return (
    <button type="button" data-cpanel-files-build={b.id} aria-current={active || undefined} style={{ ...tile(tint), outline: active ? `2px solid ${tint}` : undefined }} title={`${b.name}: press to open it`}
      onClick={async () => { try { await useBuilds.getState().open(b.id); } finally { if (!/^\/(builder|interface)/.test(window.location.pathname)) window.location.assign("/builder"); } }}>
      <FolderGlyph tint={tint} size={34} />
      <span style={nameStyle}>{b.name}</span>
      <span style={small}>{buildWords(b)} · {ageOf(b.updatedAt)}</span>
    </button>
  );
}
