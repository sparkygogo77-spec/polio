"use client";
/**
 * 🦕 MODELFLOOR: the live animation map of the mob on its course (J, 11 Dec 2026: "make the animation map live
 * according to a mob so i can watch a neural map of these icons light up as its performing these tasks (all types of
 * walking would be 1 walk icon please)"; "no boxes in the animation map and no text only icons to represent and text
 * appears on hover if at all"; "well mapped multiple attempts of the layout of the icons make it grouped intelligently").
 *
 * One bare icon a family of moves, the families kept together (getting about · the fight · living), a thin line
 * wherever one follows another on the course. The icon of the move playing now is lit in that move's colour, the one
 * before it glows fainter and the line between them lights: the map fires as the mob moves. A press on an icon takes
 * the course to that family's next move. Words come only on hover. Where the icons sit is the best of 64 tried
 * layouts (`floorRules.ts` `layMap`).
 */
import * as React from "react";
import { IconOf } from "@/features/animmap/icons";
import { KINDS, courseAt, type Course, type Kind } from "@/features/animmap/course/courseRules";
import { NODES, layMap, mapOf, nodeOf, type NodeId } from "./floorRules";

const INK = "#f6f1ff", DIM = "#7d8aa3";
const SANS = "Inter, system-ui, sans-serif";
const TALL = 0.62, H = 210;

export function LiveMap({ course, t, tint, onSeek }: { course: Course | null; t: number; tint: string; onSeek: (t: number) => void }) {
  const legs = course?.legs ?? [];
  const map = React.useMemo(() => {
    const m = mapOf(legs.map((l) => ({ kind: l.kind, label: l.label, at: l.at, seconds: l.seconds })));
    return { ...m, lay: layMap(m.nodes, m.edges, 64, TALL) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);
  const [hover, setHover] = React.useState<NodeId | null>(null);
  if (!course || !map.nodes.length) return null;
  const now = courseAt(course, t), leg = now.leg;
  const on = leg ? nodeOf(leg.kind) : null;
  const before = leg && now.index > 0 ? nodeOf(course.legs[now.index - 1]!.kind) : null;
  const colour = leg ? KINDS[leg.kind as Kind].colour : tint;
  /* How far into its move: the icon flares as the move begins and settles. */
  const fresh = leg ? Math.max(0, 1 - now.into / 0.6) : 0;
  const at = (id: string) => map.lay.pos[id]!;
  return (
    <div data-live-map={map.nodes.length} data-live-on={on ?? ""} data-live-tries={map.lay.tries} data-live-crossings={map.lay.crossings} data-live-groups={map.lay.groups.join(",")} data-markup-pass=""
      role="group" aria-label={`Animation map, live: ${leg ? `${NODES[on!].label} is lit (${leg.label})` : "nothing playing"}`}
      style={{ position: "relative", width: "100%", height: H, flex: "none" }}>
      <svg aria-hidden viewBox={`0 0 1 ${TALL}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
        {map.edges.map((e) => {
          const a = at(e.a), b = at(e.b);
          const lit = !!on && !!before && ((e.a === on && e.b === before) || (e.b === on && e.a === before));
          return <line key={`${e.a}|${e.b}`} data-live-edge={`${e.a}|${e.b}`} data-lit={lit ? "" : undefined} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} vectorEffect="non-scaling-stroke"
            stroke={lit ? colour : "#9fb0d8"} strokeOpacity={lit ? 0.35 + 0.6 * fresh : 0.16} strokeWidth={lit ? 2 : 1} strokeLinecap="round" />;
        })}
      </svg>
      {map.nodes.map((n) => {
        const p = at(n.id), lit = n.id === on, was = n.id === before && !lit;
        const c = lit ? colour : was ? `${colour}aa` : DIM;
        const next = n.starts.find((s) => s > t + 1e-3) ?? n.starts[0]!;
        const size = Math.round(20 + Math.min(10, Math.sqrt(n.moves) * 3));
        return (
          <button key={n.id} type="button" data-live-node={n.id} data-lit={lit ? "" : undefined} data-moves={n.moves} aria-pressed={lit}
            aria-label={`${NODES[n.id].label}: ${n.moves} move${n.moves === 1 ? "" : "s"}`}
            onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover((h) => (h === n.id ? null : h))} onFocus={() => setHover(n.id)} onBlur={() => setHover((h) => (h === n.id ? null : h))}
            onClick={() => onSeek(next)}
            style={{ position: "absolute", left: `${p[0] * 100}%`, top: `${(p[1] / TALL) * 100}%`, width: 40, height: 40, margin: "-20px 0 0 -20px", display: "grid", placeItems: "center", padding: 0, border: "none", background: "transparent", cursor: "pointer",
              filter: lit ? `drop-shadow(0 0 ${6 + 10 * fresh}px ${colour}) drop-shadow(0 0 3px ${colour})` : was ? `drop-shadow(0 0 5px ${colour}88)` : "none", transform: `scale(${lit ? 1.18 + 0.2 * fresh : 1})`, transition: "transform 160ms ease, filter 200ms ease", zIndex: lit ? 2 : 1 }}>
            <IconOf icon={NODES[n.id].icon} size={size} colour={c} />
          </button>
        );
      })}
      {hover ? (() => {
        const n = map.nodes.find((x) => x.id === hover)!, p = at(hover), low = p[1] / TALL > 0.6;
        return (
          <span data-live-word={hover} role="tooltip" style={{ position: "absolute", left: `${Math.max(18, Math.min(82, p[0] * 100))}%`, top: `${(p[1] / TALL) * 100}%`, transform: `translate(-50%, ${low ? "calc(-100% - 22px)" : "22px"})`, zIndex: 5, pointerEvents: "none", maxWidth: 240, padding: "4px 8px", borderRadius: 7, background: "rgba(4,3,12,0.95)", border: `1px solid ${tint}88`, color: INK, font: `600 11px/1.35 ${SANS}` }}>
            {NODES[hover].label} · {n.names.slice(0, 8).join(", ")}{n.names.length > 8 ? ` +${n.names.length - 8}` : ""}
          </span>
        );
      })() : null}
    </div>
  );
}
