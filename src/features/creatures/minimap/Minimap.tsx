"use client";
/**
 * 🗺 MINIMAP (J, 3 Dec 00:21: "since this crab is on the board I get like a power structure of who is dominating the
 * area on a little minimap with the icons of the figures size accurate on the minimap with status outlines on the icon"):
 * a small map in the sandbox's corner. Each creature is its own picture, as big as it really is at the map's scale, ringed
 * in its status colour (the behaviour pane's); the ground under them is tinted by who rules it (`power.ts`), the strongest
 * wears a crown, and the top three are named with their share. A press on an icon opens that creature's pane. It also
 * keeps the faint status rims on the models (`stage/outline.ts`) up to date, and holds their on/off switch.
 */
import * as React from "react";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { minimapNow, outlineState, setOutlines, statusTint, stepOutlines } from "@/features/models/stage/outline";
import { poseTile } from "@/features/models/poseTile";
import { frameOf, iconRadius, nameWords, ranked, rulers, toMap, type Dot } from "./power";

const SIZE = 156, N = 24, INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
const KEY = "polio.minimap.v1";
type Saved = { open: boolean; rims: boolean };
function readSaved(): Saved { try { return { open: true, rims: true, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>) }; } catch { return { open: true, rims: true }; } }
function save(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* fine */ } }

