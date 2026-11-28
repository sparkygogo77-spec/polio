"use client";
/**
 * 🌳 SKILLTREE: each kit's icon, shaped like the skill it gives a chat (J, 28 Nov 2026: "icons of these kits which
 * resemble the type of skil the agent is given"). One colour each, on the black, never grey.
 */
import * as React from "react";
import { Box, Crown, GitMerge, Hammer, Monitor, PenTool, Sprout, Telescope, Wrench, type LucideIcon } from "lucide-react";
import { kitById, kitsOf, type KitId } from "./kits";

export const KIT_ICON: Record<KitId, LucideIcon> = {
  core: Sprout,
  coordinator: Crown,
  "builder-lane": Hammer,
  "console-lane": Monitor,
  "harness-lane": Wrench,
  "modelling-lane": Box,
  "research-lane": Telescope,
  "drawing-loop": PenTool,
  "merge-request": GitMerge,
};

/** One kit's icon in its colour; `ring` draws it in a dark disc with a thin edge in its colour. */
export function KitIcon({ id, size = 16, ring = false }: { id: KitId; size?: number; ring?: boolean }) {
  const k = kitById(id);
  const Icon = KIT_ICON[id];
  if (!k || !Icon) return null;
  const glyph = <Icon aria-hidden style={{ width: size, height: size, color: k.colour, strokeWidth: 2.4, filter: ring ? `drop-shadow(0 0 3px ${k.colour}66)` : "drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #000)" }} />;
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
  const ids = kitsOf(kit);
  if (!ids.length) return null;
  const said = ids.map((i) => kitById(i)?.name ?? i).join(" + ");
  return (
    <span data-kit-badge={ids.join(" ")} role="img" aria-label={`Kit: ${said}`} title={`Kit: ${said}`} className="inline-flex shrink-0 items-center align-middle" style={{ gap: 2, marginLeft: 4, cursor: "help" }}>
      {ids.map((i, n) => <KitIcon key={i} id={i} size={n ? size - 3 : size} />)}
    </span>
  );
}
