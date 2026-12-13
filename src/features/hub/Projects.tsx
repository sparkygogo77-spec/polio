"use client";
/**
 * 🏠 HUB round hub-1: My projects, on Home (J, 30 Nov 2026; `projects.ts` has his words). Every project is the same
 * size and tier: Lanterns, each website, and the Builder, Console helper and Helper tray icon interfaces. A New key,
 * decorated, opens what can be made. Four takes on the arrangement (P1-P4), one press each, until J keeps one.
 */
import * as React from "react";
import { openPage } from "@/core/shell/workspacePages";
import {
  AppWindow, Box, Brush, Clapperboard, Dna, Flame, Gem, Globe, Image as ImageIcon, Lamp, Map as MapIcon, Menu, MonitorDot, Music, Plus,
  Scissors, Settings2, SquareTerminal, Volume2, Wand2, X,
  BookOpen, FileText,
} from "lucide-react";
import { useBuilds, kindOf } from "@/features/builds/store";
import { focusFloating } from "@/features/models/float/store";
import { colourOf } from "@/features/agents/coordpanel/files/folders";
import { openMod } from "./ModPage";
import { openInterface } from "./InterfacePage";
import { openDraw } from "@/features/drawpad/DrawButton";
import { ask } from "@/features/home/kinds";
import { leaveHome } from "@/features/home/store";
import { enterBoard } from "@/features/home/boardShows";
import { create } from "zustand";
import { MobConsole } from "@/features/mobmaker/MobConsole";
import { OpenInSandbox } from "./sandui/OpenInSandbox";
import { openMobMaker, useMobMaker } from "@/features/mobmaker/store";
import { LanternFace } from "./LanternFace";
import { HelperConnect, useHelperProjects } from "./HelperConnect";
import { modLibrary, myProjects, NEW_OPTIONS, PROJECT_TAKES, type HubProject, type NewOption, type ProjectTake } from "./hubData";
import { useFloatModels } from "@/features/models/float/store";
import { modelUrl } from "@/features/agents/coordpanel/files/data";
import { openInView } from "./ModPage";
import { ProjectRings, type RingProject } from "./rings/ProjectRings";
import { isNewProject, ringModels, ringOrder, unpruned, type RingModel } from "./rings/ringPlan";
import { onAnvil } from "@/features/models/anvil/items";
import { markOpened, prune, putBack, togglePruning, useHomeMarks } from "./rings/homeMarks";
import { setMapModels } from "@/features/animmap/mapModels";
import { usePanels } from "./pane/panels";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const TAKE_KEY = "polio.home.projects";

const readTake = (): ProjectTake => {
  try { const v = localStorage.getItem(TAKE_KEY); return (PROJECT_TAKES as readonly string[]).includes(v ?? "") ? (v as ProjectTake) : "P1"; } catch { return "P1"; }
};
export const useProjectsTier = create<{ take: ProjectTake; newOpen: boolean }>()(() => ({ take: typeof window === "undefined" ? "P1" : readTake(), newOpen: false }));
export const setProjectTake = (take: ProjectTake) => { useProjectsTier.setState({ take }); try { localStorage.setItem(TAKE_KEY, take); } catch { /* this visit */ } };
const toggleNew = () => useProjectsTier.setState((s) => ({ newOpen: !s.newOpen }));

const PICS: Record<string, React.ComponentType<{ size?: number }>> = {
  lantern: Lamp, mod: Gem, site: Globe, builder: AppWindow, console: SquareTerminal, tray: MonitorDot, research: BookOpen, docs: FileText,
  model: Box, animation: Clapperboard, sound: Volume2, vfx: Wand2, menu: Menu, settings: Settings2, texture: Brush, music: Music,
  item: Gem, world: MapIcon, poster: ImageIcon, fire: Flame, mob: Dna,
};
const Pic = ({ name, size }: { name: string; size: number }) => { const P = PICS[name] ?? Box; return <P size={size} />; };

