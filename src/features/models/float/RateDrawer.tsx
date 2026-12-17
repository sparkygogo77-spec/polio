"use client";
/**
 * 🗂 RATEDRAWER (J, 17 Dec 2026, on the gun round: "lets make all of this here a one one right side top panel that slides
 * out and pushes everything over to rate and folds back to the model/round cycler or version cycler by most recent,
 * prune old version"; and on the sandbox: "in this view i should be shown my differences in updates in floating boxes
 * off o the sides that slsect and highlight when i click on boxes and show whats new on the model").
 *
 *   RateDrawer    the model view's right edge. Folded, a thin column: the versions of this take, newest first (the last
 *                 5; older ones one press away, never deleted). Open, it slides out and the model view steps over for it
 *                 (no overlay): the take's rating (1 to 10, Pick, Bad, Try again, words) and the versions with their scores.
 *   ChangeBoxes   what is new on this take, one floating box each beside the model; a press lights the part it names
 *                 on the model and says which part that is; a second press puts it out.
 * Rules (no React): drawerRules.ts.
 */
import * as React from "react";
import * as THREE from "three";
import { ChevronRight, Sparkles, Star } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { useDrafts } from "@/features/verdict/drafts";
import { scoreColour } from "@/features/verdict/verdictRules";
import { TakeVerdict } from "@/features/hub/BehaviourPane";
import type { ModelStage } from "../viewer";
import { changesOf, findTake, partsFor, shownVersions, versionsOf, type DrawerRound, type Version } from "./drawerRules";

export const DRAWER_FOLDED = 56;
export const DRAWER_OPEN = 300;
const KEY = "polio.ratedrawer.open";
const GLASS = "linear-gradient(180deg, rgba(16,14,34,.92) 0%, rgba(10,9,24,.95) 100%)";
const CARD_BG = "rgba(255,255,255,.045)";
const EDGE = "rgba(190,200,255,.18)";
const INK = "#f3eeff";
const DIM = "#a9b6c8";

/** Open or folded, kept across visits. */
export function useDrawerOpen(): [boolean, (on: boolean) => void] {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { try { setOpen(localStorage.getItem(KEY) === "1"); } catch {} }, []);
  const set = React.useCallback((on: boolean) => { setOpen(on); try { localStorage.setItem(KEY, on ? "1" : "0"); } catch {} }, []);
  return [open, set];
}

/** This take's versions, newest first, from the Helper's rounds. */
function useVersions(name: string): Version[] {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  return React.useMemo(() => versionsOf((rounds ?? []) as unknown as DrawerRound[], name, (o) => modelTake(o, HELPER_ORIGIN)), [rounds, name]);
}

/** The score J gave a version (a draft not sent yet counts), or undefined. */
function useScores(): (v: Version) => number | undefined {
  const went = useVerdicts((s) => s.all), draft = useDrafts((s) => s.all);
  return React.useCallback((v: Version) => draft[v.round]?.[v.key]?.score ?? went[v.round]?.[v.key]?.score, [went, draft]);
}

