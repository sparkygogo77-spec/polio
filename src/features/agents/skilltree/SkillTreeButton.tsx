"use client";
/**
 * 🌳 SKILLTREE: the C-Panel head's entry for the skill tree: one icon. A press opens the tree on the right workspace
 * (the board steps out of sight, like the model page); a second press, Esc or its X shuts it. Only the head that
 * opened it draws the page.
 */
import * as React from "react";
import { Network } from "lucide-react";
import type { LanesFeed } from "../lanes";
import { SkillTreePage } from "./SkillTree";
import { toggleSkillTree, useSkillTree } from "./store";

const TREE_COLOUR = "#ffd34d";

export function SkillTreeButton({ feed, tone }: { feed: LanesFeed | null; tone: string }) {
  const me = React.useId();
  const owner = useSkillTree((s) => s.owner);
  const on = owner === me;
  return (
    <>
      <button type="button" data-icon-host="" data-head-skilltree="" aria-pressed={on} aria-label="Kits: the skill tree of what each chat was given" title="Kits: the skill tree"
        onClick={() => toggleSkillTree(me)}
        style={{ display: "inline-flex", alignItems: "center", height: 24, padding: "0 2px", border: 0, borderRadius: 6, background: "transparent", cursor: "pointer", outline: on ? `2px solid ${tone}` : undefined, outlineOffset: 1 }}>
        <Network aria-hidden style={{ width: 20, height: 20, color: TREE_COLOUR, strokeWidth: 2.4, filter: "drop-shadow(0 1px 2px #000)" }} />
      </button>
      {on ? <SkillTreePage feed={feed} /> : null}
    </>
  );
}