/** What a press on a project does: it opens that project where it lives today (its own page comes with the hub). */
function openProject(p: HubProject) {
  markOpened(p.id);
  const [kind, id] = [p.id.slice(0, p.id.indexOf(":")), p.id.slice(p.id.indexOf(":") + 1)];
  /* A mod opens its own page here in Home (brief item 2); its files stay in the C-Panel's Files too. */
  if (kind === "mod") { openInterface(null); return openMod(id); }
  if (kind === "site") return leaveHome(() => { focusFloating(null); enterBoard(id); void useBuilds.getState().open(id); });
  if (id === "research") return leaveHome(() => openPage("/research"));
  if (id === "builder") return leaveHome(() => focusFloating(null));
  /* 🏠 HOMEFIX item 4: the Console helper and the tray icon open their own page here, not what was under Home. */
  if (id === "draw") return leaveHome(() => { focusFloating(null); openDraw(); });
  if (id === "console" || id === "tray" || id === "docs") { openMod(null); return openInterface(id); }
  return ask(`Change ${p.name}: `)();
}

/** 🔌 HELPERPROJ: mods come only from this browser's Helper (asked on load only once this browser has met it). */
function useMyProjects(): { list: HubProject[]; connected: boolean; cut: HubProject[] } {
  const builds = useBuilds((s) => s.projects);
  const { list } = useHelperProjects();
  const pruned = useHomeMarks((s) => s.pruned);
  const all = React.useMemo(() => myProjects(list?.projects ?? null, builds.filter((b) => kindOf(b) === "site"), colourOf), [builds, list]);
  const projects = React.useMemo(() => unpruned(all, pruned), [all, pruned]);
  const cut = React.useMemo(() => all.filter((p) => pruned.has(p.id)), [all, pruned]);
  return { list: projects, connected: !!list, cut };
}

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease, box-shadow 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };
const sub = (p: HubProject) => (p.count ? `${p.what} · ${p.count} models` : p.what);
/** The New key's decoration: a turning rainbow rim (a transform on a masked wedge, never a repainted gradient). */
const RIM = "conic-gradient(from 0deg, #ff5fd2, #ffcf3a, #7dff8a, #38d6ff, #b28cff, #ff5fd2)";