function usePictures(urls: Record<string, string>): Record<string, string> {
  const [pics, setPics] = React.useState<Record<string, string>>({});
  const key = Object.entries(urls).map(([k, v]) => k + "=" + v).join("|");
  React.useEffect(() => {
    let gone = false;
    for (const [id, url] of Object.entries(urls)) void poseTile(url).then((src) => { if (!gone && src) setPics((p) => (p[id] === src ? p : { ...p, [id]: src })); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return pics;
}

export function Minimap({ stage, urls, onPick, style }: { stage: () => ModelStage | null; urls: Record<string, string>; onPick?: (id: string) => void; style?: React.CSSProperties }) {
  const [saved, setSaved] = React.useState<Saved>(() => readSaved());
  const [now, setNow] = React.useState<ReturnType<typeof minimapNow>>(null);
  const pics = usePictures(urls);
  const clip = React.useId().replace(/:/g, "");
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
      if (st) { stepOutlines(st); const n = minimapNow(st), k = JSON.stringify(n); if (k !== lastKey) { lastKey = k; setNow(n); } }
    };
    step();
    const t = window.setInterval(step, 250);
    return () => { alive = false; window.clearInterval(t); };
  }, [stage]);
  /* For tests (tests/minimap-live.mjs): the rims on the models now, and the map's numbers. */
  React.useEffect(() => {
    const w = window as unknown as { __minimap?: unknown };
    w.__minimap = { rims: () => { const st = stage(); return st ? outlineState(st) : null; }, now: () => { const st = stage(); return st ? minimapNow(st) : null; } };
    return () => { delete w.__minimap; };
  }, [stage]);
  const flip = (k: keyof Saved) => setSaved((s) => { const v = { ...s, [k]: !s[k] }; save(v); return v; });

  if (!now) return null;
  const dots = now.dots, f = frameOf(dots), { grid, share } = rulers(dots, f, N), top = ranked(dots, share);
  const king = top[0] && !top[0].dead && top[0].share > 0 ? top[0].id : null;
  const cell = SIZE / N;
  const tintOf = (d: Dot) => statusTint({ mood: d.mood, hp: d.hp, maxHp: d.maxHp, dead: d.dead });
  const [cx, cy] = toMap(f, SIZE, now.cam.x, now.cam.z);
  const look = Math.atan2(now.cam.tx - now.cam.x, now.cam.tz - now.cam.z);

  return (
    <aside data-minimap="" data-minimap-open={saved.open ? "" : undefined} data-minimap-king={king ?? ""} aria-label="Who rules the area" className="absolute flex flex-col gap-1 rounded-lg"
      style={{ padding: 6, width: saved.open ? SIZE + 12 : undefined, background: "rgba(10,8,26,.78)", border: `1px solid ${EDGE}`, boxShadow: "0 0 10px rgba(127,212,255,.12)", color: INK, font: "500 10.5px Inter, system-ui, sans-serif", zIndex: 3, ...style }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <header className="flex items-center gap-1">
        <button type="button" data-minimap-fold="" aria-expanded={saved.open} title={saved.open ? "Fold the map" : "Who rules the area: open the map"} onClick={() => flip("open")}
          className="tactile inline-flex items-center gap-1" style={{ color: INK, background: "transparent", border: 0, padding: 0, font: "inherit", fontWeight: 700, cursor: "pointer" }}>
          <MapIcon className="size-3.5" />{saved.open ? "Who rules here" : null}{saved.open ? <ChevronDown className="size-3" /> : null}
        </button>
        {saved.open ? (
          <button type="button" data-minimap-rims="" aria-pressed={saved.rims} title="Faint status outlines on the models (their colour is their mood in the behaviour pane)" onClick={() => flip("rims")}
            className="tactile ml-auto rounded px-1" style={{ height: 18, color: saved.rims ? "#04121c" : DIM, background: saved.rims ? "rgba(93,255,168,.8)" : "rgba(255,255,255,.06)", border: `1px solid ${saved.rims ? "rgba(93,255,168,.9)" : EDGE}`, font: "inherit", fontWeight: 700 }}>Outlines</button>
        ) : null}
      </header>
      {saved.open ? <>
        <svg data-minimap-map="" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ display: "block", borderRadius: 6, background: "rgba(0,0,0,.35)" }}>
          <defs>
            {dots.map((d, k) => { const [x, y] = toMap(f, SIZE, d.x, d.z); return <clipPath key={d.id} id={`${clip}-${k}`}><circle cx={x} cy={y} r={iconRadius(f, SIZE, d.r)} /></clipPath>; })}
          </defs>
          {/* The ground, by who rules it: each patch in its ruler's status colour, faint, with a line where two rulers meet. */}
          <g data-minimap-ground="">
            {grid.map((k, i) => {
              if (k < 0) return null;
              const t = tintOf(dots[k]!);
              return t ? <rect key={i} x={(i % N) * cell} y={Math.floor(i / N) * cell} width={cell + 0.3} height={cell + 0.3} fill={t} opacity={0.13} /> : null;
            })}
            {grid.map((k, i) => {
              const x = (i % N) * cell, y = Math.floor(i / N) * cell, r = i % N < N - 1 ? grid[i + 1] : k, b = i + N < grid.length ? grid[i + N] : k;
              return <React.Fragment key={i}>
                {r !== k ? <line x1={x + cell} y1={y} x2={x + cell} y2={y + cell} stroke="rgba(255,255,255,.28)" strokeWidth={0.8} /> : null}
                {b !== k ? <line x1={x} y1={y + cell} x2={x + cell} y2={y + cell} stroke="rgba(255,255,255,.28)" strokeWidth={0.8} /> : null}
              </React.Fragment>;
            })}
          </g>
          {/* Where you look from. */}
          <path d={`M ${cx} ${cy} l ${Math.sin(look - 0.45) * 14} ${Math.cos(look - 0.45) * 14} M ${cx} ${cy} l ${Math.sin(look + 0.45) * 14} ${Math.cos(look + 0.45) * 14}`} stroke="rgba(127,212,255,.55)" strokeWidth={1} fill="none" />
          {dots.map((d, k) => {
            const [x, y] = toMap(f, SIZE, d.x, d.z), r = iconRadius(f, SIZE, d.r), t = tintOf(d), pic = pics[d.id];
            return (
              <g key={d.id} data-minimap-dot={d.id} data-mood={d.dead ? "dead" : d.mood} data-r={r.toFixed(2)} data-tint={t ?? ""} onClick={() => onPick?.(d.id)} style={{ cursor: onPick ? "pointer" : undefined, opacity: d.dead ? 0.45 : 1 }}>
                <title>{`${nameWords(d.name)}: ${d.dead ? "dead" : d.mood}, ${d.hp}/${d.maxHp} health, rules ${Math.round((share[d.id] ?? 0) * 100)}% of the map`}</title>
                <circle cx={x} cy={y} r={r} fill="rgba(20,16,40,.9)" />
                {pic ? <image href={pic} x={x - r} y={y - r} width={r * 2} height={r * 2} clipPath={`url(#${clip}-${k})`} preserveAspectRatio="xMidYMid slice" /> : null}
                <circle cx={x} cy={y} r={r} fill="none" stroke={t ?? "rgba(255,255,255,.5)"} strokeWidth={1.4} strokeDasharray={d.dead ? "2 2" : undefined} />
                {d.id === king ? <text data-minimap-crown="" x={x} y={y - r - 2} textAnchor="middle" fontSize={10}>👑</text> : null}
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
