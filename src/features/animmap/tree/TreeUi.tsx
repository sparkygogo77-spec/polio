"use client";
/**
 * 🌳 ANIMTREE: the one slim bar over the map in the world (nothing in the middle of the view), the names under the places,
 * and the rating up the right side. Keys: ← → along the branch, ↑ ↓ another branch at a fork, Enter plays it on.
 */
import * as React from "react";
import * as THREE from "three";
import { ChevronLeft, ChevronRight, Footprints, Hand, Map as MapIcon, Play, Square, X } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { modelUrl } from "@/features/agents/coordpanel/files/data";
import { RateRail } from "@/features/rounds/RateRail";
import { ACTIONS, flat } from "./actions";
import { nextOf, nodeOf, routeFrom, routeThrough, type ActionId } from "./treeRules";
import { closeTree, openTree, useTree } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", BG = "rgba(10,8,26,0.94)", LIT = "#46e6ff";
const FONT = "600 11.5px Inter, system-ui, sans-serif";
const key: React.CSSProperties = { height: 24, minWidth: 24, padding: "0 6px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, whiteSpace: "nowrap" };
const stop = { onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(), onPointerUp: (e: React.SyntheticEvent) => e.stopPropagation(), onWheel: (e: React.SyntheticEvent) => e.stopPropagation() };

export function ActionIcon({ id, size = 14 }: { id: ActionId; size?: number }) {
  const a = ACTIONS[id];
  return <svg data-action-icon={id} width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges" role="img" aria-label={a.name}><path d={flat(a)} fill={a.colour} /></svg>;
}

export function TreeUi({ stage, wrap, right, left }: { stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; right: number; left: number }) {
  const { tree, at, picks, playing } = useTree();
  const [, again] = React.useReducer((n: number) => n + 1, 0);
  const route = React.useMemo(() => (tree ? routeThrough(tree, at, picks) : []), [tree, at, picks]);
  const stand = stage()?.tree ?? null, plots = stand?.plots, node = tree ? nodeOf(tree, at) : null;

  /* the map stands up once the sandbox has its world, and goes when it is put away or the view shuts */
  React.useEffect(() => {
    if (!tree) return;
    const t = window.setInterval(() => {
      const st = stage(); if (!st?.world) return;
      window.clearInterval(t);
      const s = st.treeStand();
      s.onChange = again; s.onNear = (id) => useTree.setState({ at: id });
      s.onDone = () => { const u = useTree.getState(); if (!u.tree || !u.playing) return; const next = routeFrom(u.tree, u.at, u.picks)[1]; useTree.setState(next ? { at: next } : { playing: false }); };
      void s.open(tree, modelUrl("lanterns", tree.file));
    }, 150);
    return () => { window.clearInterval(t); stage()?.tree?.close(); };
  }, [tree, stage]);
  React.useEffect(() => { stand?.light(route); }, [stand, plots, route]);
  React.useEffect(() => { const s = stage()?.tree; if (!s?.tree || !at) return; if (s.at !== at) s.look(at); s.play(playing ? at : null); }, [at, playing, stage]);
  React.useEffect(() => () => closeTree(), []);

  const go = React.useCallback((id: string, from?: string) => useTree.setState((s) => ({ at: id, playing: false, picks: from ? { ...s.picks, [from]: id } : s.picks })), []);
  const live = React.useRef((_: string) => {});
  live.current = (k) => {
    if (!tree) return;
    const next = routeFrom(tree, at, picks)[1], was = route[route.indexOf(at) - 1];
    if (k === "ArrowRight" && next) go(next, at);
    if (k === "ArrowLeft" && was) go(was);
    if ((k === "ArrowUp" || k === "ArrowDown") && was) { const all = nextOf(tree, was); go(all[(all.indexOf(at) + (k === "ArrowUp" ? -1 : 1) + all.length) % all.length]!, was); }
    if (k === "Enter") useTree.setState({ playing: !playing });
  };
  React.useEffect(() => {
    if (!tree) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if ((t && (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName) || t.isContentEditable)) || e.altKey || e.ctrlKey || e.metaKey || stage()?.flyer?.on || !/^(Arrow|Enter$)/.test(e.key)) return;
      e.preventDefault(); e.stopImmediatePropagation(); live.current(e.key);
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [tree, stage]);
  /* tests read the map through this */
  React.useEffect(() => { const w = window as unknown as { __animtree?: unknown }; w.__animtree = { open: openTree, close: closeTree, state: () => stage()?.tree?.state() ?? null, now: () => useTree.getState() }; return () => { delete w.__animtree; }; }, [stage]);

  /* its own pixels: under the Play line, over the bars at the bottom */
  const [room, setRoom] = React.useState({ top: 8, bottom: 60, head: 40, right: 8, lab: 0 });
  const bar = React.useRef<HTMLDivElement>(null), tags = React.useRef(new Map<string, HTMLDivElement>());
  React.useEffect(() => {
    if (!tree) return;
    let raf = 0, n = 0; const v = new THREE.Vector3();
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const st = stage(), el = wrap.current?.getBoundingClientRect(); if (!st?.tree || !el) return;
      if (n++ % 20 === 0) {
        const box = (s: string) => { const b = wrap.current?.querySelector(s)?.getBoundingClientRect(); return b && b.width > 4 && b.height > 4 ? b : null; };
        const pane = box("[data-behaviour-pane]"), mode = box("[data-model-play-mode]"), feet = ["[data-model-board-foot]", "[data-play-hotbar]", "[data-anvil-bar]", "[data-model-board-markup]"].flatMap((s) => box(s) ?? []).filter((b) => b.top > el.top + el.height / 2);
        const next = { top: mode ? Math.round(mode.bottom - el.top + 5) : 8, bottom: Math.round(Math.max(50, ...feet.map((b) => el.bottom - b.top)) + 8), head: Math.round(bar.current?.offsetHeight ?? 36), right: pane ? Math.round(el.right - pane.left + 8) : 8, lab: box("[data-fplab-panel]") ? 10 : 0 };
        setRoom((r) => ((Object.keys(next) as (keyof typeof next)[]).some((k) => Math.abs(r[k] - next[k]) > 1) ? next : r));
      }
      for (const p of st.tree.plots) {
        const t = tags.current.get(p.node.id); if (!t) continue;
        v.copy(p.at).setY(p.at.y - 0.5).project(st.camera);
        const x = ((v.x + 1) / 2) * el.width, y = ((1 - v.y) / 2) * el.height, w = t.offsetWidth / 2, ok = v.z < 1 && x - w > left && x + w < el.width - room.right - 48 && y > room.top + room.head + 4 && y < el.height - room.bottom - 22;
        t.style.visibility = ok ? "visible" : "hidden"; if (ok) t.style.transform = `translate(${x}px,${y}px) translate(-50%,0)`;
      }
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [tree, stage, wrap, left, right, room]);

  if (!tree || !node) return null;
  const made = !!plots?.find((p) => p.node.id === at)?.mixer, prev = route[route.indexOf(at) - 1], waits = node.action && !made ? ACTIONS[node.action] : null;
  return (
    <div data-animtree={tree.id} data-at={at} data-playing={playing ? "1" : "0"} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5 }}>
      {tree.nodes.map((n) => (
        <div key={n.id} data-animtree-tag={n.id} ref={(e) => { if (e) tags.current.set(n.id, e); else tags.current.delete(n.id); }} style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", padding: "1px 7px", borderRadius: 8, font: "700 11px Inter, system-ui, sans-serif", whiteSpace: "nowrap", color: n.id === at ? "#04212a" : INK, background: n.id === at ? LIT : BG, border: `1px solid ${route.includes(n.id) ? LIT : EDGE}` }}>{n.label}</div>
      ))}
      <div style={{ position: "absolute", left, right, top: room.top, display: "flex", justifyContent: "center" }}>
        <div ref={bar} data-animtree-bar="" data-markup-pass="" {...stop} className="flex flex-wrap items-center justify-center" style={{ pointerEvents: "auto", gap: "4px 6px", maxWidth: "100%", padding: "4px 6px", borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, color: INK, font: FONT }}>
          <button type="button" data-animtree-whole="" title={`${tree.name}: the whole map`} style={{ ...key, background: "rgba(70,230,255,.16)" }} onClick={() => stand?.whole()}><MapIcon size={14} />{tree.name}</button>
          <button type="button" data-animtree-play="" aria-pressed={playing} aria-label={playing ? "Stop" : "Play this branch"} title={playing ? "Stop" : "Play this branch on to its ending (Enter)"} style={{ ...key, color: "#06210f", background: "#4ff08f", border: 0 }} onClick={() => useTree.setState({ playing: !playing })}>{playing ? <Square size={12} /> : <Play size={13} />}</button>
          <button type="button" data-animtree-back="" aria-label="Back along the branch" title="Back (←)" disabled={!prev} style={{ ...key, opacity: prev ? 1 : 0.35 }} onClick={() => live.current("ArrowLeft")}><ChevronLeft size={14} /></button>
          <span data-animtree-name="" title={waits ? `${node.says} Inside it: ${waits.inside.join(", ")}.` : node.says} className="inline-flex min-w-0 items-center" style={{ gap: 5 }}>{waits ? <ActionIcon id={waits.id} /> : null}<b>{node.label}</b><span className="truncate" style={{ color: DIM, maxWidth: 260 }}>{waits ? `${waits.name}: not made yet` : node.says}</span></span>
          {nextOf(tree, at).map((id) => { const n = nodeOf(tree, id)!, on = route.includes(id); return (
            <button key={id} type="button" data-animtree-next={id} aria-pressed={on} title={n.says} style={{ ...key, borderColor: on ? LIT : EDGE, background: on ? "rgba(70,230,255,.22)" : key.background }} onClick={() => go(id, at)}>{n.action ? <ActionIcon id={n.action} size={12} /> : null}{n.label}<ChevronRight size={12} /></button>); })}
          {node.kind === "hand" ? <button type="button" data-animtree-hand="" title="Take it in your hand: the First-person lab" style={{ ...key, background: "rgba(255,209,102,.25)" }} onClick={() => window.dispatchEvent(new Event("polio:hold"))}><Hand size={14} />Hold it</button> : null}
          <button type="button" data-animtree-walk="" title="Walk along it yourself (Esc frees the mouse, F lands)" style={key} onClick={() => wrap.current?.querySelector<HTMLButtonElement>("[data-model-game]")?.click()}><Footprints size={14} />Walk</button>
          {stand?.bad ? <span role="status" data-animtree-bad="" style={{ color: "#ffb35c" }} title={stand.bad}>The fight file did not open: is the Helper running?</span> : stand && !stand.loaded ? <span style={{ color: DIM }}>bringing the fights…</span> : null}
          <button type="button" data-animtree-close="" aria-label="Put the map away" title="Put the map away" style={key} onClick={closeTree}><X size={14} /></button>
        </div>
      </div>
      {made && !room.lab ? <RateRail key={node.id} question={`animtree:${tree.id}`} option={node.id} label={`${tree.name}: ${node.label}`} desc={node.says} kind="animation" style={{ zIndex: 6, top: room.top + room.head + 8, bottom: room.bottom, right: room.right, maxHeight: 360 }} /> : null}
    </div>
  );
}

/** A press on a place of the map goes to it. True while the map is out: the ground takes no pings. */
export function pressTree(st: ModelStage, x: number, y: number): boolean {
  if (!st.tree?.tree) return false;
  const id = st.tree.hit(st.rayAt(x, y));
  if (id) useTree.setState({ at: id, playing: false });
  return true;
}