function NewRim({ radius }: { radius: number | string }) {
  return (
    <span aria-hidden style={{ position: "absolute", inset: -1, borderRadius: radius, padding: 2, overflow: "hidden", WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)", WebkitMaskComposite: "xor", maskComposite: "exclude", pointerEvents: "none" }}>
      <span data-hub-new-rim="" style={{ position: "absolute", left: "50%", top: "50%", width: "300%", aspectRatio: "1", translate: "-50% -50%", background: RIM, animation: "hub-spin 6s linear infinite" }} />
    </span>
  );
}

/* ---- one project, drawn per take; every project the same size in a take ---- */

function Card({ p }: { p: HubProject }) {
  return (
    <button type="button" data-hub-project={p.id} data-what={p.what} title={p.hint} onClick={() => openProject(p)} {...down}
      style={{ ...press, width: 176, height: 118, flex: "none", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "14px 14px 12px", borderRadius: 14, border: `1px solid ${EDGE}`, boxShadow: `inset 0 3px 0 ${p.colour}, 0 0 18px ${p.colour}18`, background: "rgba(10,8,26,0.5)", color: INK, textAlign: "left" }}>
      {p.icon === "lantern" ? <LanternFace size={46} /> : <span style={{ color: p.colour, display: "grid" }}><Pic name={p.icon} size={28} /></span>}
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: `800 15px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{sub(p)}</span>
      </span>
    </button>
  );
}
function NewCard({ w, h }: { w?: number; h: number }) {
  const open = useProjectsTier((s) => s.newOpen);
  return (
    <button type="button" data-hub-new="" aria-expanded={open} title="Make something new" onClick={toggleNew} {...down}
      style={{ ...press, position: "relative", width: w ?? "auto", height: h, flex: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, border: "none", background: "radial-gradient(circle at 50% 40%, rgba(255,207,106,0.18), rgba(10,8,26,0.55) 70%)", color: INK }}>
      <NewRim radius={14} />
      <span style={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 19, background: "#ffcf6a", color: "#140b02" }}><Plus size={22} strokeWidth={3} /></span>
      <span style={{ font: `800 15px ${SANS}` }}>New</span>
    </button>
  );
}

/* P1 · Shelf: one row of equal cards, New at the end. */
function TakeP1({ list }: { list: HubProject[] }) {
  return <div className="no-bars" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>{list.map((p) => <Card key={p.id} p={p} />)}<NewCard w={176} h={118} /></div>;
}

/* P2 · Rings (🏠 HOMEHUB5, J 10-11 Dec: "act the same as our chat ring make each ring a project"): New in the middle,
   one ring per project round it, the biggest outermost, six of its models (one per family) walking round each in 3D,
   its presentation model first (rings/ProjectRings.tsx, rings/ringPlan.ts). */
function useRingProjects(list: HubProject[]): RingProject[] {
  const floats = useFloatModels((s) => s.models);
  const opened = useHomeMarks((s) => s.opened);
  const { list: helper } = useHelperProjects();
  return React.useMemo(() => {
    const newest = [...floats].reverse();
    const made = list.map((p) => {
      const [kind, id] = [p.id.slice(0, p.id.indexOf(":")), p.id.slice(p.id.indexOf(":") + 1)];
      const mod = kind === "mod" ? helper?.projects.find((m) => m.id === id) ?? null : null;
      const lib = mod ? modLibrary(mod.groups).models.map((m) => ({ id: m.id, name: m.name, at: m.at, cover: m.cover, files: [...(m.cover ? [m.cover] : []), ...m.anims.flatMap((a) => a.files)] })) : null;
      const models = ringModels(p.id, newest, lib, (path) => modelUrl(id, path), p.id === "ui:builder");
      /* J, 11 Dec: "each model individually in the sandbox with the animation map so i can see all of its information in one panel". */
      const onModel = (m: RingModel) => {
        markOpened(p.id);
        if (m.from === "float" && m.floatId) return leaveHome(() => focusFloating(m.floatId!));
        if (m.path && mod) {
          const all = lib?.flatMap((x) => x.files) ?? [];
          const fileOf = (path: string) => all.find((f) => f.path === path) ?? { name: m.name, path, ext: "glb" as const, at: m.at };
          setMapModels([{ id: m.modelId ?? `model:${m.name}`, name: m.name, url: m.url }, ...models.filter((x) => x.key !== m.key && x.from === "file").map((x) => ({ id: x.modelId ?? `model:${x.name}`, name: x.name, url: x.url }))]);
          usePanels.getState().load();
          /* 🔨 ANVIL (J, 11 Dec: "tried opening the gun from the home rings and this is what i get": the Webshooters' map): an item opens on its anvil, with no map over it. */
          usePanels.getState().setWide(onAnvil(m.name, m.url) ? null : "animmap");
          openInView(id, mod.name, fileOf(m.path), (m.set ?? [m.path]).map(fileOf));
        }
      };
      const mark = <span style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 17, color: p.colour, background: "rgba(10,8,26,0.85)", border: `1px solid ${p.colour}88` }}><Pic name={p.icon === "lantern" ? "lantern" : p.icon} size={17} /></span>;
      const ring: RingProject & { size: number } = { id: p.id, name: p.name, colour: p.colour, models, mark, title: `${p.what} · ${p.hint}`, isNew: isNewProject(p.id, opened), onOpen: () => openProject(p), onModel,
        size: p.id === "mod:lanterns" ? Number.MAX_SAFE_INTEGER : (p.count ?? 0) + models.length / 100 };
      return ring;
    });
    return ringOrder(made);
  }, [list, floats, helper, opened]);
}

function TakeP2({ list }: { list: HubProject[] }) {
  const rings = useRingProjects(list);
  const pruning = useHomeMarks((s) => s.pruning);
  /* J, 11 Dec: "make the new button in the middle smaller and more basic". */
  const sun = (
    <button type="button" data-hub-new="" title="Make something new" onClick={toggleNew} {...down}
      style={{ ...press, width: 58, height: 58, borderRadius: 29, border: "1.5px solid #ffcf6a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, background: "rgba(10,8,26,0.85)", color: "#ffcf6a" }}>
      <Plus size={18} strokeWidth={2.5} /><span style={{ font: `700 10.5px ${SANS}` }}>New</span>
    </button>
  );
  return <ProjectRings rings={rings} sun={sun} pruning={pruning} onPrune={prune} />;
}

/* P3 · Big tiles: a grid of wide equal tiles with room for what each holds; New is the first tile. */
function TakeP3({ list }: { list: HubProject[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
      <NewCard h={92} />
      {list.map((p) => (
        <button key={p.id} type="button" data-hub-project={p.id} data-what={p.what} title={p.hint} onClick={() => openProject(p)} {...down}
          style={{ ...press, height: 92, display: "flex", alignItems: "center", gap: 14, padding: "0 16px", borderRadius: 14, border: `1px solid ${EDGE}`, boxShadow: `inset 4px 0 0 ${p.colour}`, background: "rgba(10,8,26,0.5)", color: INK, textAlign: "left" }}>
          {p.icon === "lantern" ? <LanternFace size={52} /> : <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, flex: "none", borderRadius: 12, color: p.colour, background: `${p.colour}1c` }}><Pic name={p.icon} size={28} /></span>}
          <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <span style={{ font: `800 16px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</span>
            <span style={{ color: DIM, font: `500 11.5px ${SANS}` }}>{sub(p)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/* P4 · Dock: round keys in one strip, name under each, New first; the least height, Home's kinds stay in view. */
function TakeP4({ list }: { list: HubProject[] }) {
  return (
    <div className="no-bars" style={{ display: "flex", gap: 18, alignItems: "flex-start", overflowX: "auto", padding: "4px 2px" }}>
      <button type="button" data-hub-new="" title="Make something new" onClick={toggleNew} {...down}
        style={{ ...press, width: 84, flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, border: "none", background: "transparent", color: INK, padding: 0 }}>
        <span style={{ position: "relative", display: "grid", placeItems: "center", width: 64, height: 64, borderRadius: 32, background: "radial-gradient(circle, rgba(255,207,106,0.3), rgba(10,8,26,0.7) 70%)", color: "#ffcf6a" }}><NewRim radius={32} /><Plus size={28} strokeWidth={3} /></span>
        <span style={{ font: `800 12px ${SANS}` }}>New</span>
      </button>
      {list.map((p) => (
        <button key={p.id} type="button" data-hub-project={p.id} data-what={p.what} title={`${p.what} · ${p.hint}`} onClick={() => openProject(p)} {...down}
          style={{ ...press, width: 84, height: 118, flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, border: "none", background: "transparent", color: INK, padding: 0 }}>
          {p.icon === "lantern" ? <LanternFace size={64} /> : <span style={{ display: "grid", placeItems: "center", width: 64, height: 64, borderRadius: 32, color: p.colour, border: `1px solid ${p.colour}99`, background: "rgba(10,8,26,0.6)", boxShadow: `0 0 14px ${p.colour}33` }}><Pic name={p.icon} size={28} /></span>}
          <span style={{ font: `700 12px ${SANS}`, maxWidth: 84, textAlign: "center", lineHeight: 1.2 }}>{p.name}</span>
          <span style={{ color: DIM, font: `500 10.5px ${SANS}`, marginTop: -3 }}>{p.what}</span>
        </button>
      ))}
    </div>
  );
}

/* ---- New: what can be made; J named the first seven, the rest are the ones he felt were missing ---- */

function NewSheet() {
  const go = (o: NewOption) => (o.id === "mob" ? openMobMaker() : ask(o.start)());
  return (
    <div data-hub-new-sheet="" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.55)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ color: INK, font: `800 15px ${SANS}` }}>Make something new</span>
        <button type="button" aria-label="Close" onClick={toggleNew} style={{ ...press, marginLeft: "auto", width: 26, height: 26, borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, display: "grid", placeItems: "center" }}><X size={14} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
        {NEW_OPTIONS.map((o) => (
          <button key={o.id} type="button" data-hub-new-option={o.id} data-asked={o.asked ? "" : undefined} title={o.hint} onClick={() => go(o)} {...down}
            style={{ ...press, display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 11, border: `1px solid ${o.colour}66`, background: "rgba(8,6,20,0.55)", color: INK, textAlign: "left" }}>
            <span style={{ color: o.colour, display: "grid", flex: "none" }}><Pic name={o.icon} size={22} /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span style={{ font: `700 13.5px ${SANS}` }}>{o.label}{o.asked ? null : <span title="One you felt was missing" style={{ marginLeft: 6, color: "#ffcf6a", font: `800 10px ${SANS}` }}>NEW</span>}</span>
              <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The tier at the top of Home: My projects in the take J has on, the four take keys, and New's sheet when open. */
export function ProjectsTier() {
  const take = useProjectsTier((s) => s.take);
  const newOpen = useProjectsTier((s) => s.newOpen);
  const mobOpen = useMobMaker((s) => s.open);
  const { list, connected, cut } = useMyProjects();
  const pruning = useHomeMarks((s) => s.pruning);
  const body: Record<ProjectTake, React.ReactNode> = { P1: <TakeP1 list={list} />, P2: <TakeP2 list={list} />, P3: <TakeP3 list={list} />, P4: <TakeP4 list={list} /> };
  return (
    <section data-hub-projects="" data-take={take} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "16px 36px 6px" }}>
      <style>{"@keyframes hub-spin{to{rotate:360deg}}"}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 10, paddingRight: 190 }}>
        <span style={{ color: DIM, font: `700 11px ${SANS}`, letterSpacing: 1.2, textTransform: "uppercase" }}>My projects</span>
        <span data-hub-takes="" style={{ display: "flex", gap: 4 }}>
          {PROJECT_TAKES.map((t) => (
            <button key={t} type="button" data-hub-take={t} aria-pressed={t === take} title={`Projects take ${t}`} onClick={() => setProjectTake(t)} {...down}
              style={{ ...press, minWidth: 28, height: 22, borderRadius: 6, border: `1px solid ${t === take ? "#ffcf6a" : EDGE}`, background: "transparent", color: t === take ? "#ffcf6a" : DIM, font: `800 11px ${SANS}` }}>{t}</button>
          ))}
        </span>
        {take === "P2" ? (
          <button type="button" data-hub-prune-key="" aria-pressed={pruning} title={pruning ? "Done cutting" : "Prune: cut rings (projects) off Home; Put back brings them again"} onClick={togglePruning} {...down}
            style={{ ...press, display: "inline-flex", alignItems: "center", gap: 5, height: 22, padding: "0 8px", borderRadius: 6, border: `1px solid ${pruning ? "#ff6b6b" : EDGE}`, background: pruning ? "rgba(255,107,107,0.12)" : "transparent", color: pruning ? "#ff8a8a" : DIM, font: `700 11px ${SANS}` }}>
            <Scissors size={12} />{pruning ? "Done" : "Prune"}
          </button>
        ) : null}
        {cut.length ? (
          <span data-hub-cut={cut.length} style={{ display: "inline-flex", alignItems: "center", gap: 6, color: DIM, font: `600 11px ${SANS}` }}>
            {cut.length} cut
            <button type="button" data-hub-put-back="" title={`Put back ${cut.map((p) => p.name).join(", ")}`} onClick={() => putBack()} {...down}
              style={{ ...press, height: 22, padding: "0 8px", borderRadius: 6, border: `1px solid ${EDGE}`, background: "transparent", color: INK, font: `700 11px ${SANS}` }}>Put back</button>
          </span>
        ) : null}
      </div>
      {connected ? null : <HelperConnect width="100%" height={64} wide />}
      {body[take]}
      {newOpen ? <NewSheet /> : null}
      {mobOpen ? <OpenInSandbox id="mob" onOpened={() => openMobMaker(false)} style={{ padding: "4px 0" }} /> : null}
      {mobOpen ? <MobConsole /> : null}
    </section>
  );
}

if (typeof window !== "undefined") {
  (window as unknown as { __hub?: unknown }).__hub = {
    take: setProjectTake,
    newOpen: (on: boolean) => useProjectsTier.setState({ newOpen: on }),
    state: () => ({ ...useProjectsTier.getState(), projects: [...document.querySelectorAll("[data-hub-project]")].map((e) => e.getAttribute("data-hub-project")) }),
  };
}
