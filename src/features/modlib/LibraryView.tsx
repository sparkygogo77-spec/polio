"use client";
/**
 * 🗂 MODLIB: THE LIBRARY (J, 28 Nov 2026: "a page to show folder architecture … our grid of individual model previews
 * like it is in the panel … clearly too many to navigate unless … folders were either automatically divided by you or
 * i have sorting tabs or name search but some are older and obsolete"; "we will need to be able to update the mod and
 * download from here as well").
 *
 * Opens in the space right of the C-Panel (its head's teal tree button), one view like Questions or Pictures:
 *
 *   top     the project's repo: where it is, Pull latest, the built mod to download; or Connect (a folder or GitHub)
 *   tools   name search, Newest / Name / Oldest, Current / All / Old
 *   left    the folders as a tree: project → Animations / Models / Other → area → action, counts and old counts
 *   right   the models under the folder picked, as pictures; a press opens one large, ⤓ saves the .blend
 */
import { setLibraryAt } from "./at";
import * as React from "react";
import { Download, FolderGit2, GitPullRequestArrow, Link2, Search, Unlink, X } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { blendUrl, modelUrl, previewUrl, useModelFolders, usePreview, ageOf } from "@/features/agents/coordpanel/files/data";
import { libraryOf, pick, treeOf, type Branch, type LibModel, type Show, type SortBy } from "./sort";
import { openModel as openWorkspaceModel } from "@/features/models/float/open";
import { IconShelf } from "@/features/agents/icons/IconShelf";

const INK = "#f6f1ff", DIM = "#a9b6c8";
export const LIB_COLOUR = "#31e3d2";
const BLEND = "#ff9238", GLB = "#3fb6ff", OLD = "#8a7f9c";
const SANS = "Inter, system-ui, sans-serif";

export function LibraryIcon({ size = 22 }: { size?: number }) {
  return (
    <svg data-icon="library" width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ display: "block" }}>
      <rect x="2.5" y="3" width="7" height="5.5" rx="1.4" fill={LIB_COLOUR} stroke="rgba(4,8,20,.85)" strokeWidth=".9" />
      <path d="M6 8.5v9.5h5M6 12.5h5" fill="none" stroke={LIB_COLOUR} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="11.5" y="9.6" width="10" height="5.2" rx="1.3" fill="#ffcf3a" stroke="rgba(4,8,20,.85)" strokeWidth=".9" />
      <rect x="11.5" y="15.6" width="10" height="5.2" rx="1.3" fill="#ff5fa2" stroke="rgba(4,8,20,.85)" strokeWidth=".9" />
    </svg>
  );
}

/* ---- the repo strip ---- */

interface RepoState { project: string; name: string; dir: string; url?: string; git: boolean; there: boolean; branch?: string; last?: { sha: string; at: number; words: string }; changed?: number; behind?: number; built?: { file: string; size: number; at: number } | null }

async function call(path: string, body?: unknown): Promise<{ ok: boolean; error?: string; [k: string]: unknown }> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.status === 403) return { ok: false, error: "old" };
    return (await r.json()) as { ok: boolean };
  } catch { return { ok: false, error: "off" }; }
}

