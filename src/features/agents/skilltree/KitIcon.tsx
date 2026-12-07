"use client";
/**
 * 🌳 SKILLTREE: each kit's icon, shaped like the skill it gives a chat (J, 28 Nov 2026: "icons of these kits which
 * resemble the type of skil the agent is given"). One colour each, on the black, never grey.
 */
import * as React from "react";
import { BookOpen, Box, Brush, Bug, Camera, Compass, Crown, FlaskConical, GitMerge, Globe, Hammer, Map as MapIcon, Monitor, Palette, PenTool, Puzzle, Rocket, Search, Shield, Sprout, Telescope, Wrench, type LucideIcon } from "lucide-react";
import { create } from "zustand";
import { kitById, kitsOf, useKits, type KitId } from "./kits";
import { DEFAULT_SET, SET_IDS, hasMotif, parts, scaleOf, type IconSet } from "./kitShapes";

/** 📊 USAGEKITS: which drawn set the kits wear (my pick until J chooses; a set he picks is kept on this browser). */
const SET_KEY = "polio.kitIconSet";
const readSet = (): IconSet => { try { const v = localStorage.getItem(SET_KEY) as IconSet | null; return v && SET_IDS.includes(v) ? v : DEFAULT_SET; } catch { return DEFAULT_SET; } };
export const useKitSet = create<{ set: IconSet }>(() => ({ set: DEFAULT_SET }));
export const pickKitSet = (set: IconSet) => { try { localStorage.setItem(SET_KEY, set); } catch { /* private mode */ } useKitSet.setState({ set }); };
if (typeof window !== "undefined") useKitSet.setState({ set: readSet() });

/** One drawn kit icon (a kit with a motif); the colour is the kit's own. */
export function KitShape({ id, colour, size, set }: { id: string; colour: string; size: number; set: IconSet }) {
  const sc = scaleOf(set), framed = set === "C" || set === "D";
  return (
    <svg aria-hidden data-kit-shape={id} data-kit-set={set} viewBox="0 0 24 24" width={size} height={size} style={{ display: "block", overflow: "visible" }}>
      {parts(set, id, colour).map((p, i) => {
        const el = <path key={i} d={p.d} fill={p.fill ?? "none"} fillRule="evenodd" stroke={p.stroke} strokeWidth={p.width} strokeLinecap={p.cap} strokeLinejoin={p.join} strokeDasharray={p.dash} opacity={p.opacity} />;
        return framed && i > 0 ? <g key={i} transform={`translate(${12 - 12 * sc} ${12 - 12 * sc}) scale(${sc})`}>{el}</g> : el;
      })}
    </svg>
  );
}

/**
 * 🧰 KITSPAGE: the icons a kit may name in its kit.json (`"icon": "hammer"`). A kit naming none, or one not here,
 * wears the puzzle piece, so a new kit shows with no code change.
 */
export const ICONS: Record<string, LucideIcon> = {
  sprout: Sprout, crown: Crown, hammer: Hammer, monitor: Monitor, wrench: Wrench, box: Box, telescope: Telescope,
  "pen-tool": PenTool, "git-merge": GitMerge, puzzle: Puzzle, book: BookOpen, brush: Brush, bug: Bug, camera: Camera,
  compass: Compass, flask: FlaskConical, globe: Globe, map: MapIcon, palette: Palette, rocket: Rocket, search: Search, shield: Shield,
};
export const iconOf = (id: KitId): LucideIcon => ICONS[kitById(id)?.icon ?? ""] ?? Puzzle;

/** One kit's icon in its colour; `ring` draws it in a dark disc with a thin edge in its colour. */
/** `drawn`: the Usage page wears the drawn set (📊 USAGEKITS); panes and the skill tree keep their lucide icons. */
export function KitIcon({ id, size = 16, ring = false, drawn = false }: { id: KitId; size?: number; ring?: boolean; drawn?: boolean }) {
  useKits((st) => st.kits);
  const k = kitById(id);
  if (!k) return null;
  const set = useKitSet((st) => st.set);
  const Icon = iconOf(id);
  const glyph = drawn && hasMotif(id)
    ? <span data-kit-icon={id} title={k.name} style={{ display: "inline-grid", filter: ring ? `drop-shadow(0 0 3px ${k.colour}66)` : "drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #000)" }}><KitShape id={id} colour={k.colour} size={size} set={set} /></span>
    : <Icon aria-hidden style={{ width: size, height: size, color: k.colour, strokeWidth: 2.4, filter: ring ? `drop-shadow(0 0 3px ${k.colour}66)` : "drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #000)" }} />;
  if (!ring) return glyph;
  return (
    <span className="inline-grid place-items-center" style={{ width: size * 1.75, height: size * 1.75, borderRadius: "50%", background: "#07040f", border: `1px solid ${k.colour}`, boxShadow: `0 0 10px ${k.colour}55` }}>
      {glyph}
    </span>
  );
}

/**
 * 🌳 SKILLTREE part 3: the kit a chat was given, on its pane, after its name: the base kit's icon, then any add-on's
 * smaller. The kit's name on hover. Nothing when the row names no kit.
 */
export function KitBadge({ kit, size = 13 }: { kit?: string; size?: number }) {
  useKits((st) => st.kits);
  const ids = kitsOf(kit);
  if (!ids.length) return null;
  const said = ids.map((i) => kitById(i)?.name ?? i).join(" + ");
  return (
    <span data-kit-badge={ids.join(" ")} role="img" aria-label={`Kit: ${said}`} title={`Kit: ${said}`} className="inline-flex shrink-0 items-center align-middle" style={{ gap: 2, marginLeft: 4, cursor: "help" }}>
      {ids.map((i, n) => <KitIcon key={i} id={i} size={n ? size - 3 : size} />)}
    </span>
  );
}
