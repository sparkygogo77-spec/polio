/**
 * 🗂 PANE3: the sandbox pane's sections, each in its own file under `hub/pane/`, registered in one list
 * (`sections.tsx`), so two lanes adding a section never edit the same lines. A section says which tab it lives on
 * and draws itself from the pane's context; the layout (`PaneLayout.tsx`) decides how the sections are shown.
 */
import type * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import type { Sandbox } from "../BehaviourPane";

export type TabId = "world" | "creature" | "fight";

/** What every section can read: the stage, the sandbox, which creature the pane is for, and the pane's own parts. */
export type PaneCtx = {
  stage: () => ModelStage | null;
  sandbox?: Sandbox;
  /** The selected guest's id, or null for the sandbox's main model. */
  sel: string | null;
  /** A generated world is standing (World, Fights and Senses only exist then). */
  world: boolean;
  /** 🪟 SANDFACE: what is selected is an item (a gun, a lantern), so nothing about hit points, moods or senses shows. */
  item?: boolean;
  /** Redraw the pane now (after a press that changes the stage). */
  tick: () => void;
  /** The pane's own parts, drawn by `BehaviourPane.tsx` (the creature's head and controls, its behaviour list). */
  parts: { /** 🧰 SANDPANELS: the sandbox strip as its own panel (only in the icons layout). */ models?: () => React.ReactNode; creature: () => React.ReactNode; take: () => React.ReactNode; mind: () => React.ReactNode; behaviour: () => React.ReactNode };
};

export type PaneSection = {
  id: string;
  title: string;
  tab: TabId;
  /** A lucide icon for the slim strip (layout D). */
  icon: React.ComponentType<{ className?: string }>;
  /** Whether it has anything to show here (a slot with nothing yet says false). */
  shown: (c: PaneCtx) => boolean;
  /** A few words after the title when folded (layout C). */
  note?: (c: PaneCtx) => string | undefined;
  render: (c: PaneCtx) => React.ReactNode;
};
