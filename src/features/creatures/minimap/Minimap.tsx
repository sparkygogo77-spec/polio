"use client";
/**
 * 🗺 MINIMAP (J, 3 Dec 00:21: "since this crab is on the board I get like a power structure of who is dominating the
 * area on a little minimap with the icons of the figures size accurate on the minimap with status outlines on the icon"):
 * a small map in the sandbox's corner. Each creature is its own picture, as big as it really is at the map's scale, ringed
 * in its status colour (the behaviour pane's); the ground under them is tinted by who rules it (`power.ts`), the strongest
 * wears a crown, and the top three are named with their share. A press on an icon opens that creature's pane. It also
 * 🗺 MAP2 (J, 6 Dec): the map now turns with your view (up is where you look, you are in the middle), covers the whole
 * generated world with its real blocks from above (`view.ts`), the ruler colours see-through over them, and each creature is
 * a silhouette icon (`icons.ts`, never under 18 px): no model, no round ring.
 * It also keeps the faint status rims on the models (`stage/outline.ts`) up to date, and holds their on/off switch.
 */
import * as React from "react";
import { ChevronDown, Map as MapIcon, Minus, Plus } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { minimapNow, outlineState, setOutlines, statusTint, stepOutlines, type MapWorld } from "@/features/models/stage/outline";
import { frameOf, nameWords, ranked, rulers, type Dot } from "./power";
import { frameOfRect, iconSide, matrixOf, project, viewOf, type View } from "./view";
import { pngOf, silhouette, type Icon } from "./icons";

/** 🧩 CPANELLEFT: where you stand on the map (the map now fills its box and stops at the world's edge, so you are not always in the middle). */
function youAt(v: View, cam: { x: number; z: number }): string { const [x, y] = project(v, cam.x, cam.z); return `translate(${Math.min(SIZE - 4, Math.max(4, x)).toFixed(2)} ${Math.min(SIZE - 4, Math.max(4, y)).toFixed(2)})`; }

const SIZE = 156, N = 32, INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
const KEY = "polio.minimap.v1";
const ZOOMS = [1, 2, 4];
type Saved = { open: boolean; rims: boolean; zoom: number };
function readSaved(): Saved { try { return { open: true, rims: true, zoom: 1, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>) }; } catch { return { open: true, rims: true, zoom: 1 }; } }
function save(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* fine */ } }