export function RateDrawer({ name, open, setOpen, onVersion }: { name: string; open: boolean; setOpen: (on: boolean) => void; onVersion: (v: Version) => void }) {
  const cleanName = React.useMemo(() => name.replace(/\s+sandbox$/i, "").trim(), [name]);
  const all = useVersions(cleanName);
  const [older, setOlder] = React.useState(false);
  const { shown, hidden } = shownVersions(all, older);
  const scoreOf = useScores();
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation(), onWheel: (e: React.WheelEvent) => e.stopPropagation() };
  const chip = (v: Version) => {
    const sc = scoreOf(v);
    return (
      <button key={`${v.round}:${v.key}`} type="button" data-rate-drawer-version={`${v.round}:${v.key}`} aria-current={v.current ? "true" : undefined}
        title={`${v.title}: ${v.label}${sc ? ` · ${sc}/10` : " · not rated"}${v.current ? " (in view)" : " · press to see it"}`}
        onClick={() => { if (!v.current) onVersion(v); }}
        className="tactile flex w-full shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold transition-colors"
        style={{ height: 32, color: INK, background: v.current ? "rgba(128,112,255,.28)" : "rgba(255,255,255,.06)", border: `1.5px solid ${sc ? scoreColour(sc) : v.current ? "rgba(190,175,255,.78)" : "rgba(255,255,255,.16)"}` }}>
        <span className="truncate px-0.5">{sc ? sc : v.label.slice(0, 3)}</span>
      </button>
    );
  };
  if (!open) return (
    <aside data-rate-drawer="folded" aria-label="Versions, newest first; press Rate to open" className="absolute inset-y-0 right-0 flex flex-col items-stretch gap-1.5 overflow-y-auto"
      style={{ width: DRAWER_FOLDED, padding: "8px 6px", background: GLASS, backdropFilter: "blur(14px)", borderLeft: `1px solid ${EDGE}`, boxShadow: "-8px 0 24px rgba(0,0,0,.35)", transition: "width .18s ease", zIndex: 5 }} {...stop}>
      <button type="button" data-rate-drawer-open="" title="Rate this take (the panel slides out; the model steps over)" aria-label="Open the rate panel"
        onClick={() => setOpen(true)} className="tactile flex shrink-0 flex-col items-center justify-center rounded-lg" style={{ height: 42, color: "#ffd166", background: "rgba(255,209,102,.14)", border: "1px solid rgba(255,209,102,.52)" }}>
        <Star className="size-4" fill="currentColor" /><span className="text-[10px] font-bold">Rate</span>
      </button>
      {shown.map(chip)}
      {hidden ? <button type="button" data-rate-drawer-older={hidden} title={`${hidden} older versions (kept, not shown)`} onClick={() => { setOlder(true); setOpen(true); }}
        className="tactile shrink-0 rounded-lg text-[10.5px] font-bold" style={{ height: 26, color: DIM, background: "transparent", border: `1px dashed ${EDGE}` }}>+{hidden}</button> : null}
    </aside>
  );
  const currentVersion = all.find((v) => v.current);
  const currentScore = currentVersion ? scoreOf(currentVersion) : undefined;
  return (
    <aside data-rate-drawer="open" aria-label="Rate this take" className="absolute inset-y-0 right-0 flex flex-col gap-2.5 overflow-y-auto"
      style={{ width: DRAWER_OPEN, padding: 12, background: GLASS, backdropFilter: "blur(14px)", borderLeft: `1px solid ${EDGE}`, boxShadow: "-12px 0 32px rgba(0,0,0,.45)", color: INK, font: "500 12px Inter, system-ui, sans-serif", transition: "width .18s ease", zIndex: 5 }} {...stop}>
      <header className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
        <Star className="size-4 shrink-0" style={{ color: "#ffd166" }} fill="currentColor" />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[13px] leading-tight" title={cleanName}>{cleanName}</b>
          {currentVersion ? <span className="block truncate text-[10.5px]" style={{ color: DIM }}>{currentVersion.round} · {currentVersion.label}</span> : null}
        </div>
        {currentScore ? <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold" style={{ color: "#0b0616", background: scoreColour(currentScore) }}>{currentScore}/10</span> : null}
        <button type="button" data-rate-drawer-fold="" aria-label="Fold the rate panel back to the versions" title="Fold back to the versions"
          onClick={() => setOpen(false)} className="tactile inline-flex size-7 shrink-0 items-center justify-center rounded-lg hover:bg-white/10" style={{ border: "1px solid rgba(255,255,255,.12)" }}><ChevronRight className="size-4" /></button>
      </header>
      <div className="rounded-xl p-2.5" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
        <TakeVerdict name={cleanName} />
      </div>
      {all.length ? (
        <section data-rate-drawer-versions={all.length} className="flex flex-col gap-1.5 rounded-xl p-2.5" style={{ background: CARD_BG, border: `1px solid ${EDGE}` }}>
          <div className="flex items-center justify-between">
            <b className="text-[11px] uppercase tracking-wide" style={{ color: DIM }}>Versions ({all.length})</b>
            <span className="text-[10px]" style={{ color: DIM }}>newest first</span>
          </div>
          {shown.map((v) => {
            const sc = scoreOf(v);
            return (
              <button key={`${v.round}:${v.key}`} type="button" data-rate-drawer-row={`${v.round}:${v.key}`} aria-current={v.current ? "true" : undefined}
                onClick={() => { if (!v.current) onVersion(v); }} title={v.current ? "In view" : "Press to see it here"}
                className="tactile flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors"
                style={{ minHeight: 34, background: v.current ? "rgba(128,112,255,.24)" : "rgba(255,255,255,.04)", border: `1px solid ${v.current ? "rgba(190,175,255,.65)" : "rgba(255,255,255,.1)"}` }}>
                <b className="shrink-0 text-[12px]">{v.label}</b>
                <span className="min-w-0 flex-1 truncate text-[11px]" style={{ color: DIM }}>{v.title}</span>
                <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold" style={{ color: sc ? "#10081c" : DIM, background: sc ? scoreColour(sc) : "rgba(255,255,255,.06)" }}>{sc ? `${sc}/10` : "—"}</span>
              </button>
            );
          })}
          {hidden ? <button type="button" data-rate-drawer-older={hidden} onClick={() => setOlder(true)} className="tactile mt-0.5 rounded-lg text-[11px]" style={{ height: 28, color: DIM, border: `1px dashed ${EDGE}` }}>Show {hidden} older (kept, not shown)</button> : null}
          {older && all.length > 5 ? <button type="button" data-rate-drawer-prune="" onClick={() => setOlder(false)} className="tactile mt-0.5 rounded-lg text-[11px]" style={{ height: 28, color: DIM, border: `1px dashed ${EDGE}` }}>Hide the older ones</button> : null}
        </section>
      ) : (
        <section className="rounded-xl p-2.5 text-[11.5px] leading-relaxed" style={{ background: CARD_BG, border: `1px dashed ${EDGE}`, color: DIM }}>
          <b className="block text-[11px] uppercase tracking-wide" style={{ color: INK }}>No prior round versions</b>
          Rate 1–10 above or use <span style={{ color: "#9fd8ff" }}>Why</span> to ask for another iteration.
        </section>
      )}
    </aside>
  );
}