const pill = (tone: string, on = false): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 999, border: `1px solid ${tone}${on ? "" : "88"}`, background: on ? `${tone}33` : "rgba(8,6,18,.6)", color: INK, fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: SANS, whiteSpace: "nowrap" });
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function RepoStrip({ project, name }: { project: string; name: string }) {
  const [links, setLinks] = React.useState<RepoState[] | null>(null);
  const [state, setState] = React.useState<"" | "old" | "off">("");
  const [busy, setBusy] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const [source, setSource] = React.useState("");
  const read = React.useCallback(async () => {
    const r = await call("/repos");
    if (!r.ok) { setState(r.error === "off" ? "off" : "old"); return; }
    setState(""); setLinks(r.links as RepoState[]);
  }, []);
  React.useEffect(() => { void read(); }, [read]);
  const link = links?.find((l) => l.project === project) ?? null;
  const act = async (what: string, path: string, body: unknown) => {
    setBusy(what); setSaid("");
    const r = await call(path, body);
    setBusy("");
    setSaid(r.ok ? (what === "pull" ? `Pulled: ${String(r.said ?? "done")}` : what === "connect" ? "Connected" : "Let go") : String(r.error ?? "didn't go"));
    if (r.ok) { setAsking(false); setSource(""); }
    await read();
  };
  if (state) return <div data-lib-repo={state} style={{ fontSize: 12, color: DIM }}>{state === "off" ? "The Polio Helper isn't running on this PC: start it to connect a repo." : "Update Polio Helper to connect a repo here."}</div>;
  if (!links) return <div data-lib-repo="reading" style={{ fontSize: 12, color: DIM }}>Reading the repo…</div>;
  return (
    <div data-lib-repo={link ? "linked" : "none"} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 12, color: INK }}>
      <FolderGit2 size={16} color={LIB_COLOUR} aria-hidden />
      {link ? (
        <>
          <span title={link.dir} style={{ fontWeight: 800 }}>{link.url ? link.url.replace("https://github.com/", "") : link.dir.split(/[\\/]/).pop()}</span>
          {link.git ? <span style={{ color: DIM }} data-lib-repo-where="">{link.branch} · {link.last ? `${ageOf(link.last.at)} · ${link.last.words}` : "no commits"}{link.behind ? ` · ${link.behind} behind` : ""}{link.changed ? ` · ${link.changed} changed here` : ""}</span> : <span style={{ color: DIM }}>a folder (not git)</span>}
          {link.git ? <button type="button" data-lib-pull="" disabled={!!busy} style={pill(LIB_COLOUR)} onClick={() => void act("pull", "/repos/pull", { project })}><GitPullRequestArrow size={13} />{busy === "pull" ? "Pulling…" : "Pull latest"}</button> : null}
          {link.built
            ? <button type="button" data-lib-mod="" disabled={!!busy} onClick={async () => { setBusy("mod"); setSaid((await saveFrom(`${HELPER_ORIGIN}/repos/download?project=${encodeURIComponent(project)}`, "mod.jar")) || "Saved to your Downloads"); setBusy(""); }} style={pill(BLEND)} title={`${link.built.file.split(/[\\/]/).pop()} · built ${ageOf(link.built.at)}`}><Download size={13} />{busy === "mod" ? "Saving…" : `Mod · ${kb(link.built.size)}`}</button>
            : <span data-lib-mod="none" style={{ color: DIM }}>no built mod yet</span>}
          <button type="button" data-lib-forget="" title="Let this repo go (the folder stays)" aria-label="Let this repo go" disabled={!!busy} style={{ ...pill(OLD), padding: "0 7px" }} onClick={() => void act("forget", "/repos/forget", { project })}><Unlink size={13} /></button>
        </>
      ) : asking ? (
        <form data-lib-connect-form="" style={{ display: "flex", gap: 6, alignItems: "center", flex: 1, minWidth: 260 }} onSubmit={(e) => { e.preventDefault(); if (source.trim()) void act("connect", "/repos/connect", { project, name, source: source.trim() }); }}>
          <input data-lib-source="" autoFocus value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://github.com/owner/repo or C:\folder" style={{ flex: 1, height: 26, borderRadius: 7, border: `1px solid ${LIB_COLOUR}88`, background: "rgba(0,0,0,.55)", color: INK, padding: "0 8px", fontSize: 12 }} />
          <button type="submit" disabled={!!busy} style={pill(LIB_COLOUR, true)}>{busy ? "Connecting…" : "Connect"}</button>
          <button type="button" aria-label="Cancel" style={{ ...pill(OLD), padding: "0 7px" }} onClick={() => setAsking(false)}><X size={13} /></button>
        </form>
      ) : (
        <button type="button" data-lib-connect="" style={pill(LIB_COLOUR)} onClick={() => setAsking(true)} title="Tie this project to its repo or folder, so chats work in it"><Link2 size={13} />Connect a repo</button>
      )}
      {said ? <span data-lib-said="" style={{ color: DIM }}>{said}</span> : null}
    </div>
  );
}

/* ---- the tree ---- */