/** 🗺 MAP2: one silhouette icon per creature (cut from its model's own picture, kept once per file). */
function useIcons(urls: Record<string, string>): Record<string, Icon> {
  const [icons, setIcons] = React.useState<Record<string, Icon>>({});
  const key = Object.entries(urls).map(([k, v]) => k + "=" + v).join("|");
  React.useEffect(() => {
    let gone = false;
    for (const [id, url] of Object.entries(urls)) void silhouette(url).then((ic) => { if (!gone && ic) setIcons((p) => (p[id] === ic ? p : { ...p, [id]: ic })); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return icons;
}

/** The world's top-down picture, drawn once per ground (one pixel a block) and kept as a picture, not as an element. */
function useGround(world: MapWorld | null): string | null {
  const [pic, setPic] = React.useState<{ key: string; src: string } | null>(null);
  const key = world?.key ?? "";
  React.useEffect(() => {
    if (!world) return;
    let gone = false;
    const t = window.setTimeout(() => {
      const { w, h, data } = world.paint(), src = pngOf(w, h, data);
      if (!gone && src) setPic({ key, src });
    }, 0);
    return () => { gone = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return pic && pic.key === key ? pic.src : null;
}

export function Minimap({ stage, urls, onPick, style, side }: { stage: () => ModelStage | null; urls: Record<string, string>; onPick?: (id: string) => void; style?: React.CSSProperties; side?: number }) {
  /* 🧊 ONESANDBOX: the map drawn `side` px across (its own units stay SIZE, so it only scales). */
  const px = Math.max(SIZE, Math.round(side ?? SIZE));
  const [saved, setSaved] = React.useState<Saved>(() => readSaved());
  const [now, setNow] = React.useState<ReturnType<typeof minimapNow>>(null);
  const icons = useIcons(urls);
  const ground = useGround(now?.world ?? null);
  const uid = React.useId().replace(/:/g, "");
  const nowRef = React.useRef(now);
  nowRef.current = now;
  const worldG = React.useRef<SVGGElement | null>(null);
  const dotG = React.useRef<Map<string, { icon: SVGGElement | null; crown: SVGTextElement | null }>>(new Map());
  const northRef = React.useRef<SVGTextElement | null>(null);
  const youRef = React.useRef<SVGGElement | null>(null);
  const viewRef = React.useRef<View | null>(null);
  React.useEffect(() => {
    const st = stage();
    if (st) setOutlines(st, saved.rims);
  }, [stage, saved.rims]);
  React.useEffect(() => {
    let alive = true, lastKey = "";
    const step = () => {
      if (!alive) return;
      const st = stage();
      /* 🧹 SANDFIX: the map is drawn again only when its numbers changed (a paused sandbox re-drew the whole svg four times a second). */
      if (st) {
        stepOutlines(st);
        const n = minimapNow(st), k = JSON.stringify({ ...n, cam: null, world: n?.world?.key });
        if (n && k !== lastKey) { lastKey = k; setNow(n); }
      }
    };
    step();
    const t = window.setInterval(step, 250);
    return () => { alive = false; window.clearInterval(t); };
  }, [stage]);
  /* 🗺 MAP2: each frame the map turns with the camera (your view is always up, you are in the middle). Only attributes are set here, no React render. */
  React.useEffect(() => {
    let raf = 0, last = "";
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const st = stage(), n = nowRef.current;
      if (!st || !n || !saved.open) return;
      const c = st.camera.position, t = st.controls.target, cam = { x: c.x, z: c.z, tx: t.x, tz: t.z };
      const rect = n.world?.rect ?? (() => { const f = frameOf(n.dots), h = f.span / 2; return { x0: f.cx - h, z0: f.cz - h, x1: f.cx + h, z1: f.cz + h }; })();
      const v = viewOf(rect, cam, SIZE, saved.zoom);
      viewRef.current = v;
      const k = `${c.x.toFixed(2)}|${c.z.toFixed(2)}|${v.x.toFixed(2)}|${v.z.toFixed(2)}|${v.heading.toFixed(4)}|${v.k.toFixed(5)}|${n.dots.map((d) => d.x.toFixed(2) + d.z.toFixed(2)).join()}`;
      if (k === last) return;
      last = k;
      worldG.current?.setAttribute("transform", matrixOf(v));
      youRef.current?.setAttribute("transform", youAt(v, cam));
      for (const d of n.dots) {
        const el = dotG.current.get(d.id);
        if (!el) continue;
        const [sx, sy] = project(v, d.x, d.z), side = iconSide(v, d.r);
        el.icon?.setAttribute("transform", `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${side.toFixed(2)})`);
        el.crown?.setAttribute("transform", `translate(${sx.toFixed(2)} ${(sy - side / 2 - 2).toFixed(2)})`);
      }
      const [nx, ny] = project(v, v.x, v.z - 1e4);
      const a = Math.atan2(ny - SIZE / 2, nx - SIZE / 2), rr = SIZE / 2 - 7;
      northRef.current?.setAttribute("transform", `translate(${(SIZE / 2 + Math.cos(a) * rr).toFixed(1)} ${(SIZE / 2 + Math.sin(a) * rr + 3).toFixed(1)})`);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stage, saved.open, saved.zoom]);
  /* For tests (tests/minimap-live.mjs): the rims on the models now, and the map's numbers. */
  React.useEffect(() => {
    const w = window as unknown as { __minimap?: unknown };
    w.__minimap = { rims: () => { const st = stage(); return st ? outlineState(st) : null; }, now: () => { const st = stage(); return st ? minimapNow(st) : null; }, view: () => viewRef.current };
    return () => { delete w.__minimap; };
  }, [stage]);
  const flip = (k: "open" | "rims") => setSaved((s) => { const v = { ...s, [k]: !s[k] }; save(v); return v; });
  const zoom = (dir: 1 | -1) => setSaved((s) => { const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(s.zoom) + dir)), v = { ...s, zoom: ZOOMS[i]! }; save(v); return v; });

  if (!now) return null;
  const dots = now.dots, rect = now.world?.rect ?? null, f = rect ? frameOfRect(rect) : frameOf(dots), { grid, share } = rulers(dots, f, N), top = ranked(dots, share);
  const king = top[0] && !top[0].dead && top[0].share > 0 ? top[0].id : null;
  const cell = f.span / N, x0 = f.cx - f.span / 2, z0 = f.cz - f.span / 2;
  const tintOf = (d: Dot) => statusTint({ mood: d.mood, hp: d.hp, maxHp: d.maxHp, dead: d.dead });
  const v0 = viewRef.current ?? viewOf(rect ?? { x0, z0, x1: x0 + f.span, z1: z0 + f.span }, now.cam, SIZE, saved.zoom);
  const hair = 1 / v0.k;
  const cam0 = now.cam;

  return (
    <aside data-minimap="" data-minimap-open={saved.open ? "" : undefined} data-minimap-king={king ?? ""} aria-label="Who rules the area" className="absolute flex flex-col gap-1 rounded-lg"
      style={{ padding: 6, width: saved.open ? px + 12 : undefined, background: "rgba(10,8,26,.78)", border: `1px solid ${EDGE}`, boxShadow: "0 0 10px rgba(127,212,255,.12)", color: INK, font: "500 10.5px Inter, system-ui, sans-serif", zIndex: 3, ...style }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <header className="flex items-center gap-1">
        <button type="button" data-minimap-fold="" aria-expanded={saved.open} title={saved.open ? "Fold the map" : "Who rules the area: open the map"} onClick={() => flip("open")}
          className="tactile inline-flex items-center gap-1" style={{ color: INK, background: "transparent", border: 0, padding: 0, font: "inherit", fontWeight: 700, cursor: "pointer" }}>
          <MapIcon className="size-3.5" />{saved.open ? "Who rules here" : null}{saved.open ? <ChevronDown className="size-3" /> : null}
        </button>
        {saved.open ? (
          <span className="ml-auto inline-flex items-center gap-0.5">
            <button type="button" data-minimap-zoom-out="" aria-label="Show more of the world" title="Show more of the world" disabled={saved.zoom === ZOOMS[0]} onClick={() => zoom(-1)} className="tactile rounded" style={{ height: 18, width: 18, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, opacity: saved.zoom === ZOOMS[0] ? 0.4 : 1, display: "grid", placeItems: "center" }}><Minus className="size-3" /></button>
            <button type="button" data-minimap-zoom-in="" aria-label="Closer in" title="Closer in (the whole world fits at the start)" disabled={saved.zoom === ZOOMS[ZOOMS.length - 1]} onClick={() => zoom(1)} className="tactile rounded" style={{ height: 18, width: 18, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, opacity: saved.zoom === ZOOMS[ZOOMS.length - 1] ? 0.4 : 1, display: "grid", placeItems: "center" }}><Plus className="size-3" /></button>
            <button type="button" data-minimap-rims="" aria-pressed={saved.rims} title="Faint status outlines on the models (their colour is their mood in the behaviour pane)" onClick={() => flip("rims")}
              className="tactile rounded px-1" style={{ height: 18, color: saved.rims ? "#04121c" : DIM, background: saved.rims ? "rgba(93,255,168,.8)" : "rgba(255,255,255,.06)", border: `1px solid ${saved.rims ? "rgba(93,255,168,.9)" : EDGE}`, font: "inherit", fontWeight: 700 }}>Outlines</button>
          </span>
        ) : null}
      </header>
      {saved.open ? <>
        <svg data-minimap-map="" data-minimap-up={v0.heading.toFixed(4)} width={px} height={px} data-minimap-side={px} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ display: "block", borderRadius: 6, background: "rgba(0,0,0,.35)", overflow: "hidden" }}>
          {/* The world, turned so the way you look is up: the real blocks from above, then who rules each patch over them. */}
          <g ref={worldG} data-minimap-world="" transform={matrixOf(v0)}>
            {rect && ground ? <image data-minimap-blocks="" href={ground} x={rect.x0} y={rect.z0} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} preserveAspectRatio="none" style={{ imageRendering: "pixelated" }} /> : null}
            <g data-minimap-ground="">
              {grid.map((k, i) => {
                if (k < 0) return null;
                const t = tintOf(dots[k]!);
                return t ? <rect key={i} x={x0 + (i % N) * cell} y={z0 + Math.floor(i / N) * cell} width={cell + 0.02} height={cell + 0.02} fill={t} opacity={0.34} /> : null;
              })}
              {grid.map((k, i) => {
                const x = x0 + (i % N) * cell, y = z0 + Math.floor(i / N) * cell, r = i % N < N - 1 ? grid[i + 1] : k, b = i + N < grid.length ? grid[i + N] : k;
                return <React.Fragment key={i}>
                  {r !== k ? <line x1={x + cell} y1={y} x2={x + cell} y2={y + cell} stroke="rgba(255,255,255,.55)" strokeWidth={hair} /> : null}
                  {b !== k ? <line x1={x} y1={y + cell} x2={x + cell} y2={y + cell} stroke="rgba(255,255,255,.55)" strokeWidth={hair} /> : null}
                </React.Fragment>;
              })}
            </g>
            {rect ? <rect x={rect.x0} y={rect.z0} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth={hair} /> : null}
          </g>
          <text ref={northRef} data-minimap-north="" textAnchor="middle" fontSize={9} fontWeight={700} fill="#ffd9a0" style={{ pointerEvents: "none" }}>N</text>
          {/* You, looking up: in the middle, except near the world's edge where the map stops (🧩 CPANELLEFT). */}
          <g ref={youRef} data-minimap-you="" transform={cam0 ? youAt(v0, cam0) : `translate(${SIZE / 2} ${SIZE / 2})`} style={{ pointerEvents: "none" }}>
            <path d="M 0 0 L -26 -40 A 48 48 0 0 1 26 -40 Z" fill="rgba(127,212,255,.16)" stroke="rgba(127,212,255,.55)" strokeWidth={0.8} />
            <path d="M 0 -5 L 4 4 L 0 2 L -4 4 Z" fill="#7fd4ff" stroke="#04121c" strokeWidth={0.8} />
          </g>
          {dots.map((d) => {
            const ic = icons[d.id], t = tintOf(d), [sx, sy] = project(v0, d.x, d.z), side = iconSide(v0, d.r), m = `${uid}-m-${d.id}`;
            const iw = ic ? (ic.w >= ic.h ? 1 : ic.w / ic.h) : 1, ih = ic ? (ic.h >= ic.w ? 1 : ic.h / ic.w) : 1;
            return (
              <g key={d.id} data-minimap-dot={d.id} data-mood={d.dead ? "dead" : d.mood} data-side={side.toFixed(1)} data-tint={t ?? ""} onClick={() => onPick?.(d.id)} style={{ cursor: onPick ? "pointer" : undefined, opacity: d.dead ? 0.45 : 1 }}>
                <title>{`${nameWords(d.name)}: ${d.dead ? "dead" : d.mood}, ${d.hp}/${d.maxHp} health, rules ${Math.round((share[d.id] ?? 0) * 100)}% of the map`}</title>
                <g ref={(el) => { const e = dotG.current.get(d.id) ?? { icon: null, crown: null }; e.icon = el; dotG.current.set(d.id, e); }} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${side.toFixed(2)})`}>
                  {ic ? <>
                    <defs><mask id={m} maskUnits="userSpaceOnUse" x={-0.5} y={-0.5} width={1} height={1}><image href={ic.src} x={-iw / 2} y={-ih / 2} width={iw} height={ih} /></mask></defs>
                    <g style={{ filter: "drop-shadow(0 0 1px rgba(10,8,26,.95)) drop-shadow(0 0 1px rgba(10,8,26,.95))" }}>
                      <rect x={-0.5} y={-0.5} width={1} height={1} fill={t ?? "#c8cfdc"} mask={`url(#${m})`} />
                    </g>
                  </> : <rect x={-0.28} y={-0.28} width={0.56} height={0.56} rx={0.1} fill={t ?? "#c8cfdc"} stroke="rgba(10,8,26,.9)" strokeWidth={0.06} />}
                </g>
                {d.id === king ? <text ref={(el) => { const e = dotG.current.get(d.id) ?? { icon: null, crown: null }; e.crown = el; dotG.current.set(d.id, e); }} data-minimap-crown="" transform={`translate(${sx.toFixed(2)} ${(sy - side / 2 - 2).toFixed(2)})`} textAnchor="middle" fontSize={10}>👑</text> : null}
              </g>
            );
          })}
        </svg>
        <ol data-minimap-rank="" className="m-0 flex list-none flex-col p-0" style={{ gap: 1 }}>
          {top.slice(0, 3).map((x) => {
            const d = dots.find((q) => q.id === x.id)!, t = tintOf(d);
            return (
              <li key={x.id} data-minimap-rank-row={x.id} className="flex items-center gap-1" style={{ color: x.dead ? DIM : INK }}>
                <span style={{ width: 7, height: 7, borderRadius: 7, flex: "none", border: `1.5px solid ${t ?? DIM}` }} />
                <span className="min-w-0 flex-1 truncate">{nameWords(x.name)}</span>
                <b style={{ fontVariantNumeric: "tabular-nums" }}>{x.dead ? "dead" : `${Math.round(x.share * 100)}%`}</b>
              </li>
            );
          })}
        </ol>
      </> : null}
    </aside>
  );
}