/** The meshes of the model, each with its name and its parents' names (a glTF mesh is often "Mesh_12" under "barrel"). */
function meshNames(st: ModelStage): { mesh: THREE.Mesh; name: string }[] {
  return st.meshes().map((mesh) => {
    const bits: string[] = [];
    for (let o: THREE.Object3D | null = mesh; o && bits.length < 4; o = o.parent) if (o.name) bits.push(o.name);
    return { mesh, name: bits.join(" ") };
  });
}

/** Lights every mesh in `list` with one orange box round them all. */
function light(st: ModelStage, list: THREE.Mesh[]) {
  if (list.length === 1) { st.mark(list[0]!); return; }
  st.clearMark();
  const box = new THREE.Box3();
  for (const m of list) box.expandByObject(m);
  const helper = new THREE.Box3Helper(box, 0xffa23a);
  st.scene.add(helper);
  (st as unknown as { marker: THREE.Object3D | null }).marker = helper;
  st.dirty = true;
}

export function ChangeBoxes({ name, stage, left, top }: { name: string; stage: () => ModelStage | null; left: number; top: number }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const changes = React.useMemo(() => { const hit = findTake((rounds ?? []) as unknown as DrawerRound[], name); return changesOf(hit?.round, hit?.option); }, [rounds, name]);
  const [on, setOn] = React.useState<number | null>(null);
  const [lit, setLit] = React.useState("");
  React.useEffect(() => { setOn(null); setLit(""); }, [name]);
  React.useEffect(() => () => { stage()?.clearMark(); }, [stage]);
  if (!changes.length) return null;
  const press = (i: number) => {
    const st = stage();
    if (on === i) { setOn(null); setLit(""); st?.clearMark(); return; }
    setOn(i);
    if (!st) { setLit(""); return; }
    const named = meshNames(st), c = changes[i]!;
    const best = new Set(partsFor(c.says, named.map((x) => x.name)));
    const list = named.filter((x) => best.has(x.name)).map((x) => x.mesh);
    if (list.length) { light(st, list); setLit(named.find((x) => x.mesh === list[0])!.name.split(" ")[0]!); return; }
    /* The words name no part: the box's place on the take's picture, when the chat gave one, read on the model. */
    if (c.box) {
      const r = st.renderer.domElement.getBoundingClientRect(), hit = st.pick(r.left + (c.box[0] + c.box[2] / 2) * r.width, r.top + (c.box[1] + c.box[3] / 2) * r.height);
      if (hit) { st.mark(hit.mesh); setLit(hit.name); return; }
    }
    st.clearMark(); setLit("");
  };
  return (
    <div data-change-boxes={changes.length} aria-label="What is new on this take" className="absolute flex flex-col gap-1.5 overflow-y-auto"
      style={{ left, top, width: 210, maxHeight: `calc(100% - ${top + 120}px)`, zIndex: 4 }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <b className="flex items-center gap-1 text-[11px] uppercase tracking-wide" style={{ color: "#ffd166", textShadow: "0 1px 2px #000" }}><Sparkles className="size-3.5" />New on this take</b>
      {changes.map((c, i) => (
        <button key={i} type="button" data-change-box={i} aria-pressed={on === i} onClick={() => press(i)}
          title={on === i ? "Press again to put the light out" : "Press to light this on the model"}
          className="tactile rounded-lg px-2.5 py-1.5 text-left text-[12px] leading-snug"
          style={{ color: INK, background: on === i ? "rgba(255,162,58,.24)" : "rgba(12,8,24,.86)", border: `1.5px solid ${on === i ? "#ffa23a" : EDGE}`, boxShadow: on === i ? "0 0 0 2px rgba(255,162,58,.35)" : "0 2px 6px rgba(0,0,0,.35)" }}>
          {c.says}
          {on === i ? <span data-change-lit={lit} className="mt-1 block text-[11px] font-semibold" style={{ color: lit ? "#ffb866" : DIM }}>{lit ? `Lit on the model: ${lit}` : "No part by that name on this model"}</span> : null}
        </button>
      ))}
    </div>
  );
}