function Tree({ list, at, setAt, depth = 0 }: { list: Branch[]; at: string; setAt: (k: string) => void; depth?: number }) {
  return (
    <ul style={{ listStyle: "none", margin: 0, paddingLeft: depth ? 10 : 0 }}>
      {list.map((b) => {
        const on = at === b.key, inside = on || at.startsWith(b.key + "\u0000");
        return (
          <li key={b.key}>
            <button type="button" data-lib-folder={b.name} data-depth={depth} aria-pressed={on} onClick={() => setAt(on && depth ? b.key.split("\u0000").slice(0, -1).join("\u0000") : b.key)}
              style={{ display: "flex", width: "100%", alignItems: "baseline", gap: 6, padding: "3px 6px", border: 0, borderRadius: 6, background: on ? `${LIB_COLOUR}2e` : "transparent", color: on ? "#fff" : INK, cursor: "pointer", textAlign: "left", fontFamily: SANS, fontSize: depth < 2 ? 12.5 : 12, fontWeight: depth < 2 ? 800 : 600, textTransform: depth === 1 ? "uppercase" : undefined, letterSpacing: depth === 1 ? ".04em" : undefined }}>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</span>
              <span style={{ fontSize: 11, color: DIM }}>{b.count}{b.old ? <span style={{ color: OLD }}> · {b.old} old</span> : null}</span>
            </button>
            {inside && b.kids.length && depth < 3 ? <Tree list={b.kids} at={at} setAt={setAt} depth={depth + 1} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

/* ---- a tile ---- */

/**
 * 🗂 MODLIB 2 (J, 28 Nov: "they dont load"): the picture comes through `usePreview`, a fetch that carries the page's
 * Origin. A plain <img src> to the Helper carries none, and the Helper refuses any request without one.
 */
function Picture({ m }: { m: LibModel }) {
  const { box, src } = usePreview(previewUrl(m.project, m.path));
  return (
    <div ref={box} data-lib-picture={src ? "1" : "0"} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {src ? <img alt="" src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ fontSize: 30, opacity: .35 }} aria-hidden>▣</div>}
    </div>
  );
}

/** A file from the Helper saved to the PC: fetched (so it carries the Origin), then handed over as a download. */
export async function saveFrom(url: string, name: string): Promise<string> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) { const j = await r.json().catch(() => null) as { error?: string } | null; return j?.error ?? `the Helper said ${r.status}`; }
    const file = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? name;
    const href = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = href; a.download = file; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
    return "";
  } catch { return "The Polio Helper didn't answer"; }
}

type Tag = { project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb" };
type FloatHook = { add: (list: ({ name: string; url: string } & Tag)[]) => string[] };
function openModel(m: LibModel) {
  const url = modelUrl(m.project, m.path);
  const f = (window as unknown as { __floatModels?: FloatHook }).__floatModels;
  if (f) { f.add([{ name: m.name, url, ext: m.both ? "blend" : m.ext }]); return; }
  openWorkspaceModel({ name: m.name, url: url });
}

function Tile({ m }: { m: LibModel }) {
  const ext = m.both || m.ext === "blend" ? "blend" : "glb";
  return (
    <div data-lib-tile={m.name} data-old={m.old ? "" : undefined} title={m.old ? `Old: ${m.old}` : `${m.area} · ${m.action}`} role="button" tabIndex={0}
      onClick={() => openModel(m)} onKeyDown={(e) => { if (e.key === "Enter") openModel(m); }}
      style={{ position: "relative", display: "flex", flexDirection: "column", borderRadius: 10, border: `1px solid ${m.old ? `${OLD}66` : `${LIB_COLOUR}55`}`, background: "rgba(8,6,18,.6)", cursor: "pointer", overflow: "hidden", opacity: m.old ? .55 : 1 }}>
      <div style={{ aspectRatio: "1 / 1", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.35)" }}><Picture m={m} /></div>
      <button type="button" data-lib-blend="" onClick={(e) => { e.stopPropagation(); void saveFrom(blendUrl(m.project, m.blendPath), `${m.name}.blend`); }} aria-label={`${m.name}: save as .blend`} title="Save as .blend"
        style={{ position: "absolute", top: 6, right: 6, display: "inline-flex", width: 24, height: 22, alignItems: "center", justifyContent: "center", borderRadius: 6, background: "rgba(0,0,0,.6)", border: "1px solid rgba(255,255,255,.25)", color: INK, cursor: "pointer" }}><Download size={13} /></button>
      {m.old ? <span data-lib-old="" style={{ position: "absolute", top: 6, left: 6, padding: "1px 6px", borderRadius: 999, background: "rgba(0,0,0,.7)", color: "#d8cfe8", fontSize: 10.5, fontWeight: 800 }}>old</span> : null}
      <div style={{ padding: "6px 8px 7px", fontFamily: SANS }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: "#fff", overflowWrap: "anywhere", lineHeight: 1.2 }}>{m.name}</div>
        <div style={{ fontSize: 11, color: DIM }}><b style={{ color: ext === "blend" ? BLEND : GLB }}>.{ext}</b> · {ageOf(m.at)}</div>
      </div>
    </div>
  );
}

/* ---- the view ---- */

const BY: { k: SortBy; w: string }[] = [{ k: "newest", w: "Newest" }, { k: "name", w: "Name" }, { k: "oldest", w: "Oldest" }];

/**
 * ♊ NEONFIX (J, 10 Dec: "make icons apart of a art library"): the Library is two shelves now, Models and Icons, one tab
 * each at its top. Icons needs no Helper, so its tab is there even when the model folders cannot be read.
 */
export function LibraryView() {
  const [tab, setTab] = React.useState<"models" | "icons">("models");
  return (
    <div data-lib-tabs={tab} className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Library" style={{ display: "flex", gap: 6, padding: "10px 10px 0", fontFamily: SANS }}>
        {(["models", "icons"] as const).map((t) => <button key={t} type="button" role="tab" data-lib-tab={t} aria-selected={tab === t} style={pill(LIB_COLOUR, tab === t)} onClick={() => setTab(t)}>{t === "models" ? "Models" : "Icons"}</button>)}
      </div>
      {tab === "icons" ? <div className="flex min-h-0 flex-1 flex-col" style={{ padding: 10 }}><IconShelf /></div> : <ModelShelf />}
    </div>
  );
}

function ModelShelf() {
  const { list, state } = useModelFolders(true);
  const all = React.useMemo(() => libraryOf(list), [list]);
  const names = React.useMemo(() => Object.fromEntries((list?.projects ?? []).map((p) => [p.id, p.name])), [list]);
  const [q, setQ] = React.useState("");
  const [by, setBy] = React.useState<SortBy>("newest");
  const [show, setShow] = React.useState<Show>("current");
  const [at, setAt] = React.useState("");
  const tree = React.useMemo(() => treeOf(all, names), [all, names]);
  const atKey = at || tree[0]?.key || "";
  const path = atKey ? atKey.split("\u0000") : [];
  const project = path[0] ?? "";
  /* 🧭 WORKSPACE3: the C-Panel's Files follow the project open here. */
  React.useEffect(() => { setLibraryAt(project); }, [project]);
  const models = React.useMemo(() => pick(all, { q, by, show, at: path }), [all, q, by, show, atKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const oldCount = React.useMemo(() => pick(all, { show: "old", at: path, q }).length, [all, atKey, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const SHOW: { k: Show; w: string }[] = [{ k: "current", w: "Current" }, { k: "all", w: "All" }, { k: "old", w: `Old · ${oldCount}` }];

  if (state === "off" || state === "old") return <div data-lib="" data-lib-state={state} style={{ padding: 16, color: DIM, fontFamily: SANS }}>{state === "off" ? "The Polio Helper isn't running on this PC: start it to see your model folders." : "Update Polio Helper to see your model folders here."}</div>;
  if (!list) return <div data-lib="" data-lib-state="reading" style={{ padding: 16, color: DIM, fontFamily: SANS }}>Reading your model folders…</div>;
  return (
    <div data-lib="" data-lib-count={models.length} className="flex min-h-0 flex-1 flex-col" style={{ gap: 8, padding: 10, color: INK, fontFamily: SANS }}>
      {project ? <RepoStrip project={project} name={names[project] ?? project} /> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 8px", borderRadius: 999, border: `1px solid ${LIB_COLOUR}88`, background: "rgba(0,0,0,.55)" }}>
          <Search size={13} color={LIB_COLOUR} aria-hidden />
          <input data-lib-search="" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name" aria-label="Search models by name" style={{ width: 150, border: 0, outline: 0, background: "transparent", color: INK, fontSize: 12 }} />
        </label>
        <span role="group" aria-label="Sort" style={{ display: "inline-flex", gap: 4 }}>{BY.map((b) => <button key={b.k} type="button" data-lib-sort={b.k} aria-pressed={by === b.k} style={pill(LIB_COLOUR, by === b.k)} onClick={() => setBy(b.k)}>{b.w}</button>)}</span>
        <span role="group" aria-label="Show" style={{ display: "inline-flex", gap: 4 }}>{SHOW.map((s) => <button key={s.k} type="button" data-lib-show={s.k} aria-pressed={show === s.k} style={pill(s.k === "old" ? OLD : LIB_COLOUR, show === s.k)} onClick={() => setShow(s.k)}>{s.w}</button>)}</span>
      </div>
      <div className="flex min-h-0 flex-1" style={{ gap: 8 }}>
        <nav data-lib-tree="" aria-label="Folders" style={{ width: 210, flexShrink: 0, overflowY: "auto", paddingRight: 4, borderRight: "1px solid rgba(255,255,255,.12)" }}>
          <Tree list={tree} at={atKey} setAt={setAt} />
        </nav>
        <div data-lib-grid="" style={{ flex: 1, minWidth: 0, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gridAutoRows: "max-content", gap: 6, alignContent: "start" }}>
          {models.length ? models.map((m) => <Tile key={`${m.project}/${m.path}`} m={m} />) : <div data-lib-empty="" style={{ color: DIM, fontSize: 12.5 }}>{q ? `No model here has "${q}" in its name.` : show === "old" ? "Nothing old here." : "Nothing here."}</div>}
        </div>
      </div>
    </div>
  );
}
